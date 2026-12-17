import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluate, whoToAsk } from "../.github/scripts/approvals.mjs";
import { parseCards, plan } from "../.github/scripts/task-cards.mjs";

const squad = { productOwner: "pat", designer: "dee", developers: ["ann", "Bob"] };
const rec = (name) => `aidlc/spaces/default/intents/1-x/ideation/s/${name}`;
const check = (author, filename, approvals = [], extra = {}) =>
  evaluate({
    author, squad, labels: [],
    files: [{ filename, status: "added" }],
    reviews: approvals.map((user) => ({ user, state: "APPROVED" })),
    ...extra,
  });

test("code needs the other developer", () => {
  assert.equal(check("ann", "src/a.js").ok, false);
  assert.equal(check("ann", "src/a.js", ["pat"]).ok, false);
  assert.equal(check("ann", "src/a.js", ["ann"]).ok, false);
  assert.equal(check("ann", "src/a.js", ["bob"]).ok, true);
});
test("an outsider's approval does not count", () => {
  assert.equal(check("ann", "src/a.js", ["stranger"]).ok, false);
});
test("brief needs all four, author included", () => {
  const f = rec("product-squad-brief.md");
  assert.equal(check("pat", f, ["dee", "ann"]).ok, false);
  assert.equal(check("pat", f, ["dee", "ann", "bob"]).ok, true);
});
test("changed requirements also need a developer", () => {
  const f = rec("product-squad-requirements.md");
  const files = [{ filename: f, status: "modified" }];
  assert.equal(check("pat", f, ["dee"]).ok, true);
  assert.equal(check("pat", f, ["dee"], { files }).ok, false);
  assert.equal(check("pat", f, ["ann"], { files }).ok, true);
});
test("feasibility needs the other developer", () => {
  const f = rec("product-squad-feasibility.md");
  assert.equal(check("ann", f, ["pat"]).ok, false);
  assert.equal(check("ann", f, ["bob"]).ok, true);
});
test("ui label adds the designer", () => {
  assert.equal(check("ann", "src/a.js", ["bob"], { labels: ["UI"] }).ok, false);
  assert.equal(check("ann", "src/a.js", ["bob", "dee"], { labels: ["UI"] }).ok, true);
});
test("solo mode ends as soon as a second person joins", () => {
  const solo = { productOwner: "pat", designer: "Pat", developers: ["pat", "pat"] };
  assert.equal(check("pat", "src/a.js", [], { squad: solo }).ok, true);
  assert.equal(check("pat", "src/a.js", [], { squad: { ...solo, designer: "dee" } }).ok, false);
});
test("only the people a change needs are notified", () => {
  assert.deepEqual(whoToAsk(check("ann", "src/a.js")), ["Bob"]);
  assert.deepEqual(whoToAsk(check("ann", rec("notes.md"))), []);
});
test("latest review wins and requested changes block", () => {
  const r = (...states) => ({ reviews: states.map(([user, state]) => ({ user, state })) });
  assert.equal(check("ann", "a", [], r(["bob", "APPROVED"], ["bob", "DISMISSED"])).ok, false);
  assert.equal(check("ann", "a", [], r(["bob", "APPROVED"], ["bob", "COMMENTED"])).ok, true);
  assert.equal(check("ann", "a", [], r(["bob", "APPROVED"], ["pat", "CHANGES_REQUESTED"])).ok, false);
});

const card = "# Task Cards\n\n## TASK-001: Login\n\nSlice: auth\nOwner: @bob\n\n### In Scope\n\nx\n";
test("cards become issues once and keep GitHub's status", () => {
  const [c] = parseCards(card, "1-x");
  assert.equal(c.owner, "bob");
  assert.deepEqual(plan([c], []).map((a) => a.type), ["create"]);
  const issue = { number: 7, title: c.title, body: c.body.replace(/\n/g, "\r\n"), state: "closed" };
  assert.deepEqual(plan([c], [issue]), []);
  assert.equal(plan([{ ...c, title: "TASK-001: Sign in" }], [issue])[0].number, 7);
  assert.equal(plan(parseCards(card, "2-y"), [issue])[0].type, "create");
});
