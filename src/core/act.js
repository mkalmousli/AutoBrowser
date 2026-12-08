// Shared steps for page actions: pick the tab, call into the element, move the pointer to it.
import { show } from "./agent-window.js";
import { hasDebugger } from "./browser.js";
import { inFrame } from "./frames.js";
import { spotIn } from "./motion.js";
import { scrollBy } from "./scroll.js";
import { pause } from "./timing.js";
import { locate, position } from "./locate.js";
import { moveTo } from "./pointer.js";
import { targetTab } from "./tabs.js";
import { attach } from "../cdp/session.js";

// Picks the tab and whether real input can be used without disturbing the user.
export async function prepare({ tabId, synthetic }, config) {
  const tab = await targetTab({ tabId }, config);
  const real = hasDebugger && !synthetic && (await show(tab));
  if (real) await attach(tab.id);
  return { id: tab.id, real };
}

export async function onElement(id, params, config, name, ...args) {
  const { frameId, target } = await locate(id, params, config);
  return inFrame(id, frameId, name, target, ...args);
}

// Scrolls toward an off-screen element instead of jumping to it.
async function bringIntoView(id, params, config, real) {
  const distance = await onElement(id, params, config, "offscreen").catch(() => 0);
  if (distance) await scrollBy(id, 0, distance, { real });
}

// Moves the pointer onto the element and returns the spot.
export async function approach(id, params, config, options) {
  const { humanize } = config;
  if (humanize) await bringIntoView(id, params, config, options.real);
  const point = await position(id, params, config, params.force);
  const spot = humanize ? spotIn(point.box) : point;
  const size = Math.min(point.box.width, point.box.height);
  await moveTo(id, spot, { ...options, humanize, size });
  await pause(config, 60, 220); // aim before acting
  return spot;
}
