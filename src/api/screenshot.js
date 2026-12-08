// Full-page and element screenshots through DevTools.
import { position, TARGET } from "../core/locate.js";
import { targetTab } from "../core/tabs.js";
import { once, send } from "../cdp/session.js";
import { mustShow } from "../core/agent-window.js";
import { capture } from "./capture.js";
import { canCaptureHidden } from "../core/browser.js";
import { inFrame } from "../core/frames.js";

// Chrome cannot render surfaces much taller than this.
const MAX_HEIGHT = 16000;

async function clipFor(tabId, params, config) {
  const { cssContentSize, cssVisualViewport } = await send(tabId, "Page.getLayoutMetrics");
  if (params.fullPage) {
    const height = Math.min(cssContentSize.height, MAX_HEIGHT);
    return { x: 0, y: 0, width: cssContentSize.width, height, scale: 1 };
  }
  const { box } = await position(tabId, params, config, true);
  // position() may have scrolled, so read the viewport offset again.
  const after = await send(tabId, "Page.getLayoutMetrics");
  const { pageX, pageY } = after.cssVisualViewport ?? cssVisualViewport;
  return { ...box, x: box.x + pageX, y: box.y + pageY, scale: 1 };
}

// Firefox: the rectangle is in page coordinates, and the tab may stay hidden.
async function captureRect(tabId, params, config) {
  const { format = "png", quality, fullPage } = params;
  const box = fullPage ? null : (await position(tabId, params, config, true)).box;
  const page = await inFrame(tabId, 0, "metrics");
  const rect = box
    ? { x: box.x + page.x, y: box.y + page.y, width: box.width, height: box.height }
    : { x: 0, y: 0, width: page.width, height: Math.min(page.height, MAX_HEIGHT) };
  return { dataUrl: await chrome.tabs.captureTab(tabId, { format, quality, rect }) };
}

export const screenshot = {
  "page.screenshot": {
    summary: "Screenshot the visible area, the full page, or one element",
    params: {
      tabId: "int?", ...TARGET, fullPage: "boolean?", format: "string?", quality: "int?",
    },
    run: async (params, context) => {
      const { tabId, format = "png", quality, fullPage, ref, selector } = params;
      if (!fullPage && !ref && !selector) {
        return capture["tabs.capture"].run({ tabId, format, quality }, context);
      }
      const tab = await targetTab({ tabId }, context.config);
      if (canCaptureHidden) return captureRect(tab.id, params, context.config);
      await mustShow(tab);
      return once(tab.id, async () => {
        const clip = await clipFor(tab.id, params, context.config);
        const options = { format, quality, clip, captureBeyondViewport: true };
        const { data } = await send(tab.id, "Page.captureScreenshot", options);
        return { dataUrl: `data:image/${format};base64,${data}` };
      });
    },
  },
};
