// Fetching and verifying release files.
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { ROOT } from "../native/paths.js";

const RELEASES = "https://github.com/mkalmousli/AutoBrowser/releases";

export async function download(path) {
  const response = await fetch(`${RELEASES}/${path}`, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw Error(`Download failed (${response.status}): ${path}`);
  return Buffer.from(await response.arrayBuffer());
}

export function run(command, args, input) {
  const stdio = ["pipe", "ignore", "ignore"];
  const { status, error } = spawnSync(command, args, { input, stdio });
  if (error || status !== 0) throw Error(`${command} failed`);
}

// Checked against the key of the installed version, never one from the download.
export function verify(archive, signature) {
  const signers = join(ROOT, "signing", "allowed_signers");
  const args = ["-Y", "verify", "-f", signers, "-I", "mkalmousli", "-n", "autobrowser"];
  run("ssh-keygen", [...args, "-s", signature], archive);
}
