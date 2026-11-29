import { memo } from "react";
import { formatYmd } from "../lib/sholatCore";
import { sanitizeWallpaperUrl } from "../lib/storage";
import type { SkyTimePhase, SkyWeatherCondition } from "../lib/weather";
import type { WallpaperPreset, WeatherMood } from "../types";

interface WallpaperLayerProps {
  preset: WallpaperPreset;
  animated: boolean;
  customWallpaper: string;
  weatherMood: WeatherMood;
  timePhase?: SkyTimePhase;
  weatherCondition?: SkyWeatherCondition;
}

/**
 * "Angkasa ke Bumi": continues Chrome's dark toolbar as outer space, curves through Earth's
 * atmospheric limb, and settles onto layered Earth terrain. Weather stays inside Earth's band.
 */
const OrbitScene = memo(function OrbitScene() {
  return (
    <>
      <div className="orbit-sky" />
      <div className="orbit-stars">
        <div className="orbit-stars-a" />
        <div className="orbit-stars-b" />
        <div className="orbit-stars-c" />
        <div className="orbit-stars-d" />
        <span className="orbit-meteor m1" />
        <span className="orbit-meteor m2" />
      </div>
      <div className="orbit-aurora">
        <div className="orbit-aurora-glow" />
        <div className="orbit-aurora-curtain c1" />
        <div className="orbit-aurora-curtain c2" />
        <div className="orbit-aurora-curtain c3" />
      </div>
      <div className="orbit-limb" />
      <div className="orbit-wx" />
      <svg
        className="orbit-ground"
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="orbit-g-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--o-far)" />
            <stop offset="100%" stopColor="var(--o-far-b)" />
          </linearGradient>
          <linearGradient id="orbit-g-mid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--o-mid)" />
            <stop offset="100%" stopColor="var(--o-mid-b)" />
          </linearGradient>
          <linearGradient id="orbit-g-near" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--o-near)" />
            <stop offset="100%" stopColor="var(--o-near-b)" />
          </linearGradient>
          <linearGradient id="orbit-g-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--o-haze)" stopOpacity="0" />
            <stop offset="52%" stopColor="var(--o-haze)" stopOpacity="0.65" />
            <stop offset="100%" stopColor="var(--o-haze)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className="orbit-hill-far"
          d="M0 124 L 96 106 L 188 114 L 284 86 L 368 98 L 464 78 L 552 96 L 648 84 L 742 102 L 840 80 L 936 96 L 1038 74 L 1136 92 L 1228 82 L 1326 98 L 1440 88 L1440 280 L0 280 Z"
          fill="url(#orbit-g-far)"
        />
        <rect x="0" y="96" width="1440" height="86" fill="url(#orbit-g-haze)" />
        <path
          className="orbit-hill-mid"
          d="M0 166 C 110 144 210 134 335 148 C 460 162 560 130 695 128 C 825 126 925 154 1055 148 C 1185 142 1310 124 1440 138 L1440 280 L0 280 Z"
          fill="url(#orbit-g-mid)"
        />
        <g className="orbit-city">
          <circle cx="174" cy="176" r="1.4" /><circle cx="192" cy="179" r="1.0" />
          <circle cx="216" cy="174" r="1.3" /><circle cx="244" cy="178" r="1.1" />
          <circle cx="520" cy="158" r="1.3" /><circle cx="546" cy="155" r="1.5" />
          <circle cx="572" cy="160" r="1.1" /><circle cx="598" cy="157" r="1.3" />
          <circle cx="964" cy="168" r="1.4" /><circle cx="992" cy="164" r="1.1" />
          <circle cx="1018" cy="169" r="1.2" /><circle cx="1238" cy="158" r="1.5" />
          <circle cx="1266" cy="155" r="1.2" /><circle cx="1294" cy="160" r="1.1" />
        </g>
        <path
          className="orbit-hill-near"
          d="M0 212 C 138 188 265 182 405 198 C 545 214 652 192 795 188 C 942 184 1058 208 1200 202 C 1312 197 1384 184 1440 189 L1440 280 L0 280 Z"
          fill="url(#orbit-g-near)"
        />
      </svg>
    </>
  );
});

export const WallpaperLayer = memo(function WallpaperLayer({
  preset,
  animated,
  customWallpaper,
  weatherMood,
  timePhase,
  weatherCondition,
}: WallpaperLayerProps) {
  const daySeed = formatYmd(new Date());
  const safeCustom = preset === "custom" ? sanitizeWallpaperUrl(customWallpaper) : "";
  const imageUrl =
    preset === "picsum"
      ? `https://picsum.photos/seed/${daySeed}/1920/1080`
      : safeCustom;

  return (
    <div
      className="wallpaper-layer"
      data-preset={preset}
      data-weather-mood={weatherMood}
      data-time-phase={weatherMood !== "none" ? timePhase : undefined}
      data-weather-condition={weatherMood !== "none" ? weatherCondition : undefined}
      data-sky-phase={timePhase ?? "day"}
      data-animated={String(animated)}
      aria-hidden="true"
    >
      {preset === "orbit" ? <OrbitScene /> : null}
      <div className="wallpaper-mesh">
        <div className="wallpaper-orb orb-1" />
        <div className="wallpaper-orb orb-2" />
      </div>
      <div
        className={`wallpaper-image${imageUrl ? " active" : ""}`}
        style={imageUrl ? { backgroundImage: `url("${imageUrl}")` } : undefined}
      />
      <div className="wallpaper-scrim" />
    </div>
  );
});
