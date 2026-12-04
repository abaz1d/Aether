import "../styles/beacon.css";
import { memo, useMemo } from "react";

/**
 * "Mercusuar Monokrom" — an original monochrome coastal scene: a lighthouse on a rocky headland,
 * a calm grey sea and a slowly sweeping beam. Time-of-day / weather come from the wallpaper layer's
 * data attributes (see beacon.css); the scene itself is pure SVG + CSS, no images.
 */

/** Deterministic pseudo-random so the star field is identical on every render. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const RIPPLES: Array<[number, number, number]> = [
  // y, stroke width, opacity — spacing widens toward the viewer (perspective)
  [20, 1.0, 0.34],
  [42, 1.1, 0.4],
  [70, 1.2, 0.44],
  [104, 1.3, 0.5],
  [146, 1.5, 0.52],
  [196, 1.7, 0.54],
  [256, 1.9, 0.5],
  [326, 2.1, 0.46],
];

const CREST_DASH = ["260 34 120 70 340 28 90 52", "140 60 300 40 80 90 220 36", "320 48 100 64 180 30 260 58"];

const GLITTER: Array<[number, number, number]> = [
  // y, half-width, opacity — shimmering path under the sun / moon
  [10, 14, 0.5],
  [26, 22, 0.6],
  [44, 30, 0.62],
  [66, 42, 0.6],
  [92, 54, 0.56],
  [122, 68, 0.5],
  [158, 84, 0.44],
  [200, 100, 0.36],
  [248, 118, 0.28],
  [304, 136, 0.2],
];

export const BeaconScene = memo(function BeaconScene() {
  const stars = useMemo(() => {
    const rnd = seeded(1975);
    return Array.from({ length: 74 }, (_, i) => ({
      x: Math.round(rnd() * 1440),
      y: Math.round(rnd() * 330),
      r: 0.5 + rnd() * 1.15,
      o: 0.35 + rnd() * 0.65,
      tw: i % 6 === 0,
    }));
  }, []);

  return (
    <>
      <div className="beacon-sky" />
      <div className="beacon-orb" />

      <svg className="beacon-stars" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        {stars.map((s, i) => (
          <circle
            key={i}
            className={s.tw ? "beacon-twinkle" : undefined}
            cx={s.x}
            cy={s.y}
            r={s.r}
            opacity={s.o}
            fill="#e9edf2"
            style={s.tw ? { animationDelay: `${-(i % 7) * 0.9}s` } : undefined}
          />
        ))}
      </svg>

      <svg className="beacon-clouds" viewBox="0 0 1440 260" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <radialGradient id="bc-cloud-hi" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--bc-cloud-hi)" stopOpacity="0.5" />
            <stop offset="60%" stopColor="var(--bc-cloud-hi)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--bc-cloud-hi)" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bc-cloud-lo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--bc-cloud-lo)" stopOpacity="0.46" />
            <stop offset="60%" stopColor="var(--bc-cloud-lo)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--bc-cloud-lo)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g className="beacon-cloud-a">
          <ellipse cx="230" cy="70" rx="360" ry="34" fill="url(#bc-cloud-hi)" />
          <ellipse cx="760" cy="112" rx="470" ry="42" fill="url(#bc-cloud-lo)" />
          <ellipse cx="1250" cy="64" rx="320" ry="30" fill="url(#bc-cloud-hi)" />
        </g>
        <g className="beacon-cloud-b">
          <ellipse cx="480" cy="168" rx="430" ry="36" fill="url(#bc-cloud-hi)" />
          <ellipse cx="1090" cy="188" rx="400" ry="34" fill="url(#bc-cloud-lo)" />
          <ellipse cx="90" cy="196" rx="300" ry="30" fill="url(#bc-cloud-lo)" />
        </g>
      </svg>

      <div className="beacon-sea-wrap">
        <svg className="beacon-sea" viewBox="0 0 1440 400" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="bc-g-sea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bc-sea-far)" />
              <stop offset="45%" stopColor="var(--bc-sea-mid)" />
              <stop offset="100%" stopColor="var(--bc-sea-near)" />
            </linearGradient>
            <linearGradient id="bc-g-haze" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bc-haze)" stopOpacity="0.9" />
              <stop offset="100%" stopColor="var(--bc-haze)" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="bc-g-glit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--bc-glitter)" stopOpacity="1" />
              <stop offset="100%" stopColor="var(--bc-glitter)" stopOpacity="0" />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="1440" height="400" fill="url(#bc-g-sea)" />
          <rect x="0" y="0" width="1440" height="46" fill="url(#bc-g-haze)" />

          {/* Low, misty islands hugging the horizon */}
          <path
            d="M0 2 L0 -9 C 52 -14 96 -22 150 -18 C 196 -15 232 -26 286 -21 C 330 -17 372 -9 430 -10 C 470 -10 500 -4 540 2 Z"
            fill="var(--bc-far)"
            opacity="0.5"
          />
          <path
            d="M120 2 C 170 -4 214 -12 262 -9 C 310 -6 352 -2 396 2 Z"
            fill="var(--bc-far)"
            opacity="0.45"
          />

          <g className="beacon-ripples" fill="none" stroke="var(--bc-ripple)" strokeLinecap="round">
            {RIPPLES.map(([y, w, o], i) => (
              <path
                key={y}
                vectorEffect="non-scaling-stroke"
                strokeWidth={w}
                opacity={o}
                strokeDasharray={CREST_DASH[i % CREST_DASH.length]}
                d={
                  i % 2 === 0
                    ? `M0 ${y} Q 360 ${y - 3} 760 ${y + 1} T 1440 ${y - 1}`
                    : `M0 ${y} Q 420 ${y + 3} 840 ${y - 1} T 1440 ${y + 1}`
                }
              />
            ))}
          </g>

          <g className="beacon-glitter">
            {GLITTER.map(([y, hw, o], i) => (
              <g key={y} className={i % 2 ? "beacon-glit-a" : "beacon-glit-b"}>
                <rect x={346 - hw} y={y} width={hw * 2} height={1.6 + i * 0.28} rx="1" fill="url(#bc-g-glit)" opacity={o} />
                <rect
                  x={346 - hw * 0.55 + (i % 3) * 9}
                  y={y + 7 + i}
                  width={hw * 0.7}
                  height={1.2 + i * 0.2}
                  rx="1"
                  fill="url(#bc-g-glit)"
                  opacity={o * 0.8}
                />
              </g>
            ))}
          </g>

          <path
            className="beacon-swell"
            d="M0 372 C 260 360 520 380 800 368 C 1040 358 1260 376 1440 366 L1440 400 L0 400 Z"
            fill="var(--bc-foam)"
            opacity="0.2"
          />
        </svg>
      </div>

      <svg className="beacon-headland" viewBox="0 0 760 760" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
        <defs>
          <linearGradient id="bc-g-rock" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--bc-rock-hi)" />
            <stop offset="42%" stopColor="var(--bc-rock-mid)" />
            <stop offset="100%" stopColor="var(--bc-rock-lo)" />
          </linearGradient>
          <linearGradient id="bc-g-tower" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fff" stopOpacity="0.2" />
            <stop offset="45%" stopColor="#fff" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.38" />
          </linearGradient>
          <radialGradient id="bc-g-flare" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="var(--bc-lamp)" stopOpacity="1" />
            <stop offset="22%" stopColor="var(--bc-lamp)" stopOpacity="0.55" />
            <stop offset="100%" stopColor="var(--bc-lamp)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bc-g-beam" gradientUnits="userSpaceOnUse" x1="502" y1="0" x2="-1100" y2="0">
            <stop offset="0%" stopColor="var(--bc-lamp)" stopOpacity="0.95" />
            <stop offset="18%" stopColor="var(--bc-lamp)" stopOpacity="0.5" />
            <stop offset="60%" stopColor="var(--bc-lamp)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--bc-lamp)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Sea stacks standing in the water, hazier than the headland (further away) */}
        <g fill="var(--bc-stack)">
          <path d="M120 372 L124 330 L130 304 L138 296 L146 312 L152 336 L158 372 Z" />
          <path d="M184 372 L187 346 L192 330 L198 338 L202 372 Z" opacity="0.9" />
        </g>
        <g fill="var(--bc-foam)" opacity="0.5">
          <ellipse cx="139" cy="373" rx="34" ry="3.4" />
          <ellipse cx="193" cy="373" rx="20" ry="2.6" />
        </g>

        {/* The headland itself */}
        <path
          d="M760 760 L760 238 L736 234 L702 240 L668 232 L632 238 L596 230 L560 234 L520 228 L470 230
             L438 234 C 420 240 408 246 398 256 C 386 268 372 272 360 284 C 348 296 338 300 326 314
             C 316 326 308 326 298 340 C 286 356 270 354 260 372 C 252 386 240 388 232 406
             L 218 412 C 206 424 204 432 194 444 C 182 458 170 458 162 476 C 154 492 144 492 136 508
             C 126 526 112 524 104 544 C 94 566 78 566 70 588 C 60 612 44 612 34 636
             C 24 660 6 660 -8 676 C -30 700 -70 708 -120 722 L-220 744 L-300 760 Z"
          fill="url(#bc-g-rock)"
        />
        {/* lit facets on the sea-facing side */}
        <g fill="var(--bc-facet)">
          <path d="M470 232 L438 236 L418 248 L402 252 L392 264 L420 270 L452 262 Z" />
          <path d="M392 264 L370 272 L360 286 L336 296 L322 316 L350 322 L372 306 L396 292 Z" opacity="0.8" />
          <path d="M322 316 L300 322 L292 342 L264 354 L254 374 L282 380 L300 362 L324 344 Z" opacity="0.7" />
          <path d="M254 374 L238 386 L228 410 L204 416 L198 438 L226 440 L240 420 L258 402 Z" opacity="0.6" />
          <path d="M198 438 L176 448 L170 470 L148 480 L142 504 L170 502 L184 480 L204 462 Z" opacity="0.5" />
          <path d="M142 504 L118 512 L112 536 L90 548 L84 572 L112 568 L128 546 L146 528 Z" opacity="0.4" />
        </g>
        {/* shadow side of the crown */}
        <path d="M760 240 L760 420 L690 380 L650 300 L610 240 Z" fill="var(--bc-rock-lo)" opacity="0.35" />
        {/* strata + crevices */}
        <g fill="none" stroke="var(--bc-rock-line)" strokeLinecap="round" opacity="0.55">
          <path d="M452 262 L520 270 L598 262 L690 272 L748 266" strokeWidth="1.2" />
          <path d="M360 306 L420 300 L486 312 L560 304 L640 318 L720 308" strokeWidth="1.3" />
          <path d="M290 372 L350 366 L420 380 L500 372 L590 388 L680 378 L752 384" strokeWidth="1.4" />
          <path d="M212 438 L284 432 L360 448 L450 440 L550 458 L650 448 L752 456" strokeWidth="1.5" />
          <path d="M140 520 L220 514 L310 532 L420 524 L540 544 L660 534 L752 540" strokeWidth="1.6" />
          <path d="M70 600 L160 594 L270 614 L400 606 L540 628 L660 618 L752 624" strokeWidth="1.7" />
          <path d="M470 232 L476 290 L470 340" strokeWidth="1.1" />
          <path d="M610 238 L618 300 L610 364 L618 420" strokeWidth="1.2" />
          <path d="M330 310 L338 352 L330 404 L340 452" strokeWidth="1.2" />
        </g>
        {/* rim light along the sea-facing slope */}
        <path
          d="M470 230 L438 234 L414 248 L398 254 L372 274 L352 282 L330 308 L304 320 L286 348 L258 362 L240 394 L212 410 L196 442 L168 460 L150 496 L122 514 L108 554 L80 576 L64 622"
          fill="none"
          stroke="var(--bc-rim)"
          strokeWidth="1.6"
          strokeLinejoin="round"
          opacity="0.7"
        />
        {/* grass tufts on the crown */}
        <g fill="none" stroke="var(--bc-rock-line)" strokeLinecap="round" opacity="0.9">
          <path d="M420 246 l-2 -7 M424 246 l1 -9 M428 247 l3 -6" strokeWidth="1.4" />
          <path d="M560 234 l-2 -8 M565 234 l1 -10 M570 235 l3 -7" strokeWidth="1.4" />
          <path d="M650 236 l-2 -7 M655 236 l1 -9 M660 237 l3 -6" strokeWidth="1.4" />
          <path d="M716 238 l-2 -8 M721 238 l1 -10 M726 239 l3 -7" strokeWidth="1.4" />
          <path d="M368 278 l-2 -6 M373 277 l1 -8" strokeWidth="1.3" />
        </g>

        {/* Keeper's cottage */}
        <g>
          <rect x="384" y="202" width="66" height="30" fill="var(--bc-house)" />
          <path d="M378 204 L417 180 L456 204 Z" fill="var(--bc-roof)" />
          <rect x="396" y="212" width="9" height="11" fill="var(--bc-window)" />
          <rect x="426" y="212" width="9" height="11" fill="var(--bc-window)" opacity="0.8" />
          <rect x="441" y="182" width="6" height="16" fill="var(--bc-roof)" />
        </g>
        {/* low wall */}
        <path d="M452 228 L466 228 L466 220 L452 220 Z" fill="var(--bc-house)" opacity="0.9" />

        {/* Lighthouse */}
        <g>
          {/* tapered banded tower */}
          <path d="M470 232 L482 112 L522 112 L534 232 Z" fill="var(--bc-tower-a)" />
          <path d="M475.5 172 L478 142 L526 142 L528.5 172 Z" fill="var(--bc-tower-b)" opacity="0" />
          <path d="M473.2 200 L475.8 172 L528.2 172 L530.8 200 Z" fill="var(--bc-tower-b)" />
          <path d="M479.5 142 L481.5 112 L522.5 112 L524.5 142 Z" fill="var(--bc-tower-b)" />
          <path d="M470 232 L482 112 L522 112 L534 232 Z" fill="url(#bc-g-tower)" />
          {/* door + windows */}
          <path d="M493 232 L493 216 Q502 207 511 216 L511 232 Z" fill="var(--bc-door)" />
          <rect x="498" y="184" width="8" height="12" rx="4" fill="var(--bc-window)" />
          <rect x="499" y="152" width="6" height="10" rx="3" fill="var(--bc-window)" />
          {/* gallery + rail */}
          <rect x="468" y="106" width="68" height="7" rx="1.5" fill="var(--bc-tower-b)" />
          <rect x="468" y="112.5" width="68" height="2.6" fill="var(--bc-door)" opacity="0.65" />
          <g stroke="var(--bc-tower-b)" strokeWidth="1.3" strokeLinecap="round">
            <path d="M470 106 L470 94 M479 106 L479 94 M488 106 L488 94 M516 106 L516 94 M525 106 L525 94 M534 106 L534 94" />
            <path d="M469 94 L535 94" />
          </g>
          {/* lantern room */}
          <rect x="488" y="64" width="28" height="42" fill="var(--bc-lamp-glass)" />
          <rect x="488" y="64" width="28" height="42" fill="var(--bc-lamp)" className="beacon-lantern" />
          <g stroke="var(--bc-door)" strokeWidth="1.6">
            <path d="M488 64 L488 106 M516 64 L516 106 M502 64 L502 106 M495 64 L495 106 M509 64 L509 106" opacity="0.8" />
          </g>
          {/* dome + finial */}
          <path d="M484 66 Q 502 30 520 66 Z" fill="var(--bc-cap)" />
          <rect x="484" y="62" width="36" height="5" rx="1.5" fill="var(--bc-cap)" />
          <path d="M502 40 L502 24" stroke="var(--bc-cap)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="502" cy="22" r="2.6" fill="var(--bc-cap)" />
        </g>

        {/* Beam: two opposite wedges seen from the side; scaleX sweeps 1 → -1 like a rotating lamp */}
        <g className="beacon-beam">
          <g>
            <path d="M502 84 L-1100 -70 L-1100 230 Z" fill="url(#bc-g-beam)" opacity="0.08" />
            <path d="M502 84 L-1100 -30 L-1100 196 Z" fill="url(#bc-g-beam)" opacity="0.12" />
            <path d="M502 84 L-1100 6 L-1100 160 Z" fill="url(#bc-g-beam)" opacity="0.16" />
            <path d="M502 84 L-1100 28 L-1100 138 Z" fill="url(#bc-g-beam)" opacity="0.2" />
            <path d="M502 84 L-1100 48 L-1100 118 Z" fill="url(#bc-g-beam)" opacity="0.26" />
          </g>
          <g transform="translate(1004 0) scale(-1 1)">
            <path d="M502 84 L-1100 -40 L-1100 212 Z" fill="url(#bc-g-beam)" opacity="0.07" />
            <path d="M502 84 L-1100 -8 L-1100 178 Z" fill="url(#bc-g-beam)" opacity="0.11" />
            <path d="M502 84 L-1100 20 L-1100 150 Z" fill="url(#bc-g-beam)" opacity="0.15" />
            <path d="M502 84 L-1100 36 L-1100 132 Z" fill="url(#bc-g-beam)" opacity="0.2" />
            <path d="M502 84 L-1100 54 L-1100 114 Z" fill="url(#bc-g-beam)" opacity="0.24" />
          </g>
        </g>
        <circle className="beacon-flare" cx="502" cy="84" r="62" fill="url(#bc-g-flare)" />

        {/* Foreground boulders (darkest, nearest) */}
        <path
          d="M760 760 L760 650 L726 636 L700 648 L676 640 L652 660 L624 668 L604 692 L578 704 L560 740 L540 760 Z"
          fill="var(--bc-fore)"
        />
        <g fill="var(--bc-foam)" opacity="0.28">
          <ellipse cx="548" cy="757" rx="52" ry="4" />

        </g>
      </svg>

      <div className="beacon-wx" />
      <div className="beacon-vignette" />
      <div className="beacon-grain" />
    </>
  );
});
