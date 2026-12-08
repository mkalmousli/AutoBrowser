// Writes and removes the wrapper script and the native messaging manifests.
import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { platform } from "node:os";
import { join } from "node:path";
import { HOME, HOST_NAME, ROOT, WRAPPER } from "../native/paths.js";
import { findOnPath, info } from "../native/browsers.js";

const windows = platform() === "win32";
const quote = (text) => `'${text.replaceAll("'", "'\\''")}'`;
const FILE = `${HOST_NAME}.json`;
const key = (vendor) => `HKCU\\Software\\${vendor}\\NativeMessagingHosts\\${HOST_NAME}`;

// Browsers do not inherit the shell PATH, so the wrapper uses absolute paths.
export function writeWrapper() {
  const host = join(ROOT, "native", "host.js");
  const bw = findOnPath(windows ? "bw.exe" : "bw");
  const env = { AUTOBROWSER_HOME: HOME, ...(bw ? { AUTOBROWSER_BW: bw } : {}) };
  const lines = Object.entries(env).map(([key, value]) =>
    windows ? `set "${key}=${value}"` : `export ${key}=${quote(value)}`,
  );
  const script = windows
    ? ["@echo off", ...lines, `"${process.execPath}" "${host}"`, ""].join("\r\n")
    : ["#!/bin/sh", ...lines, `exec ${quote(process.execPath)} ${quote(host)}`, ""].join("\n");
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  writeFileSync(WRAPPER, script);
  chmodSync(WRAPPER, 0o700);
}

const chromium = (id) => ({ allowed_origins: [`chrome-extension://${id}/`] });

// `access` says which extension may connect; Firefox names it differently.
export function writeManifest(directory, extensionId, access = chromium(extensionId)) {
  const manifest = {
    name: HOST_NAME,
    description: "AutoBrowser agent bridge",
    path: WRAPPER,
    type: "stdio",
    ...access,
  };
  mkdirSync(directory, { recursive: true });
  writeFileSync(join(directory, FILE), `${JSON.stringify(manifest, null, 2)}\n`);
}

// Only removes a manifest that points at our wrapper.
export function removeManifest(directory) {
  const file = join(directory, FILE);
  try {
    if (JSON.parse(readFileSync(file, "utf8")).path !== WRAPPER) return false;
  } catch {
    return false;
  }
  rmSync(file);
  return true;
}

export function register(browser) {
  for (const vendor of info(browser).registry) {
    const args = ["add", key(vendor), "/ve", "/t", "REG_SZ", "/d", join(HOME, FILE), "/f"];
    execFileSync("reg", args, { stdio: "ignore" });
  }
}

export function unregister(browser) {
  for (const vendor of info(browser).registry) {
    try {
      execFileSync("reg", ["delete", key(vendor), "/f"], { stdio: "ignore" });
    } catch {} // not registered
  }
}
