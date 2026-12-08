#!/bin/sh
# Builds, signs and publishes the release for the version in manifest.json.
# Usage: GH="mp mk-gh" scripts/release.sh   (commit first; needs the signing key)
# With JWT_ISSUER and JWT_SECRET (addons.mozilla.org) set, also signs the Firefox add-on.
set -eu
cd "$(dirname "$0")/.."
GH="${GH:-gh}"
KEY="${AUTOBROWSER_SIGNING_KEY:-$(git config user.signingkey)}"
VERSION="$(node -p 'require("./manifest.json").version')"
[ "$VERSION" = "$(node -p 'require("./package.json").version')" ] || {
  echo "error: manifest.json and package.json versions differ" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "error: commit your changes first" >&2; exit 1; }

out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
git archive --format=tar.gz -o "$out/autobrowser.tar.gz" HEAD \
  manifest.json package.json src ui popup options confirm icons assets cli native signing \
  README.md LICENSE CHANGELOG.md LIMITS.md AGENTS.md SECURITY.md
ssh-keygen -q -Y sign -f "$KEY" -n autobrowser "$out/autobrowser.tar.gz"
ssh-keygen -Y verify -f signing/allowed_signers -I mkalmousli -n autobrowser \
  -s "$out/autobrowser.tar.gz.sig" < "$out/autobrowser.tar.gz"
echo "$VERSION" > "$out/version.txt"

git tag -s "v$VERSION" -m "AutoBrowser $VERSION"
git push origin HEAD "v$VERSION"
$GH release create "v$VERSION" "$out/autobrowser.tar.gz" "$out/autobrowser.tar.gz.sig" \
  "$out/version.txt" --verify-tag --title "AutoBrowser $VERSION" --generate-notes

if [ -n "${JWT_SECRET:-}" ]; then
  node scripts/firefox-release.js
  $GH release upload "v$VERSION" dist/autobrowser-firefox.xpi
  git add docs/autobrowser.xpi docs/updates.json
  git commit -qm "Firefox add-on $VERSION signed by Mozilla"
  git push origin HEAD
fi
