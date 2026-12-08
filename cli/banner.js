// Hides the "started debugging this browser" bar. Only a launch flag can do that, so this adds
// it to the user's app launchers (Linux) and removes it again.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, platform } from "node:os";
import { join } from "node:path";

export const FLAG = "--silent-debugger-extension-api";
const CREATED = "# created by abr";
const USER = join(homedir(), ".local", "share", "applications");
const SYSTEM = ["/usr/share/applications", "/usr/local/share/applications"];
const LAUNCHERS = [
  "brave-browser.desktop", "com.brave.Browser.desktop", "chromium.desktop",
  "chromium-browser.desktop", "google-chrome.desktop", "com.google.Chrome.desktop",
];

// Flags must come before field codes such as %U.
export function addFlag(text) {
  return text.replace(/^Exec=.*$/gm, (line) => {
    if (line.includes(FLAG)) return line;
    return line.includes(" %") ? line.replace(" %", ` ${FLAG} %`) : `${line} ${FLAG}`;
  });
}

const dropFlag = (text) => text.replaceAll(` ${FLAG}`, "");

function hideOne(name) {
  const mine = join(USER, name);
  if (existsSync(mine)) {
    writeFileSync(mine, addFlag(readFileSync(mine, "utf8")));
    return true;
  }
  const source = SYSTEM.map((folder) => join(folder, name)).find((path) => existsSync(path));
  if (!source) return false;
  mkdirSync(USER, { recursive: true });
  writeFileSync(mine, `${CREATED}\n${addFlag(readFileSync(source, "utf8"))}`);
  return true;
}

function showOne(name) {
  const mine = join(USER, name);
  if (!existsSync(mine)) return false;
  const text = readFileSync(mine, "utf8");
  if (!text.includes(FLAG)) return false;
  if (text.startsWith(CREATED)) rmSync(mine);
  else writeFileSync(mine, dropFlag(text));
  return true;
}

export function banner(action) {
  if (action !== "hide" && action !== "show") throw Error("banner hide|show");
  if (platform() === "darwin") {
    return `banner: quit the browser, then: open -a "Brave Browser" --args ${FLAG}`;
  }
  if (platform() === "win32") return `banner: add ${FLAG} to your browser shortcut's target`;
  const changed = LAUNCHERS.filter(action === "hide" ? hideOne : showOne);
  if (!changed.length) return "banner: no launchers changed";
  const restart = "quit the browser completely and reopen it from the app menu";
  return `banner ${action === "hide" ? "hidden" : "restored"} in ${changed.join(", ")}; ${restart}`;
}
