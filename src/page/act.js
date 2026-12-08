// Element actions and geometry. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  const changed = (e) => {
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
  };
  const contains = (outer, node) => {
    while (node && node !== outer) node = node.parentNode ?? node.host;
    return node === outer;
  };

  // Center of the element in this frame's viewport, refusing covered elements.
  AB.point = (target, force) => {
    const element = AB.get(target);
    const before = element.getBoundingClientRect();
    const inView = before.top >= 0 && before.left >= 0 &&
      before.bottom <= innerHeight && before.right <= innerWidth;
    if (!inView) {
      element.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    }
    const { x, y, width, height } = element.getBoundingClientRect();
    if (!width || !height) throw Error("Element is not visible");
    const center = { x: x + width / 2, y: y + height / 2 };
    let top = document.elementFromPoint(center.x, center.y);
    while (top && AB.shadow(top)) {
      const inner = AB.shadow(top).elementFromPoint(center.x, center.y);
      if (!inner || inner === top) break;
      top = inner;
    }
    const hit = top && (contains(element, top) || top.closest("label")?.control === element);
    if (!hit && !force) throw Error(`Element is covered by <${top?.tagName.toLowerCase()}>`);
    return { ...center, box: { x, y, width, height } };
  };

  // How far the page must scroll to bring an element comfortably into view (top frame only).
  AB.offscreen = (target) => {
    const { top, bottom } = AB.get(target).getBoundingClientRect();
    if (window !== window.top || (top >= 0 && bottom <= innerHeight)) return 0;
    return Math.round(top - innerHeight * (0.3 + Math.random() * 0.25));
  };

  // Focuses an editable element; with clear, selects everything so typing replaces it.
  AB.focus = (target, clear) => {
    const e = AB.get(target);
    if (!e.isContentEditable && !("value" in e)) throw Error("Element is not editable");
    e.focus();
    const range = e.isContentEditable ? document.createRange() : null;
    if (range) {
      range.selectNodeContents(e);
      if (!clear) range.collapse(false);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    } else if (clear) {
      e.select?.();
    } else {
      try {
        e.setSelectionRange(e.value.length, e.value.length);
      } catch {} // number, email and similar inputs have no selection range
    }
    return true;
  };

  AB.select = (target, value) => {
    const e = AB.get(target);
    e.value = value;
    if (e.value !== value) throw Error(`No such option: ${value}`);
    changed(e);
    return { selected: e.value };
  };

  AB.mark = (target, token) => {
    const e = AB.get(target);
    if (e.type !== "file") throw Error("Element is not a file input");
    e.setAttribute("data-ab-upload", token);
    return true;
  };
  AB.unmark = (target) => AB.get(target).removeAttribute("data-ab-upload");
})();
