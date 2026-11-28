import { memo, useEffect, useRef, useState } from "react";

interface LiquidClockProps {
  userName: string;
  clock24h: boolean;
  showSeconds: boolean;
  align?: "center" | "left";
}

function getGreeting(hour: number): string {
  if (hour >= 4 && hour < 11) return "Selamat Pagi";
  if (hour >= 11 && hour < 15) return "Selamat Siang";
  if (hour >= 15 && hour < 18) return "Selamat Sore";
  return "Selamat Malam";
}

function formatClock(now: Date, clock24h: boolean, showSeconds: boolean): string {
  let hours = now.getHours();
  let suffix = "";
  if (!clock24h) {
    suffix = hours >= 12 ? " PM" : " AM";
    hours = hours % 12 || 12;
  }
  const hh = String(hours).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  if (showSeconds) {
    const ss = String(now.getSeconds()).padStart(2, "0");
    return `${hh}:${mm}:${ss}${suffix}`;
  }
  return `${hh}:${mm}${suffix}`;
}

function formatClockSnapshot(clock24h: boolean, showSeconds: boolean, compactDate: boolean) {
  const now = new Date();
  const dateStr = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: compactDate ? "short" : "long",
    year: "numeric",
  }).format(now);
  return {
    timeStr: formatClock(now, clock24h, showSeconds),
    greeting: getGreeting(now.getHours()),
    dateStr,
  };
}

