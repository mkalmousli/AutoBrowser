// Locations shared by the host and CLI.
import { randomBytes } from "node:crypto";
import { homedir, platform } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const HOST_NAME = "com.autobrowser.host";
export const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const HOME = process.env.AUTOBROWSER_HOME || join(homedir(), ".autobrowser");
export const PROFILES = join(HOME, "profiles"); // connected now
export const BROWSERS = join(HOME, "browsers"); // created by `abr profile add`
export const FILES = join(HOME, "files");
export const DEFAULT_FILE = join(HOME, "default");
export const WRAPPER = join(HOME, platform() === "win32" ? "host.bat" : "host.sh");
export const PROFILE_PATTERN = /^[a-z0-9_-]{1,32}$/;

export const profileFile = (name) => join(PROFILES, `${name}.json`);

// Unix socket in the private directory; a randomly named pipe on Windows.
export const newAddress = (name) =>
  platform() === "win32"
    ? `\\\\.\\pipe\\autobrowser-${randomBytes(8).toString("hex")}`
    : join(HOME, `${name}.sock`);
