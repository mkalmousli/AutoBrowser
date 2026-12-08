// Minimal addons.mozilla.org client. Credentials come from the environment and are never printed.
import { createHmac, randomUUID } from "node:crypto";

const API = "https://addons.mozilla.org/api/v5/addons";
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function authorization() {
  const { JWT_ISSUER: iss, JWT_SECRET: secret } = process.env;
  if (!iss || !secret) throw Error("Set JWT_ISSUER and JWT_SECRET");
  const iat = Math.floor(Date.now() / 1000);
  const claims = { iss, jti: randomUUID(), iat, exp: iat + 60 };
  const body = `${encode({ alg: "HS256", typ: "JWT" })}.${encode(claims)}`;
  return `JWT ${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}

async function send(url, options = {}) {
  const headers = { ...options.headers, Authorization: authorization() };
  const response = await fetch(url, { ...options, headers });
  if (response.ok) return response;
  const detail = (await response.text()).slice(0, 600);
  throw Error(`AMO ${response.status} ${new URL(url).pathname}: ${detail}`);
}

const json = async (url, options) => (await send(url, options)).json();

async function poll(what, read) {
  for (let attempt = 0; attempt < 120; attempt++) {
    const result = await read();
    if (result) return result;
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  throw Error(`Timed out waiting for ${what}; run again later`);
}

async function upload(archive) {
  const form = new FormData();
  form.set("channel", "unlisted"); // self-distributed: signed, but not listed in the store
  form.set("upload", new Blob([archive]), "autobrowser.zip");
  const { uuid } = await json(`${API}/upload/`, { method: "POST", body: form });
  const done = await poll("validation", async () => {
    const state = await json(`${API}/upload/${uuid}/`);
    return state.processed && state;
  });
  if (!done.valid) {
    const errors = done.validation.messages.filter((m) => m.type === "error");
    throw Error(`Validation failed: ${errors.map((m) => m.message).join("; ")}`);
  }
  return uuid;
}

// Returns the signed .xpi for this id and version, submitting it first if needed.
export async function sign(id, version, archive) {
  const addon = `${API}/addon/${encodeURIComponent(id)}`;
  const at = `${addon}/versions/v${version}/`;
  const submitted = await json(at).catch(() => null);
  if (!submitted) {
    const body = JSON.stringify({ version: { upload: await upload(archive) } });
    const headers = { "Content-Type": "application/json" };
    await send(`${addon}/`, { method: "PUT", headers, body });
  }
  const file = await poll("signing", async () => {
    const { file } = await json(at);
    return file.status === "public" && file;
  });
  return Buffer.from(await (await send(file.url)).arrayBuffer());
}
