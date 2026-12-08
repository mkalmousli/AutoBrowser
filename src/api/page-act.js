// Clicking and typing. Real input when the tab is visible without disturbing the user,
// otherwise DOM events (also forced with synthetic: true).
import { mustShow } from "../core/agent-window.js";
import { approach, onElement, prepare } from "../core/act.js";
import { TARGET } from "../core/locate.js";
import { between, pause } from "../core/timing.js";
import { typeReal, typeSynthetic } from "../core/typing.js";
import { targetTab } from "../core/tabs.js";
import { attach } from "../cdp/session.js";
import * as input from "../cdp/input.js";

export const pageAct = {
  "page.click": {
    summary: "Click an element; returns { dialog } if it opened one",
    params: {
      tabId: "int?", ...TARGET, button: "string?", clickCount: "int?",
      force: "boolean?", synthetic: "boolean?",
    },
    run: async (p, { config }) => {
      const { id, real } = await prepare(p, config);
      if (!real) {
        await approach(id, { ...p, force: true }, config, { click: true }).catch(() => {});
        return { ...(await onElement(id, p, config, "click")), synthetic: true };
      }
      const spot = await approach(id, p, config, { real, click: true });
      const holdMs = config.humanize ? between(40, 110) : 0;
      return { clicked: true, dialog: await input.click(id, spot, { ...p, holdMs }) };
    },
  },
  "page.hover": {
    summary: "Move the mouse over an element",
    params: { tabId: "int?", ...TARGET },
    run: async (p, { config }) => {
      const tab = await targetTab(p, config);
      await mustShow(tab);
      await attach(tab.id);
      await approach(tab.id, p, config, { real: true });
      return { hovered: true };
    },
  },
  "page.type": {
    summary: "Type into a field; clear replaces its content, submit presses Enter",
    params: {
      tabId: "int?", ...TARGET, text: "string",
      clear: "boolean?", submit: "boolean?", synthetic: "boolean?",
    },
    run: async (p, { config }) => {
      const { id, real } = await prepare(p, config);
      await approach(id, { ...p, force: true }, config, { real, click: true }).catch(() => {});
      if (!real) {
        const slow = config.humanize && p.text !== "";
        await typeSynthetic(p.text, slow, (part, index) =>
          onElement(id, p, config, "type", part, p.clear && index === 0, false),
        );
        if (p.submit) await pause(config, 300, 900);
        if (p.submit) await onElement(id, p, config, "type", "", false, true);
        return { typed: true, synthetic: true };
      }
      await onElement(id, p, config, "focus", p.clear);
      let dialog = null;
      if (p.text) dialog = await typeReal(id, p.text, config.humanize);
      else if (p.clear) await input.press(id, "Backspace", between(40, 100));
      if (p.submit && !dialog) {
        await pause(config, 300, 900); // look over the text
        dialog = await input.press(id, "Enter");
      }
      return { typed: true, dialog };
    },
  },
  "page.key": {
    summary: 'Press a key or combination, e.g. "Enter" or "Control+a"',
    params: { tabId: "int?", key: "string" },
    run: async ({ tabId, key }, { config }) => {
      const tab = await targetTab({ tabId }, config);
      await mustShow(tab);
      await attach(tab.id);
      const holdMs = config.humanize ? between(50, 120) : 0;
      return { sent: key, dialog: await input.press(tab.id, key, holdMs) };
    },
  },
  "page.select": {
    summary: "Choose a value in a select element",
    params: { tabId: "int?", ...TARGET, value: "string" },
    run: async (p, { config }) => {
      const { id } = await prepare({ tabId: p.tabId, synthetic: true }, config);
      await approach(id, { ...p, force: true }, config, { click: true }).catch(() => {});
      await pause(config, 350, 1100); // choosing from the list
      return onElement(id, p, config, "select", p.value);
    },
  },
};
