# Chrome Web Store Listing — Aether

> Last Updated: 2026-11-30

This document holds all store listing metadata, descriptions, permission justifications, and privacy disclosures ready to copy-paste into the **Chrome Web Store Developer Dashboard** (and **Microsoft Edge Add-ons** / **Mozilla Add-ons**).

---

## Store Listing

**Extension Name** [REQUIRED]
```text
Aether • Atmospheric Glass New Tab
```
*(34 characters, CWS limit: 75 characters)*

**Short Description** [REQUIRED]
```text
Liquid glass new tab dashboard with atmospheric clock, dev commit tracker, localhost monitor, weather, and prayer times.
```
*(121 characters, CWS limit: 132 characters)*

**Detailed Description** [REQUIRED]
```text
Aether transforms your browser's New Tab page into an atmospheric Apple Liquid Glass developer productivity dashboard.

Designed for developers, engineers, and professionals who want a calm, functional start page to keep track of their daily workflow at a glance.

KEY FEATURES:
• Atmospheric Glass Clock: Dynamic analog & digital clock with real-time atmospheric lighting simulation.
• Dev Work Cockpit: Track daily commits and merge requests from GitHub and GitLab (including self-hosted GitLab instances) directly from your new tab.
• Localhost & Port Monitor: Check active local development servers and ports (such as Vite, Next.js, Docker, or local APIs) instantly.
• Security & CVE Watch: Stay aware of active software vulnerabilities via CISA KEV and OSV feeds.
• Atmospheric Weather: Real-time local weather forecasts powered by Open-Meteo with ambient visual effects.
• Accurate Prayer Times: Automatic prayer schedule calculations based on your location with timely browser notifications.
• Multi-Engine Search Omnibox: Quick search shortcuts for Google, DuckDuckGo, GitHub, and developer documentation.
• Quick Launch & Shortcuts: Save favorite bookmarks and daily tools on clean glass cards.

PRIVACY & SECURITY:
Aether is built with a strict privacy-first architecture:
1. Zero third-party trackers or commercial analytics.
2. All preferences, API tokens (GitHub/GitLab), and cached items are stored 100% locally in your browser.
3. Location access is used strictly on-device to fetch local weather forecasts and compute prayer times.
```

**Category** [REQUIRED]
```text
Developer Tools (or Productivity)
```

**Single Purpose** [REQUIRED]
```text
Provides a New Tab productivity dashboard displaying an atmospheric clock, developer activity monitor, localhost port status, weather, and prayer times.
```

**Primary Language** [REQUIRED]
```text
English
```

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename / Notes |
|-------|-----------|--------|------------------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `public/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 or 640×400 | ⬜ Needs capture | Main New Tab dashboard view |
| Screenshot 2 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Needs capture | Dev Cockpit (GitHub/GitLab & Port monitor) |
| Screenshot 3 [RECOMMENDED] | 1280×800 or 640×400 | ⬜ Needs capture | Liquid Glass customization & settings |
| Small Promo Tile [RECOMMENDED] | 440×280 | ⬜ Optional | Store showcase promo tile |

---

## Permissions Justification

*Copy these explanations into the Permissions Justification fields during store submission:*

| Permission | Type | Reviewer Justification |
|------------|------|------------------------|
| `storage` | permissions | Stores user preferences, theme settings, monitored localhost ports, and local data cache inside the browser. |
| `alarms` | permissions | Schedules periodic background updates for weather forecasts and upcoming prayer time alerts. |
| `notifications` | permissions | Displays desktop notifications when a scheduled prayer time arrives or is approaching. |
| `geolocation` | permissions | Reads the user's device coordinates locally to compute accurate prayer times and fetch local weather. |
| `https://api.myquran.com/*` | host_permissions | Fetches prayer schedules for Indonesian cities when Indonesian mode is selected. |
| `https://api.aladhan.com/*` | host_permissions | Fetches global prayer schedules based on latitude and longitude. |
| `https://api.open-meteo.com/*` | host_permissions | Fetches local weather conditions and temperature forecasts. |
| `https://geocoding-api.open-meteo.com/*` | host_permissions | Resolves city names for weather and prayer schedule configuration. |
| `https://api.bigdatacloud.net/*` | host_permissions | Performs reverse geocoding to display the local city name from coordinates. |
| `https://ipinfo.io/*` | host_permissions | Provides approximate IP-based city fallback when the user declines direct GPS access. |
| `https://api.github.com/*` | host_permissions | Fetches daily commit and contribution summaries for the user's GitHub account in the Dev Cockpit. |
| `https://gitlab.com/*` | host_permissions | Fetches the user's merge requests, commits, and pipeline status on GitLab. |
| `https://api.osv.dev/*` | host_permissions | Queries open-source vulnerability advisories in the Security & CVE Watch widget. |
| `https://nodejs.org/*` | host_permissions | Checks active Node.js LTS release versions in the developer security widget. |
| `https://www.cisa.gov/*` | host_permissions | Fetches the CISA Known Exploited Vulnerabilities (KEV) catalog in the security widget. |
| `http://localhost/*` & `http://127.0.0.1/*` | host_permissions | Probes user-configured local ports (e.g., 3000, 5173, 8080) to show whether local dev servers are running. |
| `optional_host_permissions` (`https://*/*`, `http://*/*`) | optional_host_permissions | Requested only upon explicit user action when connecting a custom self-hosted GitLab server URL. |

---

## Privacy & Data Use (Data Disclosure Form)

- **Does the extension collect user data?**: **No** (The extension does not collect, log, or transmit user data to any developer-owned server).
- **All data is processed client-side** and persisted in `chrome.storage.local`.

### Data Use Certifications:
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes
