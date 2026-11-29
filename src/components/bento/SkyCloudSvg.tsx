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
          <linearGradient id={`${id}-wisp`} x1="20%" y1="0%" x2="75%" y2="100%">
            <stop offset="0%" stopColor={palette.rim} stopOpacity="0.9" />
            <stop offset="52%" stopColor={palette.mid} stopOpacity="0.65" />
            <stop offset="100%" stopColor={palette.base} stopOpacity="0" />
          </linearGradient>
          <filter id={`${id}-blur`} x="-20%" y="-30%" width="140%" height="160%">
            <feGaussianBlur stdDeviation="4.5" />
          </filter>
        </defs>
        <g filter={`url(#${id}-blur)`}>
          <ellipse cx="64" cy="36" rx="46" ry="16" fill={`url(#${id}-wisp)`} />
          <ellipse cx="116" cy="28" rx="52" ry="19" fill={`url(#${id}-wisp)`} />
          <ellipse cx="164" cy="37" rx="40" ry="14" fill={`url(#${id}-wisp)`} />
        </g>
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
          <stop offset="0%" stopColor={palette.mid} stopOpacity="0.52" />
          <stop offset="100%" stopColor={palette.base} stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`} x="-22%" y="-24%" width="144%" height="148%">
          <feGaussianBlur stdDeviation="5.5" />
        </filter>
        <filter id={`${id}-feather`} x="-10%" y="-12%" width="120%" height="124%">
          <feGaussianBlur stdDeviation="1.4" />
        </filter>
      </defs>

      {/* Soft atmospheric halo around cloud so edges dissolve smoothly into the sky */}
      <ellipse
        cx="102"
        cy="54"
        rx="98"
        ry="42"
        fill={`url(#${id}-haze)`}
        filter={`url(#${id}-soft)`}
      />

      {/* Main layered cloud silhouette with slightly feathered contour */}
      <g filter={`url(#${id}-feather)`}>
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
          rx="62"
          ry="24"
          fill="#bae6fd"
          filter={`url(#${id}-soft)`}
          style={{ opacity: "calc(var(--storm-lightning, 0) * 0.72)" }}
        />
      ) : null}
    </svg>
  );
});
