// Reads merged pull requests from GitHub and writes the weekly report.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { github } from "./github.mjs";
import { commitsAfterReview, countLines, firstRunPassed, humanReviews, report, reviewRounds, waitHours } from "./measure.mjs";

const PRS = `query($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef { name }
    pullRequests(states: MERGED, first: 50, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number createdAt mergedAt updatedAt baseRefName headRefName
        author { __typename login }
        labels(first: 50) { nodes { name } }
        reviews(first: 100) { nodes { state submittedAt author { __typename login } commit { oid } } }
        timelineItems(first: 50, itemTypes: [READY_FOR_REVIEW_EVENT]) { nodes { ... on ReadyForReviewEvent { createdAt } } }
        closingIssuesReferences(first: 50) { nodes { number state stateReason labels(first: 50) { nodes { name } } } }
      }
    }
  }
}`;

async function mergedPrs(api, config, since) {
  const [owner, name] = config.repo.split("/");
  const found = [];
  for (let after = null; ; ) {
    const { repository } = await api.graphql(PRS, { owner, name, after });
    const { nodes, pageInfo } = repository.pullRequests;
    found.push(
      ...nodes.filter(
        (pr) =>
          pr.mergedAt > since &&
          pr.baseRefName === repository.defaultBranchRef.name &&
          pr.author?.__typename !== "Bot" &&
          !pr.labels.nodes.some((l) => l.name === config.skipLabel),
      ),
    );
    // Sorted by last update, and nothing merges after its last update.
    if (!pageInfo.hasNextPage || nodes.at(-1).updatedAt <= since) break;
    after = pageInfo.endCursor;
  }
  return found.map((pr) => ({
    number: pr.number,
    author: pr.author?.login,
    branch: pr.headRefName,
    createdAt: pr.createdAt,
    mergedAt: pr.mergedAt,
    readyAt: pr.timelineItems.nodes.map((e) => e.createdAt),
    reviews: pr.reviews.nodes.map((r) => ({
      state: r.state,
      submittedAt: r.submittedAt,
      commit: r.commit?.oid,
      author: r.author && { login: r.author.login, bot: r.author.__typename === "Bot" },
    })),
    stories: pr.closingIssuesReferences.nodes
      .filter((i) => i.state === "CLOSED" && i.stateReason === "COMPLETED")
      .filter((i) => i.labels.nodes.some((l) => l.name === config.storyLabel))
      .map((i) => i.number),
  }));
}

async function ciResult(api, config, pr) {
  const query = new URLSearchParams({
    event: "pull_request",
    branch: pr.branch,
    created: `${pr.createdAt}..${pr.mergedAt}`,
  });
  const runs = await api.all(`/actions/workflows/${config.ciWorkflow}/runs?${query}`, (body) => body.workflow_runs);
  runs.sort((a, b) => a.created_at.localeCompare(b.created_at));
  // A re-run replaces the result, so ask for the first attempt.
  const conclusions = [];
  for (const run of runs) {
    const first = run.run_attempt > 1 ? await api.get(`/actions/runs/${run.id}/attempts/1`) : run;
    conclusions.push(first.conclusion);
    if (firstRunPassed(conclusions) !== null) break;
  }
  return firstRunPassed(conclusions);
}

async function measure(api, config, pr, ciFound) {
  const size = countLines(await api.all(`/pulls/${pr.number}/files`), config.ignore);
  let rework = null;
  if (size && humanReviews(pr).length) {
    const commits = await api.all(`/pulls/${pr.number}/commits`);
    const later = commitsAfterReview(pr, commits.map((c) => ({ sha: c.sha, parents: c.parents.length })));
    if (later) {
      let changed = 0;
      for (const { sha } of later) {
        changed += countLines(await api.all(`/commits/${sha}`, (body) => body.files), config.ignore);
      }
      rework = changed / size;
    }
  }
  return {
    ...pr,
    size: size || null, // only ignored files changed
    wait: waitHours(pr),
    rounds: humanReviews(pr).length ? reviewRounds(pr) : null,
    rework,
    ciPassed: ciFound ? await ciResult(api, config, pr) : null,
  };
}

const config = JSON.parse(readFileSync("metrics.json", "utf-8"));
const { GITHUB_TOKEN, GITHUB_STEP_SUMMARY } = process.env;
if (!GITHUB_TOKEN) throw new Error("Set GITHUB_TOKEN to a token that can read the repository.");
const api = github(GITHUB_TOKEN, config.repo);
const until = new Date().toISOString();
const since = new Date(Date.now() - 28 * 24 * 3_600_000).toISOString();

const ciFound = await api.get(`/actions/workflows/${config.ciWorkflow}`).then(
  () => true,
  (error) => {
    if (error.status === 404) return false;
    throw error;
  },
);
// Five at a time: quick, but gentle enough for GitHub's limits.
const queue = await mergedPrs(api, config, since);
const prs = [];
const worker = async () => {
  for (let pr; (pr = queue.shift()); ) prs.push(await measure(api, config, pr, ciFound));
};
await Promise.all(Array.from({ length: 5 }, worker));
prs.sort((a, b) => b.mergedAt.localeCompare(a.mergedAt));

const text = report({ repo: config.repo, prs, until, ciFound, ciWorkflow: config.ciWorkflow });
mkdirSync("reports", { recursive: true });
writeFileSync(`reports/${until.slice(0, 10)}.md`, text);
if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, text);
console.log(text);
