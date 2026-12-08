// DOM-event fallbacks that need no debugger. Requires dom.js.
(() => {
  const AB = globalThis.AB;

  AB.click = (target) => {
    const element = AB.get(target);
    const events = ["pointerover", "mouseover", "pointerdown", "mousedown", "pointerup", "mouseup"];
    for (const name of events) {
      const Kind = name.startsWith("pointer") ? PointerEvent : MouseEvent;
      element.dispatchEvent(new Kind(name, { bubbles: true, cancelable: true }));
    }
    element.click();
    return { clicked: true, tag: element.tagName };
  };

  AB.type = (target, text, clear, submit) => {
    const e = AB.get(target);
    e.focus();
    const key = text.length === 1 ? text : null;
    if (key) e.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    if (e.isContentEditable) {
      e.textContent = (clear ? "" : e.textContent) + text;
    } else if ("value" in e) {
      const next = (clear ? "" : e.value) + text;
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), "value")?.set;
      if (setter) setter.call(e, next);
      else e.value = next;
    } else {
      throw Error("Element is not editable");
    }
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
    if (key) e.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
    if (submit) e.form?.requestSubmit();
    return { typed: true };
  };

  AB.metrics = () => {
    const { scrollWidth: width, scrollHeight: height } = document.documentElement;
    return { x: window.scrollX, y: window.scrollY, width, height };
  };

  AB.scroll = (x, y) => {
    window.scrollBy(x, y);
    return { x: window.scrollX, y: window.scrollY };
  };
})();
