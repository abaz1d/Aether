# Aether • Atmospheric Glass New Tab

An Apple Liquid Glass New Tab browser extension featuring a dynamic atmospheric clock, GitHub & GitLab dev cockpit, localhost port monitor, CVE watch, local weather, and prayer time reminders.

---

## Installation Guide

### 1. Google Chrome / Brave / Arc / Edge (Via GitHub Releases)

> **Note:** Download **`aether-chromium.zip`** from the [Releases page](https://github.com/abaz1d/Aether/releases/latest) (do **not** use the green `<> Code → Download ZIP` button, which only downloads raw source code).

1. Download **`aether-chromium.zip`** from [Releases](https://github.com/abaz1d/Aether/releases/latest).
2. Extract the ZIP archive once into a permanent folder on your computer (for example, `~/Extensions/aether/`). Do not delete this folder while using the extension.
3. Open your browser's extensions page:
   - Chrome: `chrome://extensions`
   - Edge: `edge://extensions`
   - Brave: `brave://extensions`
4. Enable the **Developer mode** toggle in the top-right corner.
5. Click **Load unpacked**, then select the extracted folder (the one containing `manifest.json`).
6. Open a new tab (`Ctrl+T` / `Cmd+T`) and click **Keep it** if your browser prompts to confirm the New Tab page change.

### 2. Microsoft Edge (Via Edge Add-ons Store)

Once published to Microsoft Edge Add-ons, click **Get** directly on the store page (no Developer mode required).

### 3. Mozilla Firefox

- **Via Firefox Add-ons (AMO):** Click **Add to Firefox** directly from the add-on listing page.
- **Manual Temporary Install:**
  1. Download **`aether-firefox.zip`** from [Releases](https://github.com/abaz1d/Aether/releases/latest) and extract it (or select the `.zip` directly).
  2. Open `about:debugging#/runtime/this-firefox` in Firefox.
  3. Click **Load Temporary Add-on...** and select `aether-firefox.zip` or `manifest.json` inside the extracted folder.

---

## Build & Package From Source

```bash
npm install
npm run pack
```

Running `npm run pack` builds the extension and generates two ready-to-distribute archives:
- `aether-chromium.zip` — for GitHub Releases, Microsoft Edge Add-ons, and Chrome Web Store.
- `aether-firefox.zip` — for Mozilla Firefox Add-ons (Manifest V3 configured with `background.scripts` and `browser_specific_settings.gecko`).

---

## Privacy Policy

All settings, GitHub/GitLab access tokens, and cached data are stored **100% locally** in your browser (`chrome.storage.local`). Aether uses no analytics, no third-party tracking scripts, and transmits no personal data to any developer-controlled servers. External requests are sent directly from your browser only to the weather, prayer time, GitHub/GitLab, or CVE APIs you configure.
