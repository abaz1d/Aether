# Changelog

All notable changes to **Aether • Atmospheric Glass New Tab** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-12-04

### Added
- **Browser Search & Live Suggestions**: Search and jump directly to open tabs (`tab `), bookmarks (`b `), and browsing history (`h `) with inline as-you-type suggestions, host favicons (`chrome://_favicon`), and one-time optional permission prompts (`tabs`, `bookmarks`, `history`, `favicon`).
- **Two New Wallpaper Presets**:
  - **Mercusuar Monokrom (`beacon`)**: Original monochrome SVG/CSS coastal lighthouse with calm sea ripples and a sweeping beam responsive to time of day and weather.
  - **About You (1975) (`aboutyou`)**: Dedicated atmospheric scene integrated into `HeroCenterCard` and wallpaper layer.
- **Firefox Package Compatibility**: `scripts/pack.mjs` automatically strips Chrome-only `favicon` from `optional_permissions` when building `aether-firefox.zip`.

### Updated
- **Documentation & Privacy**: Updated `PRIVACY.md` with optional browser search permissions and updated `README.md` features.

## [0.1.0] - 2026-11-30

### Added
- **Atmospheric Liquid Glass UI**: Dynamic aurora backdrop, animated sky props, rounded display clock, and command-friendly search bar (`/`, `?` shortcuts).
- **Weather & Prayer Times**: Automatic or manual location weather (`Open-Meteo`) and daily prayer countdown (`MyQuran` / `Aladhan`) with notification alarms.
- **Developer Cockpit & Security Feeds**: GitHub/GitLab activity tracking, localhost/service monitoring, and live vulnerability ticker (`OSV.dev`, `Node.js`, `CISA KEV`).
- **One-Click Release Packaging**: `npm run pack` script (`scripts/pack.mjs`) and automated GitHub Actions release workflow (`.github/workflows/release.yml`) producing ready-to-load `aether-chromium.zip`.
- **Installation Walkthrough Media**: Tutorial video (`docs/media/aether-install-tutorial.mp4`), poster preview, and English subtitles (`docs/media/subtitles_en.srt`).
