// File upload through DevTools. Does not reach file inputs in cross-origin frames.
import { inFrame } from "../core/frames.js";
import { locate, TARGET } from "../core/locate.js";
import { targetTab } from "../core/tabs.js";
import { once, send } from "../cdp/session.js";
import { pause } from "../core/timing.js";

const isAbsolute = (path) => typeof path === "string" && /^(\/|[a-z]:[\\/])/i.test(path);

async function setFiles(tabId, token, files) {
  await send(tabId, "DOM.getDocument", { depth: -1, pierce: true });
  const query = `[data-ab-upload="${token}"]`;
  const { searchId, resultCount } = await send(tabId, "DOM.performSearch", { query });
  if (!resultCount) throw Error("File input is not reachable (cross-origin frame?)");
  const range = { searchId, fromIndex: 0, toIndex: 1 };
  const { nodeIds } = await send(tabId, "DOM.getSearchResults", range);
  await send(tabId, "DOM.setFileInputFiles", { nodeId: nodeIds[0], files });
}

export const upload = {
  "page.upload": {
    summary: "Attach local files (absolute paths) to a file input",
    params: { tabId: "int?", ...TARGET, files: "array" },
    run: async (params, { config }) => {
      const { files } = params;
      if (!files.length || !files.every(isAbsolute)) throw Error("files must be absolute paths");
      const tab = await targetTab(params, config);
      const { frameId, target } = await locate(tab.id, params, config);
      await pause(config, 1200, 3200); // picking files
      const token = crypto.randomUUID();
      await inFrame(tab.id, frameId, "mark", target, token);
      try {
        await once(tab.id, () => setFiles(tab.id, token, files));
      } finally {
        await inFrame(tab.id, frameId, "unmark", target).catch(() => {});
      }
      return { uploaded: files.length };
    },
  },
};
