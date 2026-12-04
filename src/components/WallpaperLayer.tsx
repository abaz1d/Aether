import { memo, useEffect } from "react";
import { formatYmd } from "../lib/sholatCore";
import { sanitizeWallpaperUrl } from "../lib/storage";
import {
  ABOUT_YOU_CAR_PATH,
  ABOUT_YOU_CHALK_PATH,
  ABOUT_YOU_FACE_PATH,
  ABOUT_YOU_FIGURE_PATH,
  ABOUT_YOU_HIGHLIGHT_PATH,
} from "./bento/aboutYouVectors";
import { BeaconScene } from "./BeaconScene";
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

const FREEZE_TARGETS =
  ".orbit-stars-a, .orbit-stars-b, .orbit-stars-c, .orbit-stars-d, .orbit-aurora-curtain, .orbit-aurora-glow";
/** Overlays that contain a scrolling list/form: the space animation steps aside while one is open. */
const SCROLL_VIEWS =
  ".omni-panel, .vapt-manager-popover, .hero-satellite-sky.is-open, .hero-ufo-sky.is-open, dialog[open]";

/**
 * Opening a view with a scrolling area freezes the sky (stars, aurora) on its current frame and drops
 * those layers out of the compositor, so scrolling over the blur + rain has the whole frame budget.
 * Closing the view resumes every animation exactly where it stopped (no jump).
 */
function useOrbitFreeze() {
  useEffect(() => {
    const frozen = new Map<HTMLElement, Map<string, number>>();
    let raf = 0;

    const freeze = () => {
      document.querySelectorAll<HTMLElement>(FREEZE_TARGETS).forEach((el) => {
        if (frozen.has(el)) return;
        const cs = getComputedStyle(el);
        const times = new Map<string, number>();
        for (const a of el.getAnimations()) {
          if (a instanceof CSSAnimation) times.set(a.animationName, Number(a.currentTime ?? 0));
        }
        frozen.set(el, times);
        el.style.opacity = cs.opacity;
        el.style.transform = cs.transform;
        el.classList.add("is-frozen");
      });
    };

    const thaw = () => {
      for (const [el, times] of frozen) {
        el.classList.remove("is-frozen");
        el.style.opacity = "";
        el.style.transform = "";
        for (const a of el.getAnimations()) {
          if (!(a instanceof CSSAnimation)) continue;
          const t = times.get(a.animationName);
          if (t !== undefined) a.currentTime = t;
        }
      }
      frozen.clear();
    };

    const sync = () => {
      raf = 0;
      if (document.querySelector(SCROLL_VIEWS)) freeze();
      else if (frozen.size > 0) thaw();
    };
    const schedule = () => {
      if (!raf) raf = window.requestAnimationFrame(sync);
    };

    const mo = new MutationObserver(schedule);
    mo.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "class"],
    });
    schedule();
    return () => {
      mo.disconnect();
      if (raf) window.cancelAnimationFrame(raf);
      thaw();
    };
  }, []);
}

/**
 * "Angkasa ke Bumi": continues Chrome's dark toolbar as outer space, curves through Earth's
 * atmospheric limb, and settles onto layered Earth terrain. Weather stays inside Earth's band.
 */
