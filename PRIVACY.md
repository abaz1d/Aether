# Privacy Policy — Aether

**Last updated:** November 30, 2026

**Aether • Atmospheric Glass New Tab** is built as a client-only browser extension. Your settings, workspace shortcuts, and tokens never leave your browser except to talk directly to the APIs you configure.

## Data Storage
- **100% Local:** Preferences, widget configuration, cached weather/prayer schedules, and optional personal tokens (GitHub/GitLab) are stored locally using the browser's `storage` API (`chrome.storage.local` / `localStorage`).
- **No Analytics or Telemetry:** Aether does not collect usage metrics, crash reports, advertising identifiers, or browsing history.

## Browser Permissions (`public/manifest.json`)
| Permission | Why it is requested |
| :--- | :--- |
| `storage` | Save your dashboard preferences, locations, and integration settings locally. |
| `alarms` & `notifications` | Trigger prayer time reminders and scheduled background refreshes. |
| `geolocation` | Detect local coordinates for weather forecasts and prayer schedules (optional; manual city search also supported). |
| `optional_host_permissions` (`http://*/*`, `https://*/*`) | Granted only if you add custom local/self-hosted API endpoints or dev services to monitor. |
| `optional_permissions` (`tabs`, `bookmarks`, `history`, `favicon`) | Asked once, the first time you click into the search box (or run the `tab `, `b ` or `h ` command). Also used for the suggestions under the search box while you type; `favicon` shows each site's icon from the browser's local cache. Matching happens locally in your browser; nothing is sent anywhere. |

## Network Connections
Requests are sent **directly from your browser** to public/configured endpoints:
- **Weather & Geocoding:** `api.open-meteo.com`, `geocoding-api.open-meteo.com`, `api.bigdatacloud.net`, `ipinfo.io`
- **Prayer Times:** `api.myquran.com`, `api.aladhan.com`
- **Developer & Security Feeds:** `api.github.com`, `gitlab.com`, `api.osv.dev`, `nodejs.org`, `www.cisa.gov`
- **Local Services Check:** `http://localhost/*`, `http://127.0.0.1/*` (only checks local endpoints you monitor)

No developer-operated intermediary backend receives or logs any of these requests.
