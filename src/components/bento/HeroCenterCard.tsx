import { memo, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { Glass } from "glisse";
import {
  describeWeatherCode,
  formatTemp,
  resolveWeatherSceneProfile,
  type WeatherSceneProfile,
} from "../../lib/weather";
import type {
  CommitFeedResult,
  DevSettings,
  HeroSceneMode,
  NetworkStatusResult,
  PortCheckResult,
  SearchEngineId,
  ThemeMode,
  WallpaperPreset,
  WeatherData,
  WeatherLocation,
  WeatherMood,
  WeatherUnit,
} from "../../types";
import type { VoiceLang } from "../../types";
import { HeroSearch } from "../HeroSearch";
import { PrayerCountdown } from "../PrayerCountdown";
import { LiquidClock } from "../LiquidClock";
import { AiPetsParade } from "./AiPetsParade";
import { FloatingBoyRig } from "./FloatingBoyRig";
import { SkyDevSatellite, SkyGitUfo } from "./HeroDevCompanions";
import { SkyCloudSvg } from "./SkyCloudSvg";
import { WeatherAtmosphereCanvas } from "./WeatherAtmosphereCanvas";

interface HeroCenterCardProps {
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  showGreeting: boolean;
  engine: SearchEngineId;
  gitlabUrl: string;
  theme: ThemeMode;
  heroScene: HeroSceneMode;
  wallpaperPreset: WallpaperPreset;
  weatherReactiveBg: boolean;
  weather: WeatherData | null;
  weatherOffline: boolean;
  weatherLocation: WeatherLocation;
  weatherUnit: WeatherUnit;
  weatherMood: WeatherMood;
  simulatedHour?: number | null;
  companionHints: string[];
  /** Epoch ms of the next prayer; the first companion hint is that prayer. */
  nextPrayerAt: number | null;
  voiceLang: VoiceLang;
  localhostPorts: number[];
  portResults: PortCheckResult[];
  portsLoading: boolean;
  networkStatus: NetworkStatusResult | null;
  networkLoading: boolean;
  devSettings: DevSettings;
  commitFeed: CommitFeedResult | null;
  commitsLoading: boolean;
  onEngineChange: (engine: SearchEngineId) => void;
  onCycleTheme: () => void;
  onHeroSceneChange: (mode: HeroSceneMode) => void;
  onSelectWallpaper: (preset: WallpaperPreset) => void;
  onToggleWeatherReactive: () => void;
  onPreviewPrayerAlert: () => void;
  onOpenSettings: () => void;
  onOpenWeatherSettings: () => void;
  onRefreshPorts: () => void;
  onAddPort: (port: number) => void;
  onRemovePort: (port: number) => void;
  onRefreshNetwork: () => void;
  onRefreshCommits: () => void;
  onOpenDevSettings: () => void;
}

function SkyCelestial({
  isNight,
  soft = false,
  hiddenBehindCloud = false,
  idSuffix,
}: {
  isNight: boolean;
  soft?: boolean;
  hiddenBehindCloud?: boolean;
  idSuffix: string;
}) {
  if (isNight) {
    return (
      <svg
        className={`sky-moon-3d${soft ? " is-soft" : ""}${hiddenBehindCloud ? " is-veiled" : ""}`}
        viewBox="0 0 64 64"
        fill="none"
      >
        <defs>
          <radialGradient id={`moon-3d-${idSuffix}`} cx="30%" cy="28%" r="75%">
            <stop offset="0%" stopColor="#fffef0" />
            <stop offset="58%" stopColor="#fde68a" />
            <stop offset="100%" stopColor="#d97706" />
          </radialGradient>
          <mask id={`moon-mask-${idSuffix}`}>
            <rect width="64" height="64" fill="#fff" />
            <circle cx="43" cy="22" r="18" fill="#000" />
          </mask>
        </defs>
        <circle
          cx="32"
          cy="32"
          r="22"
          fill={`url(#moon-3d-${idSuffix})`}
          mask={`url(#moon-mask-${idSuffix})`}
        />
      </svg>
    );
  }

  return (
    <div
      className={`sky-sun-wrap${soft ? " is-soft" : ""}${hiddenBehindCloud ? " is-veiled" : ""}`}
    >
      <span className="sky-sun-aura" />
      <img
        src="/assets/sky-sun.webp"
        alt=""
        decoding="async"
        className="sky-sun-3d"
      />
    </div>
  );
}

function UnifiedSkyScene({
  profile,
  hostRef,
}: {
  profile: WeatherSceneProfile;
  hostRef: RefObject<HTMLElement | null>;
}) {
  const celestialRef = useRef<HTMLDivElement>(null);
  const isNight = profile.timePhase === "night";
  const cond = profile.condition;
  const isDenseSky =
    cond === "cloudy" ||
    cond === "fog" ||
    cond === "drizzle" ||
    cond === "rain" ||
    cond === "heavy_rain" ||
    cond === "storm";
  const isRainySky =
    cond === "drizzle" ||
    cond === "rain" ||
    cond === "heavy_rain" ||
    cond === "storm";
  const isVeiledCelestial = cond === "cloudy" || cond === "fog" || cond === "drizzle";

  return (
    <div className="hero-sky-scene" aria-hidden="true">
      <WeatherAtmosphereCanvas
        profile={profile}
        hostRef={hostRef}
        celestialRef={celestialRef}
      />

      {cond === "fog" ? <div className="sky-fog-veil" /> : null}
      {cond === "storm" ? <div className="sky-storm-flash" /> : null}

      {!isRainySky ? (
        <div ref={celestialRef} className="sky-celestial-anchor">
          <SkyCelestial
            isNight={isNight}
            soft={cond !== "clear"}
            hiddenBehindCloud={isVeiledCelestial}
            idSuffix="main"
          />
        </div>
      ) : null}

      {/* Broad flanking sky clouds & overcast deck (never stacked identically under companions) */}
      {isDenseSky ? (
        <>
          <div className="sky-cloud-3d cloud-upper-left">
            <SkyCloudSvg
              id="hero-cloud-ul"
              timePhase={profile.timePhase}
              condition={cond}
            />
          </div>
          <div className="sky-cloud-3d cloud-upper-right">
            <SkyCloudSvg
              id="hero-cloud-ur"
              timePhase={profile.timePhase}
              condition={cond}
            />
          </div>
        </>
      ) : null}

      <div className="sky-cloud-3d cloud-flank-left">
        <SkyCloudSvg
          id="hero-cloud-fl"
          timePhase={profile.timePhase}
          condition={cond}
          variant="wisp"
        />
      </div>

      <div className="sky-cloud-3d cloud-flank-right">
        <SkyCloudSvg
          id="hero-cloud-fr"
          timePhase={profile.timePhase}
          condition={cond}
          variant="wisp"
        />
      </div>
    </div>
  );
}

interface RaySpec {
  t0: number;
  t1: number;
  b0: number;
  b1: number;
  grad: string;
  opacity?: number;
}

const SOFT_RAYS: readonly RaySpec[] = [
  { t0: 0.005, t1: 0.08, b0: 0.0, b1: 0.14, grad: "url(#visor-ray-bright)" },
  { t0: 0.13, t1: 0.25, b0: 0.12, b1: 0.3, grad: "url(#visor-ray-mid)" },
  { t0: 0.3, t1: 0.38, b0: 0.28, b1: 0.44, grad: "url(#visor-ray-mid)" },
  { t0: 0.44, t1: 0.59, b0: 0.42, b1: 0.64, grad: "url(#visor-ray-bright)" },
  { t0: 0.65, t1: 0.74, b0: 0.62, b1: 0.76, grad: "url(#visor-ray-mid)" },
  { t0: 0.79, t1: 0.9, b0: 0.74, b1: 0.9, grad: "url(#visor-ray-mid)" },
  { t0: 0.93, t1: 0.998, b0: 0.88, b1: 1.0, grad: "url(#visor-ray-bright)" },
];

const CRISP_RAYS: readonly RaySpec[] = [
  { t0: 0.01, t1: 0.036, b0: 0.02, b1: 0.09, grad: "url(#visor-ray-fine)" },
  { t0: 0.175, t1: 0.2, b0: 0.18, b1: 0.25, grad: "url(#visor-ray-fine)", opacity: 0.65 },
  { t0: 0.495, t1: 0.53, b0: 0.48, b1: 0.58, grad: "url(#visor-ray-fine)", opacity: 0.75 },
  { t0: 0.83, t1: 0.858, b0: 0.8, b1: 0.88, grad: "url(#visor-ray-fine)", opacity: 0.65 },
  { t0: 0.968, t1: 0.996, b0: 0.91, b1: 1.0, grad: "url(#visor-ray-fine)" },
];

const SPARK_DOTS: readonly { u: number; v: number; r: number }[] = [
  { u: 0.24, v: 0.24, r: 1.4 },
  { u: 0.48, v: 0.18, r: 1.6 },
  { u: 0.62, v: 0.28, r: 1.3 },
  { u: 0.78, v: 0.22, r: 1.5 },
];

const GRAD_IDS = ["visor-beam-fill", "visor-ray-bright", "visor-ray-mid", "visor-ray-fine"] as const;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const HeroCenterCard = memo(function HeroCenterCard({
  userName,
  clock24h,
  showSeconds,
  showGreeting,
  engine,
  gitlabUrl,
  theme,
  heroScene,
  wallpaperPreset,
  weatherReactiveBg,
  weather,
  weatherOffline,
  weatherLocation,
  weatherUnit,
  weatherMood,
  simulatedHour = null,
  companionHints,
  nextPrayerAt,
  voiceLang,
  localhostPorts,
  portResults,
  portsLoading,
  networkStatus,
  networkLoading,
  devSettings,
  commitFeed,
  commitsLoading,
  onEngineChange,
  onCycleTheme,
  onHeroSceneChange,
  onSelectWallpaper,
  onToggleWeatherReactive,
  onPreviewPrayerAlert,
  onOpenSettings,
  onOpenWeatherSettings,
  onRefreshPorts,
  onAddPort,
  onRemovePort,
  onRefreshNetwork,
  onRefreshCommits,
  onOpenDevSettings,
}: HeroCenterCardProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const clipRef = useRef<HTMLDivElement>(null);
  const rigWrapRef = useRef<HTMLDivElement>(null);
  const searchAnchorRef = useRef<HTMLDivElement>(null);
  const beamSvgRef = useRef<SVGSVGElement>(null);
  const rafRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const boostBeamUntilRef = useRef(0);

  const [isSearching, setIsSearching] = useState(false);
  const [isWaving, setIsWaving] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);

  const isFloatingScene = heroScene === "antigravity";

  useEffect(() => {
    let lastViewBox = "";
    let lastCoords: number[] | null = null;

    const syncBeamGeometry = () => {
      const clipEl = clipRef.current;
      const rigEl = rigWrapRef.current;
      const anchorEl = searchAnchorRef.current;
      const svgEl = beamSvgRef.current;
      if (!clipEl || !rigEl || !anchorEl || !svgEl) return;

      const clipRect = clipEl.getBoundingClientRect();
      const rigRect = rigEl.getBoundingClientRect();
      const anchorRect = anchorEl.getBoundingClientRect();
      if (!clipRect.width || !clipRect.height || !rigRect.width || !anchorRect.width) return;

      // Exact live screen-space endpoints inside .hero-character-clip -> responsive on every viewport!
      // Tucked 8px inside the rounded 24px search card bottom with +5px X inset so rays flush cleanly into both corners.
      const cornerInset = Math.min(8, Math.max(4, anchorRect.width * 0.012));
      const sx0 = anchorRect.left - clipRect.left + cornerInset;
      const sx1 = anchorRect.right - clipRect.left - cornerInset;
      const syTop = anchorRect.bottom - clipRect.top - 8;

      // Anchored across FULL curved front glass width from left cyan lens (0.282, 0.240) to right lens (0.345, 0.226)
      const u0 = isFloatingScene ? 0.282 : 0.365;
      const v0 = isFloatingScene ? 0.24 : 0.215;
      const u1 = isFloatingScene ? 0.345 : 0.615;
      const v1 = isFloatingScene ? 0.226 : 0.215;

      const vx0 = rigRect.left - clipRect.left + rigRect.width * u0;
      const vy0 = rigRect.top - clipRect.top + rigRect.height * v0;
      const vx1 = rigRect.left - clipRect.left + rigRect.width * u1;
      const vy1 = rigRect.top - clipRect.top + rigRect.height * v1;

      const viewBox = `0 0 ${clipRect.width.toFixed(1)} ${clipRect.height.toFixed(1)}`;
      const nextCoords = [sx0, sx1, syTop, vx0, vy0, vx1, vy1];
      if (
        viewBox === lastViewBox &&
        lastCoords &&
        nextCoords.every((val, i) => Math.abs(val - lastCoords![i]) < 0.4)
      ) {
        return;
      }
      if (viewBox !== lastViewBox) {
        lastViewBox = viewBox;
        svgEl.setAttribute("viewBox", viewBox);
      }
      lastCoords = nextCoords;

      const vxMid = (vx0 + vx1) * 0.5;
      const vyBot = Math.max(vy0, vy1) + 4;
      const sxMid = (sx0 + sx1) * 0.5;
      for (const gid of GRAD_IDS) {
        const gEl = svgEl.querySelector(`#${gid}`);
        if (gEl) {
          gEl.setAttribute("x1", vxMid.toFixed(1));
          gEl.setAttribute("y1", vyBot.toFixed(1));
          gEl.setAttribute("x2", sxMid.toFixed(1));
          gEl.setAttribute("y2", syTop.toFixed(1));
        }
      }

      const setPoly = (el: Element | null, t0: number, t1: number, b0: number, b1: number) => {
        if (!el) return;
        const p0x = mix(sx0, sx1, t0).toFixed(1);
        const p1x = mix(sx0, sx1, t1).toFixed(1);
        const p2x = mix(vx0, vx1, b1).toFixed(1);
        const p2y = mix(vy0, vy1, b1).toFixed(1);
        const p3x = mix(vx0, vx1, b0).toFixed(1);
        const p3y = mix(vy0, vy1, b0).toFixed(1);
        const yT = syTop.toFixed(1);
        el.setAttribute("points", `${p0x},${yT} ${p1x},${yT} ${p2x},${p2y} ${p3x},${p3y}`);
      };

      setPoly(svgEl.querySelector("[data-beam-cone]"), 0, 1, 0, 1);

      svgEl.querySelectorAll("[data-soft-ray]").forEach((el, idx) => {
        const r = SOFT_RAYS[idx];
        if (r) setPoly(el, r.t0, r.t1, r.b0, r.b1);
      });
      svgEl.querySelectorAll("[data-crisp-ray]").forEach((el, idx) => {
        const r = CRISP_RAYS[idx];
        if (r) setPoly(el, r.t0, r.t1, r.b0, r.b1);
      });
      svgEl.querySelectorAll("[data-spark-dot]").forEach((el, idx) => {
        const d = SPARK_DOTS[idx];
        if (!d) return;
        const xAtTop = mix(sx0, sx1, d.u);
        const xAtBot = mix(vx0, vx1, d.u);
        const yAtBot = mix(vy0, vy1, d.u);
        el.setAttribute("cx", mix(xAtTop, xAtBot, d.v).toFixed(1));
        el.setAttribute("cy", mix(syTop, yAtBot, d.v).toFixed(1));
      });
    };

    syncBeamGeometry();
    const ro = new ResizeObserver(syncBeamGeometry);
    if (clipRef.current) ro.observe(clipRef.current);
    if (searchAnchorRef.current) ro.observe(searchAnchorRef.current);
    if (rigWrapRef.current) ro.observe(rigWrapRef.current);
    window.addEventListener("resize", syncBeamGeometry);

    // Track intro/interaction at 60fps, then drop to a 180ms idle timer (zero idle rAF spin)
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let beamRaf = 0;
    let idleTimer = 0;
    boostBeamUntilRef.current = performance.now() + 1800;

    const scheduleIdle = () => {
      if (idleTimer || document.hidden || reducedMotion) return;
      idleTimer = window.setInterval(() => {
        if (document.hidden) return;
        if (performance.now() < boostBeamUntilRef.current) {
          window.clearInterval(idleTimer);
          idleTimer = 0;
          if (!beamRaf) beamRaf = window.requestAnimationFrame(loop);
          return;
        }
        syncBeamGeometry();
      }, 180);
    };

    const loop = (now: number) => {
      if (document.hidden) {
        beamRaf = 0;
        return;
      }
      syncBeamGeometry();
      if (now < boostBeamUntilRef.current) {
        beamRaf = window.requestAnimationFrame(loop);
      } else {
        beamRaf = 0;
        scheduleIdle();
      }
    };

    const onVisibilityChange = () => {
      if (!document.hidden && !reducedMotion && beamRaf === 0) {
        syncBeamGeometry();
        if (performance.now() < boostBeamUntilRef.current) {
          beamRaf = window.requestAnimationFrame(loop);
        } else {
          scheduleIdle();
        }
      }
    };

    if (!reducedMotion) {
      beamRaf = window.requestAnimationFrame(loop);
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", syncBeamGeometry);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (beamRaf) window.cancelAnimationFrame(beamRaf);
      if (idleTimer) window.clearInterval(idleTimer);
    };
  }, [isFloatingScene]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
      if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    };
  }, []);

  const commitPointerVars = (x: number, y: number) => {
    const el = sectionRef.current;
    if (!el) return;
    el.style.setProperty("--hero-px", x.toFixed(3));
    el.style.setProperty("--hero-py", y.toFixed(3));
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch") return;
    boostBeamUntilRef.current = performance.now() + 500;
    const rect = event.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerTargetRef.current = {
      x: Math.max(-1, Math.min(1, nx)),
      y: Math.max(-1, Math.min(1, ny)),
    };
    if (rafRef.current === null) {
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        commitPointerVars(pointerTargetRef.current.x, pointerTargetRef.current.y);
      });
    }
  };

  const handlePointerLeave = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    commitPointerVars(0, 0);
  };

  const handleInteractCharacter = () => {
    boostBeamUntilRef.current = performance.now() + 700;
    setIsWaving(true);
    setHintIndex((prev) => (prev + 1) % Math.max(1, companionHints.length));
    if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    waveTimerRef.current = window.setTimeout(() => setIsWaving(false), 620);
  };

  const hourNow = simulatedHour ?? new Date().getHours();
  const isNight = weather ? !weather.isDay : hourNow < 5 || hourNow >= 18;
  const code = weather?.weatherCode ?? 0;
  const weatherDesc = weather ? describeWeatherCode(code, !isNight) : null;
  const weatherTip = [
    weatherOffline ? "Offline" : weatherDesc?.label,
    weather?.apparentTempC !== undefined
      ? `Terasa ${formatTemp(weather.apparentTempC, weatherUnit)}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const isStorm = weatherDesc?.mood === "storm";
  const isRain = weatherDesc?.mood === "rain" || isStorm;
  const weatherProfile = useMemo(
    () => resolveWeatherSceneProfile(code, !isNight, hourNow),
    [code, isNight, hourNow],
  );

  const activeHintIndex = hintIndex % Math.max(1, companionHints.length);
  const activeHint = companionHints[activeHintIndex] || "Tekan / untuk cari";
  const showPrayerCountdown = activeHintIndex === 0 && nextPrayerAt !== null;

  return (
    <section
      ref={sectionRef}
      className={`bento-tile tile-hero${isSearching ? " is-searching" : ""}${
        isWaving ? " is-waving" : ""
      }`}
      data-hero-scene={heroScene}
      data-weather-mood={weatherMood}
      data-time-phase={weatherProfile.timePhase}
      data-weather-condition={weatherProfile.condition}
      aria-label="Jam, Cuaca, Asisten, dan Pencarian Utama"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="bento-hero-surface" aria-hidden="true">
        <div className="hero-aura-glow" />
        <UnifiedSkyScene profile={weatherProfile} hostRef={sectionRef} />
      </div>

      <div className="hero-top-hud">
        <div className="hero-clock-integrated">
          <LiquidClock
            userName={userName}
            clock24h={clock24h}
            showSeconds={showSeconds}
            showGreeting={showGreeting}
            align="center"
            simulatedHour={simulatedHour}
          />
        </div>

        <button
          type="button"
          className="hero-weather-hud"
          onClick={onOpenWeatherSettings}
        >
          <span className="hero-weather-loc">{weatherLocation.name}</span>
          <strong className="hero-weather-temp">
            {weather ? formatTemp(weather.tempC, weatherUnit) : "--°"}
          </strong>
          {weatherTip ? (
            <span className="hero-weather-bubble" role="tooltip">
              {weatherTip}
            </span>
          ) : null}
        </button>
      </div>

      <div key={heroScene} className="hero-unity-stage">
        <div ref={clipRef} className="hero-character-clip" aria-hidden="true">
          {isFloatingScene ? (
            <div className="sky-fall-trails">
              <span className="sky-fall-streak s1" />
              <span className="sky-fall-streak s2" />
              <span className="sky-fall-streak s3" />
              <span className="sky-fall-streak s4" />
              <span className="sky-fall-streak s5" />
            </div>
          ) : null}

          <div className={`hero-visor-beam is-stage-beam${isFloatingScene ? " is-floating-beam" : ""}`}>
            <svg
              ref={beamSvgRef}
              className="hero-visor-beam-svg"
              viewBox="0 0 1280 800"
              preserveAspectRatio="none"
            >
              <defs>
                {/* Volumetric cone & multi-ray gradients aligned live in stage pixels from the front glass lens */}
                <linearGradient id="visor-beam-fill" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                  <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.28" />
                  <stop offset="16%" stopColor="#67e8f9" stopOpacity="0.32" />
                  <stop offset="52%" stopColor="#38bdf8" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.09" />
                </linearGradient>

                <linearGradient id="visor-ray-bright" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.46" />
                  <stop offset="14%" stopColor="#e0f2fe" stopOpacity="0.54" />
                  <stop offset="50%" stopColor="#67e8f9" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.1" />
                </linearGradient>

                <linearGradient id="visor-ray-mid" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                  <stop offset="0%" stopColor="#cffafe" stopOpacity="0.32" />
                  <stop offset="14%" stopColor="#cffafe" stopOpacity="0.4" />
                  <stop offset="54%" stopColor="#67e8f9" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.06" />
                </linearGradient>

                <linearGradient id="visor-ray-fine" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                  <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0.58" />
                  <stop offset="14%" stopColor="#f0f9ff" stopOpacity="0.66" />
                  <stop offset="48%" stopColor="#a5f3fc" stopOpacity="0.36" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.08" />
                </linearGradient>

                <filter id="visor-fill-soft" x="-15%" y="-15%" width="130%" height="130%">
                  <feGaussianBlur stdDeviation="5" />
                </filter>
                <filter id="visor-rays-soft" x="-15%" y="-15%" width="130%" height="130%">
                  <feGaussianBlur stdDeviation="2.6" />
                </filter>
                <filter id="visor-rays-crisp" x="-10%" y="-10%" width="120%" height="120%">
                  <feGaussianBlur stdDeviation="1.1" />
                </filter>
              </defs>

              <polygon
                data-beam-cone="true"
                points="388,460 892,460 554,564 522,564"
                fill="url(#visor-beam-fill)"
                filter="url(#visor-fill-soft)"
              />

              <g filter="url(#visor-rays-soft)">
                {SOFT_RAYS.map((ray, i) => (
                  <polygon key={i} data-soft-ray={i} points="0,0" fill={ray.grad} />
                ))}
              </g>

              <g filter="url(#visor-rays-crisp)">
                {CRISP_RAYS.map((ray, i) => (
                  <polygon
                    key={i}
                    data-crisp-ray={i}
                    points="0,0"
                    fill={ray.grad}
                    opacity={ray.opacity}
                  />
                ))}
              </g>

              <g fill="#bae6fd" opacity="0.48">
                {SPARK_DOTS.map((dot, i) => (
                  <circle key={i} data-spark-dot={i} cx="0" cy="0" r={dot.r} />
                ))}
              </g>
            </svg>
          </div>

          <div className="hero-character-parallax">
            {isFloatingScene ? (
              <div ref={rigWrapRef} className="hero-float-fall-rig">
                <FloatingBoyRig isWaving={isWaving} isSearching={isSearching} />
              </div>
            ) : (
              <div ref={rigWrapRef} className="hero-character-rig">
                <img
                  src="/assets/hero-character.webp"
                  alt=""
                  width={666}
                  height={760}
                  decoding="async"
                  className="hero-character-img"
                />
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          className={`hero-character-hit${isFloatingScene ? " is-floating-hit" : ""}`}
          aria-label="Sapa asisten Vision Pro dan ganti ringkasan status"
          onClick={handleInteractCharacter}
        />

        <div ref={searchAnchorRef} className="hero-search-center-anchor">
          <Glass className="hero-search-center-overlay">
            <AiPetsParade />
            {isRain ? <div className="search-rain-glint" aria-hidden="true" /> : null}
            <HeroSearch
              engine={engine}
              gitlabUrl={gitlabUrl}
              theme={theme}
              heroScene={heroScene}
              wallpaperPreset={wallpaperPreset}
              weatherReactiveBg={weatherReactiveBg}
              onEngineChange={onEngineChange}
              onCycleTheme={onCycleTheme}
              onHeroSceneChange={onHeroSceneChange}
              onSelectWallpaper={onSelectWallpaper}
              onToggleWeatherReactive={onToggleWeatherReactive}
              onPreviewPrayerAlert={onPreviewPrayerAlert}
              onOpenSettings={onOpenSettings}
              onFocusChange={setIsSearching}
              voiceLang={voiceLang}
            />
            <button
              type="button"
              className="hero-dock-status-line"
              onClick={handleInteractCharacter}
              title="Klik untuk info komponen Bento berikutnya"
            >
              <span className="companion-dot" aria-hidden="true" />
              <span>{activeHint}</span>
              {showPrayerCountdown ? (
                <>
                  <span className="hero-dock-status-sep" aria-hidden="true">·</span>
                  <PrayerCountdown targetMs={nextPrayerAt} />
                </>
              ) : null}
            </button>
          </Glass>
        </div>
      </div>

      <div className="hero-companion-layer">
        <SkyDevSatellite
          status={networkStatus}
          networkLoading={networkLoading}
          ports={localhostPorts}
          portResults={portResults}
          portsLoading={portsLoading}
          timePhase={weatherProfile.timePhase}
          weatherCondition={weatherProfile.condition}
          onRefreshNetwork={onRefreshNetwork}
          onRefreshPorts={onRefreshPorts}
          onAddPort={onAddPort}
          onRemovePort={onRemovePort}
        />
        <SkyGitUfo
          devSettings={devSettings}
          feed={commitFeed}
          loading={commitsLoading}
          timePhase={weatherProfile.timePhase}
          weatherCondition={weatherProfile.condition}
          onRefresh={onRefreshCommits}
          onOpenTokenSettings={onOpenDevSettings}
        />
      </div>
    </section>
  );
});
