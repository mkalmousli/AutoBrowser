// Screenshots. Chrome captures only a window's visible tab; user windows are never switched.
import { isTabAllowed } from "../core/policy.js";
import { isAgentWindow, mustShow } from "../core/agent-window.js";
import { activeTab, checkTab } from "../core/tabs.js";
import { canCaptureHidden } from "../core/browser.js";

// Chrome allows two captureVisibleTab calls per second.
const MIN_DELAY_MS = 600;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const FORMAT = { format: "string?", quality: "int?" };

// Firefox shoots the tab itself; Chromium can only shoot what its window shows.
async function shoot(windowId, { format = "png", quality }, config, tabId) {
  if (canCaptureHidden) {
    const id = tabId ?? (await activeTab(config, windowId)).id;
    return chrome.tabs.captureTab(id, { format, quality });
  }
  await activeTab(config, windowId);
  return chrome.tabs.captureVisibleTab(windowId, { format, quality });
}

const single = {
  params: { tabId: "int?", windowId: "int?", ...FORMAT },
  run: async (params, { config }) => {
    let { windowId } = params;
    if (params.tabId != null) {
      const tab = await checkTab(params.tabId, config);
      windowId = tab.windowId;
      if (!canCaptureHidden) await mustShow(tab);
    }
    windowId ??= (await chrome.windows.getLastFocused()).id;
    return { dataUrl: await shoot(windowId, params, config, params.tabId) };
  },
};

export const capture = {
  "tabs.capture": { summary: "Screenshot a tab or a window's visible tab", ...single },
  "tabs.captureAll": {
    summary: "Screenshot many tabs; hidden tabs in user windows are reported, not switched",
    params: { tabIds: "int[]?", query: "object?", delayMs: "int?", ...FORMAT },
    run: async (params, { config }) => {
      const candidates = params.tabIds
        ? await Promise.all(params.tabIds.map((id) => chrome.tabs.get(id)))
        : await chrome.tabs.query(params.query ?? {});
      const previous = await chrome.tabs.query({ active: true });
      const delay = Math.max(params.delayMs ?? 0, MIN_DELAY_MS);
      const shots = [];
      for (const tab of candidates.filter((t) => isTabAllowed(t, config))) {
        const { id, url, windowId } = tab;
        try {
          if (!canCaptureHidden) await mustShow(await chrome.tabs.get(id));
          await sleep(delay + (config.humanize ? Math.random() * 600 : 0));
          shots.push({ tabId: id, url, dataUrl: await shoot(windowId, params, config, id) });
        } catch (error) {
          shots.push({ tabId: id, url, error: error.message });
        }
      }
      // Only agent windows were switched, so only they need restoring.
      for (const tab of previous) {
        if (await isAgentWindow(tab.windowId)) {
          await chrome.tabs.update(tab.id, { active: true }).catch(() => {});
        }
      }
      return shots;
    },
  },
};
