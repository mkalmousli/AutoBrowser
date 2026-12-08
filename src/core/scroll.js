// Scrolls like a wheel or trackpad: a few notches, a glance, a few more, sometimes too far.
import { inFrame } from "./frames.js";
import { pointerAt } from "./pointer.js";
import { between, chance, human, sleep } from "./timing.js";
import { send } from "../cdp/session.js";

// Splits a distance into uneven notches, slower at the start and end.
export function notches(distance) {
  const sizes = [];
  let left = Math.abs(distance);
  while (left > 0) {
    const size = Math.min(left, between(60, 140));
    sizes.push(size * Math.sign(distance));
    left -= size;
  }
  return sizes;
}

async function step(tabId, x, y, real) {
  if (!real) return inFrame(tabId, 0, "scroll", x, y);
  const wheel = { type: "mouseWheel", ...pointerAt(tabId), deltaX: x, deltaY: y };
  return send(tabId, "Input.dispatchMouseEvent", wheel);
}

async function run(tabId, x, y, real) {
  const xs = notches(x);
  const ys = notches(y);
  const count = Math.max(xs.length, ys.length);
  let burst = between(3, 8);
  for (let index = 0; index < count; index++) {
    await step(tabId, xs[index] ?? 0, ys[index] ?? 0, real);
    const edge = index < 2 || index > count - 3;
    await sleep(edge ? between(55, 120) : between(18, 60));
    if (--burst <= 0 && index < count - 2) {
      await sleep(human(150, 650)); // reading
      burst = between(3, 8);
    }
  }
}

export async function scrollBy(tabId, x, y, { real = false, humanize = true } = {}) {
  if (!humanize) return inFrame(tabId, 0, "scroll", x, y);
  const overshoot = Math.abs(y) > 300 && chance(0.25) ? between(40, 110) * Math.sign(y) : 0;
  await run(tabId, x, y + overshoot, real);
  if (overshoot) {
    await sleep(human(180, 450));
    await run(tabId, 0, -overshoot, real);
  }
  await sleep(between(120, 260));
  return inFrame(tabId, 0, "scroll", 0, 0);
}
