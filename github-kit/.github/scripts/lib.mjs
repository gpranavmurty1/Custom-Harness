// Shared helpers: squad config and a small GitHub REST client.
import { readFileSync } from "node:fs";

export function loadSquad(path = ".github/squad.json") {
  const squad = JSON.parse(readFileSync(path, "utf-8"));
  const names = [squad.productOwner, squad.designer, ...(squad.developers ?? [])];
  if (names.length !== 4 || names.some((name) => !name)) {
    throw new Error("Fill in all four GitHub usernames in .github/squad.json");
  }
  return squad;
}

export function github(token, repo) {
  async function call(method, path, body) {
    const response = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) {
      const error = new Error(`${method} ${path}: ${response.status} ${await response.text()}`);
      error.status = response.status;
      throw error;
    }
    return response.status === 204 ? null : response.json();
  }
  async function all(path) {
    const items = [];
    for (let page = 1; ; page++) {
      const batch = await call("GET", `${path}${path.includes("?") ? "&" : "?"}per_page=100&page=${page}`);
      items.push(...batch);
      if (batch.length < 100) return items;
    }
  }
  return { call, all };
}
