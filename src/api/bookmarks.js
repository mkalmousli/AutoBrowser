// Bookmarks. Existing and new URLs must both be allowed.
import { assertUrl, isAllowed, isRestricted } from "../core/policy.js";

async function assertExisting(id, config) {
  const [node] = await chrome.bookmarks.get(id);
  if (node.url) assertUrl(node.url, config);
  else if (isRestricted(config)) throw Error("Folders cannot be changed under an allowlist");
}

export const bookmarks = {
  "bookmarks.search": {
    summary: "Search bookmarks",
    params: { query: "string?" },
    run: async ({ query = "" }, { config }) => {
      const rows = await chrome.bookmarks.search(query);
      return rows.filter((row) => !row.url || isAllowed(row.url, config));
    },
  },
  "bookmarks.create": {
    summary: "Create a bookmark, or a folder when url is omitted",
    params: { parentId: "string?", title: "string?", url: "string?" },
    run: (params, { config }) => {
      if (params.url !== undefined) assertUrl(params.url, config);
      return chrome.bookmarks.create(params);
    },
  },
  "bookmarks.update": {
    summary: "Change a bookmark's title or url",
    params: { id: "string", changes: "object" },
    run: async ({ id, changes }, { config }) => {
      await assertExisting(id, config);
      if (changes.url !== undefined) assertUrl(changes.url, config);
      return chrome.bookmarks.update(id, changes);
    },
  },
  "bookmarks.remove": {
    summary: "Remove a bookmark or empty folder",
    params: { id: "string" },
    run: async ({ id }, { config }) => {
      await assertExisting(id, config);
      await chrome.bookmarks.remove(id);
      return { removed: id };
    },
  },
};
