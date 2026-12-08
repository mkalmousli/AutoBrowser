// `abr install` and `abr uninstall`.
import { createHash } from "node:crypto";
import {
  chmodSync, lstatSync, mkdirSync, readlinkSync, rmdirSync, rmSync, symlinkSync, readdirSync,
} from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import {
  BROWSERS, DEFAULT_FILE, FILES, HOME, HOST_NAME, PROFILES, ROOT, WRAPPER,
} from "../native/paths.js";
import { BROWSER_INFO, configDirectory, installedBrowsers } from "../native/browsers.js";
import * as host from "./host-files.js";
import { banner } from "./banner.js";
import { installFirefox, uninstallFirefox } from "./firefox.js";

const windows = platform() === "win32";
const CLI = join(ROOT, "cli", "abr.js");
const LINK = join(homedir(), ".local", "bin", "abr");

// Chrome derives an unpacked extension's id from its folder path.
export const extensionId = () =>
  [...createHash("sha256").update(ROOT).digest("hex").slice(0, 32)]
    .map((digit) => String.fromCharCode(97 + parseInt(digit, 16)))
    .join("");

function linkTarget() {
  try {
    return lstatSync(LINK).isSymbolicLink() ? readlinkSync(LINK) : "not ours";
  } catch {
    return null;
  }
}

// Puts `abr` on the PATH; returns what to report.
function link() {
  if (windows) return [];
  chmodSync(CLI, 0o755);
  const current = linkTarget();
  if (current && current !== CLI) return [`${LINK} exists; left unchanged`];
  if (current) return [];
  mkdirSync(join(homedir(), ".local", "bin"), { recursive: true });
  symlinkSync(CLI, LINK);
  return [`command: ${LINK}`];
}

export function install({ browser, id = extensionId(), "keep-banner": keepBanner }) {
  if (browser === "firefox") {
    host.writeWrapper();
    return [...link(), installFirefox()].join("\n");
  }
  const browsers = browser ? [browser] : installedBrowsers();
  if (!browsers.length) {
    throw Error("No browser found; pass --browser brave|chromium|chrome|firefox");
  }
  host.writeWrapper();
  for (const name of browsers) {
    const directory = windows ? HOME : join(configDirectory(name), "NativeMessagingHosts");
    host.writeManifest(directory, id);
    if (windows) host.register(name);
  }
  const lines = [`host: ${browsers.join(", ")}`, ...link()];
  lines.push(keepBanner ? "banner: kept (abr banner hide)" : banner("hide"));
  lines.push(`next: load ${ROOT} as an unpacked extension, then click Enable in its popup`);
  return lines.join("\n");
}

export function uninstall({ purge }) {
  banner("show");
  uninstallFirefox();
  for (const name of Object.keys(BROWSER_INFO)) {
    if (windows) host.unregister(name);
    else host.removeManifest(join(configDirectory(name), "NativeMessagingHosts"));
  }
  if (!windows && linkTarget() === CLI) rmSync(LINK);
  // Delete only files we created; HOME may have been pointed somewhere shared.
  for (const path of [WRAPPER, DEFAULT_FILE, join(HOME, `${HOST_NAME}.json`),
    join(HOME, "no-update")]) {
    rmSync(path, { force: true });
  }
  for (const path of [PROFILES, FILES, ...(purge ? [BROWSERS] : [])]) {
    rmSync(path, { recursive: true, force: true });
  }
  try {
    for (const file of readdirSync(HOME)) if (file.endsWith(".sock")) rmSync(join(HOME, file));
    rmdirSync(HOME);
  } catch {} // not empty or already gone
  const kept = purge ? "" : `; browser profiles kept in ${BROWSERS} (--purge deletes them)`;
  return `uninstalled${kept}. Remove the extension in the browser itself.`;
}
