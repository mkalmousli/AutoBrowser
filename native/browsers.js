// Per-browser locations: config folder, Windows registry vendor and executable names.
import { existsSync } from "node:fs";
import { homedir, platform } from "node:os";
import { delimiter, join } from "node:path";

const OS = platform();
const MAC = "Library/Application Support";
const PROGRAMS = process.env.PROGRAMFILES ?? "C:\\Program Files";

export const BROWSER_INFO = {
  brave: {
    linux: ".config/BraveSoftware/Brave-Browser",
    darwin: `${MAC}/BraveSoftware/Brave-Browser`,
    registry: ["BraveSoftware\\Brave-Browser", "Google\\Chrome"],
    binaries: [
      "brave-browser", "brave",
      "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
      `${PROGRAMS}\\BraveSoftware\\Brave-Browser\\Application\\brave.exe`,
    ],
  },
  chromium: {
    linux: ".config/chromium",
    darwin: `${MAC}/Chromium`,
    registry: ["Chromium"],
    binaries: [
      "chromium", "chromium-browser", "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ],
  },
  chrome: {
    linux: ".config/google-chrome",
    darwin: `${MAC}/Google/Chrome`,
    registry: ["Google\\Chrome"],
    binaries: [
      "google-chrome", "google-chrome-stable",
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      `${PROGRAMS}\\Google\\Chrome\\Application\\chrome.exe`,
    ],
  },
};

export function info(browser) {
  if (!Object.hasOwn(BROWSER_INFO, browser)) throw Error(`Unknown browser: ${browser}`);
  return BROWSER_INFO[browser];
}

export const configDirectory = (browser) =>
  OS === "win32" ? null : join(homedir(), info(browser)[OS]);

export const installedBrowsers = () =>
  Object.keys(BROWSER_INFO).filter((name) =>
    OS === "win32" ? findBinary(name) : existsSync(configDirectory(name)),
  );

export function findOnPath(name) {
  const folders = (process.env.PATH ?? "").split(delimiter);
  const paths = /[\\/]/.test(name) ? [name] : folders.map((folder) => join(folder, name));
  return paths.find((path) => existsSync(path)) ?? null;
}

export function findBinary(browser) {
  for (const name of info(browser).binaries) {
    const found = findOnPath(name);
    if (found) return found;
  }
  return null;
}
