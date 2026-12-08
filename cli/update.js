// Self-update from signed GitHub releases. Only folders made by the installer are updated.
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { renameSync, rmdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { HOME, ROOT } from "../native/paths.js";
import { buildFirefox } from "./firefox.js";
import { download, run, verify } from "./release.js";

const OFF = join(HOME, "no-update");
const LOCK = join(HOME, "updating");

export const versionOf = (folder = ROOT) =>
  JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")).version;
export const managed = () => existsSync(join(ROOT, ".managed"));
export const autoUpdates = () => managed() && !existsSync(OFF);

const newer = (a, b) => a.localeCompare(b, "en", { numeric: true }) > 0;

// Swaps top-level entries in place, so the folder path (and extension id) never changes.
function swap(from, backup) {
  const done = [];
  try {
    for (const entry of readdirSync(from)) {
      const target = join(ROOT, entry);
      if (existsSync(target)) renameSync(target, join(backup, entry));
      done.push(entry);
      renameSync(join(from, entry), target);
    }
  } catch (error) {
    for (const entry of done) {
      if (!existsSync(join(backup, entry))) continue;
      rmSync(join(ROOT, entry), { recursive: true, force: true });
      renameSync(join(backup, entry), join(ROOT, entry));
    }
    throw error;
  }
}

async function apply(version) {
  const stage = mkdtempSync(join(dirname(ROOT), ".abr-update-"));
  try {
    const [files, backup] = ["new", "old"].map((name) => join(stage, name));
    mkdirSync(files);
    mkdirSync(backup);
    const base = `download/v${version}/autobrowser.tar.gz`;
    const archive = await download(base);
    const signature = join(stage, "release.sig");
    writeFileSync(signature, await download(`${base}.sig`));
    verify(archive, signature);
    writeFileSync(join(stage, "release.tar.gz"), archive);
    run("tar", ["-xzf", join(stage, "release.tar.gz"), "-C", files]);
    if (versionOf(files) !== version) throw Error("Release version does not match");
    swap(files, backup);
    if (existsSync(join(ROOT, "dist", "firefox"))) buildFirefox();
  } finally {
    rmSync(stage, { recursive: true, force: true });
  }
}

function lock() {
  mkdirSync(HOME, { recursive: true, mode: 0o700 });
  const old = statSync(LOCK, { throwIfNoEntry: false });
  if (old && Date.now() - old.mtimeMs > 600000) rmdirSync(LOCK);
  mkdirSync(LOCK); // throws while another update runs
}

export async function update() {
  if (!managed()) return "not an installer copy; update it with git";
  const version = String(await download("latest/download/version.txt")).trim();
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw Error("Bad version in release");
  const before = versionOf();
  if (!newer(version, before)) return `up to date (${before})`;
  lock();
  try {
    await apply(version);
  } finally {
    rmdirSync(LOCK);
  }
  return `updated ${before} -> ${version}`;
}

export async function updateCommand(action) {
  if (!action) return update();
  if (action === "off") {
    mkdirSync(HOME, { recursive: true, mode: 0o700 });
    writeFileSync(OFF, "");
    return "automatic updates off";
  }
  if (action !== "on") throw Error("update [on|off]");
  rmSync(OFF, { force: true });
  return managed() ? "automatic updates on" : "not an installer copy; update it with git";
}
