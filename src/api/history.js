// History and recently closed sessions.
import { assertUrl, isAllowed, isTabAllowed } from "../core/policy.js";

const sessionAllowed = (session, config) =>
  session.tab
    ? isTabAllowed(session.tab, config)
    : (session.window?.tabs ?? []).every((tab) => isTabAllowed(tab, config));

export const history = {
  "history.search": {
    summary: "Search history",
    params: { text: "string?", startTime: "number?", maxResults: "int?" },
    run: async ({ text = "", startTime, maxResults = 100 }, { config }) => {
      const rows = await chrome.history.search({ text, startTime, maxResults });
      return rows.filter((row) => isAllowed(row.url, config));
    },
  },
  "history.delete": {
    summary: "Delete one URL from history",
    params: { url: "string" },
    run: async ({ url }, { config }) => {
      assertUrl(url, config);
      await chrome.history.deleteUrl({ url });
      return { deleted: url };
    },
  },
  "sessions.recent": {
    summary: "Recently closed tabs and windows",
    params: { maxResults: "int?" },
    run: async ({ maxResults = 25 }, { config }) => {
      const sessions = await chrome.sessions.getRecentlyClosed({ maxResults });
      return sessions.filter((session) => sessionAllowed(session, config));
    },
  },
};
