// Sets the "squad-approvals" status: have the right people approved this PR?
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { github, loadSquad } from "./lib.mjs";

const ANYONE = "Someone other than the author";
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

// One requirement is met when any candidate has approved. The author counts as
// approving their own work only where authorCounts is true.
export function requirements({ author, files, labels, squad }) {
  const { productOwner: po, designer, developers } = squad;
  const needs = new Map();
  const need = (label, people, authorCounts) => needs.set(label, { label, people, authorCounts });
  const productOwner = () => need("Product owner", [po], true);
  const designerNeeded = () => need("Designer", [designer], true);
  const developer = () => need("A developer", developers, true);
  const otherDeveloper = () => need("A developer other than the author", developers, false);

  need(ANYONE, [po, designer, ...developers], false);
  for (const { filename, status } of files) {
    const is = (end) => filename.endsWith(end);
    if (!filename.startsWith("aidlc/")) otherDeveloper();
    else if (is("/product-squad-brief.md")) {
      productOwner();
      designerNeeded();
      for (const dev of developers) need(`Developer ${dev}`, [dev], true);
    } else if (is("/product-squad-requirements.md")) {
      productOwner();
      if (status !== "added") developer(); // a change after approval
    } else if (is("/product-squad-wireframes.md")) {
      productOwner();
      designerNeeded();
    } else if (is("/product-squad-slice-review.md")) {
      productOwner();
      otherDeveloper();
    } else if (is("/unit-of-work.md")) {
      productOwner();
      developer();
    } else if (is("/product-squad-task-cards.md") || is("/bolt-plan.md")) productOwner();
    else if (is("/product-squad-release-notes.md")) developer();
    else if (
      is("/product-squad-feasibility.md") ||
      is("/domain-design/components.md") ||
      is("/build-and-test-summary.md")
    ) otherDeveloper();
  }
  if (labels.some((label) => same(label, "ui"))) designerNeeded();
  return [...needs.values()].map((item) => ({
    ...item,
    people: item.authorCounts ? item.people : item.people.filter((p) => !same(p, author)),
  }));
}

// One person in every role cannot approve their own PR on GitHub, so nothing is enforced.
export const isSolo = ({ productOwner, designer, developers }) =>
  new Set([productOwner, designer, ...developers].map((p) => p.toLowerCase())).size === 1;

export function evaluate(input) {
  if (isSolo(input.squad)) return { ok: true, solo: true, missing: [], blockers: [] };
  const latest = new Map(); // reviews arrive oldest first
  for (const { user, state } of input.reviews) {
    if (user && state !== "COMMENTED" && state !== "PENDING") latest.set(user.toLowerCase(), state);
  }
  const { productOwner, designer, developers } = input.squad;
  const blockers = [productOwner, designer, ...developers].filter(
    (p) => latest.get(p.toLowerCase()) === "CHANGES_REQUESTED",
  );
  const approved = (p) => latest.get(p.toLowerCase()) === "APPROVED";
  const missing = requirements(input).filter(
    ({ people, authorCounts }) =>
      !people.some((p) => approved(p) || (authorCounts && same(p, input.author))),
  );
  return { ok: missing.length === 0 && blockers.length === 0, missing, blockers };
}

// Skips the general "someone else" need, so a PR never notifies the whole squad for it.
export function whoToAsk({ missing, blockers }) {
  const people = missing.filter((m) => m.label !== ANYONE).flatMap((m) => m.people);
  return [...new Set(people)].filter((p) => !blockers.includes(p));
}

async function main() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, GITHUB_EVENT_PATH } = process.env;
  const { number } = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf-8")).pull_request;
  const api = github(GITHUB_TOKEN, GITHUB_REPOSITORY);
  const pr = await api.call("GET", `/pulls/${number}`);
  const setStatus = (state, description) =>
    api.call("POST", `/statuses/${pr.head.sha}`, {
      state,
      context: "squad-approvals",
      description: description.slice(0, 140),
    });

  let result;
  try {
    const files = await api.all(`/pulls/${number}/files`);
    const reviews = await api.all(`/pulls/${number}/reviews`);
    result = evaluate({
      author: pr.user.login,
      // A renamed file is judged under both its old and new names.
      files: files.flatMap((f) =>
        f.previous_filename ? [f, { filename: f.previous_filename, status: "removed" }] : [f],
      ),
      labels: pr.labels.map((l) => l.name),
      reviews: reviews.map((r) => ({ user: r.user?.login, state: r.state })),
      squad: loadSquad(),
    });
  } catch (error) {
    await setStatus("error", "Approval check could not run. See the workflow log.");
    throw error;
  }

  if (result.solo) return setStatus("success", "Solo mode: one person holds every role, approvals not checked");
  if (result.ok) return setStatus("success", "All required people have approved");
  const waiting = result.missing.map((m) => m.label);
  const text = [
    result.blockers.length ? `Changes requested by ${result.blockers.join(", ")}` : "",
    waiting.length ? `Waiting for: ${waiting.join("; ")}` : "",
  ].filter(Boolean).join(". ");
  console.log(text);
  await setStatus("pending", text);

  // Asking for a review is what makes GitHub notify the person.
  if (pr.draft) return;
  const asked = pr.requested_reviewers.map((r) => r.login);
  const reviewers = whoToAsk(result).filter(
    (p) => !same(p, pr.user.login) && !asked.some((a) => same(a, p)),
  );
  if (reviewers.length) await api.call("POST", `/pulls/${number}/requested_reviewers`, { reviewers });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
