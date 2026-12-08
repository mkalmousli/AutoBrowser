// Runs page library functions in frames, applying the origin policy per frame.
import { isAllowed } from "./policy.js";

const FILES = [
  "dom", "snapshot", "read", "act", "synthetic", "frames", "credentials", "overlay", "cursor",
];
const LIBRARY = FILES.map((name) => `src/page/${name}.js`);

export async function listFrames(tabId, config) {
  const all = (await chrome.webNavigation.getAllFrames({ tabId })) ?? [];
  const byId = new Map(all.map((frame) => [frame.frameId, frame]));
  // about: and data-less child frames take their parent's permission.
  const allowed = (frame) =>
    frame.url.startsWith("about:") && byId.has(frame.parentFrameId)
      ? allowed(byId.get(frame.parentFrameId))
      : isAllowed(frame.url, config);
  return all.filter(allowed).sort((a, b) => a.frameId - b.frameId);
}

// Errors thrown inside the page would be lost, so they are returned and rethrown here.
export async function inFrame(tabId, frameId, name, ...args) {
  const target = { tabId, frameIds: [frameId] };
  await chrome.scripting.executeScript({ target, files: LIBRARY });
  const [frame] = await chrome.scripting.executeScript({
    target,
    args: [name, args.map((value) => value ?? null)],
    func: async (method, input) => {
      try {
        return { value: await globalThis.AB[method](...input) };
      } catch (error) {
        return { pageError: error.message };
      }
    },
  });
  if (frame?.result?.pageError) throw Error(frame.result.pageError);
  return frame?.result?.value;
}

// Runs in every allowed frame, skipping frames that cannot be scripted.
export async function inAllFrames(tabId, config, name, args = () => []) {
  const results = [];
  for (const { frameId, url } of await listFrames(tabId, config)) {
    try {
      results.push({ frameId, url, value: await inFrame(tabId, frameId, name, ...args(frameId)) });
    } catch (error) {
      if (frameId === 0) throw error;
    }
  }
  return results;
}
