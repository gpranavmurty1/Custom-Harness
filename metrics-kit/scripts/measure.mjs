// The calculations. Nothing here talks to GitHub, so all of it can be tested.
const HOUR = 3_600_000;
const time = (iso) => new Date(iso).getTime();

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

// "name/" ignores a folder at any level. Anything else ignores files with that name.
export const isIgnored = (path, ignore) =>
  ignore.some((entry) =>
    entry.endsWith("/") ? `/${path}`.includes(`/${entry}`) : path.split("/").at(-1) === entry,
  );

export const countLines = (files, ignore) =>
  files
    .filter((f) => !isIgnored(f.filename, ignore))
    .reduce((sum, f) => sum + f.additions + f.deletions, 0);

// Reviews by people other than the author, oldest first.
export const humanReviews = ({ author, reviews }) =>
  reviews
    .filter((r) => r.submittedAt && r.author && !r.author.bot && r.author.login !== author)
    .sort((a, b) => time(a.submittedAt) - time(b.submittedAt));

// Hours from the PR being ready for review to its first review.
export function waitHours(pr) {
  const first = humanReviews(pr)[0];
  if (!first) return null;
  const ready = pr.readyAt.filter((at) => time(at) <= time(first.submittedAt)).sort().at(-1);
  return (time(first.submittedAt) - time(ready ?? pr.createdAt)) / HOUR;
}

// Two people asking for changes to the same commit is one round, not two.
export const reviewRounds = (pr) =>
  new Set(humanReviews(pr).filter((r) => r.state === "CHANGES_REQUESTED").map((r) => r.commit)).size;

// Commits pushed after the first review. Merges are left out because they bring in other
// people's work. Null means the reviewed commit is gone, for example after a force push.
export function commitsAfterReview(pr, commits) {
  const first = humanReviews(pr)[0];
  if (!first) return null;
  const index = commits.findIndex((c) => c.sha === first.commit);
  return index < 0 ? null : commits.slice(index + 1).filter((c) => c.parents < 2);
}

// The first run that finished with a clear result. Cancelled and skipped runs say nothing.
export function firstRunPassed(conclusions) {
  const first = conclusions.find((c) => ["success", "failure", "timed_out", "startup_failure"].includes(c));
  return first ? first === "success" : null;
}

export function summarize(prs, { since, until }) {
  const merged = prs.filter((pr) => time(pr.mergedAt) > time(since) && time(pr.mergedAt) <= time(until));
  const numbers = (key) => merged.map((pr) => pr[key]).filter((value) => value !== null);
  const middle = (key) => ({ value: median(numbers(key)), count: numbers(key).length });
  const ci = numbers("ciPassed");
  return {
    merged: merged.length,
    stories: new Set(merged.flatMap((pr) => pr.stories)).size,
    noStory: merged.filter((pr) => !pr.stories.length).length,
    noReview: merged.filter((pr) => pr.wait === null).length,
    reworkUnknown: merged.filter((pr) => pr.wait !== null && pr.rework === null && pr.size !== null).length,
    wait: middle("wait"),
    rounds: middle("rounds"),
    size: middle("size"),
    rework: middle("rework"),
    ci: { value: ci.length ? ci.filter(Boolean).length / ci.length : null, count: ci.length },
  };
}

const round = (value) => String(Math.round(value * 10) / 10);
const hours = (value) => (value < 1 ? `${Math.round(value * 60)} min` : `${round(value)} h`);
const percent = (value) => `${Math.round(value * 100)}%`;
const lines = (value) => `${Math.round(value).toLocaleString("en-US")} lines`;
const orDash = (value, format) => (value === null ? "–" : format(value));
const cell = ({ value, count }, format) =>
  value === null ? "No data" : `${format(value)} (${count} PR${count === 1 ? "" : "s"})`;

export function report({ repo, prs, until, ciFound, ciWorkflow }) {
  const back = (days) => new Date(time(until) - days * 24 * HOUR).toISOString();
  const week = summarize(prs, { since: back(7), until });
  const month = summarize(prs, { since: back(28), until });
  const row = (name, show) => `| ${name} | ${show(week)} | ${show(month)} |`;
  const recent = prs.filter((pr) => time(pr.mergedAt) > time(back(28)) && time(pr.mergedAt) <= time(until));
  return [
    `# Delivery metrics: ${until.slice(0, 10)}`,
    "",
    `Pull requests merged in \`${repo}\`. Middle values (medians) are shown, with the number of pull requests behind each one.`,
    "",
    "| Metric | Last 7 days | Last 28 days |",
    "|---|---|---|",
    row("Stories completed", (s) => String(s.stories)),
    row("PR wait time", (s) => cell(s.wait, hours)),
    row("Review rounds", (s) => cell(s.rounds, round)),
    row("PR size", (s) => cell(s.size, lines)),
    row("Rework rate", (s) => cell(s.rework, percent)),
    row("First-time CI pass rate", (s) => cell(s.ci, percent)),
    "",
    "## How complete the data is",
    "",
    "| Check | Last 7 days | Last 28 days |",
    "|---|---|---|",
    row("Pull requests merged", (s) => String(s.merged)),
    row("Merged with no story linked", (s) => String(s.noStory)),
    row("Merged with no review by another person", (s) => String(s.noReview)),
    row("Rework unknown, because the reviewed commit is gone", (s) => String(s.reworkUnknown)),
    "",
    ...(ciFound ? [] : [`No workflow called \`${ciWorkflow}\` was found, so the CI pass rate has no data.`, ""]),
    "## Pull requests, last 28 days",
    "",
    ...(recent.length
      ? [
          "| PR | Stories | Wait | Rounds | Size | Rework | First CI run |",
          "|---|---|---|---|---|---|---|",
          ...recent.map((pr) =>
            [
              "",
              `[${pr.number}](https://github.com/${repo}/pull/${pr.number})`,
              pr.stories.join(", ") || "–",
              orDash(pr.wait, hours),
              orDash(pr.rounds, String),
              orDash(pr.size, lines),
              orDash(pr.rework, percent),
              orDash(pr.ciPassed, (ok) => (ok ? "Passed" : "Failed")),
              "",
            ].join(" | ").trim(),
          ),
        ]
      : ["None."]),
    "",
  ].join("\n");
}
