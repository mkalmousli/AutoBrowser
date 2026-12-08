// Differences between Chromium and Firefox.
export const hasDebugger = Boolean(globalThis.chrome?.debugger);
export const isFirefox = Boolean(globalThis.chrome?.runtime?.getBrowserInfo);
// Firefox can screenshot any tab, including hidden ones.
export const canCaptureHidden = Boolean(globalThis.chrome?.tabs?.captureTab);
// Firefox rejects focused: false, so focus is handed back after the window opens instead.
export const unfocused = isFirefox ? {} : { focused: false };

export function requireDebugger() {
  if (!hasDebugger) throw Error("Not available in Firefox: it needs Chromium's debugger API");
}
