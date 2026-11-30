import { memo, useEffect, useRef, type RefObject } from "react";
import type { WeatherSceneProfile } from "../../lib/weather";

interface WeatherAtmosphereCanvasProps {
  profile: WeatherSceneProfile;
  hostRef: RefObject<HTMLElement | null>;
  celestialRef?: RefObject<HTMLElement | null>;
}

interface RainDrop {
  x: number;
  y: number;
  depth: number; // 0 (far) .. 1 (near)
  len: number;
  speed: number;
  opacity: number;
}

interface SplashRipple {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
}

interface MistBand {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  alpha: number;
}

interface StarPoint {
  x: number;
  y: number;
  r: number;
  phase: number;
  speed: number;
  tint: string;
}

interface DustMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface LightningSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  width: number;
}

interface LightningBolt {
  originX: number;
  originY: number;
  segments: LightningSegment[];
  age: number;
  duration: number;
  peakAlpha: number;
}

function buildBoltSegments(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  displace: number,
  width: number,
  depth: number,
  out: LightningSegment[],
) {
  if (depth <= 0 || displace < 3) {
    out.push({ x1, y1, x2, y2, width });
    return;
  }
  const midX = (x1 + x2) * 0.5 + (Math.random() - 0.5) * displace;
  const midY = (y1 + y2) * 0.5 + (Math.random() - 0.5) * displace * 0.35;
  buildBoltSegments(x1, y1, midX, midY, displace * 0.55, width, depth - 1, out);
  buildBoltSegments(midX, midY, x2, y2, displace * 0.55, width, depth - 1, out);

  if (depth >= 2 && Math.random() < 0.45) {
    const branchAngle = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.55);
    const dx = (x2 - x1) * (0.32 + Math.random() * 0.28);
    const dy = (y2 - y1) * (0.32 + Math.random() * 0.28);
    const bx = midX + dx * Math.cos(branchAngle) - dy * Math.sin(branchAngle);
    const by = midY + dx * Math.sin(branchAngle) + dy * Math.cos(branchAngle);
    buildBoltSegments(midX, midY, bx, by, displace * 0.42, Math.max(0.7, width * 0.55), depth - 2, out);
  }
}

function createLightningBolt(w: number, h: number): LightningBolt {
  const fromLeft = Math.random() < 0.45;
  const originX = fromLeft ? w * (0.12 + Math.random() * 0.16) : w * (0.72 + Math.random() * 0.16);
  const originY = h * (0.14 + Math.random() * 0.12);
  const targetX = originX + (Math.random() - 0.5) * w * 0.14;
  const targetY = originY + h * (0.36 + Math.random() * 0.26);

  const segments: LightningSegment[] = [];
  buildBoltSegments(originX, originY, targetX, targetY, Math.min(72, w * 0.065), 2.4, 5, segments);

  return {
    originX,
    originY,
    segments,
    age: 0,
    duration: 0.38 + Math.random() * 0.18,
    peakAlpha: 0.85 + Math.random() * 0.15,
  };
}

function lightningEnvelope(progress: number): number {
  if (progress < 0 || progress > 1) return 0;
  // Double-flicker natural strike envelope
  if (progress < 0.12) return progress / 0.12;
  if (progress < 0.24) return 1 - ((progress - 0.12) / 0.12) * 0.72;
  if (progress < 0.34) return 0.28 + ((progress - 0.24) / 0.1) * 0.65;
  return Math.max(0, 0.93 * Math.pow(1 - (progress - 0.34) / 0.66, 2.1));
}

function makeRadialStamp(rgb: string, size = 128): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const gctx = c.getContext("2d");
  if (gctx) {
    const half = size * 0.5;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(${rgb}, 1)`);
    grad.addColorStop(0.45, `rgba(${rgb}, 0.42)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
  }
  return c;
}

