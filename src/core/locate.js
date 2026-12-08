// Turns { ref } or { selector, frameId } into a frame plus an in-page target.
import { inFrame, listFrames } from "./frames.js";

export const TARGET = { ref: "string?", selector: "string?", frameId: "int?" };

export async function locate(tabId, { ref, selector, frameId }, config) {
  const frames = await listFrames(tabId, config);
  const allowed = (id) => {
    if (!frames.some((f) => f.frameId === id)) throw Error(`Frame ${id} is missing or not allowed`);
    return id;
  };
  if (ref) {
    const match = /^@?(?:(\d+):)?([a-z]{2}\d+)$/.exec(ref);
    if (!match) throw Error(`Invalid ref: ${ref}`);
    return { frameId: allowed(Number(match[1] ?? 0)), target: { ref: match[2] } };
  }
  if (!selector) throw Error("ref or selector is required");
  const target = { selector };
  if (frameId != null) return { frameId: allowed(frameId), target };
  for (const frame of frames) {
    if (await inFrame(tabId, frame.frameId, "exists", target).catch(() => false)) {
      return { frameId: frame.frameId, target };
    }
  }
  throw Error(`Selector not found: ${selector}`);
}

async function offset(tabId, frameId) {
  if (frameId === 0) return { x: 0, y: 0 };
  const { parentFrameId } = await chrome.webNavigation.getFrame({ tabId, frameId });
  const token = crypto.randomUUID();
  await inFrame(tabId, parentFrameId, "awaitChild", token);
  await inFrame(tabId, frameId, "pingParent", token);
  const own = await inFrame(tabId, parentFrameId, "childOffset", token);
  const outer = await offset(tabId, parentFrameId);
  return { x: own.x + outer.x, y: own.y + outer.y };
}

// Element position in the top viewport, used for real input and element screenshots.
export async function position(tabId, params, config, force) {
  const { frameId, target } = await locate(tabId, params, config);
  const point = await inFrame(tabId, frameId, "point", target, force);
  const shift = await offset(tabId, frameId);
  return {
    x: point.x + shift.x,
    y: point.y + shift.y,
    box: { ...point.box, x: point.box.x + shift.x, y: point.box.y + shift.y },
  };
}
