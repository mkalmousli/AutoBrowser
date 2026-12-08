// Moves the visible cursor to a point, sending real mouse moves when the tab allows it.
import { inFrame } from "./frames.js";
import { mousePath } from "./motion.js";
import { between, sleep } from "./timing.js";
import { hover } from "../cdp/input.js";

const last = new Map(); // tabId -> { x, y }

export const pointerAt = (tabId) =>
  last.get(tabId) ?? { x: between(200, 600), y: between(150, 400) };

export async function moveTo(tabId, point, { real, click, humanize, size }) {
  const from = pointerAt(tabId);
  const path = humanize ? mousePath(from, point, size) : [{ ...point, ms: 0 }];
  last.set(tabId, { x: point.x, y: point.y });
  await inFrame(tabId, 0, "moveCursor", [from, ...path], click).catch(() => {});
  for (const step of path) {
    if (real) await hover(tabId, step);
    if (step.ms) await sleep(step.ms);
  }
}
