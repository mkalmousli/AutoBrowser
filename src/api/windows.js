// Browser windows.
import { assertUrl, isTabAllowed } from "../core/policy.js";
import { assertTabsAllowed } from "../core/tabs.js";
import { openWindow } from "../core/agent-window.js";
import { isFirefox } from "../core/browser.js";

export const windows = {
  "windows.list": {
    summary: "List windows, optionally with their tabs",
    params: { populate: "boolean?" },
    run: async ({ populate = false }, { config }) => {
      const windowTypes = ["normal", "popup", ...(isFirefox ? [] : ["app"])];
      const all = await chrome.windows.getAll({ populate, windowTypes });
      if (!populate) return all;
      return all.map((w) => ({ ...w, tabs: w.tabs.filter((t) => isTabAllowed(t, config)) }));
    },
  },
  "windows.create": {
    summary: "Open an unfocused agent window",
    params: {
      url: "string?", tabId: "int?", incognito: "boolean?",
      state: "string?", type: "string?", width: "int?", height: "int?",
      left: "int?", top: "int?",
    },
    run: (params, { config }) => {
      if (params.url !== undefined) assertUrl(params.url, config);
      return openWindow(params);
    },
  },
  "windows.update": {
    summary: "Resize or move a window (focusing is not allowed)",
    params: { windowId: "int", update: "object" },
    run: ({ windowId, update }) => {
      if (update.focused) throw Error("Agents cannot take focus");
      return chrome.windows.update(windowId, update);
    },
  },
  "windows.close": {
    summary: "Close a window and its tabs",
    params: { windowId: "int" },
    run: async ({ windowId }, { config }) => {
      await assertTabsAllowed({ windowId }, config);
      await chrome.windows.remove(windowId);
      return { closed: windowId };
    },
  },
};