const OrbitScene = memo(function OrbitScene() {
  useOrbitFreeze();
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

const AboutYouScene = memo(function AboutYouScene() {
  useOrbitFreeze();
  return (
    <>
      <div className="aboutyou-sky" />

      <div className="orbit-stars aboutyou-stars">
        <div className="orbit-stars-a" />
        <div className="orbit-stars-b" />
        <div className="orbit-stars-c" />
        <div className="orbit-stars-d" />
        <span className="orbit-meteor m1" />
        <span className="orbit-meteor m2" />
      </div>

      <div className="orbit-aurora aboutyou-aurora">
        <div className="orbit-aurora-glow" />
        <div className="orbit-aurora-curtain c1" />
        <div className="orbit-aurora-curtain c2" />
      </div>

      <div className="orbit-limb aboutyou-limb" />

      <svg
        className="aboutyou-clouds"
        viewBox="0 0 1440 280"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ay-cloud-soft" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--ay-cloud-hi)" stopOpacity="0.52" />
            <stop offset="55%" stopColor="var(--ay-cloud-mid)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--ay-cloud-mid)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="ay-cloud-dark" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--ay-cloud-shade)" stopOpacity="0.34" />
            <stop offset="60%" stopColor="var(--ay-cloud-shade)" stopOpacity="0.12" />
            <stop offset="100%" stopColor="var(--ay-cloud-shade)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="aboutyou-cloud-drift-a">
          <ellipse cx="220" cy="115" rx="340" ry="52" fill="url(#ay-cloud-soft)" />
          <ellipse cx="920" cy="145" rx="430" ry="60" fill="url(#ay-cloud-dark)" />
          <ellipse cx="1310" cy="100" rx="280" ry="48" fill="url(#ay-cloud-soft)" />
        </g>
        <g className="aboutyou-cloud-drift-b">
          <ellipse cx="520" cy="185" rx="440" ry="56" fill="url(#ay-cloud-soft)" />
          <ellipse cx="1180" cy="195" rx="360" ry="50" fill="url(#ay-cloud-dark)" />
          <ellipse cx="110" cy="200" rx="260" ry="44" fill="url(#ay-cloud-dark)" />
        </g>
      </svg>

      <div className="aboutyou-ocean-wrap">
        <svg
          className="aboutyou-horizon-svg"
          viewBox="0 0 1440 480"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="ay-g-sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ay-sea-far)" stopOpacity="0" />
              <stop offset="16%" stopColor="var(--ay-sea-far)" stopOpacity="0.88" />
              <stop offset="56%" stopColor="var(--ay-sea-mid)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--ay-sea-near)" stopOpacity="1" />
            </linearGradient>
            {/* Luminous silver backlight halo behind the car & figure so the silhouette pops */}
            <radialGradient id="ay-g-sea-sheen" cx="50%" cy="24%" r="48%">
              <stop offset="0%" stopColor="var(--ay-sheen)" stopOpacity="0.62" />
              <stop offset="45%" stopColor="var(--ay-sheen)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--ay-sheen)" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ay-g-sand" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ay-sand-wet)" />
              <stop offset="22%" stopColor="var(--ay-sand-mid)" />
              <stop offset="76%" stopColor="var(--ay-sand-near)" />
              <stop offset="100%" stopColor="var(--ay-sand-edge)" />
            </linearGradient>
            <linearGradient id="ay-g-foam" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ay-foam)" stopOpacity="0" />
              <stop offset="48%" stopColor="var(--ay-foam)" stopOpacity="0.78" />
              <stop offset="100%" stopColor="var(--ay-foam)" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="ay-g-wet-reflect" cx="50%" cy="48%" r="42%">
              <stop offset="0%" stopColor="var(--ay-sheen)" stopOpacity="0.32" />
              <stop offset="60%" stopColor="var(--ay-sheen)" stopOpacity="0.1" />
              <stop offset="100%" stopColor="var(--ay-sheen)" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Atmospheric ocean band + luminous central sea sheen behind the silhouette */}
          <rect x="0" y="0" width="1440" height="176" fill="url(#ay-g-sea)" />
          <ellipse cx="720" cy="112" rx="680" ry="118" fill="url(#ay-g-sea-sheen)" />

          {/* Distant wooden pilings receding along the left tide line */}
          <g fill="var(--ay-piling)" opacity="0.52">
            <rect x="18" y="20" width="3" height="16" rx="0.8" />
            <rect x="31" y="21" width="2.8" height="14" rx="0.8" />
            <rect x="44" y="22" width="2.5" height="12.5" rx="0.7" />
            <rect x="57" y="23" width="2.3" height="11" rx="0.7" />
            <rect x="70" y="24" width="2.1" height="9.5" rx="0.6" />
            <rect x="83" y="25" width="1.9" height="8" rx="0.6" />
            <rect x="96" y="26" width="1.7" height="6.8" rx="0.5" />
            <rect x="109" y="26.5" width="1.5" height="5.6" rx="0.5" />
          </g>

          {/* Broken organic ocean light glints & soft swells (no stiff wireframe lines) */}
          <g className="aboutyou-waves" fill="var(--ay-wave)">
            <ellipse cx="720" cy="48" rx="280" ry="1.4" opacity="0.34" />
            <ellipse cx="520" cy="68" rx="190" ry="1.5" opacity="0.28" />
            <ellipse cx="910" cy="72" rx="220" ry="1.5" opacity="0.3" />
            <ellipse cx="720" cy="94" rx="360" ry="1.8" opacity="0.4" />
            <ellipse cx="420" cy="116" rx="240" ry="1.8" opacity="0.26" />
            <ellipse cx="1030" cy="118" rx="260" ry="1.8" opacity="0.28" />
            <ellipse cx="720" cy="134" rx="440" ry="2.2" opacity="0.44" />
          </g>

          {/* Wet sand shore + softly glowing surf wash */}
          <path
            d="M0 156 C 280 149 560 160 860 151 C 1120 144 1295 155 1440 150 L 1440 480 L 0 480 Z"
            fill="url(#ay-g-sand)"
          />
          <path
            className="aboutyou-surf-foam"
            d="M0 153 C 280 146 560 157 860 148 C 1120 141 1295 152 1440 147 L 1440 167 C 1295 172 1120 161 860 168 C 560 177 280 166 0 173 Z"
            fill="url(#ay-g-foam)"
          />

          {/* Wet beach mirror sheen & layered coastal tide contours */}
          <ellipse cx="720" cy="240" rx="520" ry="96" fill="url(#ay-g-wet-reflect)" />
          <path
            d="M0 218 C 340 208 640 226 990 215 C 1220 208 1350 219 1440 215 L 1440 480 L 0 480 Z"
            fill="var(--ay-sand-mid)"
            opacity="0.28"
          />
          <path
            d="M0 326 C 310 316 660 334 1020 322 C 1240 314 1360 326 1440 322 L 1440 480 L 0 480 Z"
            fill="var(--ay-sand-near)"
            opacity="0.34"
          />

          {/* Subtle coastal kelp & shoreline texture near the outer edges */}
          <g fill="var(--ay-seaweed)">
            <path d="M96 364 q 18 -4 34 2 q -14 5 -34 -2 z" opacity="0.24" />
            <path d="M188 418 q 24 -5 44 3 q -18 6 -44 -3 z" opacity="0.28" />
            <path d="M1196 410 q 24 -5 42 3 q -16 6 -42 -3 z" opacity="0.26" />
            <path d="M1318 358 q 18 -4 32 2 q -14 5 -32 -2 z" opacity="0.22" />
            <circle cx="132" cy="388" r="1.4" opacity="0.28" />
            <circle cx="242" cy="442" r="1.6" opacity="0.3" />
            <circle cx="1142" cy="436" r="1.5" opacity="0.28" />
            <circle cx="1282" cy="384" r="1.4" opacity="0.26" />
          </g>
        </svg>
      </div>

      <div className="aboutyou-stage">
        <svg
          className="aboutyou-stage-svg"
          viewBox="0 0 920 380"
          preserveAspectRatio="xMidYMax meet"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="ay-stage-halo" cx="49%" cy="40%" r="48%">
              <stop offset="0%" stopColor="var(--ay-sheen)" stopOpacity="0.72" />
              <stop offset="48%" stopColor="var(--ay-sheen)" stopOpacity="0.24" />
              <stop offset="100%" stopColor="var(--ay-sheen)" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="ay-car-shadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#040507" stopOpacity="0.86" />
              <stop offset="56%" stopColor="#040507" stopOpacity="0.48" />
              <stop offset="86%" stopColor="#040507" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#040507" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="ay-car-body-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ay-car-hi)" />
              <stop offset="30%" stopColor="var(--ay-car-mid)" />
              <stop offset="72%" stopColor="var(--ay-car-dark)" />
              <stop offset="100%" stopColor="var(--ay-car-deep)" />
            </linearGradient>
            <linearGradient id="ay-figure-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ay-figure-top)" />
              <stop offset="100%" stopColor="var(--ay-figure)" />
            </linearGradient>
          </defs>

          {/* Backlight mist halo behind the horizontally-centered figure & car */}
          <ellipse cx="460" cy="148" rx="290" ry="132" fill="url(#ay-stage-halo)" />

          {/* Grounded coastal shadow & subtle shoreline seaweed beneath the centered sand-buried car */}
          <ellipse cx="460" cy="333" rx="284" ry="15" fill="url(#ay-car-shadow)" />
          <g fill="var(--ay-seaweed)">
            <path d="M196 335 c 22 -4 46 -2 64 2 c -16 5 -44 4 -62 1 z" opacity="0.58" />
            <path d="M276 337 c 32 -5 70 -2 98 2 c -26 6 -66 5 -96 1 z" opacity="0.68" />
            <path d="M392 336 c 40 -4 84 -2 122 2 c -34 5 -80 4 -120 1 z" opacity="0.64" />
            <path d="M524 337 c 34 -4 74 -2 106 2 c -30 5 -70 4 -104 1 z" opacity="0.66" />
            <path d="M626 335 c 28 -5 62 -2 86 2 c -24 6 -58 5 -84 1 z" opacity="0.68" />
          </g>

          {/* Traced weathered sedan buried in sand (no protruding tires) */}
          <g className="aboutyou-car">
            <path
              d={ABOUT_YOU_CAR_PATH}
              fill="url(#ay-car-body-grad)"
              fillRule="evenodd"
              stroke="var(--ay-rim)"
              strokeWidth="0.9"
              strokeOpacity="0.32"
            />
            <path
              d={ABOUT_YOU_HIGHLIGHT_PATH}
              fill="var(--ay-highlight)"
              fillRule="evenodd"
              opacity="0.32"
            />
            <path
              d={ABOUT_YOU_CHALK_PATH}
              fill="var(--ay-chalk)"
              fillRule="evenodd"
              opacity="0.7"
            />
          </g>

          {/* Horizontally centered figure crouching firmly on the car roof with grey face tone */}
          <g className="aboutyou-figure">
            <ellipse cx="423" cy="182" rx="18" ry="2.2" fill="#050608" opacity="0.55" />
            <ellipse cx="486" cy="182" rx="18" ry="2.2" fill="#050608" opacity="0.55" />
            <path d={ABOUT_YOU_FIGURE_PATH} fill="url(#ay-figure-grad)" fillRule="evenodd" />
            <path d={ABOUT_YOU_FACE_PATH} fill="var(--ay-face)" fillRule="evenodd" opacity="0.92" />
          </g>
        </svg>
      </div>

      <div className="aboutyou-wx" />
      <div className="aboutyou-grain" />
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
      {preset === "aboutyou" ? <AboutYouScene /> : null}
      {preset === "beacon" ? <BeaconScene /> : null}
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
