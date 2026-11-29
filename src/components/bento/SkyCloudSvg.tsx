import { memo } from "react";
import type { SkyTimePhase, SkyWeatherCondition } from "../../lib/weather";

interface SkyCloudSvgProps {
  id: string;
  timePhase: SkyTimePhase;
  condition: SkyWeatherCondition;
  variant?: "bank" | "wisp";
}

interface CloudPalette {
  top: string;
  mid: string;
  base: string;
  rim: string;
}

function getCloudPalette(timePhase: SkyTimePhase, condition: SkyWeatherCondition): CloudPalette {
  if (condition === "storm") {
    return timePhase === "night"
      ? { top: "#64748b", mid: "#334155", base: "#172036", rim: "#94a3b8" }
      : { top: "#94a3b8", mid: "#4e5d7d", base: "#273352", rim: "#cbd5e1" };
  }
  if (condition === "heavy_rain" || condition === "rain") {
    return timePhase === "night"
      ? { top: "#7c8ea8", mid: "#415273", base: "#1f2a44", rim: "#a5b8d4" }
      : { top: "#b8cae3", mid: "#6d83aa", base: "#3d4e73", rim: "#dde8f7" };
  }
  if (condition === "drizzle") {
    return timePhase === "night"
      ? { top: "#8da1be", mid: "#4c5f82", base: "#253252", rim: "#b7c9e2" }
      : { top: "#cfe0f5", mid: "#859ec4", base: "#51658f", rim: "#ebf3fc" };
  }
  if (condition === "fog") {
    return timePhase === "night"
      ? { top: "#9aaec7", mid: "#5c6f8c", base: "#32405c", rim: "#c4d3e6" }
      : { top: "#e6eef7", mid: "#b0c1d6", base: "#788aa6", rim: "#f8fafc" };
  }
  if (condition === "cloudy") {
    if (timePhase === "evening") {
      return { top: "#f3c5b8", mid: "#9183a6", base: "#4d4c73", rim: "#fde2d4" };
    }
    if (timePhase === "night") {
      return { top: "#9fb5d6", mid: "#4e638c", base: "#243154", rim: "#c8daf2" };
    }
    return { top: "#e2eeff", mid: "#96b2db", base: "#5b719e", rim: "#f8fbff" };
  }
  if (timePhase === "evening") {
    return { top: "#ffedd5", mid: "#e8a598", base: "#6f6494", rim: "#fed7aa" };
  }
  if (timePhase === "morning") {
    return { top: "#fffdf5", mid: "#c7e2ff", base: "#7391c4", rim: "#fef3c7" };
  }
  if (timePhase === "night") {
    return { top: "#cde0fa", mid: "#637aa8", base: "#2a385e", rim: "#e0ecff" };
  }
  return { top: "#ffffff", mid: "#bfe0fe", base: "#6c89bd", rim: "#ffffff" };
}

export const SkyCloudSvg = memo(function SkyCloudSvg({
  id,
  timePhase,
  condition,
  variant = "bank",
}: SkyCloudSvgProps) {
  const palette = getCloudPalette(timePhase, condition);
  const isStorm = condition === "storm";

  if (variant === "wisp") {
    return (
      <svg viewBox="-20 -16 240 92" width="100%" height="100%" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id={`${id}-wisp-a`} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={palette.rim} stopOpacity="0.62" />
            <stop offset="52%" stopColor={palette.mid} stopOpacity="0.28" />
            <stop offset="100%" stopColor={palette.base} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`${id}-wisp-b`} cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor={palette.top} stopOpacity="0.54" />
            <stop offset="55%" stopColor={palette.mid} stopOpacity="0.22" />
            <stop offset="100%" stopColor={palette.base} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="64" cy="36" rx="54" ry="20" fill={`url(#${id}-wisp-b)`} />
        <ellipse cx="116" cy="28" rx="60" ry="24" fill={`url(#${id}-wisp-a)`} />
        <ellipse cx="164" cy="37" rx="48" ry="18" fill={`url(#${id}-wisp-b)`} />
      </svg>
    );
  }

  return (
    <svg viewBox="-24 -22 248 134" width="100%" height="100%" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-body`} x1="32%" y1="0%" x2="62%" y2="100%">
          <stop offset="0%" stopColor={palette.top} />
          <stop offset="48%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.base} />
        </linearGradient>
        <radialGradient id={`${id}-crown`} cx="38%" cy="18%" r="76%">
          <stop offset="0%" stopColor={palette.rim} />
          <stop offset="55%" stopColor={palette.top} />
          <stop offset="100%" stopColor={palette.mid} stopOpacity="0.92" />
        </radialGradient>
        <radialGradient id={`${id}-haze`} cx="50%" cy="52%" r="50%">
          <stop offset="0%" stopColor={palette.mid} stopOpacity="0.46" />
          <stop offset="55%" stopColor={palette.mid} stopOpacity="0.16" />
          <stop offset="100%" stopColor={palette.base} stopOpacity="0" />
        </radialGradient>
        {isStorm ? (
          <radialGradient id={`${id}-storm-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.85" />
            <stop offset="60%" stopColor="#7dd3fc" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0" />
          </radialGradient>
        ) : null}
      </defs>

      {/* Soft atmospheric halo around cloud with zero SVG Gaussian filter overhead */}
      <ellipse cx="102" cy="54" rx="108" ry="48" fill={`url(#${id}-haze)`} />

      <g>
        <ellipse cx="50" cy="60" rx="34" ry="22" fill={`url(#${id}-body)`} />
        <ellipse cx="152" cy="60" rx="32" ry="21" fill={`url(#${id}-body)`} />
        <circle cx="72" cy="40" r="28" fill={`url(#${id}-crown)`} />
        <circle cx="110" cy="34" r="34" fill={`url(#${id}-crown)`} />
        <circle cx="138" cy="46" r="24" fill={`url(#${id}-body)`} />
        <rect x="40" y="48" width="122" height="34" rx="17" fill={`url(#${id}-body)`} />
      </g>

      {/* Subtle internal sheet-lightning glow reactive to --storm-lightning */}
      {isStorm ? (
        <ellipse
          cx="104"
          cy="48"
          rx="68"
          ry="28"
          fill={`url(#${id}-storm-glow)`}
          style={{ opacity: "calc(var(--storm-lightning, 0) * 0.72)" }}
        />
      ) : null}
    </svg>
  );
});
