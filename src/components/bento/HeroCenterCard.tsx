import { memo, useEffect, useRef, useState, type PointerEvent } from "react";
import { describeWeatherCode, formatTemp } from "../../lib/weather";
import type {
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
import { HeroSearch } from "../HeroSearch";
import { LiquidClock } from "../LiquidClock";
import { AiPetsParade } from "./AiPetsParade";
import { SkyDevSatellite } from "./HeroDevCompanions";

interface HeroCenterCardProps {
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  engine: SearchEngineId;
  gitlabUrl: string;
  theme: ThemeMode;
  wallpaperPreset: WallpaperPreset;
  weatherReactiveBg: boolean;
  weather: WeatherData | null;
  weatherOffline: boolean;
  weatherLocation: WeatherLocation;
  weatherUnit: WeatherUnit;
  weatherMood: WeatherMood;
  companionHints: string[];
  localhostPorts: number[];
  portResults: PortCheckResult[];
  portsLoading: boolean;
  networkStatus: NetworkStatusResult | null;
  networkLoading: boolean;
  onEngineChange: (engine: SearchEngineId) => void;
  onCycleTheme: () => void;
  onSelectWallpaper: (preset: WallpaperPreset) => void;
  onToggleWeatherReactive: () => void;
  onPreviewPrayerAlert: () => void;
  onOpenSettings: () => void;
  onOpenWeatherSettings: () => void;
  onRefreshPorts: () => void;
  onAddPort: (port: number) => void;
  onRemovePort: (port: number) => void;
  onRefreshNetwork: () => void;
}

const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
const STORM_CODES = new Set([95, 96, 99]);
const CLOUD_CODES = new Set([2, 3, 45, 48]);

const RAIN_STREAKS = [
  { left: "7%", delay: "0s", dur: "1.02s", far: true },
  { left: "14%", delay: "-0.55s", dur: "0.86s", far: false },
  { left: "21%", delay: "-0.22s", dur: "1.14s", far: true },
  { left: "29%", delay: "-0.75s", dur: "0.9s", far: false },
  { left: "37%", delay: "-0.38s", dur: "1.08s", far: true },
  { left: "46%", delay: "-0.88s", dur: "0.88s", far: false },
  { left: "55%", delay: "-0.12s", dur: "1.04s", far: true },
  { left: "63%", delay: "-0.64s", dur: "0.85s", far: false },
  { left: "71%", delay: "-0.42s", dur: "1.1s", far: true },
  { left: "79%", delay: "-0.94s", dur: "0.91s", far: false },
  { left: "86%", delay: "-0.28s", dur: "1.05s", far: true },
  { left: "93%", delay: "-0.7s", dur: "0.89s", far: false },
];

function CloudMeshSvg({ id, storm }: { id: string; storm?: boolean }) {
  return (
    <svg viewBox="-12 -12 184 96" width="100%" height="100%" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}-main`} cx="36%" cy="22%" r="78%">
          <stop offset="0%" stopColor={storm ? "#cbd5e1" : "#eef6ff"} />
          <stop offset="48%" stopColor={storm ? "#7c8cb4" : "#9dc7f7"} />
          <stop offset="100%" stopColor={storm ? "#3c4a72" : "#56679c"} />
        </radialGradient>
        <radialGradient id={`${id}-puff`} cx="35%" cy="20%" r="74%">
          <stop offset="0%" stopColor={storm ? "#e2e8f0" : "#ffffff"} />
          <stop offset="52%" stopColor={storm ? "#8b9bc4" : "#b5dafd"} />
          <stop offset="100%" stopColor={storm ? "#465580" : "#6478ad"} />
        </radialGradient>
      </defs>
      <circle cx="48" cy="40" r="22" fill={`url(#${id}-main)`} />
      <circle cx="114" cy="42" r="20" fill={`url(#${id}-main)`} />
      <circle cx="80" cy="28" r="28" fill={`url(#${id}-puff)`} />
      <rect x="44" y="34" width="72" height="28" rx="14" fill={`url(#${id}-main)`} />
    </svg>
  );
}

function UnifiedSkyScene({
  isNight,
  isRain,
  isCloudy,
  isStorm,
}: {
  isNight: boolean;
  isRain: boolean;
  isCloudy: boolean;
  isStorm: boolean;
}) {
  return (
    <div className="hero-sky-scene" aria-hidden="true">
      {isNight ? (
        <div className="sky-night-group">
          <span className="sky-star s1" />
          <span className="sky-star s2" />
          <span className="sky-star s3" />
          <span className="sky-star s4" />
        </div>
      ) : null}

      {isRain || isCloudy ? (
        <>
          <div className="sky-cloud-3d cloud-left">
            <CloudMeshSvg id="hero-cloud-l" storm={isStorm} />
          </div>
          <div className={`sky-cloud-3d cloud-right${isStorm ? " is-storm" : ""}`}>
            {isNight ? (
              <svg className="sky-moon-3d" viewBox="0 0 64 64" fill="none">
                <defs>
                  <radialGradient id="moon-3d-mat" cx="30%" cy="28%" r="75%">
                    <stop offset="0%" stopColor="#fffef0" />
                    <stop offset="58%" stopColor="#fde68a" />
                    <stop offset="100%" stopColor="#d97706" />
                  </radialGradient>
                  <mask id="moon-crescent-mask">
                    <rect width="64" height="64" fill="#fff" />
                    <circle cx="43" cy="22" r="18" fill="#000" />
                  </mask>
                </defs>
                <circle
                  cx="32"
                  cy="32"
                  r="22"
                  fill="url(#moon-3d-mat)"
                  mask="url(#moon-crescent-mask)"
                />
              </svg>
            ) : (
              <div className="sky-sun-3d is-soft" />
            )}
            <CloudMeshSvg id="hero-cloud-r" storm={isStorm} />
          </div>
        </>
      ) : (
        <div className="sky-cloud-3d cloud-right">
          {isNight ? (
            <svg className="sky-moon-3d" viewBox="0 0 64 64" fill="none">
              <defs>
                <radialGradient id="moon-3d-clear" cx="30%" cy="28%" r="75%">
                  <stop offset="0%" stopColor="#fffef0" />
                  <stop offset="58%" stopColor="#fde68a" />
                  <stop offset="100%" stopColor="#d97706" />
                </radialGradient>
                <mask id="moon-clear-mask">
                  <rect width="64" height="64" fill="#fff" />
                  <circle cx="43" cy="22" r="18" fill="#000" />
                </mask>
              </defs>
              <circle
                cx="32"
                cy="32"
                r="22"
                fill="url(#moon-3d-clear)"
                mask="url(#moon-clear-mask)"
              />
            </svg>
          ) : (
            <div className="sky-sun-3d" />
          )}
          <CloudMeshSvg id="hero-cloud-w" />
        </div>
      )}

      {/* Multi-depth falling rain across the unified frame + subtle search-top splashes */}
      {isRain ? (
        <>
          <div className="hero-rain-layer">
            {RAIN_STREAKS.map((drop, i) => (
              <span
                key={i}
                className={`hero-rain-streak${drop.far ? " is-far" : ""}`}
                style={{
                  left: drop.left,
                  animationDelay: drop.delay,
                  animationDuration: drop.dur,
                }}
              />
            ))}
          </div>
          {isStorm ? <div className="sky-storm-flash" /> : null}
        </>
      ) : null}
    </div>
  );
}

export const HeroCenterCard = memo(function HeroCenterCard({
  userName,
  clock24h,
  showSeconds,
  engine,
  gitlabUrl,
  theme,
  wallpaperPreset,
  weatherReactiveBg,
  weather,
  weatherOffline,
  weatherLocation,
  weatherUnit,
  weatherMood,
  companionHints,
  localhostPorts,
  portResults,
  portsLoading,
  networkStatus,
  networkLoading,
  onEngineChange,
  onCycleTheme,
  onSelectWallpaper,
  onToggleWeatherReactive,
  onPreviewPrayerAlert,
  onOpenSettings,
  onOpenWeatherSettings,
  onRefreshPorts,
  onAddPort,
  onRemovePort,
  onRefreshNetwork,
}: HeroCenterCardProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const waveTimerRef = useRef<number | null>(null);
  const pointerTargetRef = useRef({ x: 0, y: 0 });

  const [isSearching, setIsSearching] = useState(false);
  const [isWaving, setIsWaving] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);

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
    setIsWaving(true);
    setHintIndex((prev) => (prev + 1) % Math.max(1, companionHints.length));
    if (waveTimerRef.current !== null) window.clearTimeout(waveTimerRef.current);
    waveTimerRef.current = window.setTimeout(() => setIsWaving(false), 620);
  };

  const hourNow = new Date().getHours();
  const isNight = weather ? !weather.isDay : hourNow < 5 || hourNow >= 18;
  const code = weather?.weatherCode ?? 0;
  const isRain = RAIN_CODES.has(code);
  const isStorm = STORM_CODES.has(code);
  const isCloudy = CLOUD_CODES.has(code);
  const weatherDesc = weather ? describeWeatherCode(code, !isNight) : null;

  const activeHint =
    companionHints[hintIndex % Math.max(1, companionHints.length)] || "Tekan / untuk cari";

  return (
    <section
      ref={sectionRef}
      className={`bento-tile tile-hero${isSearching ? " is-searching" : ""}${
        isWaving ? " is-waving" : ""
      }`}
      data-weather-mood={weatherMood}
      aria-label="Jam, Cuaca, Asisten, dan Pencarian Utama"
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      <div className="bento-hero-surface" aria-hidden="true">
        <div className="hero-aura-glow" />
        <UnifiedSkyScene
          isNight={isNight}
          isRain={isRain}
          isCloudy={isCloudy}
          isStorm={isStorm}
        />
      </div>

      <div className="hero-top-hud">
        <div className="hero-clock-integrated">
          <LiquidClock
            userName={userName}
            clock24h={clock24h}
            showSeconds={showSeconds}
            align="left"
          />
        </div>

        <button
          type="button"
          className="hero-weather-hud"
          onClick={onOpenWeatherSettings}
          title="Klik untuk atur lokasi cuaca"
        >
          <div className="hero-weather-temp-line">
            <strong className="hero-weather-temp">
              {weather ? formatTemp(weather.tempC, weatherUnit) : "--°"}
            </strong>
            <span className="hero-weather-cond">
              {weatherOffline ? "Offline" : weatherDesc?.label ?? "Memuat..."}
            </span>
          </div>
          <span className="hero-weather-loc">
            {weatherLocation.name}
            {weather?.apparentTempC !== undefined
              ? ` • Terasa ${formatTemp(weather.apparentTempC, weatherUnit)}`
              : ""}
          </span>
        </button>
      </div>

      <div className="hero-unity-stage">
        <div className="hero-character-clip" aria-hidden="true">
          <div className="hero-visor-beam">
            <svg
              className="hero-visor-beam-svg"
              viewBox="0 0 528 200"
              preserveAspectRatio="none"
            >
              <defs>
                {/* Volumetric cone body gradient */}
                <linearGradient id="visor-beam-fill" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#a5f3fc" stopOpacity="0.4" />
                  <stop offset="30%" stopColor="#67e8f9" stopOpacity="0.26" />
                  <stop offset="72%" stopColor="#38bdf8" stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.1" />
                </linearGradient>

                {/* Brighter multi-ray light shafts fanning out from visor */}
                <linearGradient id="visor-ray-bright" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.62" />
                  <stop offset="32%" stopColor="#67e8f9" stopOpacity="0.42" />
                  <stop offset="76%" stopColor="#38bdf8" stopOpacity="0.2" />
                  <stop offset="100%" stopColor="#bae6fd" stopOpacity="0.08" />
                </linearGradient>

                <linearGradient id="visor-ray-mid" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#cffafe" stopOpacity="0.46" />
                  <stop offset="40%" stopColor="#67e8f9" stopOpacity="0.28" />
                  <stop offset="85%" stopColor="#38bdf8" stopOpacity="0.12" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.04" />
                </linearGradient>

                <linearGradient id="visor-ray-fine" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0%" stopColor="#f0f9ff" stopOpacity="0.72" />
                  <stop offset="38%" stopColor="#a5f3fc" stopOpacity="0.44" />
                  <stop offset="82%" stopColor="#38bdf8" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.06" />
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

              {/* Base translucent projector cone */}
              <polygon
                points="2,0 526,0 258,200 168,200"
                fill="url(#visor-beam-fill)"
                filter="url(#visor-fill-soft)"
              />

              {/* Multi-ray layered light shafts (edge beams + varied internal rays) */}
              <g filter="url(#visor-rays-soft)">
                <polygon points="3,0 32,0 178,200 168,200" fill="url(#visor-ray-bright)" />
                <polygon points="62,0 112,0 193,200 182,200" fill="url(#visor-ray-mid)" />
                <polygon points="146,0 176,0 206,200 198,200" fill="url(#visor-ray-mid)" />
                <polygon points="212,0 284,0 223,200 208,200" fill="url(#visor-ray-bright)" />
                <polygon points="322,0 356,0 235,200 227,200" fill="url(#visor-ray-mid)" />
                <polygon points="408,0 458,0 248,200 239,200" fill="url(#visor-ray-mid)" />
                <polygon points="496,0 525,0 258,200 248,200" fill="url(#visor-ray-bright)" />
              </g>

              {/* Crisp luminous core streaks inside the rays */}
              <g filter="url(#visor-rays-crisp)">
                <polygon points="4,0 14,0 172,200 168,200" fill="url(#visor-ray-fine)" />
                <polygon points="78,0 90,0 188,200 184,200" fill="url(#visor-ray-fine)" opacity="0.65" />
                <polygon points="236,0 252,0 217,200 212,200" fill="url(#visor-ray-fine)" opacity="0.72" />
                <polygon points="426,0 438,0 244,200 240,200" fill="url(#visor-ray-fine)" opacity="0.65" />
                <polygon points="514,0 524,0 258,200 254,200" fill="url(#visor-ray-fine)" />
              </g>

              {/* Subtle spatial particles & micro-traces near the search bar entry */}
              <g fill="#bae6fd" stroke="#7dd3fc" strokeWidth="0.9" opacity="0.48">
                <polyline points="92,48 92,30 106,18" fill="none" />
                <circle cx="106" cy="18" r="1.8" stroke="none" />
                <polyline points="178,38 178,22 168,12" fill="none" />
                <circle cx="168" cy="12" r="1.6" stroke="none" />
                <polyline points="354,40 354,24 366,14" fill="none" />
                <circle cx="366" cy="14" r="1.6" stroke="none" />
                <polyline points="432,50 432,32 418,20" fill="none" />
                <circle cx="418" cy="20" r="1.8" stroke="none" />
                <circle cx="138" cy="64" r="1.4" stroke="none" />
                <circle cx="268" cy="46" r="1.5" stroke="none" />
                <circle cx="312" cy="58" r="1.3" stroke="none" />
                <circle cx="394" cy="66" r="1.4" stroke="none" />
              </g>
            </svg>
          </div>

          <div className="hero-character-parallax">
            <div className="hero-character-rig">
              <img
                src="/assets/hero-character.webp"
                alt=""
                width={666}
                height={760}
                decoding="async"
                className="hero-character-img"
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          className="hero-character-hit"
          aria-label="Sapa asisten Vision Pro dan ganti ringkasan status"
          onClick={handleInteractCharacter}
        />

        <div className="hero-search-center-anchor">
          <div className="hero-search-center-overlay">
            <AiPetsParade />
            {isRain ? <div className="search-rain-glint" aria-hidden="true" /> : null}
            <HeroSearch
              engine={engine}
              gitlabUrl={gitlabUrl}
              theme={theme}
              wallpaperPreset={wallpaperPreset}
              weatherReactiveBg={weatherReactiveBg}
              onEngineChange={onEngineChange}
              onCycleTheme={onCycleTheme}
              onSelectWallpaper={onSelectWallpaper}
              onToggleWeatherReactive={onToggleWeatherReactive}
              onPreviewPrayerAlert={onPreviewPrayerAlert}
              onOpenSettings={onOpenSettings}
              onFocusChange={setIsSearching}
            />
            <button
              type="button"
              className="hero-dock-status-line"
              onClick={handleInteractCharacter}
              title="Klik untuk info komponen Bento berikutnya"
            >
              <span className="companion-dot" aria-hidden="true" />
              <span>{activeHint}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="hero-companion-layer">
        <SkyDevSatellite
          status={networkStatus}
          networkLoading={networkLoading}
          ports={localhostPorts}
          portResults={portResults}
          portsLoading={portsLoading}
          onRefreshNetwork={onRefreshNetwork}
          onRefreshPorts={onRefreshPorts}
          onAddPort={onAddPort}
          onRemovePort={onRemovePort}
        />
      </div>
    </section>
  );
});
