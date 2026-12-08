// Compact outline of what can be seen and used, with a ref per element. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  const INTERESTING =
    "a[href],button,input,select,textarea,summary,[role],[onclick],[contenteditable]," +
    "[tabindex],h1,h2,h3,h4,h5,h6,img[alt],label";
  const TAG_ROLES = {
    A: "link", BUTTON: "button", SELECT: "combobox", TEXTAREA: "textbox", IMG: "image",
    SUMMARY: "button", LABEL: "label",
  };
  const INPUT_ROLES = {
    checkbox: "checkbox", radio: "radio", submit: "button", button: "button",
    file: "file", range: "slider",
  };

  const role = (e) =>
    e.getAttribute("role") ??
    (e.tagName === "INPUT" ? (INPUT_ROLES[e.type] ?? "textbox") : TAG_ROLES[e.tagName]) ??
    (/^H[1-6]$/.test(e.tagName) ? "heading" : e.tagName.toLowerCase());

  const name = (e) => {
    const labelled = e.getAttribute("aria-labelledby");
    const byId = labelled && e.getRootNode().getElementById?.(labelled)?.innerText;
    const buttonValue = e.tagName === "INPUT" && role(e) === "button" ? e.value : "";
    const raw =
      e.getAttribute("aria-label") || byId || e.labels?.[0]?.innerText || e.alt ||
      buttonValue || e.innerText || e.placeholder || e.title || e.name || "";
    return String(raw).replace(/\s+/g, " ").trim().slice(0, 60);
  };

  const state = (e) => {
    const flags = [];
    if (e.checked) flags.push("checked");
    if (e.disabled) flags.push("disabled");
    const editable = ["textbox", "combobox", "slider"].includes(role(e));
    if (editable && e.value) {
      flags.push(`value=${JSON.stringify(e.type === "password" ? "[redacted]" : e.value)}`);
    }
    return flags.length ? ` (${flags.join(", ").slice(0, 120)})` : "";
  };

  AB.snapshot = (frameId, max) => {
    const lines = [];
    for (const e of AB.walk()) {
      if (!e.matches(INTERESTING) || !AB.visible(e)) continue;
      if (lines.length >= max) {
        lines.push("(more elements omitted)");
        break;
      }
      lines.push(`${AB.label(frameId, e)} ${role(e)} ${JSON.stringify(name(e))}${state(e)}`);
    }
    return { url: location.href, title: document.title, lines };
  };
})();
