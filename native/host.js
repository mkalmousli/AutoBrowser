#!/usr/bin/env node
// Started by the browser. Waits for the extension's hello, then serves that profile.
// stdout belongs to native messaging; log to stderr only.
import { randomBytes } from "node:crypto";
import { chmodSync, rmSync } from "node:fs";
import { platform } from "node:os";
import { newAddress, PROFILE_PATTERN } from "./paths.js";
import { encodeFrame, readFrames } from "./framing.js";
import { isLive, prepare, readProfile, removeProfile, writeProfile } from "./registry.js";
import { createRelay } from "./server.js";
import { serveVault } from "./vault.js";
import { startAutoUpdate } from "./auto-update.js";

const token = randomBytes(32).toString("hex");
const relay = createRelay(token, (frame) => process.stdout.write(frame));
let profile = null;

// Two browser profiles may ask for the same name; later ones get a suffix.
async function freeName(wanted) {
  if (!PROFILE_PATTERN.test(wanted)) throw Error(`Invalid profile name: ${wanted}`);
  for (let n = 1; n < 20; n++) {
    const name = n === 1 ? wanted : `${wanted.slice(0, 29)}-${n}`;
    if (!(await isLive(readProfile(name)))) return name;
  }
  throw Error(`Too many profiles named ${wanted}`);
}

async function serve(wanted) {
  prepare();
  const name = await freeName(wanted);
  const address = newAddress(name);
  const unix = platform() !== "win32";
  if (unix) rmSync(address, { force: true });
  relay.server.listen(address, () => {
    if (unix) chmodSync(address, 0o600);
    writeProfile(name, { address, token });
    profile = name;
    process.stdout.write(encodeFrame({ type: "ready", profile: name }));
    startAutoUpdate(relay, () => process.stdout.write(encodeFrame({ type: "reload" })));
  });
}

function shutdown(code = 0) {
  if (profile) {
    const entry = readProfile(profile);
    if (entry?.token === token) {
      removeProfile(profile);
      if (platform() !== "win32") rmSync(entry.address, { force: true });
    }
  }
  process.exit(code);
}

readFrames(process.stdin, (message) => {
  if (message.type === "vault") {
    return serveVault(message, (reply) => process.stdout.write(encodeFrame(reply)));
  }
  if (message.type !== "hello") return relay.fromBrowser(message);
  // Set by `abr profile start`; browsers pass their environment to hosts.
  serve(process.env.AUTOBROWSER_PROFILE_NAME || message.profile).catch((error) => {
    console.error(error.message);
    shutdown(1);
  });
});

process.stdin.on("end", () => shutdown());
process.on("SIGTERM", () => shutdown());
process.on("SIGINT", () => shutdown());
