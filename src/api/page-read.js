// Reading pages, including frames and shadow DOM. Password values are never returned.
import { inAllFrames } from "../core/frames.js";
import { targetTab } from "../core/tabs.js";

export const pageRead = {
  "page.snapshot": {
    summary: "Outline of visible elements with refs for click/type; prefer this to page.read",
    params: { tabId: "int?", maxElements: "int?" },
    run: async ({ tabId, maxElements = 300 }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      const frames = await inAllFrames(tab.id, config, "snapshot", (id) => [id, maxElements]);
      const blocks = frames
        .filter((f) => f.frameId === 0 || f.value.lines.length)
        .map((f) => [`# frame ${f.frameId} ${f.value.url}`, ...f.value.lines].join("\n"));
      return { tabId: tab.id, title: frames[0]?.value.title, snapshot: blocks.join("\n") };
    },
  },
  "page.read": {
    summary: "Text, HTML, links and forms; other frames are listed with their text",
    params: { tabId: "int?", maxText: "int?", maxHtml: "int?" },
    run: async ({ tabId, maxText = 200000, maxHtml = 300000 }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      const [top, ...rest] = await inAllFrames(tab.id, config, "read", (id) =>
        id === 0 ? [maxText, maxHtml] : [maxText, 0],
      );
      const frames = rest.map((f) => ({ frameId: f.frameId, url: f.url, text: f.value.text }));
      return { ...top?.value, frames };
    },
  },
  "page.find": {
    summary: "Elements matching a CSS selector in any frame or shadow root",
    params: { tabId: "int?", selector: "string", limit: "int?" },
    run: async ({ tabId, selector, limit = 100 }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      const frames = await inAllFrames(tab.id, config, "find", (id) => [selector, limit, id]);
      return { matches: frames.flatMap((f) => f.value).slice(0, limit) };
    },
  },
};