const LOGICAL_W = 540;
const LOGICAL_H = 148;
const SCALE = 1.5;
const CW = Math.round(LOGICAL_W * SCALE);
const CH = Math.round(LOGICAL_H * SCALE);
const FONT_STACK = `"SFNS Rounded", "SF Pro Rounded", -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;

interface ClockAssetPair {
  maskUrl: string;
  bevelUrl: string;
}

const clockAssetCache = new Map<string, ClockAssetPair>();

function drawClockGlyphs(
  ctx: CanvasRenderingContext2D,
  timeStr: string,
  align: "center" | "left",
) {
  const hasPeriod = /\s(?:AM|PM)$/.test(timeStr);
  const mainStr = hasPeriod ? timeStr.slice(0, -3) : timeStr;
  const periodStr = hasPeriod ? timeStr.slice(-2) : "";
  const hasSeconds = mainStr.length > 5;
  const fontSize =
    align === "left"
      ? hasSeconds
        ? hasPeriod
          ? 92
          : 108
        : hasPeriod
          ? 114
          : 136
      : hasSeconds
        ? hasPeriod
          ? 84
          : 96
        : hasPeriod
          ? 104
          : 122;
  const periodSize = Math.round(fontSize * 0.34);

  ctx.save();
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";

  ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
  const mainParts = mainStr.split(":");
  const colonOffsets = mainParts.map((p) => ctx.measureText(p).width);
  const colonWidth = ctx.measureText(":").width;
  const mainWidth =
    colonOffsets.reduce((a, b) => a + b, 0) + Math.max(0, mainParts.length - 1) * colonWidth;

  let periodWidth = 0;
  if (periodStr) {
    ctx.font = `700 ${periodSize}px ${FONT_STACK}`;
    periodWidth = ctx.measureText(periodStr).width + 10;
  }

  const totalWidth = mainWidth + periodWidth;
  let x = align === "left" ? 2 : (LOGICAL_W - totalWidth) / 2;
  const cy = LOGICAL_H / 2 + 2;
  const colonLift = fontSize * 0.085;

  ctx.font = `800 ${fontSize}px ${FONT_STACK}`;
  mainParts.forEach((part, idx) => {
    if (idx > 0) {
      ctx.fillText(":", x, cy - colonLift);
      x += colonWidth;
    }
    ctx.fillText(part, x, cy);
    x += colonOffsets[idx];
  });

  if (periodStr) {
    ctx.font = `700 ${periodSize}px ${FONT_STACK}`;
    ctx.fillText(periodStr, x + 10, cy + fontSize * 0.14);
  }
  ctx.restore();
}

function buildClockAssets(
  timeStr: string,
  align: "center" | "left",
  canvases: {
    maskCanvas: HTMLCanvasElement;
    maskCtx: CanvasRenderingContext2D;
    heightCtx: CanvasRenderingContext2D;
    bevelCanvas: HTMLCanvasElement;
    bevelCtx: CanvasRenderingContext2D;
  },
): ClockAssetPair {
  const cacheKey = `${timeStr}|${align}`;
  const cached = clockAssetCache.get(cacheKey);
  if (cached) return cached;

  const { maskCanvas, maskCtx, heightCtx, bevelCanvas, bevelCtx } = canvases;

  maskCtx.clearRect(0, 0, CW, CH);
  drawClockGlyphs(maskCtx, timeStr, align);
  const maskUrl = maskCanvas.toDataURL();

  heightCtx.clearRect(0, 0, CW, CH);
  heightCtx.save();
  heightCtx.filter = "blur(5.5px)";
  heightCtx.drawImage(maskCanvas, 0, 0);
  heightCtx.restore();

  const alphaData = maskCtx.getImageData(0, 0, CW, CH).data;
  const heightData = heightCtx.getImageData(0, 0, CW, CH).data;
  const out = bevelCtx.createImageData(CW, CH);
  const dst = out.data;

  // Top-left illumination (~34 deg from vertical) matching macOS Tahoe lock screen glass
  const lx = -0.559;
  const ly = -0.829;

  for (let y = 1; y < CH - 1; y++) {
    const row = y * CW;
    const rowUp = (y - 1) * CW;
    const rowDn = (y + 1) * CW;

    for (let x = 1; x < CW - 1; x++) {
      const idx = (row + x) * 4;
      const a = alphaData[idx + 3];
      if (a < 8) continue;

      const gx = (heightData[(row + x + 1) * 4 + 3] - heightData[(row + x - 1) * 4 + 3]) / 255;
      const gy = (heightData[(rowDn + x) * 4 + 3] - heightData[(rowUp + x) * 4 + 3]) / 255;
      const slopeMag = Math.hypot(gx, gy);

      const h = heightData[idx + 3] / 255;
      const bevelCurve = Math.min(1, slopeMag * 3.4) ** 1.3;
      const nx = slopeMag > 0.002 ? gx / slopeMag : 0;
      const ny = slopeMag > 0.002 ? gy / slopeMag : 0;

      // Outward normal is (-nx, -ny)
      const facing = -(nx * lx + ny * ly);
      const topDome = Math.max(0, facing) ** 1.5;
      const bottomRim = Math.max(0, -facing) ** 1.9 * Math.max(0, 1 - h) ** 1.25;
      const outerRim = Math.max(0, 1 - h) ** 1.85;

      // Glossy top-left glass cushion + razor-crisp outer meniscus rim + bright bottom bounce
      const highlight = Math.min(
        1,
        bevelCurve * (0.08 + 0.88 * topDome) + outerRim * 0.62 + bottomRim * 0.78,
      );
      // Thin crisp edge shadow ONLY right along the lower-right meniscus for Light Mode legibility
      const edgeOutline = (1 - a / 255) * 0.22;
      const innerDepth = bevelCurve * Math.max(0, -facing) ** 1.6 * Math.min(1, h * 1.6) * 0.22;
      const dark = Math.min(0.32, edgeOutline + innerDepth);

      const alphaNorm = (a / 255) * Math.max(highlight, dark);
      if (alphaNorm <= 0.006) continue;

      if (highlight >= dark) {
        const prism = bevelCurve * facing * 18;
        dst[idx] = Math.min(255, Math.max(220, Math.round(255 + prism)));
        dst[idx + 1] = 255;
        dst[idx + 2] = Math.min(255, Math.max(230, Math.round(255 - prism * 0.4)));
        dst[idx + 3] = Math.min(255, Math.round((a / 255) * highlight * 255));
      } else {
        dst[idx] = 15;
        dst[idx + 1] = 45;
        dst[idx + 2] = 95;
        dst[idx + 3] = Math.min(255, Math.round((a / 255) * dark * 255));
      }
    }
  }

  bevelCtx.putImageData(out, 0, 0);
  const bevelUrl = bevelCanvas.toDataURL();

  if (clockAssetCache.size > 16) clockAssetCache.clear();
  const pair = { maskUrl, bevelUrl };
  clockAssetCache.set(cacheKey, pair);
  return pair;
}

export const LiquidClock = memo(function LiquidClock({
  userName,
  clock24h,
  showSeconds,
  align = "center",
}: LiquidClockProps) {
  const [snap, setSnap] = useState(() => formatClockSnapshot(clock24h, showSeconds, align === "left"));
  const [assets, setAssets] = useState<ClockAssetPair | null>(null);
  const [fontsReady, setFontsReady] = useState(false);

  const canvasesRef = useRef<{
    maskCanvas: HTMLCanvasElement;
    maskCtx: CanvasRenderingContext2D;
    heightCtx: CanvasRenderingContext2D;
    bevelCanvas: HTMLCanvasElement;
    bevelCtx: CanvasRenderingContext2D;
  } | null>(null);

  useEffect(() => {
    const sync = () => {
      const next = formatClockSnapshot(clock24h, showSeconds, align === "left");
      setSnap((prev) =>
        prev.timeStr === next.timeStr &&
        prev.greeting === next.greeting &&
        prev.dateStr === next.dateStr
          ? prev
          : next,
      );
    };
    sync();
    const id = window.setInterval(sync, 1000);
    return () => window.clearInterval(id);
  }, [clock24h, showSeconds, align]);

  useEffect(() => {
    let active = true;
    document.fonts?.ready?.then(() => {
      if (active) {
        clockAssetCache.clear();
        setFontsReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const { timeStr, greeting, dateStr } = snap;

  useEffect(() => {
    if (!canvasesRef.current) {
      const make = () => {
        const c = document.createElement("canvas");
        c.width = CW;
        c.height = CH;
        return c;
      };
      const maskCanvas = make();
      const heightCanvas = make();
      const bevelCanvas = make();
      const maskCtx = maskCanvas.getContext("2d", { willReadFrequently: true });
      const heightCtx = heightCanvas.getContext("2d", { willReadFrequently: true });
      const bevelCtx = bevelCanvas.getContext("2d");
      if (!maskCtx || !heightCtx || !bevelCtx) return;
      canvasesRef.current = {
        maskCanvas,
        maskCtx,
        heightCtx,
        bevelCanvas,
        bevelCtx,
      };
    }

    setAssets(buildClockAssets(timeStr, align, canvasesRef.current));
  }, [timeStr, align, fontsReady]);

  const trimmedName = userName.trim();

  if (align === "left") {
    return (
      <div className="hero-clock-wrap is-hud-left">
        <div className="hero-clock-stage" aria-live="off">
          {assets ? (
            <>
              <div
                className="clock-glass-layer"
                style={{
                  WebkitMaskImage: `url("${assets.maskUrl}")`,
                  maskImage: `url("${assets.maskUrl}")`,
                }}
              />
              <img
                className="clock-bevel-layer"
                src={assets.bevelUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
              />
            </>
          ) : null}
          <time className="sr-only" dateTime={timeStr}>
            {timeStr}
          </time>
        </div>
        <h1 className="hero-hud-date">{dateStr}</h1>
        <p className="hero-hud-greet">
          {trimmedName ? `${greeting}, ${trimmedName}` : greeting}
        </p>
      </div>
    );
  }

  return (
    <div className="hero-clock-wrap">
      <h1 className="hero-subtitle">
        {trimmedName ? `${greeting}, ${trimmedName} • ${dateStr}` : `${greeting} • ${dateStr}`}
      </h1>

      <div className="hero-clock-stage" aria-live="off">
        {assets ? (
          <>
            <div
              className="clock-glass-layer"
              style={{
                WebkitMaskImage: `url("${assets.maskUrl}")`,
                maskImage: `url("${assets.maskUrl}")`,
              }}
            />
            <img
              className="clock-bevel-layer"
              src={assets.bevelUrl}
              alt=""
              aria-hidden="true"
              draggable={false}
            />
          </>
        ) : null}
        <time className="sr-only" dateTime={timeStr}>
          {timeStr}
        </time>
      </div>
    </div>
  );
});
