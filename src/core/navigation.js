// Starts a navigation and resolves when the top frame finishes.
const DONE = ["onCompleted", "onHistoryStateUpdated", "onReferenceFragmentUpdated"];

export function navigate(tabId, start, timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const listeners = [];
    const finish = (error) => {
      clearTimeout(timer);
      for (const [event, listener] of listeners) event.removeListener(listener);
      if (error) reject(error);
      else resolve();
    };
    const listen = (name, handle) => {
      const listener = (details) => {
        if (details.tabId === tabId && details.frameId === 0) handle(details);
      };
      chrome.webNavigation[name].addListener(listener);
      listeners.push([chrome.webNavigation[name], listener]);
    };
    for (const name of DONE) listen(name, () => finish());
    listen("onErrorOccurred", ({ error }) => {
      // An aborted load usually means a newer navigation replaced it.
      // The number is Firefox's code for an aborted load.
      if (!/ERR_ABORTED|2152398850/.test(error)) finish(Error(`Navigation failed: ${error}`));
    });
    const timer = setTimeout(() => finish(Error("Navigation timed out")), timeoutMs);
    Promise.resolve().then(start).catch(finish);
  });
}
