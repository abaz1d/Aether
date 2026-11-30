# Free Distribution Guide for Aether (3 Zero-Cost Channels)

This guide covers publishing **Aether • Atmospheric Glass New Tab** across three completely free distribution channels without paying the $5 Chrome Web Store fee.

---

## Step 0: Build the Distribution Packages

Run from `/Users/traspac/Documents/riset/aether`:

```bash
npm run pack
```

This generates:
- `aether-chromium.zip` (for **GitHub Releases** & **Microsoft Edge Add-ons**)
- `aether-firefox.zip` (for **Mozilla Firefox Add-ons**)

---

## 1. GitHub Releases (Free, Instant)

1. Push the repository to GitHub.
2. Open the **Releases** tab ➔ click **Draft a new release**.
3. Create a version tag (e.g., `v2.2.0`).
4. Attach both **`aether-chromium.zip`** and **`aether-firefox.zip`**.
5. Reference the **Installation Guide** in [README.md](README.md) in the release notes.

---

## 2. Microsoft Edge Add-ons ($0 Registration, Official Store)

Microsoft Edge runs Chromium MV3, so `aether-chromium.zip` works out of the box.

1. Sign in to [Microsoft Partner Center — Edge](https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview) with a Microsoft account (free).
2. Click **Create new extension** and upload **`aether-chromium.zip`**.
3. Under **Store listings**, copy the English title, short description, and detailed description from [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md).
4. Upload the `128x128` icon (`public/icons/icon-128.png`) and at least 1 screenshot (`1280x800` or `640x400`).
5. Under **Notes for certification**, paste the permissions justification table from [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md).
6. For **Privacy Policy URL**, link directly to the **Privacy Policy** section of your public GitHub `README.md`.

---

## 3. Mozilla Firefox Add-ons / AMO ($0 Registration, Official Store)

`npm run pack` produces `aether-firefox.zip` patched for Firefox MV3 (`background.scripts` and `browser_specific_settings.gecko.id`).

1. Sign in to [Mozilla Add-ons Developer Hub](https://addons.mozilla.org/developers/) (free).
2. Click **Submit a New Add-on** ➔ select **On this site** ➔ upload **`aether-firefox.zip`**.
3. **Important (Source Code Submission):** Because this project bundles TypeScript/React with Vite, AMO asks *"Does your add-on require source code review?"*.
   - Select **Yes** and create a clean source archive:
     ```bash
     git archive --format=zip -o aether-source.zip HEAD
     ```
   - Include these build instructions for the reviewer:
     ```text
     Environment: Node.js 20+ / npm
     Commands:
     npm ci
     npm run pack
     Output: aether-firefox.zip
     ```
4. Copy the store listing text, icon, and screenshots from [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) and submit for review.
