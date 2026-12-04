import { memo, useEffect, useMemo, useRef, useState, type PointerEvent, type RefObject } from "react";
import { Glass } from "glisse";
import {
  describeWeatherCode,
  formatTemp,
  resolveWeatherSceneProfile,
  type WeatherSceneProfile,
} from "../../lib/weather";
import type {
  CharacterPreset,
  CommitFeedResult,
  DevSettings,
  GitLabWorkResult,
  NetworkStatusResult,
  PortCheckResult,
  SearchEngineId,
  ShortcutItem,
  TodoItem,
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
  character: CharacterPreset;
  wallpaperPreset?: WallpaperPreset;
  clock24h: boolean;
  showSeconds: boolean;
  showGreeting: boolean;
  engine: SearchEngineId;
  gitlabUrl: string;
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
  gitlabWork: GitLabWorkResult | null;
  gitlabWorkLoading: boolean;
  onRefreshGitLabWork: () => void;
  onGrantGitLabAccess: () => void;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
  onEngineChange: (engine: SearchEngineId) => void;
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
  character,
  wallpaperPreset = "orbit",
  clock24h,
  showSeconds,
  showGreeting,
  engine,
  gitlabUrl,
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
  gitlabWork,
  gitlabWorkLoading,
  onRefreshGitLabWork,
  onGrantGitLabAccess,
  shortcuts,
  todos,
  onAddTodo,
  onToggleTodo,
  onEngineChange,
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
  // Hold the sky-fall until first paint + character decode settle, so cold-start rasterization
  // doesn't swallow the fall; isLanded releases the visor → beam → search sequence ~0.88s later.
  const [isFallReady, setIsFallReady] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
  );
  const [isLanded, setIsLanded] = useState(
    () => window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false,
  );
  const clipRef = useRef<HTMLDivElement>(null);
  const rigWrapRef = useRef<HTMLDivElement>(null);
  const searchAnchorRef = useRef<HTMLDivElement>(null);
  const beamSvgRef = useRef<SVGSVGElement>(null);
  const lensGlowRef = useRef<HTMLDivElement>(null);
  const syncBeamRef = useRef<(() => void) | null>(null);
  const rafRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });
  const boostBeamUntilRef = useRef(0);

  const hideFloatingRig = wallpaperPreset === "aboutyou";
  const [isSearching, setIsSearching] = useState(false);
  const [isWaving, setIsWaving] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);

  useEffect(() => {
    if (hideFloatingRig) return;
    let lastViewBox = "";
    let lastCoords: number[] | null = null;

    const svgEl = beamSvgRef.current;
    if (!svgEl) return;
    const gradEls = GRAD_IDS.map((gid) => svgEl.querySelector(`#${gid}`)).filter(
      (el): el is Element => el !== null,
    );
    const beamConeEl = svgEl.querySelector("[data-beam-cone]");
    const softRayEls = Array.from(svgEl.querySelectorAll("[data-soft-ray]"));
    const crispRayEls = Array.from(svgEl.querySelectorAll("[data-crisp-ray]"));
    const sparkDotEls = Array.from(svgEl.querySelectorAll("[data-spark-dot]"));
    const edgeGradEl = svgEl.querySelector("#visor-edge");
    const landEl = svgEl.querySelector("[data-beam-land]");
    const landCoreEl = svgEl.querySelector("[data-beam-land-core]");

    const syncBeamGeometry = () => {
      const clipEl = clipRef.current;
      const rigEl = rigWrapRef.current;
      const anchorEl = searchAnchorRef.current;
      if (!clipEl || !rigEl || !anchorEl) return;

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
      // Floating rig: emit from the middle of the curved front glass (not its lower frame / the face)
      const u0 = 0.284;
      const v0 = 0.197;
      const u1 = 0.338;
      const v1 = 0.199;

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
      for (const gEl of gradEls) {
        gEl.setAttribute("x1", vxMid.toFixed(1));
        gEl.setAttribute("y1", vyBot.toFixed(1));
        gEl.setAttribute("x2", sxMid.toFixed(1));
        gEl.setAttribute("y2", syTop.toFixed(1));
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

      setPoly(beamConeEl, 0, 1, 0, 1);

      softRayEls.forEach((el, idx) => {
        const r = SOFT_RAYS[idx];
        if (r) setPoly(el, r.t0, r.t1, r.b0, r.b1);
      });
      crispRayEls.forEach((el, idx) => {
        const r = CRISP_RAYS[idx];
        if (r) setPoly(el, r.t0, r.t1, r.b0, r.b1);
      });
      sparkDotEls.forEach((el, idx) => {
        const d = SPARK_DOTS[idx];
        if (!d) return;
        const xAtTop = mix(sx0, sx1, d.u);
        const xAtBot = mix(vx0, vx1, d.u);
        const yAtBot = mix(vy0, vy1, d.u);
        el.setAttribute("cx", mix(xAtTop, xAtBot, d.v).toFixed(1));
        el.setAttribute("cy", mix(syTop, yAtBot, d.v).toFixed(1));
      });

      // Soft side falloff across the bar so the cone has no hard outer edges
      if (edgeGradEl) {
        edgeGradEl.setAttribute("x1", sx0.toFixed(1));
        edgeGradEl.setAttribute("x2", sx1.toFixed(1));
        edgeGradEl.setAttribute("y1", syTop.toFixed(1));
        edgeGradEl.setAttribute("y2", syTop.toFixed(1));
      }
      // Pool of light where the beam lands on the search bar's bottom edge
      const halfW = (sx1 - sx0) * 0.5;
      if (landEl) {
        landEl.setAttribute("cx", sxMid.toFixed(1));
        landEl.setAttribute("cy", (syTop + 6).toFixed(1));
        landEl.setAttribute("rx", (halfW * 0.96).toFixed(1));
        landEl.setAttribute("ry", Math.max(14, halfW * 0.07).toFixed(1));
      }
      if (landCoreEl) {
        landCoreEl.setAttribute("cx", sxMid.toFixed(1));
        landCoreEl.setAttribute("cy", (syTop + 7).toFixed(1));
        landCoreEl.setAttribute("rx", (halfW * 0.62).toFixed(1));
        landCoreEl.setAttribute("ry", "3.2");
      }
      // Emitter glow sits on the visor lens (HTML layer so its pulse runs on the compositor)
      const lx = vxMid;
      const ly = (vy0 + vy1) * 0.5;
      const beamBox = svgEl.parentElement;
      if (beamBox) {
        beamBox.style.setProperty("--beam-ox", `${lx.toFixed(1)}px`);
        beamBox.style.setProperty("--beam-oy", `${ly.toFixed(1)}px`);
      }
      const lensEl = lensGlowRef.current;
      if (lensEl) {
        const lensW = Math.max(18, Math.hypot(vx1 - vx0, vy1 - vy0));
        lensEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0)`;
        lensEl.style.setProperty("--lens-w", `${lensW.toFixed(1)}px`);
        lensEl.style.setProperty("--lens-tilt", `${((Math.atan2(vy1 - vy0, vx1 - vx0) * 180) / Math.PI).toFixed(1)}deg`);
      }
    };

    syncBeamGeometry();
    const ro = new ResizeObserver(syncBeamGeometry);
    if (clipRef.current) ro.observe(clipRef.current);
    if (searchAnchorRef.current) ro.observe(searchAnchorRef.current);
    if (rigWrapRef.current) ro.observe(rigWrapRef.current);
    window.addEventListener("resize", syncBeamGeometry);

    // Sync beam cleanly at ~30fps during intro/interaction, then 200ms idle timer (zero heavy 60fps reflow)
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let beamRaf = 0;
    let idleTimer = 0;
    let lastSyncMs = 0;
    boostBeamUntilRef.current = performance.now() + 1650;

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
      }, 200);
    };

    const loop = (now: number) => {
      if (document.hidden) {
        beamRaf = 0;
        return;
      }
      if (now - lastSyncMs >= 32) {
        lastSyncMs = now;
        syncBeamGeometry();
      }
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

    syncBeamRef.current = syncBeamGeometry;
    if (!reducedMotion) {
      beamRaf = window.requestAnimationFrame(loop);
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      syncBeamRef.current = null;
      ro.disconnect();
      window.removeEventListener("resize", syncBeamGeometry);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (beamRaf) window.cancelAnimationFrame(beamRaf);
      if (idleTimer) window.clearInterval(idleTimer);
    };
  }, [hideFloatingRig]);

  useEffect(() => {
    if (hideFloatingRig || isFallReady) return;
    let cancelled = false;
    let raf1 = 0;
    let raf2 = 0;
    let fallback = 0;

    const release = () => {
      if (cancelled) return;
      cancelled = true;
      window.clearTimeout(fallback);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      setIsFallReady(true);
    };

    const img = rigWrapRef.current?.querySelector("img");
    const decoded =
      img && typeof img.decode === "function"
        ? img.decode().catch(() => undefined)
        : Promise.resolve();

    fallback = window.setTimeout(release, 250);
    decoded.then(() => {
      if (cancelled) return;
      raf1 = window.requestAnimationFrame(() => {
        if (cancelled) return;
        raf2 = window.requestAnimationFrame(release);
      });
    });

    return () => {
      cancelled = true;
      window.clearTimeout(fallback);
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [hideFloatingRig, isFallReady]);

  useEffect(() => {
    if (hideFloatingRig || !isFallReady) return;
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    let cancelledFallWatch = false;
    let landTimer = 0;

    const fallAnim = rigWrapRef.current?.parentElement
      ?.getAnimations()
      .find((a) => (a as CSSAnimation).animationName === "hero-sky-fall");

    if (fallAnim && !reducedMotion) {
      boostBeamUntilRef.current = Number.POSITIVE_INFINITY;
      fallAnim.finished
        .catch(() => undefined)
        .then(() => {
          if (cancelledFallWatch) return;
          boostBeamUntilRef.current = performance.now() + 400;
        });
    }

    const markLanded = () => {
      if (cancelledFallWatch) return;
      syncBeamRef.current?.();
      setIsLanded(true);
    };

    if (fallAnim && !reducedMotion) {
      fallAnim.ready
        .then(() => {
          if (!cancelledFallWatch) landTimer = window.setTimeout(markLanded, 880);
        })
        .catch(markLanded);
    } else {
      markLanded();
    }

    return () => {
      cancelledFallWatch = true;
      window.clearTimeout(landTimer);
    };
  }, [hideFloatingRig, isFallReady]);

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
    // never shorten an ongoing boost (e.g. the intro fall keeps it open until it lands)
    boostBeamUntilRef.current = Math.max(boostBeamUntilRef.current, performance.now() + 500);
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
    // never shorten an ongoing boost (e.g. the intro fall keeps it open until it lands)
    boostBeamUntilRef.current = Math.max(boostBeamUntilRef.current, performance.now() + 700);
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

  const effectiveFallReady = hideFloatingRig || isFallReady;
  const effectiveLanded = hideFloatingRig || isLanded;

  return (
    <section
      ref={sectionRef}
      className={`bento-tile tile-hero${effectiveFallReady ? " is-fall-ready" : ""}${effectiveLanded ? " is-landed" : ""}${
        isSearching ? " is-searching" : ""
      }${isWaving ? " is-waving" : ""}`}
      data-wallpaper={wallpaperPreset}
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

      <div className="hero-unity-stage">
        {!hideFloatingRig ? (
          <div ref={clipRef} className="hero-character-clip" aria-hidden="true">
            <div className="sky-fall-trails">
              <span className="sky-fall-streak s1" />
              <span className="sky-fall-streak s2" />
              <span className="sky-fall-streak s3" />
              <span className="sky-fall-streak s4" />
              <span className="sky-fall-streak s5" />
            </div>

            <div className="hero-visor-beam is-stage-beam is-floating-beam">
              <svg
                ref={beamSvgRef}
                className="hero-visor-beam-svg"
                viewBox="0 0 1280 800"
                preserveAspectRatio="none"
              >
                <defs>
                  {/* Volumetric cone & multi-ray gradients aligned live in stage pixels from the front glass lens */}
                  <linearGradient id="visor-beam-fill" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                    <stop offset="0%" stopColor="#cffafe" stopOpacity="0.42" />
                    <stop offset="16%" stopColor="#67e8f9" stopOpacity="0.38" />
                    <stop offset="55%" stopColor="#38bdf8" stopOpacity="0.24" />
                    <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.14" />
                  </linearGradient>

                  <linearGradient id="visor-ray-bright" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                    <stop offset="0%" stopColor="#f0fbff" stopOpacity="0.62" />
                    <stop offset="14%" stopColor="#e0f2fe" stopOpacity="0.62" />
                    <stop offset="52%" stopColor="#67e8f9" stopOpacity="0.36" />
                    <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.16" />
                  </linearGradient>

                  <linearGradient id="visor-ray-mid" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                    <stop offset="0%" stopColor="#cffafe" stopOpacity="0.46" />
                    <stop offset="14%" stopColor="#cffafe" stopOpacity="0.48" />
                    <stop offset="54%" stopColor="#67e8f9" stopOpacity="0.27" />
                    <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.11" />
                  </linearGradient>

                  <linearGradient id="visor-ray-fine" gradientUnits="userSpaceOnUse" x1="530" y1="560" x2="640" y2="460">
                    <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0.58" />
                    <stop offset="14%" stopColor="#f0f9ff" stopOpacity="0.66" />
                    <stop offset="48%" stopColor="#a5f3fc" stopOpacity="0.36" />
                    <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.08" />
                  </linearGradient>

                  {/* Side falloff (x-range synced to the bar) used as a luminance mask */}
                  <linearGradient id="visor-edge" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#1a1a1a" />
                    <stop offset="6%" stopColor="#808080" />
                    <stop offset="16%" stopColor="#e6e6e6" />
                    <stop offset="28%" stopColor="#fff" />
                    <stop offset="72%" stopColor="#fff" />
                    <stop offset="84%" stopColor="#e6e6e6" />
                    <stop offset="94%" stopColor="#808080" />
                    <stop offset="100%" stopColor="#1a1a1a" />
                  </linearGradient>
                  {/* bbox-based mask region: a huge user-space region made this SVG a ~12000px GPU layer */}
                  <mask id="visor-edge-mask">
                    <rect x="-4000" y="-4000" width="12000" height="12000" fill="url(#visor-edge)" />
                  </mask>

                  {/* Gaussian softening: shafts read as light, not cut-out strips */}
                  <filter id="visor-blur-soft" x="-15%" y="-15%" width="130%" height="130%">
                    <feGaussianBlur stdDeviation="3.2" />
                  </filter>
                  <filter id="visor-blur-fine" x="-15%" y="-15%" width="130%" height="130%">
                    <feGaussianBlur stdDeviation="1.1" />
                  </filter>

                  <radialGradient id="visor-land" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#e0faff" stopOpacity="0.62" />
                    <stop offset="35%" stopColor="#7ee3ff" stopOpacity="0.32" />
                    <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="visor-land-core" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
                    <stop offset="60%" stopColor="#bdf3ff" stopOpacity="0.35" />
                    <stop offset="100%" stopColor="#bdf3ff" stopOpacity="0" />
                  </radialGradient>
                </defs>

                <g mask="url(#visor-edge-mask)">
                <polygon
                  data-beam-cone="true"
                  points="388,460 892,460 554,564 522,564"
                  fill="url(#visor-beam-fill)"
                  filter="url(#visor-blur-soft)"
                />

                <g filter="url(#visor-blur-soft)">
                  {SOFT_RAYS.map((ray, i) => (
                    <polygon key={i} data-soft-ray={i} points="0,0" fill={ray.grad} />
                  ))}
                </g>

                <g filter="url(#visor-blur-fine)" opacity="0.92">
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
                </g>

                <ellipse data-beam-land="true" cx="0" cy="0" rx="0" ry="0" fill="url(#visor-land)" />
                <ellipse data-beam-land-core="true" cx="0" cy="0" rx="0" ry="0" fill="url(#visor-land-core)" />
              </svg>
            </div>
            <div ref={lensGlowRef} className="visor-lens-glow" aria-hidden="true">
              <span className="visor-lens-core" />
            </div>

            <div className="hero-character-parallax">
              <div className="hero-float-fall-rig">
                {/* Fall (outer) and zero-g bob (inner) animate transform on separate elements so both
                    stay on the compositor; the ref sits on the inner one so the beam tracks both. */}
                <div ref={rigWrapRef} className="hero-float-bob">
                  <FloatingBoyRig character={character} isWaving={isWaving} isSearching={isSearching} />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <button
          type="button"
          className="hero-character-hit is-floating-hit"
          aria-label={
            hideFloatingRig
              ? "Ganti ringkasan status"
              : "Sapa asisten Vision Pro dan ganti ringkasan status"
          }
          onClick={handleInteractCharacter}
        />

        <div ref={searchAnchorRef} className="hero-search-center-anchor">
          <Glass className="hero-search-center-overlay">
            <AiPetsParade />
            {isRain ? <div className="search-rain-glint" aria-hidden="true" /> : null}
            {!hideFloatingRig ? <span className="search-beam-catch" aria-hidden="true" /> : null}
            <HeroSearch
              engine={engine}
              gitlabUrl={gitlabUrl}
              onEngineChange={onEngineChange}
              onOpenSettings={onOpenSettings}
              onFocusChange={setIsSearching}
              voiceLang={voiceLang}
              shortcuts={shortcuts}
              todos={todos}
              onAddTodo={onAddTodo}
              onToggleTodo={onToggleTodo}
            />
            {companionHints.length > 0 ? (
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
            ) : null}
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
          work={gitlabWork}
          workLoading={gitlabWorkLoading}
          onRefreshWork={onRefreshGitLabWork}
          onGrantWorkAccess={onGrantGitLabAccess}
        />
      </div>
    </section>
  );
});
