// Event name -> [chrome event getter, function building the event detail].
const same = (value) => value;
const withTab = (tabId, info) => ({ tabId, ...info });
const windowId = (id) => ({ windowId: id });

export const EVENT_SOURCES = {
  "tabs.onCreated": [() => chrome.tabs.onCreated, (tab) => ({ tab, tabId: tab.id })],
  "tabs.onUpdated": [
    () => chrome.tabs.onUpdated,
    (tabId, change, tab) => ({ tabId, change, tab }),
  ],
  "tabs.onRemoved": [() => chrome.tabs.onRemoved, withTab],
  "tabs.onActivated": [() => chrome.tabs.onActivated, same],
  "tabs.onMoved": [() => chrome.tabs.onMoved, withTab],
  "tabs.onAttached": [() => chrome.tabs.onAttached, withTab],
  "tabs.onDetached": [() => chrome.tabs.onDetached, withTab],
  "groups.onCreated": [() => chrome.tabGroups.onCreated, same],
  "groups.onUpdated": [() => chrome.tabGroups.onUpdated, same],
  "groups.onRemoved": [() => chrome.tabGroups.onRemoved, same],
  "windows.onCreated": [() => chrome.windows.onCreated, (w) => windowId(w.id)],
  "windows.onRemoved": [() => chrome.windows.onRemoved, windowId],
  "windows.onFocusChanged": [() => chrome.windows.onFocusChanged, windowId],
  "navigation.onCommitted": [() => chrome.webNavigation.onCommitted, same],
  "downloads.onCreated": [() => chrome.downloads.onCreated, same],
  "downloads.onChanged": [
    () => chrome.downloads.onChanged,
    (delta) => ({ downloadId: delta.id, delta }),
  ],
};
