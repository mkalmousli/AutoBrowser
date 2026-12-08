// Browser profiles: ones created here (own data folder) and any that are connected.
import { spawn } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync } from "node:fs";
import { rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BROWSERS, DEFAULT_FILE, HOME, PROFILE_PATTERN, ROOT } from "../native/paths.js";
import { findBinary, installedBrowsers } from "../native/browsers.js";
import { liveProfiles } from "../native/registry.js";
import { writeManifest, writeWrapper } from "./host-files.js";
import { FLAG } from "./banner.js";
import { extensionId } from "./install.js";

const dataDirectory = (name) => join(BROWSERS, name);
const settings = (name) => join(BROWSERS, `${name}.json`);

const read = (path) => {
  try {
    return readFileSync(path, "utf8").trim();
  } catch {
    return "";
  }
};

export const defaultProfile = () => read(DEFAULT_FILE) || undefined;

function existing(name) {
  if (!PROFILE_PATTERN.test(name ?? "")) throw Error("Profile name: 1-32 of a-z 0-9 - _");
  const saved = read(settings(name));
  if (!saved) throw Error(`No such profile: ${name}. Create it: abr profile add ${name}`);
  return JSON.parse(saved);
}

// Chromium holds this lock while the data folder is in use (Linux and macOS).
const running = (name) =>
  Boolean(lstatSync(join(dataDirectory(name), "SingletonLock"), { throwIfNoEntry: false }));

export async function list() {
  const live = await liveProfiles();
  const files = existsSync(BROWSERS) ? readdirSync(BROWSERS) : [];
  const created = files.filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
  const names = [...new Set([...created, ...live])].sort();
  const chosen = defaultProfile();
  const line = (name) => {
    const kind = created.includes(name) ? JSON.parse(read(settings(name))).browser : "external";
    const mark = name === chosen ? "*" : " ";
    return `${mark}${name} ${kind} ${live.includes(name) ? "connected" : "-"}`;
  };
  return names.map(line).join("\n") || "no profiles";
}

export const actions = {
  add(name, { browser = installedBrowsers()[0], bin }) {
    if (!PROFILE_PATTERN.test(name ?? "")) throw Error("Profile name: 1-32 of a-z 0-9 - _");
    if (existsSync(settings(name))) throw Error(`Profile exists: ${name}`);
    const binary = bin ?? (browser && findBinary(browser));
    if (!binary) throw Error("Browser not found; pass --browser or --bin <path>");
    mkdirSync(dataDirectory(name), { recursive: true, mode: 0o700 });
    writeFileSync(settings(name), JSON.stringify({ browser: browser ?? "custom", binary }));
    return `added ${name}. next: abr profile start ${name}, then click Enable in it`;
  },
  start(name, _, url) {
    const { binary, browser } = existing(name);
    writeWrapper();
    writeManifest(join(dataDirectory(name), "NativeMessagingHosts"), extensionId());
    const args = [`--user-data-dir=${dataDirectory(name)}`, `--load-extension=${ROOT}`];
    const env = { ...process.env, AUTOBROWSER_PROFILE_NAME: name };
    const options = { detached: true, stdio: "ignore", env };
    // Keep drawing and running while other windows cover this browser.
    const background = [
      "--disable-backgrounding-occluded-windows",
      "--disable-renderer-backgrounding",
      "--disable-background-timer-throttling",
    ];
    const extra = [...background, FLAG, "--no-first-run", ...(url ? [url] : [])];
    spawn(binary, [...args, ...extra], options).unref();
    const note = browser === "chrome" ? " (Chrome ignores --load-extension: load it by hand)" : "";
    return `started ${name}${note}`;
  },
  rm(name) {
    existing(name);
    if (running(name)) throw Error(`Close the ${name} browser first`);
    rmSync(dataDirectory(name), { recursive: true, force: true });
    rmSync(settings(name));
    if (defaultProfile() === name) rmSync(DEFAULT_FILE);
    return `removed ${name}`;
  },
  use(name) {
    if (!name) {
      rmSync(DEFAULT_FILE, { force: true });
      return "default cleared";
    }
    if (!PROFILE_PATTERN.test(name)) throw Error("Invalid profile name");
    mkdirSync(HOME, { recursive: true, mode: 0o700 });
    writeFileSync(DEFAULT_FILE, name);
    return `default: ${name}`;
  },
};
