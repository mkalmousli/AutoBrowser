// Single-tab lifecycle. The router has already checked tabId against the allowlist.
import { assertUrl, isTabAllowed } from "../core/policy.js";
import { idList } from "../core/tabs.js";
import { isAgentWindow, mustShow } from "../core/agent-window.js";
import { openTaskTab } from "../core/tasks.js";

export const tabs = {
  "tabs.list": {
    summary: "List tabs; query is a chrome.tabs.query filter",
    params: { query: "object?" },
    run: async ({ query = {} }, { config }) =>
      (await chrome.tabs.query(query)).filter((tab) => isTabAllowed(tab, config)),
  },
  "tabs.get": {
    summary: "Get one tab",
    params: { tabId: "int" },
    run: ({ tabId }) => chrome.tabs.get(tabId),
  },
  "tabs.create": {
    summary: "Open a background tab in a task's collapsed group",
    params: {
      url: "string?", active: "boolean?", pinned: "boolean?",
      openerTabId: "int?", windowId: "int?", index: "int?", task: "string?", color: "string?",
    },
    run: async (params, { config }) => {
      if (params.url && params.url !== "about:blank") assertUrl(params.url, config);
      const options = { ...params, url: params.url ?? "about:blank" };
      const { windowId, task, color } = options;
      if (windowId === undefined) return openTaskTab(options);
      if (task || color) throw Error("task and color cannot be combined with windowId");
      // In a user window the new tab stays in the background.
      const active = (await isAgentWindow(windowId)) && (options.active ?? true);
      return chrome.tabs.create({ ...options, active });
    },
  },
  "tabs.update": {
    summary: "Change a tab (url, active, pinned, muted...)",
    params: { tabId: "int", update: "object" },
    run: async ({ tabId, update }, { config }) => {
      if (update.url !== undefined) assertUrl(update.url, config);
      if (update.active || update.highlighted || update.selected) {
        await mustShow(await chrome.tabs.get(tabId));
      }
      return chrome.tabs.update(tabId, update);
    },
  },
  "tabs.reload": {
    summary: "Reload a tab",
    params: { tabId: "int", bypassCache: "boolean?" },
    run: ({ tabId, bypassCache = false }) => chrome.tabs.reload(tabId, { bypassCache }),
  },
  "tabs.activate": {
    summary: "Make a tab active (agent windows only)",
    params: { tabId: "int" },
    run: async ({ tabId }) => {
      await mustShow(await chrome.tabs.get(tabId));
      return chrome.tabs.get(tabId);
    },
  },
  "tabs.duplicate": {
    summary: "Open a tab's URL again in a task group",
    params: { tabId: "int", task: "string?" },
    run: async ({ tabId, task }) =>
      openTaskTab({ task, url: (await chrome.tabs.get(tabId)).url }),
  },
  "tabs.discard": {
    summary: "Unload a tab from memory",
    params: { tabId: "int" },
    run: ({ tabId }) => chrome.tabs.discard(tabId),
  },
  "tabs.close": {
    summary: "Close tabs",
    params: { tabId: "int?", tabIds: "int[]?" },
    run: async (params) => {
      const closed = idList(params);
      await chrome.tabs.remove(closed);
      return { closed };
    },
  },
};
