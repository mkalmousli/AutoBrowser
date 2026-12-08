// Groups an already open, ungrouped tab while an agent controls it, then puts it back.
export const BORROWED_TITLE = "● Agent controlling";
const borrowed = new Map(); // tabId -> { groupId, index }
const pending = new Map();

async function group(tabId) {
  const tab = await chrome.tabs.get(tabId);
  // Pinned tabs would be unpinned, and the user's own groups are left alone.
  if (tab.pinned || tab.groupId >= 0) return;
  const createProperties = { windowId: tab.windowId };
  const groupId = await chrome.tabs.group({ tabIds: [tabId], createProperties });
  await chrome.tabGroups.update(groupId, { title: BORROWED_TITLE, color: "purple" });
  borrowed.set(tabId, { groupId, index: tab.index });
}

export function borrow(tabId) {
  if (!pending.has(tabId)) {
    const work = group(tabId)
      .catch(() => {}) // popup windows cannot hold groups
      .finally(() => pending.delete(tabId));
    pending.set(tabId, work);
  }
  return pending.get(tabId);
}

export async function giveBack(tabId) {
  const entry = borrowed.get(tabId);
  if (!entry) return;
  borrowed.delete(tabId);
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (tab?.groupId !== entry.groupId) return; // the user moved it
  await chrome.tabs.ungroup([tabId]);
  await chrome.tabs.move(tabId, { index: entry.index });
}
