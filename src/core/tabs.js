// Tab lookup that always applies the origin policy.
import { isTabAllowed } from "./policy.js";
import { latestTaskTab } from "./tasks.js";

export async function checkTab(tabId, config) {
  const tab = await chrome.tabs.get(tabId);
  if (!isTabAllowed(tab, config)) throw Error(`Origin is not allowed for tab ${tabId}`);
  return tab;
}

// Without a window, prefer the newest agent tab over whatever the user is looking at.
export async function activeTab(config, windowId) {
  const agentTab = windowId == null ? await latestTaskTab() : null;
  if (agentTab !== null) return checkTab(agentTab, config);
  const query = windowId == null ? { lastFocusedWindow: true } : { windowId };
  const [tab] = await chrome.tabs.query({ ...query, active: true });
  if (!tab) throw Error("No active tab");
  return checkTab(tab.id, config);
}

export async function targetTab(params, config) {
  return params.tabId == null ? activeTab(config) : checkTab(params.tabId, config);
}

export const idList = (params) => {
  const ids = params.tabIds ?? (params.tabId == null ? [] : [params.tabId]);
  if (!ids.length) throw Error("tabId or tabIds is required");
  return ids;
};

export async function assertTabsAllowed(query, config) {
  const tabs = await chrome.tabs.query(query);
  if (tabs.some((tab) => !isTabAllowed(tab, config))) {
    throw Error("Target contains tabs outside the origin allowlist");
  }
}
