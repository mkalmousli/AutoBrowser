// Downloads. Under an allowlist only allowed items are visible or changeable.
import { assertUrl, isAllowed } from "../core/policy.js";

async function assertItem(id, config) {
  const [item] = await chrome.downloads.search({ id });
  if (!item) throw Error(`No such download: ${id}`);
  assertUrl(item.finalUrl || item.url, config);
}

const allowed = async (query, config) =>
  (await chrome.downloads.search(query)).filter((x) => isAllowed(x.finalUrl || x.url, config));

export const downloads = {
  "downloads.list": {
    summary: "Search downloads, newest first",
    params: { query: "array?", limit: "int?" },
    run: ({ query = [], limit = 100 }, { config }) =>
      allowed({ query, limit, orderBy: ["-startTime"] }, config),
  },
  "downloads.start": {
    summary: "Download a URL; returns { downloadId }",
    params: { url: "string", filename: "string?", conflictAction: "string?" },
    run: async ({ conflictAction = "uniquify", ...options }, { config }) => {
      assertUrl(options.url, config);
      // Never open a save dialog over the user's work.
      const request = { ...options, conflictAction, saveAs: false };
      return { downloadId: await chrome.downloads.download(request) };
    },
  },
  "downloads.cancel": {
    summary: "Cancel a download",
    params: { downloadId: "int" },
    run: async ({ downloadId }, { config }) => {
      await assertItem(downloadId, config);
      await chrome.downloads.cancel(downloadId);
      return { cancelled: downloadId };
    },
  },
  "downloads.erase": {
    summary: "Remove matching entries from the list (files are kept)",
    params: { query: "object" },
    run: async ({ query }, { config }) => {
      const erased = [];
      for (const { id } of await allowed(query, config)) {
        erased.push(...(await chrome.downloads.erase({ id })));
      }
      return { erased };
    },
  },
};
