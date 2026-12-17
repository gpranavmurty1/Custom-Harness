// Checks that every task card has the squad's six sections, each with content.
// Prints one JSON line: {"pass", "findings", "findings_count"}.
import { readFileSync } from "node:fs";

const SECTIONS = [
  "Business Context",
  "In Scope",
  "Out of Scope",
  "Assumptions",
  "Dependencies",
  "Acceptance Criteria",
];

export function checkCards(markdown: string): string[] {
  const text = markdown.replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "");
  const cards = text.split(/^## /m).slice(1);
  if (cards.length === 0) return ["no task cards found"];

  const findings: string[] = [];
  const seen = new Set<string>();
  for (const card of cards) {
    const title = card.split("\n", 1)[0].trim();
    const id = /^(TASK-\d{3,}): \S/.exec(title)?.[1];
    if (!id) {
      findings.push(`"${title}" is not a card heading like "TASK-001: Short title"`);
      continue;
    }
    if (seen.has(id)) findings.push(`${id} is used more than once`);
    seen.add(id);

    const bodies = new Map<string, string>();
    for (const part of card.split(/^### /m).slice(1)) {
      const [heading, ...rest] = part.split("\n");
      bodies.set(heading.trim(), rest.join("\n").trim());
    }
    for (const section of SECTIONS) {
      const body = bodies.get(section);
      if (body === undefined) findings.push(`${id} is missing "${section}"`);
      else if (body === "") findings.push(`${id} has an empty "${section}"`);
    }
  }
  return findings;
}

export function main(argv: string[]): void {
  const index = argv.indexOf("--output-path");
  const path = index >= 0 ? argv[index + 1] : undefined;
  if (!path) {
    process.stderr.write("product-squad-task-cards: --output-path is required\n");
    process.exit(1);
  }
  const findings = path.endsWith("product-squad-task-cards.md")
    ? checkCards(readFileSync(path, "utf-8"))
    : [];
  console.log(JSON.stringify({ pass: findings.length === 0, findings, findings_count: findings.length }));
}

if (import.meta.main) main(process.argv.slice(2));
