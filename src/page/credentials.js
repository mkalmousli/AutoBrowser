// Fills a login form. Runs in the isolated world. Requires dom.js.
(() => {
  const AB = globalThis.AB;
  const NAMED = /user|email|login|identifier/i;

  const put = (input, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    input.focus();
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  };

  AB.credentials = (origin, username, password, submit) => {
    // The page may have changed while the user was deciding.
    if (location.origin !== origin) throw Error("Page changed before autofill");
    const inputs = [...AB.walk()].filter((e) => e.tagName === "INPUT" && AB.visible(e));
    const secret = inputs.find((e) => e.type === "password" && e.autocomplete !== "new-password");
    const texts = inputs.filter((e) => ["text", "email", "tel"].includes(e.type));
    const before = texts.filter(
      (e) => secret && e.compareDocumentPosition(secret) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
    const user =
      texts.find((e) => e.autocomplete.includes("username")) ??
      before.at(-1) ??
      texts.find((e) => e.type === "email" || NAMED.test(`${e.name} ${e.id}`));
    const filled = [];
    if (user && username) {
      put(user, username);
      filled.push("username");
    }
    if (secret && password) {
      put(secret, password);
      filled.push("password");
    }
    if (!filled.length) throw Error("No login fields found in the top frame");
    const form = (secret ?? user).form;
    if (submit && form) form.requestSubmit();
    return { filled, submitted: Boolean(submit && form) };
  };
})();
