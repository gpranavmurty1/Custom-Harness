// Creates or updates one GitHub issue per approved task card.
// GitHub owns status and assignee, so neither is touched after creation.
import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { github, loadSquad } from "./lib.mjs";

const FILE = "product-squad-task-cards.md";

export function parseCards(markdown, work) {
  return markdown
    .replace(/\r\n?/g, "\n")
    .split(/^## /m)
    .slice(1)
    .flatMap((block) => {
      const [heading, ...rest] = block.split("\n");
      const match = /^(TASK-\d{3,}): (\S.*)$/.exec(heading.trim());
      if (!match) return [];
      const text = rest.join("\n").trim();
      const owner = /^Owner:\s*@?([\w-]+)\s*$/m.exec(text)?.[1] ?? null;
      const marker = `<!-- squad-card:${work}/${match[1]} -->`;
      return [{ title: `${match[1]}: ${match[2].trim()}`, owner, marker, body: `${text}\n\n${marker}` }];
    });
}

export function plan(cards, issues) {
  const actions = [];
  for (const card of cards) {
    const issue = issues.find((i) => i.body?.includes(card.marker));
    if (!issue) actions.push({ type: "create", card });
    else if (issue.title !== card.title || issue.body.replace(/\r\n/g, "\n") !== card.body) {
      actions.push({ type: "update", number: issue.number, card });
    }
  }
  return actions;
}

function findCards(root) {
  return readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === FILE)
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((path) => /\/intents\/[^/]+\//.test(path)) // skip the plugin's templates
    .flatMap((path) => {
      // .../intents/<work>/inception/product-squad-task-cards/<file>
      const work = basename(dirname(dirname(dirname(path))));
      return parseCards(readFileSync(path, "utf-8"), work);
    });
}

async function main() {
  const { GITHUB_TOKEN, GITHUB_REPOSITORY } = process.env;
  const squad = loadSquad();
  const api = github(GITHUB_TOKEN, GITHUB_REPOSITORY);
  try {
    await api.call("POST", "/labels", { name: "task", color: "1d76db", description: "Squad task card" });
  } catch (error) {
    if (error.status !== 422) throw error; // 422: the label already exists
  }
  // Only people with repository access can add labels, so outsiders cannot pose as a card.
  const issues = (await api.all("/issues?state=all&labels=task")).filter((i) => !i.pull_request);
  const actions = plan(findCards("aidlc"), issues);
  for (const { type, number, card } of actions) {
    const content = { title: card.title, body: card.body };
    if (type === "update") await api.call("PATCH", `/issues/${number}`, content);
    else {
      const owner = squad.developers.find((d) => d.toLowerCase() === card.owner?.toLowerCase());
      await api.call("POST", "/issues", { ...content, labels: ["task"], assignees: owner ? [owner] : [] });
    }
    console.log(`${type}: ${card.title}`);
  }
  if (!actions.length) console.log("Issues already match the task cards.");
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) await main();
