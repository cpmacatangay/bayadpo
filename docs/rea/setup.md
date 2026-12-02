# REA Capture Setup

**Date**: 2026-11-30
**Project**: `C:\projects\bayadpo`

## Browser

The current checkout uses the system Google Chrome on Windows through Playwright's
`channel: "chrome"`. The original WSL capture setup installed Chrome for Linux from the official
`.deb`:

```bash
wget -O /tmp/google-chrome.deb https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt-get install -y /tmp/google-chrome.deb
google-chrome --version
```

Observed: `Google Chrome 158.0.8127.88`.

## Launch command

```bash
export DISPLAY=:0
export WAYLAND_DISPLAY=wayland-0
google-chrome \
  --remote-debugging-port=9222 \
  --remote-allow-origins='*' \
  --user-data-dir="$HOME/.cache/bayadpo-splitwise-profile" \
  --no-first-run \
  --no-default-browser-check \
  --no-sandbox \
  https://secure.splitwise.com/login
```

`--no-sandbox` is for this local WSL capture session only. The profile is disposable and must not
contain production credentials.

## Verify

```bash
curl -sS http://127.0.0.1:9222/json/version
```

Expected: Chrome version JSON with `webSocketDebuggerUrl`.

## REA

```text
cdp_endpoint: http://127.0.0.1:9222
allowed_origins:
  - https://secure.splitwise.com
  - https://www.splitwise.com
```

## Playwright

Configure Playwright with `channel: 'chrome'` or
`executablePath: '/usr/bin/google-chrome'`; do not rely on `npx playwright install chromium` on
Ubuntu 26.04.

## Safety

- Use only the consenting owner's account and synthetic test data.
- No credentials, cookies, tokens, or personal data in Git.
- No Splitwise API, source code, CSS, illustrations, copy, or trade dress copied into the repository.
