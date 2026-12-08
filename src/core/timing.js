// How long a person takes: bell-shaped delays with the odd longer one, reading time after a
// page loads, and a minimum gap between actions on each site.
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(ms, 0)));

export function between(low, high) {
  const bell = (Math.random() + Math.random() + Math.random()) / 3;
  return low + (high - low) * bell;
}

export const chance = (probability) => Math.random() < probability;

// Occasionally a person hesitates much longer than usual.
export const human = (low, high) => between(low, high) * (chance(0.06) ? between(1.8, 3) : 1);

export const pause = (config, low, high) =>
  config.humanize ? sleep(human(low, high)) : Promise.resolve();

export function keyDelay(character, previous) {
  if (/[.!?\n]/.test(previous)) return human(250, 600);
  if (/[,;:]/.test(previous)) return human(150, 350);
  if (previous === " ") return human(80, 230);
  if (character === previous) return between(60, 110);
  if (/[^a-z ]/.test(character)) return human(110, 260); // shift, digits, symbols
  return human(45, 150);
}

const LOADS = /^(page\.(goto|back|forward)|tabs\.(create|reload|duplicate))$/;
const ACTIONS = /^page\.(click|type|key|select|hover|scroll|upload|autofill)$/;
const nextAllowed = new Map(); // origin -> time
const readyAt = new Map(); // tabId -> time the page has been "read"

async function originOf({ url, tabId }) {
  try {
    return new URL(url ?? (await chrome.tabs.get(tabId)).url).origin;
  } catch {
    return "unknown";
  }
}

// Waits until a person would plausibly act again, and reserves the next slot for the site.
export async function pace(method, input, config) {
  const loads = LOADS.test(method);
  if (!config.humanize || (!loads && !ACTIONS.test(method))) return;
  const origin = await originOf(input);
  const reading = loads ? 0 : (readyAt.get(input.tabId) ?? 0);
  const start = Math.max(Date.now(), nextAllowed.get(origin) ?? 0, reading);
  nextAllowed.set(origin, start + (loads ? human(1500, 3500) : human(400, 1100)));
  await sleep(start - Date.now() + human(120, 450)); // plus reaction time
}

export function startTiming() {
  chrome.webNavigation.onCompleted.addListener(({ tabId, frameId }) => {
    if (frameId === 0) readyAt.set(tabId, Date.now() + human(900, 2600));
  });
  chrome.tabs.onRemoved.addListener((tabId) => readyAt.delete(tabId));
}
