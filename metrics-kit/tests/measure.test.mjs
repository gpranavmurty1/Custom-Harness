import assert from "node:assert/strict";
import { test } from "node:test";
import { commitsAfterReview, countLines, firstRunPassed, isIgnored, median, report, reviewRounds, summarize, waitHours } from "../scripts/measure.mjs";

const at = (hour, day = 1) => `2027-01-0${day}T${String(hour).padStart(2, "0")}:00:00Z`;
const review = (login, hour, state = "COMMENTED", commit = "a", bot = false) => ({
  state, commit, submittedAt: at(hour), author: { login, bot },
});
const pr = (reviews, extra = {}) => ({ author: "ann", createdAt: at(1), readyAt: [], reviews, ...extra });

test("median handles odd, even and empty lists", () => {
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([1, 10, 2, 4]), 3);
  assert.equal(median([]), null);
});
test("wait time skips the author and bots", () => {
  assert.equal(waitHours(pr([review("ann", 2), review("lint", 3, "COMMENTED", "a", true), review("bob", 5)])), 4);
  assert.equal(waitHours(pr([review("ann", 2)])), null);
});
test("wait time starts when a draft becomes ready", () => {
  assert.equal(waitHours(pr([review("bob", 5)], { readyAt: [at(3)] })), 2);
  assert.equal(waitHours(pr([review("bob", 5)], { readyAt: [at(8)] })), 4); // reviewed while still a draft
});
test("two requests on one commit are one round", () => {
  const ask = (who, hour, commit) => review(who, hour, "CHANGES_REQUESTED", commit);
  assert.equal(reviewRounds(pr([ask("bob", 2, "a"), ask("dee", 3, "a"), ask("bob", 5, "b")])), 2);
  assert.equal(reviewRounds(pr([review("bob", 2, "APPROVED")])), 0);
});
test("rework counts later commits but not merges", () => {
  const commits = [{ sha: "a", parents: 1 }, { sha: "m", parents: 2 }, { sha: "b", parents: 1 }];
  assert.deepEqual(commitsAfterReview(pr([review("bob", 2)]), commits).map((c) => c.sha), ["b"]);
  assert.equal(commitsAfterReview(pr([review("bob", 2, "APPROVED", "gone")]), commits), null);
  assert.equal(commitsAfterReview(pr([]), commits), null);
});
test("ignored folders match whole names at any level", () => {
  assert.equal(isIgnored("dist/a.js", ["dist/"]), true);
  assert.equal(isIgnored("app/dist/a.js", ["dist/"]), true);
  assert.equal(isIgnored("app/mydist/a.js", ["dist/"]), false);
  assert.equal(isIgnored("app/yarn.lock", ["yarn.lock"]), true);
  const files = [{ filename: "a.js", additions: 3, deletions: 2 }, { filename: "yarn.lock", additions: 900, deletions: 0 }];
  assert.equal(countLines(files, ["yarn.lock"]), 5);
});
test("the first clear CI result counts", () => {
  assert.equal(firstRunPassed(["failure", "success"]), false);
  assert.equal(firstRunPassed(["cancelled", "success"]), true);
  assert.equal(firstRunPassed([null]), null);
});

const done = (number, day, extra = {}) => ({
  number, mergedAt: at(12, day), stories: [], wait: 2, rounds: 0, size: 10, rework: 0, ciPassed: true, ...extra,
});
test("a story split over two pull requests counts once", () => {
  const s = summarize([done(1, 2, { stories: [7] }), done(2, 3, { stories: [7, 8] })], { since: at(0, 1), until: at(0, 9) });
  assert.equal(s.stories, 2);
});
test("missing values are left out, not counted as zero", () => {
  const s = summarize([done(1, 2), done(2, 3, { wait: null, rework: null, ciPassed: false })], { since: at(0, 1), until: at(0, 9) });
  assert.deepEqual(s.wait, { value: 2, count: 1 });
  assert.equal(s.noReview, 1);
  assert.equal(s.ci.value, 0.5);
});
test("the report separates the last week and works with no data", () => {
  const input = { repo: "o/r", until: at(0, 9), ciFound: true, ciWorkflow: "ci.yml" };
  assert.match(report({ ...input, prs: [done(1, 1), done(2, 5)] }), /\| Pull requests merged \| 1 \| 2 \|/);
  const empty = report({ ...input, prs: [], ciFound: false });
  assert.match(empty, /\| PR wait time \| No data \| No data \|/);
  assert.match(empty, /No workflow called `ci.yml`/);
});
