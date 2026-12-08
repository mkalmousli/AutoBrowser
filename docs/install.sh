#!/bin/sh
# AutoBrowser installer for Linux and macOS. Verifies the release signature before installing.
set -eu

KEY="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIL821GF2jC5Y1M279HNAoTsbWSdvK/1CgNMs9zjuIcVD"
BASE="https://github.com/mkalmousli/AutoBrowser/releases/latest/download"

fail() { echo "error: $*" >&2; exit 1; }

main() {
  dir="${AUTOBROWSER_DIR:-$HOME/.local/share/autobrowser}"
  for tool in curl tar ssh-keygen node; do
    command -v "$tool" >/dev/null 2>&1 || fail "$tool is required"
  done
  node -e 'const [a, b] = process.versions.node.split(".").map(Number);
    process.exit(a > 18 || (a === 18 && b >= 11) ? 0 : 1)' || fail "Node 18.11+ is required"
  if [ -d "$dir" ] && [ ! -f "$dir/.managed" ] && [ -n "$(ls -A "$dir")" ]; then
    fail "$dir exists and was not made by this installer"
  fi

  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  for file in autobrowser.tar.gz autobrowser.tar.gz.sig; do
    curl -fsSL "$BASE/$file" -o "$tmp/$file"
  done
  echo "mkalmousli $KEY" > "$tmp/signers"
  ssh-keygen -Y verify -f "$tmp/signers" -I mkalmousli -n autobrowser \
    -s "$tmp/autobrowser.tar.gz.sig" < "$tmp/autobrowser.tar.gz" >/dev/null \
    || fail "signature check failed; nothing was installed"

  mkdir -p "$dir"
  tar -xzf "$tmp/autobrowser.tar.gz" -C "$dir"
  touch "$dir/.managed"
  node "$dir/cli/abr.js" install --keep-banner "$@"
  echo "installed in $dir (updates automatically; 'abr update off' stops that)"
  case ":$PATH:" in
    *":$HOME/.local/bin:"*) ;;
    *) echo "add $HOME/.local/bin to your PATH to use 'abr'" ;;
  esac
}

main "$@"
