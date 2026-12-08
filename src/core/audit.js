// Local log of the last 100 operations. Writes are chained so parallel calls do not drop rows.
// Only the origin is kept, never full URLs or parameters.
const LIMIT = 100;
let queue = Promise.resolve();

export async function describeTarget(params) {
  try {
    const tabId = Number.isInteger(params?.tabId) ? params.tabId : undefined;
    const url = params?.url ?? (tabId == null ? null : (await chrome.tabs.get(tabId)).url);
    return { tabId, origin: url ? new URL(url).origin : undefined };
  } catch {
    return {};
  }
}

export function record(method, ok, target = {}) {
  queue = queue
    .then(async () => {
      const { audit = [] } = await chrome.storage.local.get("audit");
      const row = { time: Date.now(), method: String(method), ok, ...target };
      await chrome.storage.local.set({ audit: [row, ...audit].slice(0, LIMIT) });
    })
    .catch((error) => console.warn("Audit write failed", error));
  return queue;
}

export async function readAudit() {
  const { audit = [] } = await chrome.storage.local.get("audit");
  return audit;
}
