// Injected into frames (isolated world). Defines globalThis.AB; safe to inject repeatedly.
globalThis.AB ??= {};
(() => {
  const AB = globalThis.AB;
  AB.refs ??= new Map();
  AB.ids ??= new WeakMap();
  const letter = () => String.fromCharCode(97 + Math.floor(Math.random() * 26));
  AB.token ??= letter() + letter();
  AB.label = (frameId, element) => `@${frameId ? `${frameId}:` : ""}${AB.ref(element)}`;

  AB.shadow = (element) =>
    element instanceof HTMLElement && !element.hasAttribute("data-abr")
      ? (chrome.dom?.openOrClosedShadowRoot(element) ?? element.openOrClosedShadowRoot)
      : null;

  // All elements, including those inside open and closed shadow roots.
  AB.walk = function* walk(root = document) {
    for (const element of root.querySelectorAll("*")) {
      yield element;
      const shadow = AB.shadow(element);
      if (shadow) yield* walk(shadow);
    }
  };

  AB.queryAll = (selector) => {
    const found = [...document.querySelectorAll(selector)];
    for (const element of AB.walk()) {
      const shadow = AB.shadow(element);
      if (shadow) found.push(...shadow.querySelectorAll(selector));
    }
    return found;
  };

  AB.ref = (element) => {
    if (!AB.ids.has(element)) {
      const id = `${AB.token}${AB.refs.size + 1}`;
      AB.ids.set(element, id);
      AB.refs.set(id, new WeakRef(element));
    }
    return AB.ids.get(element);
  };

  AB.get = ({ ref, selector }) => {
    if (ref) {
      const element = AB.refs.get(ref)?.deref();
      if (!element?.isConnected) throw Error("Stale ref; take a new page.snapshot");
      return element;
    }
    const [element] = AB.queryAll(selector);
    if (!element) throw Error(`Selector not found: ${selector}`);
    return element;
  };

  AB.visible = (element) => {
    const { width, height } = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return width > 0 && height > 0 && style.visibility !== "hidden";
  };

  AB.exists = (target) => AB.queryAll(target.selector).length > 0;
})();
