// Page content and element lookup. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  const field = (e) => ({
    name: e.name,
    type: e.type,
    value: e.type === "password" ? "[redacted]" : e.value,
  });

  const shadowText = () =>
    [...AB.walk()]
      .flatMap((e) => [...(AB.shadow(e)?.children ?? [])])
      .map((child) => child.innerText)
      .filter(Boolean);

  AB.read = (maxText, maxHtml) => ({
    url: location.href,
    title: document.title,
    text: [document.body?.innerText ?? "", ...shadowText()].join("\n").slice(0, maxText),
    html: document.documentElement?.outerHTML?.slice(0, maxHtml) ?? "",
    links: [...document.links].slice(0, 500).map((a) => ({ text: a.innerText, url: a.href })),
    forms: [...document.forms].map((f) => ({
      action: f.getAttribute("action"),
      method: f.getAttribute("method"),
      fields: [...f.elements].map(field),
    })),
  });

  AB.find = (selector, limit, frameId) =>
    AB.queryAll(selector)
      .slice(0, limit)
      .map((e) => {
        const { x, y, width, height } = e.getBoundingClientRect();
        return {
          ref: AB.label(frameId, e),
          tag: e.tagName,
          text: e.innerText?.slice(0, 300),
          html: e.outerHTML.slice(0, 1000),
          rect: { x, y, width, height },
        };
      });

  AB.probe = (selector, text) => {
    const matches = selector ? AB.queryAll(selector) : [document.body].filter(Boolean);
    const hit = text ? matches.filter((e) => e.innerText?.includes(text)) : matches;
    return { attached: hit.length > 0, visible: hit.some(AB.visible) };
  };
})();
