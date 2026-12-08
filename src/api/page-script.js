// Scrolling and arbitrary JavaScript.
import { targetTab } from "../core/tabs.js";
import { scrollBy } from "../core/scroll.js";
import { show } from "../core/agent-window.js";
import { hasDebugger } from "../core/browser.js";
import { attach } from "../cdp/session.js";

const MAX_EXPRESSION = 10000;

async function evaluate(source) {
  try {
    return { value: await (0, eval)(source) };
  } catch (error) {
    return { pageError: String(error?.message ?? error) };
  }
}

export const pageScript = {
  "page.scroll": {
    summary: "Scroll by x/y pixels",
    params: { tabId: "int?", x: "number?", y: "number?" },
    run: async ({ tabId, x = 0, y = 0 }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      const { humanize } = config;
      // Wheel events when the tab is visible; plain scrolling otherwise.
      const real = hasDebugger && humanize && (await show(tab));
      if (real) await attach(tab.id);
      return scrollBy(tab.id, x, y, { real, humanize });
    },
  },
  "page.evaluate": {
    summary: "Run JavaScript in the page's main world; returns { value }",
    params: { tabId: "int?", expression: "string" },
    run: async ({ tabId, expression }, { config }) => {
      if (expression.length > MAX_EXPRESSION) {
        throw Error(`Expression must be up to ${MAX_EXPRESSION} characters`);
      }
      const tab = await targetTab({ tabId }, config);
      const [frame] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        world: "MAIN",
        func: evaluate,
        args: [expression],
      });
      if (frame?.result?.pageError) throw Error(frame.result.pageError);
      return frame?.result;
    },
  },
};
