# Aether • Atmospheric Glass New Tab

An Apple Liquid Glass New Tab extension for Chromium browsers (`Chrome`, `Brave`, `Arc`, `Edge`) featuring a dynamic atmospheric clock, GitHub & GitLab dev cockpit, localhost port monitor, CVE watch (`VAPT LIVE`), local weather, and prayer time reminders.

---

## Video Tutorial

[![Watch Aether Installation Tutorial](docs/media/poster.jpg)](docs/media/aether-install-tutorial.mp4)

> Click the preview above to watch [**`aether-install-tutorial.mp4`**](docs/media/aether-install-tutorial.mp4) (7.8 MB, 1080p) · [English Subtitles (`.srt`)](docs/media/subtitles_en.srt)

---

## Installation (GitHub Releases — Download & Unzip)

> **Important:** Always download **`aether-chromium.zip`** from the [Releases page](https://github.com/abaz1d/Aether/releases/latest) — do **not** use the green `<> Code → Download ZIP` button (that only downloads unbuilt source code).

1. Open [Releases](https://github.com/abaz1d/Aether/releases/latest) and download **`aether-chromium.zip`** under **Assets**.
2. Extract (**unzip**) the archive into a permanent folder on your computer (for example `~/Extensions/aether/`). Keep this folder in place while using the extension.
3. Open your browser's extensions page:
   - Chrome: `chrome://extensions`
   - Brave: `brave://extensions`
   - Edge: `edge://extensions`
   - Arc: `arc://extensions`
4. Enable **Developer mode** in the top-right corner.
5. Click **Load unpacked**, then select the extracted folder (the folder containing `manifest.json`).
6. Open a new tab (`Cmd+T` / `Ctrl+T`) and click **Keep it** when Chrome asks `"Change back to Google?"`.

---

## Development & Build

```bash
npm install        # install dependencies
npm run dev        # run Vite dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # run unit tests
npm run pack       # build dist/ and generate aether-chromium.zip
```

See [CONTRIBUTING.md](CONTRIBUTING.md) for local testing steps, folder structure, and pull request guidelines.

---

## Documentation

| Document | Description |
| :--- | :--- |
| [CHANGELOG.md](CHANGELOG.md) | Release notes & version history |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Local dev setup, scripts, and PR workflow |
| [PRIVACY.md](PRIVACY.md) | Local storage, permissions, and network transparency |
| [SECURITY.md](SECURITY.md) | Security model & vulnerability reporting |

---

## Privacy Summary

All preferences, personal API tokens, and cached widget states stay **100% locally** in your browser (`chrome.storage.local`). Aether includes zero analytics or tracking scripts — see [PRIVACY.md](PRIVACY.md) for the complete breakdown of manifest permissions and external API endpoints.
