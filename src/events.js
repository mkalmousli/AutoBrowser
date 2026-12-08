// Browser events, forwarded to subscribers only while enabled and only for allowed origins.
import { getConfig } from "./core/config.js";
import { isAllowed, isRestricted, isTabAllowed } from "./core/policy.js";
import { EVENT_SOURCES } from "./event-sources.js";
import { scrub } from "./core/secrets.js";

const subscribers = new Set();

export function subscribe(listener) {
  subscribers.add(listener);
  return () => subscribers.delete(listener);
}

async function visible(detail, config) {
  if (!isRestricted(config)) return true;
  try {
    if (detail.url) return isAllowed(detail.url, config);
    if (detail.tab) return isTabAllowed(detail.tab, config);
    if (detail.tabId != null) return isTabAllowed(await chrome.tabs.get(detail.tabId), config);
    if (detail.downloadId != null) {
      const [item] = await chrome.downloads.search({ id: detail.downloadId });
      return Boolean(item) && isAllowed(item.url, config);
    }
    // Tab groups carry user-written titles; windows carry only ids.
    return detail.title === undefined;
  } catch {
    return false;
  }
}

async function emit(name, detail) {
  if (!subscribers.size) return;
  const config = await getConfig();
  if (!config.enabled || !(await visible(detail, config))) return;
  const event = { name, detail: await scrub(detail), time: Date.now() };
  for (const listener of subscribers) {
    try {
      listener(event);
    } catch {
      subscribers.delete(listener);
    }
  }
}

export function startEvents() {
  for (const [name, [source, shape]] of Object.entries(EVENT_SOURCES)) {
    source().addListener((...args) => emit(name, shape(...args)));
  }
}
