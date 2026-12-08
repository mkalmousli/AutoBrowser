// Bitwarden CLI access. Only the extension can reach this (over stdin), never socket clients.
// The session key stays in this process's memory; secrets are never logged or written.
import { execFile } from "node:child_process";
import { delimiter, dirname } from "node:path";

const IDLE_LOCK_MS = 15 * 60000;
let session = null;
let timer = null;

function bw(args, extraEnv = {}) {
  // An npm-installed bw needs node on PATH, which browsers do not provide.
  const PATH = `${dirname(process.execPath)}${delimiter}${process.env.PATH ?? ""}`;
  const env = { ...process.env, PATH, ...(session ? { BW_SESSION: session } : {}), ...extraEnv };
  const options = { env, timeout: 30000, maxBuffer: 16 * 1024 * 1024 };
  return new Promise((resolve, reject) => {
    const binary = process.env.AUTOBROWSER_BW || "bw";
    execFile(binary, [...args, "--nointeraction"], options, (error, stdout, stderr) => {
      if (!error) return resolve(stdout.trim());
      if (error.code === "ENOENT") return reject(Error("Bitwarden CLI (bw) not found"));
      reject(Error(`bw ${args[0]}: ${stderr.trim().split("\n")[0] || "failed"}`));
    });
  });
}

function keepAlive() {
  clearTimeout(timer);
  timer = setTimeout(() => (session = null), IDLE_LOCK_MS);
  timer.unref();
}

const hostOf = (uri) => {
  try {
    return new URL(uri.includes("://") ? uri : `https://${uri}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
};

// Stricter than Bitwarden's default: the saved host, or a subdomain of it.
function matches(item, url) {
  const host = hostOf(url);
  return (item.login?.uris ?? []).some(({ uri }) => {
    const saved = hostOf(uri ?? "");
    return saved && (host === saved || (saved.includes(".") && host.endsWith(`.${saved}`)));
  });
}

const OPERATIONS = {
  status: () => ({ unlocked: Boolean(session) }),
  async unlock({ password }) {
    const env = { ABR_BW_PASSWORD: password };
    session = await bw(["unlock", "--passwordenv", "ABR_BW_PASSWORD", "--raw"], env);
    return { unlocked: true };
  },
  async search({ url }) {
    const items = JSON.parse(await bw(["list", "items", "--url", url]));
    return items
      .filter((item) => item.login && matches(item, url))
      .map(({ id, name, login }) => ({ id, name, username: login.username ?? "" }));
  },
  async get({ id, url }) {
    const item = JSON.parse(await bw(["get", "item", id]));
    if (!item.login || !matches(item, url)) throw Error("Item does not match this site");
    return { username: item.login.username ?? "", password: item.login.password ?? "" };
  },
};

export async function serveVault({ id, op, data }, reply) {
  try {
    if (!Object.hasOwn(OPERATIONS, op)) throw Error("Unknown vault operation");
    if (op !== "status" && op !== "unlock" && !session) throw Error("Vault is locked");
    const result = await OPERATIONS[op](data ?? {});
    if (session) keepAlive();
    reply({ type: "vault", id, result });
  } catch (error) {
    reply({ type: "vault", id, error: error.message });
  }
}
