// Firefox: builds the add-on from the same sources and registers the native host.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";
import { HOME, HOST_NAME, ROOT } from "../native/paths.js";
import { removeManifest, writeManifest } from "./host-files.js";

export const ID = "autobrowser@mkalmousli.github.io";
const SITE = "https://mkalmousli.github.io/AutoBrowser";
const OUT = join(ROOT, "dist", "firefox");
const XPI = join(ROOT, "dist", "autobrowser.xpi");
const PARTS = ["src", "ui", "popup", "options", "confirm", "icons", "assets"];
const KEY = `HKCU\\Software\\Mozilla\\NativeMessagingHosts\\${HOST_NAME}`;
const HOSTS = {
  linux: join(homedir(), ".mozilla", "native-messaging-hosts"),
  darwin: join(homedir(), "Library", "Application Support", "Mozilla", "NativeMessagingHosts"),
  win32: join(HOME, "firefox"), // found through the registry
}[platform()];

function manifest() {
  const base = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
  delete base.minimum_chrome_version;
  delete base.options_page;
  const gecko = {
    id: ID,
    strict_min_version: "140.0",
    update_url: `${SITE}/updates.json`,
    data_collection_permissions: { required: ["none"] },
  };
  return {
    ...base,
    permissions: base.permissions.filter((name) => name !== "debugger"),
    background: { scripts: ["src/background.js"], type: "module" },
    options_ui: { page: "options/index.html", open_in_tab: true },
    browser_specific_settings: { gecko },
  };
}

export function buildFirefox() {
  rmSync(OUT, { recursive: true, force: true });
  rmSync(XPI, { force: true });
  mkdirSync(OUT, { recursive: true });
  for (const part of PARTS) cpSync(join(ROOT, part), join(OUT, part), { recursive: true });
  writeFileSync(join(OUT, "manifest.json"), `${JSON.stringify(manifest(), null, 2)}\n`);
  try {
    execFileSync("zip", ["-qr", XPI, "."], { cwd: OUT });
    return XPI;
  } catch {
    return null; // no zip tool: only temporary loading is possible
  }
}

// The caller has already written the host wrapper.
export function installFirefox() {
  writeManifest(HOSTS, null, { allowed_extensions: [ID] });
  if (platform() === "win32") {
    const file = join(HOSTS, `${HOST_NAME}.json`);
    execFileSync("reg", ["add", KEY, "/ve", "/t", "REG_SZ", "/d", file, "/f"]);
  }
  // Installer copies use the add-on Mozilla signed, which Firefox keeps up to date.
  if (existsSync(join(ROOT, ".managed"))) {
    return [
      "host: firefox",
      `open in Firefox and allow the install: ${SITE}/autobrowser.xpi`,
      "then click Enable in the AutoBrowser popup",
    ].join("\n");
  }
  return fromSource(buildFirefox());
}

function fromSource(xpi) {
  const keep = xpi
    ? [
        "keep it installed (ESR, Developer Edition, Nightly):",
        "  about:config -> xpinstall.signatures.required = false",
        `  about:addons -> gear -> Install Add-on From File -> ${xpi}`,
      ]
    : ["no zip tool found, so only temporary loading works"];
  return [
    "host: firefox",
    ...keep,
    "or until restart: about:debugging#/runtime/this-firefox -> Load Temporary Add-on",
    `  ${join(OUT, "manifest.json")}`,
    "then click Enable in the AutoBrowser popup",
  ].join("\n");
}

export function uninstallFirefox() {
  removeManifest(HOSTS);
  if (platform() === "win32") {
    try {
      execFileSync("reg", ["delete", KEY, "/f"], { stdio: "ignore" });
    } catch {} // not registered
    rmSync(HOSTS, { recursive: true, force: true });
  }
  rmSync(OUT, { recursive: true, force: true });
  rmSync(XPI, { force: true });
}
