# Security

AutoBrowser gives local programs control of your logged-in browser. Read the Security section
of the [README](README.md) before enabling it.

## Prompt injection

Web pages can contain text written to trick an agent. AutoBrowser has no site blocklist and no
approval prompts, so a tricked agent can act with your logins. Use a separate browser profile
for untrusted browsing, set an origin allowlist, and leave auto-disable on.

## Releases and updates

Release archives are signed with an Ed25519 key whose public half is in
[signing/allowed_signers](signing/allowed_signers). The installer and the updater refuse
anything else. To check a download yourself:

```sh
ssh-keygen -Y verify -f signing/allowed_signers -I mkalmousli -n autobrowser \
  -s autobrowser.tar.gz.sig < autobrowser.tar.gz
```

Automatic updates install new code without asking. `abr update off` stops them.

## Reporting a problem

Use **Report a vulnerability** on the repository's Security tab, not a public issue.
