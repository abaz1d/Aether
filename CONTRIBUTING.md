# Contributing to Aether

Thank you for helping improve **Aether • Atmospheric Glass New Tab**!

## Local Setup

1. Clone the repository and install dependencies (Node.js 20+ recommended):
   ```bash
   git clone https://github.com/abaz1d/Aether.git
   cd Aether
   npm install
   ```
2. Start the development preview server:
   ```bash
   npm run dev
   ```
3. Build the Chrome extension (`dist/`) and test it directly in Chrome:
   ```bash
   npm run build
   ```
   Then open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the generated `dist/` directory.

## Quality Checks Before Opening a PR

Run both checks locally and ensure they exit cleanly:

```bash
npm run typecheck
npm test
```

If your change affects extension packaging or `public/manifest.json`, also verify the release archive builds cleanly:

```bash
npm run pack
```

## Project Layout

- `src/` — React + TypeScript application source, hooks, components, and styling
- `public/` — Manifest V3 (`manifest.json`), extension icons, and static assets
- `scripts/` — Extension packaging helpers (`pack.mjs`)
- `tests/` — Automated unit test suite
- `.github/workflows/` — Tag-triggered GitHub Release build workflow
- `docs/media/` — Installation video tutorial and thumbnail assets
