// A small read-only GitHub client.
export function github(token, repo) {
  async function send(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!response.ok) {
      const error = new Error(`${url}: ${response.status} ${await response.text()}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  // Reads every page. `pick` takes the list out of each response.
  async function all(path, pick = (body) => body) {
    const items = [];
    for (let page = 1; ; page++) {
      const join = path.includes("?") ? "&" : "?";
      const batch = pick(await send(`https://api.github.com/repos/${repo}${path}${join}per_page=100&page=${page}`)) ?? [];
      items.push(...batch);
      if (batch.length < 100) return items;
    }
  }

  async function graphql(query, variables) {
    const { data, errors } = await send("https://api.github.com/graphql", {
      method: "POST",
      body: JSON.stringify({ query, variables }),
    });
    if (errors?.length) throw new Error(errors.map((e) => e.message).join("; "));
    return data;
  }

  return { get: (path) => send(`https://api.github.com/repos/${repo}${path}`), all, graphql };
}
