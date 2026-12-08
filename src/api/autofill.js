// Bitwarden autofill. Passwords go host -> extension -> page and are never returned.
import { inFrame } from "../core/frames.js";
import { prompt } from "../core/prompt.js";
import { assertUnscripted, markFilled } from "../core/secrets.js";
import { checkTab, targetTab } from "../core/tabs.js";
import { vault } from "../core/vault-link.js";
import { pause } from "../core/timing.js";

const LOCAL = ["localhost", "127.0.0.1", "[::1]"];

async function unlock(origin) {
  if ((await vault("status")).unlocked) return;
  const { ok, secret } = await prompt({
    title: "Unlock Bitwarden",
    details: `An agent asked to sign in on ${origin}`,
    secretLabel: "Master password",
  });
  if (!ok) throw Error("The user did not unlock Bitwarden");
  await vault("unlock", { password: secret });
}

// No approval step: the login is picked from --user, or must be the only match.
function choose(origin, items, user) {
  const matching = user ? items.filter((item) => item.username.includes(user)) : items;
  const exact = matching.filter((item) => item.username === user);
  const found = exact.length === 1 ? exact : matching;
  if (found.length === 1) return found[0].id;
  const names = items.map((item) => item.username || item.name).join(", ");
  throw Error(`${found.length} logins match on ${origin}; pass --user. Saved: ${names}`);
}

export const autofill = {
  "page.autofill": {
    summary: "Fill a Bitwarden login into the tab; you never see the password",
    params: { tabId: "int?", user: "string?", submit: "boolean?" },
    run: async ({ tabId, user, submit }, { config }) => {
      if (!config.allowAutofill) throw Error("Autofill is off; the user can allow it in Settings");
      const tab = await targetTab({ tabId }, config);
      // The address comes from the browser, never from the caller.
      const url = new URL(tab.url);
      if (url.protocol !== "https:" && !LOCAL.includes(url.hostname)) {
        throw Error("Autofill needs https");
      }
      await assertUnscripted(tab.id);
      await unlock(url.origin);
      const items = await vault("search", { url: url.origin });
      if (!items.length) throw Error(`No Bitwarden login for ${url.origin}`);
      const id = choose(url.origin, items, user);
      await checkTab(tab.id, config);
      await assertUnscripted(tab.id);
      const login = await vault("get", { id, url: url.origin });
      await markFilled(tab.id, login.password);
      const { username, password } = login;
      await pause(config, 400, 1200);
      const fill = (user, secret, send) =>
        inFrame(tab.id, 0, "credentials", url.origin, user, secret, send);
      const result = await fill(username, password, false);
      if (!submit) return { ...result, origin: url.origin };
      await pause(config, 500, 1400);
      const sent = await fill(username, password, true);
      return { ...result, submitted: sent.submitted, origin: url.origin };
    },
  },
};
