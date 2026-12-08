// Navigation and waiting.
import { assertUrl } from "../core/policy.js";
import { inAllFrames } from "../core/frames.js";
import { navigate } from "../core/navigation.js";
import { checkTab, targetTab } from "../core/tabs.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const STATES = ["visible", "attached", "hidden"];

async function go(tabId, config, start, timeoutMs) {
  const tab = await targetTab({ tabId }, config);
  await navigate(tab.id, () => start(tab.id), timeoutMs);
  // A redirect may have left the allowlist.
  const { url, title } = await checkTab(tab.id, config);
  return { tabId: tab.id, url, title };
}

async function matches(tab, { selector, text, state = "visible" }, config) {
  if (!selector && !text) return tab.status === "complete";
  const frames = await inAllFrames(tab.id, config, "probe", () => [selector, text]);
  if (!frames.length) return false;
  if (state === "hidden") return frames.every((f) => !f.value.visible);
  return frames.some((f) => f.value[state]);
}

const history = (summary, move) => ({
  summary,
  params: { tabId: "int?", timeoutMs: "int?" },
  run: ({ tabId, timeoutMs }, { config }) => go(tabId, config, move, timeoutMs),
});

export const navigation = {
  "page.goto": {
    summary: "Open a URL in a tab and wait until it loads",
    params: { tabId: "int?", url: "string", timeoutMs: "int?" },
    run: ({ tabId, url, timeoutMs }, { config }) => {
      assertUrl(url, config);
      return go(tabId, config, (id) => chrome.tabs.update(id, { url }), timeoutMs);
    },
  },
  "page.back": history("Go back and wait", (id) => chrome.tabs.goBack(id)),
  "page.forward": history("Go forward and wait", (id) => chrome.tabs.goForward(id)),
  "page.wait": {
    summary: "Wait for a selector or text (state: visible, attached, hidden), else for load",
    params: {
      tabId: "int?", selector: "string?", text: "string?", state: "string?", timeoutMs: "int?",
    },
    run: async (params, { config }) => {
      if (params.state && !STATES.includes(params.state)) throw Error(`Bad state: ${params.state}`);
      const { id } = await targetTab(params, config);
      const started = Date.now();
      const limit = Math.min(params.timeoutMs ?? 30000, 110000);
      let lastError = "";
      while (Date.now() - started < limit) {
        const tab = await checkTab(id, config);
        try {
          if (await matches(tab, params, config)) return { waitedMs: Date.now() - started };
        } catch (error) {
          lastError = ` (${error.message})`; // frames disappear while a page loads
        }
        await sleep(200);
      }
      throw Error(`Timed out waiting${lastError}`);
    },
  },
};
