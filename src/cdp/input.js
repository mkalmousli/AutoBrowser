// Trusted mouse and keyboard input through DevTools.
import { send } from "./session.js";
import { unlessDialog } from "./recorder.js";

const MODIFIERS = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
// name: [virtual key code, text]
const KEYS = {
  Enter: [13, "\r"], Tab: [9], Escape: [27], Backspace: [8], Delete: [46], Space: [32, " "],
  ArrowLeft: [37], ArrowUp: [38], ArrowRight: [39], ArrowDown: [40],
  Home: [36], End: [35], PageUp: [33], PageDown: [34],
};

export function click(tabId, { x, y }, { button = "left", clickCount = 1, holdMs = 0 } = {}) {
  const mouse = (type, extra) => send(tabId, "Input.dispatchMouseEvent", { type, x, y, ...extra });
  const work = async () => {
    await mouse("mouseMoved");
    for (let count = 1; count <= clickCount; count++) {
      if (count > 1 && holdMs) await new Promise((r) => setTimeout(r, 60 + Math.random() * 90));
      await mouse("mousePressed", { button, clickCount: count });
      await new Promise((resolve) => setTimeout(resolve, holdMs));
      await mouse("mouseReleased", { button, clickCount: count });
    }
  };
  return unlessDialog(tabId, work());
}

export const hover = (tabId, { x, y }) =>
  send(tabId, "Input.dispatchMouseEvent", { type: "mouseMoved", x, y });

// Accepts "Enter", "a" or combinations such as "Control+Shift+K".
export function press(tabId, combination, holdMs = 0) {
  const parts = combination === "+" ? ["+"] : combination.split("+");
  const name = parts.pop();
  const modifiers = parts.reduce((bits, part) => {
    if (!MODIFIERS[part]) throw Error(`Unknown modifier: ${part}`);
    return bits | MODIFIERS[part];
  }, 0);
  const known = KEYS[name];
  if (!known && name.length !== 1) throw Error(`Unknown key: ${name}`);
  const code = known ? known[0] : /[a-z0-9]/i.test(name) ? name.toUpperCase().charCodeAt(0) : 0;
  const typed = modifiers & ~MODIFIERS.Shift ? undefined : known ? known[1] : name;
  const key = name === "Space" ? " " : name;
  const event = { key, modifiers, windowsVirtualKeyCode: code };
  const work = async () => {
    const down = typed ? { type: "keyDown", text: typed } : { type: "rawKeyDown" };
    await send(tabId, "Input.dispatchKeyEvent", { ...event, ...down });
    if (holdMs) await new Promise((resolve) => setTimeout(resolve, holdMs));
    await send(tabId, "Input.dispatchKeyEvent", { ...event, type: "keyUp" });
  };
  return unlessDialog(tabId, work());
}

export const insertText = (tabId, text) =>
  unlessDialog(tabId, send(tabId, "Input.insertText", { text }));
