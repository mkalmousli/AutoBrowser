// One file per connected browser profile: { address, token }, readable only by this user.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, chmodSync } from "node:fs";
import { connect } from "node:net";
import { HOME, PROFILES, profileFile } from "./paths.js";

export function prepare() {
  mkdirSync(PROFILES, { recursive: true, mode: 0o700 });
  chmodSync(HOME, 0o700);
}

export function readProfile(name) {
  try {
    return JSON.parse(readFileSync(profileFile(name), "utf8"));
  } catch {
    return null;
  }
}

export function writeProfile(name, entry) {
  writeFileSync(profileFile(name), JSON.stringify(entry), { mode: 0o600 });
}

export const removeProfile = (name) => rmSync(profileFile(name), { force: true });

export const isLive = (entry) =>
  new Promise((resolve) => {
    if (!entry) return resolve(false);
    const socket = connect(entry.address);
    socket.on("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => resolve(false));
  });

export async function liveProfiles() {
  let files = [];
  try {
    files = readdirSync(PROFILES);
  } catch {}
  const names = files.filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const live = await Promise.all(names.map((name) => isLive(readProfile(name))));
  return names.filter((_, index) => live[index]);
}
