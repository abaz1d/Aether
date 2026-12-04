<h1 align="center">
  <a href="https://github.com/abaz1d/Aether">
    <img src="public/icons/icon-128.png" alt="Aether Logo" width="76" />
  </a>
  <br />
  Aether: Atmospheric Glass New Tab
</h1>

<div align="center">

An Apple Liquid Glass New Tab extension for Chromium browsers (`Chrome`, `Brave`, `Arc`, `Edge`) with a dynamic atmospheric clock, GitHub & GitLab dev cockpit, localhost port monitor, live CVE ticker (`VAPT LIVE`), local weather, and prayer time reminders.

</div>

<div align="center">

[![GitHub Release](https://img.shields.io/github/v/release/abaz1d/Aether?style=flat-square&color=38BDF8)](https://github.com/abaz1d/Aether/releases/latest)
[![Last Commit](https://img.shields.io/github/last-commit/abaz1d/Aether?style=flat-square)](https://github.com/abaz1d/Aether/commits/main)
[![GitHub Stars](https://img.shields.io/github/stars/abaz1d/Aether?style=flat-square)](https://github.com/abaz1d/Aether/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/abaz1d/Aether?style=flat-square)](https://github.com/abaz1d/Aether/network/members)
![Chromium MV3](https://img.shields.io/badge/Chromium-Manifest%20V3-0EA5E9?style=flat-square)

</div>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-screenshots">Screenshots</a> •
  <a href="#-video-tutorial">Video Tutorial</a> •
  <a href="#-installation-download--unzip">Installation</a> •
  <a href="#%EF%B8%8F-development--build">Development</a> •
  <a href="#-privacy">Privacy</a>
</p>

<p align="center">
  <img src="docs/media/ss-hero.jpg" alt="Aether Atmospheric Glass New Tab Dashboard" width="100%" />
</p>

---

## ✨ Features

- **Atmospheric Liquid Glass UI**: Layered aurora horizon, animated clouds/rain/celestial objects, rounded atmospheric clock, and floating centerpiece.
- **Multi-Engine Command Search**: Quick web search (`/` & `?` command shortcuts) with engine switcher, integrated calculator, dev utilities, and as-you-type suggestions from open tabs, bookmarks and history (also `tab `, `b `, `h `).
- **Weather & Prayer Times**: Automatic or city-based local weather (`Open-Meteo`) and daily prayer countdown (`MyQuran` / `Aladhan`) with optional reminders.
- **Developer Cockpit & Port Monitor**: Track GitHub / GitLab work & pipelines and inspect local running dev servers (`localhost` / `127.0.0.1`).
- **VAPT LIVE Ticker**: Passive vulnerability marquee tracking `OSV.dev`, `Node.js`, and `CISA KEV` advisories.
- **100% Local-First**: Zero analytics, zero backend servers — all tokens and preferences stay in `chrome.storage.local`.

---

## 📸 Screenshots

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/ss-hero.jpg" alt="Atmospheric Glass Dashboard" width="100%" />
      <br />
      <sub><b>Main Dashboard</b> — Atmospheric clock, AI pets, command bar &amp; VAPT LIVE</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/ss-releases.jpg" alt="GitHub Releases Download" width="100%" />
      <br />
      <sub><b>Step 1</b> — Download <code>aether-chromium.zip</code> from Releases</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="docs/media/ss-extensions.jpg" alt="Load Unpacked in Chrome Extensions" width="100%" />
      <br />
      <sub><b>Step 2</b> — Enable Developer mode &amp; <b>Load unpacked</b></sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/media/ss-keepit.jpg" alt="Confirm New Tab Change" width="100%" />
      <br />
      <sub><b>Step 3</b> — Open a New Tab and click <b>Keep it</b></sub>
    </td>
  </tr>
</table>

---

## 🎬 Video Tutorial

<p align="center">
  <a href="docs/media/aether-install-tutorial.mp4">
    <img src="docs/media/poster.jpg" alt="Watch Aether Installation Video Tutorial" width="85%" />
  </a>
  <br />
  <a href="docs/media/aether-install-tutorial.mp4"><b>Watch Installation Tutorial (1080p MP4 · 8.9 MB)</b></a> ·
  <a href="docs/media/subtitles_en.srt">English Subtitles (.srt)</a>
</p>

---

## 📥 Installation (Download &amp; Unzip)

<p align="center">
  <a href="https://github.com/abaz1d/Aether/releases/latest">
    <img src="https://img.shields.io/badge/Download%20from-GitHub%20Releases-238636?style=for-the-badge&logo=github" alt="Download from GitHub Releases" height="40" />
  </a>
</p>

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

## 🛠️ Development &amp; Build

```bash
npm install        # install dependencies
npm run dev        # run Vite dev server
npm run typecheck  # TypeScript check (tsc --noEmit)
npm test           # run unit tests (50/50)
npm run pack       # build dist/ and generate aether-chromium.zip
```

---

## 📄 Documentation

| Document | Description |
| :--- | :--- |
| [CHANGELOG.md](CHANGELOG.md) | Release notes &amp; version history |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Local setup, dev workflow &amp; PR checklist |
| [PRIVACY.md](PRIVACY.md) | Local storage, manifest permissions &amp; network transparency |
| [SECURITY.md](SECURITY.md) | Security model &amp; vulnerability reporting |

---

## 🔒 Privacy

All preferences, personal API tokens, and cached widget states stay **100% locally** in your browser (`chrome.storage.local`). Aether uses zero analytics or third-party trackers — see [PRIVACY.md](PRIVACY.md) for the full breakdown of permissions and direct API endpoints.