export const WeatherAtmosphereCanvas = memo(function WeatherAtmosphereCanvas({
  profile,
  hostRef,
  celestialRef,
}: WeatherAtmosphereCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const reducedMotion = Boolean(
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches,
    );

    let width = 0;
    let height = 0;
    let canvasScale = 1;
    let sunX = 0;
    let sunY = 0;
    let rafId = 0;
    let lastTime = performance.now();
    // 30fps + 0.6x buffer scale for calm/dry scenes (saves ~64% RAM); 1x for crisp rain/lightning
    const isCalmDry = profile.rainIntensity === 0 && !profile.hasLightning;
    const minFrameMs = isCalmDry ? 32 : 0;
    const targetScale = isCalmDry ? 0.6 : 1;

    const isNight = profile.timePhase === "night";
    const isEvening = profile.timePhase === "evening";
    const isMorning = profile.timePhase === "morning";
    const beamRgb = isEvening
      ? "253, 186, 116"
      : isMorning
        ? "254, 240, 138"
        : "255, 251, 235";
    const mistRgb = isNight
      ? "148, 163, 184"
      : isEvening
        ? "226, 204, 196"
        : profile.condition === "fog"
          ? "226, 232, 240"
          : "186, 205, 228";

    const sunStamp =
      !isNight && (profile.condition === "clear" || profile.condition === "partly")
        ? makeRadialStamp(beamRgb)
        : null;
    const mistStamp = makeRadialStamp(mistRgb);
    const flashStamp = profile.hasLightning ? makeRadialStamp("191, 219, 254") : null;

    const RAIN_BUCKETS = 8;
    let drops: RainDrop[] = [];
    // [start, end) index ranges of `drops` per depth bucket (drops are sorted by depth)
    let dropBucketEnds: number[] = [];
    let splashes: SplashRipple[] = [];
    let mistBands: MistBand[] = [];
    let stars: StarPoint[] = [];
    let dustMotes: DustMote[] = [];
    let shootingStar: ShootingStar | null = null;
    let nextShootDelay = 5 + Math.random() * 7;
    let activeBolt: LightningBolt | null = null;
    let nextBoltDelay = 0.7 + Math.random() * 1.1;
    let pendingAftershock = false;

    const syncSunAnchor = () => {
      const el = celestialRef?.current;
      if (el && el.offsetWidth > 0) {
        sunX = el.offsetLeft + el.offsetWidth * 0.5;
        sunY = el.offsetTop + el.offsetHeight * 0.5;
      } else {
        sunX = Math.min(width - 212, width * 0.5 + 233);
        sunY = Math.max(120, Math.min(164, height * 0.145));
      }
    };

    const seedScene = () => {
      if (!width || !height) return;

      // Rain particles scaled accurately by intensity (drizzle vs rain vs heavy vs storm)
      const baseArea = (width * height) / (1280 * 800);
      const areaScale = Math.max(0.55, Math.min(1.5, baseArea));
      const dropCount =
        profile.rainIntensity <= 0
          ? 0
          : Math.round((56 + profile.rainIntensity * 210) * areaScale);

      drops = Array.from({ length: dropCount }, () => {
        const depth = Math.random();
        const isDrizzle = profile.condition === "drizzle";
        const baseLen = isDrizzle ? 11 + depth * 14 : 18 + depth * (26 + profile.rainIntensity * 20);
        const baseSpeed = isDrizzle
          ? 290 + depth * 210
          : 580 + depth * 540 + profile.rainIntensity * 280;
        return {
          x: Math.random() * (width + 180) - 90,
          y: Math.random() * height,
          depth,
          len: baseLen,
          speed: baseSpeed,
          opacity: (isDrizzle ? 0.26 : 0.22) + depth * (isDrizzle ? 0.3 : 0.48),
        };
      });
      drops.sort((a, b) => a.depth - b.depth);
      dropBucketEnds = [];
      {
        let i = 0;
        for (let b = 0; b < RAIN_BUCKETS; b++) {
          const limit = (b + 1) / RAIN_BUCKETS;
          while (i < drops.length && (b === RAIN_BUCKETS - 1 || drops[i].depth < limit)) i++;
          dropBucketEnds.push(i);
        }
      }
      splashes = [];

      // Mist / fog layers
      const mistCount =
        profile.fogDensity > 0.5
          ? 11
          : profile.fogDensity > 0.15
            ? 6
            : profile.cloudDensity > 0.7
              ? 4
              : 0;
      mistBands = Array.from({ length: mistCount }, (_, i) => {
        const spreadY =
          profile.fogDensity > 0.5
            ? 0.12 + (i / Math.max(1, mistCount - 1)) * 0.82
            : 0.55 + (i / Math.max(1, mistCount)) * 0.4;
        return {
          x: Math.random() * width,
          y: height * spreadY,
          rx: width * (0.26 + Math.random() * 0.24),
          ry: height * (profile.fogDensity > 0.5 ? 0.14 + Math.random() * 0.1 : 0.08 + Math.random() * 0.06),
          speed: (i % 2 === 0 ? 1 : -1) * (8 + Math.random() * 14 + profile.wind * 16),
          phase: Math.random() * Math.PI * 2,
          alpha: (0.04 + Math.random() * 0.06) * Math.max(0.28, profile.fogDensity),
        };
      });

      // Night stars (only when sky isn't completely overcast/stormy)
      const starVisibility =
        profile.timePhase === "night"
          ? Math.max(0, 1 - profile.cloudDensity * 0.92 - profile.fogDensity * 0.85)
          : 0;
      const starCount = starVisibility > 0.08 ? Math.round(52 * starVisibility * areaScale) : 0;
      const starTints = ["#f8fafc", "#e0f2fe", "#fef3c7", "#dbeafe"];
      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height * 0.62,
        r: 0.6 + Math.random() * 1.4,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 1.8,
        tint: starTints[Math.floor(Math.random() * starTints.length)],
      }));

      // Sunlit dust/pollen motes on clear/partly daytime
      const sunVisibility =
        profile.timePhase !== "night" &&
        (profile.condition === "clear" || profile.condition === "partly")
          ? 1
          : 0;
      dustMotes =
        sunVisibility > 0
          ? Array.from({ length: Math.round(20 * areaScale) }, () => ({
              x: Math.random() * width,
              y: Math.random() * height * 0.78,
              r: 1.0 + Math.random() * 1.8,
              vx: (Math.random() - 0.35) * 10,
              vy: (Math.random() - 0.5) * 6,
              phase: Math.random() * Math.PI * 2,
              alpha: 0.16 + Math.random() * 0.24,
            }))
          : [];
    };

    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      width = w;
      height = h;
      canvasScale = targetScale;
      canvas.width = Math.max(1, Math.round(w * canvasScale));
      canvas.height = Math.max(1, Math.round(h * canvasScale));
      ctx.setTransform(canvasScale, 0, 0, canvasScale, 0, 0);
      syncSunAnchor();
      seedScene();
    };

    let lastLightningVar = "";
    const setLightningVar = (val: number) => {
      const next = val.toFixed(3);
      if (next === lastLightningVar) return;
      lastLightningVar = next;
      hostRef.current?.style.setProperty("--storm-lightning", next);
    };

    const drawFrame = (now: number, dt: number) => {
      if (!width || !height) return;
      ctx.clearRect(0, 0, width, height);

      const t = now * 0.001;

      // 1. Stars + occasional shooting star at night
      if (stars.length > 0) {
        for (const s of stars) {
          const twinkle = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
          ctx.globalAlpha = twinkle * 0.85;
          ctx.fillStyle = s.tint;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (!reducedMotion && (profile.condition === "clear" || profile.condition === "partly")) {
          if (!shootingStar) {
            nextShootDelay -= dt;
            if (nextShootDelay <= 0) {
              const startX = width * (0.2 + Math.random() * 0.65);
              const startY = height * (0.05 + Math.random() * 0.18);
              shootingStar = {
                x: startX,
                y: startY,
                vx: -420 - Math.random() * 200,
                vy: 160 + Math.random() * 90,
                life: 0,
                maxLife: 0.55 + Math.random() * 0.25,
              };
              nextShootDelay = 8 + Math.random() * 10;
            }
          } else {
            shootingStar.life += dt;
            shootingStar.x += shootingStar.vx * dt;
            shootingStar.y += shootingStar.vy * dt;
            const p = shootingStar.life / shootingStar.maxLife;
            if (p >= 1) {
              shootingStar = null;
            } else {
              const alpha = Math.sin(p * Math.PI) * 0.8;
              const tailX = shootingStar.x - shootingStar.vx * 0.09;
              const tailY = shootingStar.y - shootingStar.vy * 0.09;
              const grad = ctx.createLinearGradient(shootingStar.x, shootingStar.y, tailX, tailY);
              grad.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
              grad.addColorStop(1, "rgba(186, 230, 253, 0)");
              ctx.strokeStyle = grad;
              ctx.lineWidth = 1.6;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(shootingStar.x, shootingStar.y);
              ctx.lineTo(tailX, tailY);
              ctx.stroke();
            }
          }
        }
      }

      // 2. Soft Volumetric Sunbeams anchored directly to the actual Sun icon center (zero blur filter)
      if (sunStamp) {
        const beamAlpha = profile.condition === "clear" ? (isEvening ? 0.14 : 0.1) : 0.065;
        ctx.save();
        ctx.globalCompositeOperation = "screen";

        // Soft warm radial bloom directly around the sun
        const bloomRadius = Math.min(width, height) * 0.44;
        ctx.globalAlpha = beamAlpha * 1.15;
        ctx.drawImage(
          sunStamp,
          sunX - bloomRadius,
          sunY - bloomRadius,
          bloomRadius * 2,
          bloomRadius * 2,
        );

        // Gentle, feathered elliptical light shafts fanning downward-left from the sun
        const rayOffsets = [-0.34, -0.06, 0.24];
        const shaftLen = Math.min(width, height) * 0.56;
        const shaftWidth = shaftLen * 0.2;
        for (let i = 0; i < rayOffsets.length; i++) {
          const sway = reducedMotion ? 0 : Math.sin(t * 0.35 + i * 1.6) * 0.025;
          const angle = Math.PI * 0.72 + rayOffsets[i] + sway;
          ctx.save();
          ctx.translate(sunX, sunY);
          ctx.rotate(angle);
          ctx.globalAlpha = beamAlpha * (i === 1 ? 0.85 : 0.65);
          ctx.drawImage(sunStamp, -shaftLen * 0.12, -shaftWidth * 0.5, shaftLen, shaftWidth);
          ctx.restore();
        }
        ctx.restore();
      }

      // 3. Sunlit floating dust/pollen motes
      if (dustMotes.length > 0) {
        const moteColor = isEvening ? "254, 215, 170" : "255, 251, 235";
        for (const m of dustMotes) {
          if (!reducedMotion) {
            m.x += (m.vx + Math.sin(t * 0.6 + m.phase) * 4) * dt;
            m.y += (m.vy + Math.cos(t * 0.5 + m.phase) * 3) * dt;
            if (m.x < -10) m.x = width + 10;
            if (m.x > width + 10) m.x = -10;
            if (m.y < -10) m.y = height * 0.8;
            if (m.y > height * 0.82) m.y = 0;
          }
          const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + m.phase);
          ctx.fillStyle = `rgba(${moteColor}, ${(m.alpha * (0.5 + pulse * 0.5)).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 4. Lightning bolts & sheet-lightning illumination (storm only)
      let currentFlash = 0;
      if (profile.hasLightning && !reducedMotion) {
        if (!activeBolt) {
          nextBoltDelay -= dt;
          if (nextBoltDelay <= 0) {
            activeBolt = createLightningBolt(width, height);
            if (!pendingAftershock && Math.random() < 0.48) {
              pendingAftershock = true;
              nextBoltDelay = 0.16 + Math.random() * 0.16;
            } else {
              pendingAftershock = false;
              nextBoltDelay = 1.9 + Math.random() * 2.4;
            }
          }
        }

        if (activeBolt) {
          activeBolt.age += dt;
          const progress = activeBolt.age / activeBolt.duration;
          if (progress >= 1) {
            activeBolt = null;
          } else {
            const env = lightningEnvelope(progress) * activeBolt.peakAlpha;
            currentFlash = env;

            // Ambient sky & cloud sheet flash around bolt origin (reusing cached stamp)
            if (flashStamp) {
              const r = Math.max(width, height) * 0.65;
              ctx.save();
              ctx.globalCompositeOperation = "screen";
              ctx.globalAlpha = Math.min(1, env * 0.56);
              ctx.drawImage(
                flashStamp,
                activeBolt.originX - r,
                activeBolt.originY - r,
                r * 2,
                r * 2,
              );
              ctx.restore();
            }

            // Layered lightning strokes (fast 3-pass glow without expensive shadowBlur)
            ctx.save();
            ctx.lineCap = "round";
            ctx.lineJoin = "round";

            ctx.strokeStyle = `rgba(125, 211, 252, ${(env * 0.22).toFixed(3)})`;
            for (const seg of activeBolt.segments) {
              ctx.lineWidth = seg.width * 5.2;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }

            ctx.strokeStyle = `rgba(191, 219, 254, ${(env * 0.68).toFixed(3)})`;
            for (const seg of activeBolt.segments) {
              ctx.lineWidth = seg.width * 2.2;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }

            ctx.strokeStyle = `rgba(248, 250, 252, ${Math.min(1, env * 1.15).toFixed(3)})`;
            for (const seg of activeBolt.segments) {
              ctx.lineWidth = seg.width;
              ctx.beginPath();
              ctx.moveTo(seg.x1, seg.y1);
              ctx.lineTo(seg.x2, seg.y2);
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }
      setLightningVar(currentFlash);

      // 5. Drifting atmospheric mist / fog bands (stamped from cached 128px radial sprite)
      if (mistBands.length > 0) {
        ctx.save();
        for (const band of mistBands) {
          if (!reducedMotion) {
            band.x += band.speed * dt;
            if (band.speed > 0 && band.x - band.rx > width) band.x = -band.rx;
            if (band.speed < 0 && band.x + band.rx < 0) band.x = width + band.rx;
          }
          const yBob = reducedMotion ? 0 : Math.sin(t * 0.35 + band.phase) * 8;
          ctx.globalAlpha = Math.min(1, band.alpha + currentFlash * 0.08);
          ctx.drawImage(
            mistStamp,
            band.x - band.rx,
            band.y + yBob - band.ry,
            band.rx * 2,
            band.ry * 2,
          );
        }
        ctx.restore();
      }

      // 6. Multi-depth Rain & Surface Splashes
      if (drops.length > 0) {
        const gust = profile.hasLightning
          ? Math.sin(t * 1.1) * 0.22 + Math.sin(t * 2.7) * 0.1
          : Math.sin(t * 0.55) * 0.08;
        const angleRad = (profile.wind + gust) * 0.3; // ~4deg drizzle up to ~19deg storm
        const sinA = Math.sin(angleRad);
        const cosA = Math.cos(angleRad);

        // Searchbar top splash plane approximates center search dock (~54% height) + bottom ground
        const searchSplashY = height * 0.51;
        const searchLeft = width * 0.5 - Math.min(264, width * 0.36);
        const searchRight = width * 0.5 + Math.min(264, width * 0.36);
        const groundY = height - 44;

        ctx.lineCap = "round";
        const strokeRgb = isEvening
          ? "224, 231, 255"
          : isNight
            ? "147, 197, 253"
            : "219, 234, 254";
        const isDrizzle = profile.condition === "drizzle";
        let bucketStart = 0;
        for (let bi = 0; bi < RAIN_BUCKETS; bi++) {
          const bucketEnd = dropBucketEnds[bi] ?? bucketStart;
          if (bucketEnd <= bucketStart) continue;
          let depthSum = 0;
          let opacitySum = 0;
          ctx.beginPath();
          for (let di = bucketStart; di < bucketEnd; di++) {
            const d = drops[di];
            depthSum += d.depth;
            opacitySum += d.opacity;
            if (!reducedMotion) {
              const v = d.speed * (0.85 + Math.abs(gust) * 0.4);
              d.x -= sinA * v * dt;
              d.y += cosA * v * dt;

              // Occasional crisp micro-splash when near raindrops hit searchbar top or ground
              if (
                profile.rainIntensity >= 0.45 &&
                d.depth > 0.62 &&
                Math.random() < 0.085 * profile.rainIntensity
              ) {
                const hitSearch =
                  d.x >= searchLeft &&
                  d.x <= searchRight &&
                  Math.abs(d.y - searchSplashY) < 16;
                const hitGround = Math.abs(d.y - groundY) < 18;
                if ((hitSearch || hitGround) && splashes.length < 48) {
                  const count = profile.rainIntensity > 0.85 ? 2 : 1;
                  for (let k = 0; k < count; k++) {
                    splashes.push({
                      x: d.x,
                      y: hitSearch ? searchSplashY : groundY,
                      vx: (Math.random() - 0.5) * 65,
                      vy: -(28 + Math.random() * 44),
                      life: 0,
                      maxLife: 0.22 + Math.random() * 0.14,
                      size: 0.9 + d.depth * 1.1,
                    });
                  }
                }
              }

              if (d.y > height + 40) {
                d.y = -30 - Math.random() * 50;
                d.x = Math.random() * (width + 240) - 60;
              } else if (d.x < -120) {
                d.x = width + 90;
              } else if (d.x > width + 120) {
                d.x = -90;
              }
            }
            ctx.moveTo(d.x + sinA * d.len, d.y - cosA * d.len);
            ctx.lineTo(d.x, d.y);
          }
          // One stroke per depth bucket (instead of one per drop): same look, ~1/50th the draw calls
          const n = bucketEnd - bucketStart;
          const meanDepth = depthSum / n;
          const brightness = Math.min(1, opacitySum / n + currentFlash * 0.32);
          ctx.strokeStyle = `rgba(${strokeRgb}, ${brightness.toFixed(3)})`;
          ctx.lineWidth = isDrizzle ? 0.7 + meanDepth * 0.5 : 0.85 + meanDepth * 1.05;
          ctx.stroke();
          bucketStart = bucketEnd;
        }

        // Update & draw splash droplets
        if (!reducedMotion && splashes.length > 0) {
          const nextSplashes: SplashRipple[] = [];
          for (const sp of splashes) {
            sp.life += dt;
            if (sp.life >= sp.maxLife) continue;
            sp.vy += 260 * dt;
            sp.x += sp.vx * dt;
            sp.y += sp.vy * dt;
            const alpha = (1 - sp.life / sp.maxLife) * 0.55;
            ctx.fillStyle = `rgba(224, 242, 254, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
            ctx.fill();
            nextSplashes.push(sp);
          }
          splashes = nextSplashes;
        }
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    if (reducedMotion) {
      drawFrame(performance.now(), 0);
      setLightningVar(0);
      return () => {
        ro.disconnect();
      };
    }

    const SCROLL_FRAME_MS = 30;
    let scrollUntil = 0;
    const onScroll = () => {
      scrollUntil = performance.now() + 180;
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const elapsedMs = now - lastTime;
      // While a list scrolls over the blurred glass, repaint rain at ~30fps so the compositor has headroom
      const gapMs = minFrameMs > 0 ? minFrameMs : now < scrollUntil ? SCROLL_FRAME_MS : 0;
      if (gapMs > 0 && elapsedMs < gapMs) {
        rafId = window.requestAnimationFrame(tick);
        return;
      }
      // Use real elapsed time (not a 50ms clamp) so a slow frame never turns the rain into slow motion
      const dt = Math.min(0.25, Math.max(0.001, elapsedMs * 0.001));
      lastTime = now;
      drawFrame(now, dt);
      rafId = window.requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden && rafId === 0) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    document.addEventListener("visibilitychange", onVisibility);
    if (!isCalmDry) document.addEventListener("scroll", onScroll, { capture: true, passive: true });

    return () => {
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("scroll", onScroll, { capture: true });
      if (rafId) window.cancelAnimationFrame(rafId);
      setLightningVar(0);
    };
  }, [profile, hostRef, celestialRef]);

  return (
    <canvas
      ref={canvasRef}
      className="weather-atmosphere-canvas"
      aria-hidden="true"
    />
  );
});
