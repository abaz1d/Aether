import { memo, useEffect, useRef, useState } from "react";

interface AiPetSpec {
  id: "chatgpt" | "gemini" | "claude" | "deepseek" | "perplexity" | "copilot" | "grok";
  name: string;
  url: string;
}

const AI_PETS: AiPetSpec[] = [
  { id: "chatgpt", name: "ChatGPT", url: "https://chatgpt.com" },
  { id: "gemini", name: "Gemini", url: "https://gemini.google.com" },
  { id: "claude", name: "Claude", url: "https://claude.ai" },
  { id: "deepseek", name: "DeepSeek", url: "https://chat.deepseek.com" },
  { id: "perplexity", name: "Perplexity", url: "https://www.perplexity.ai" },
  { id: "copilot", name: "Copilot", url: "https://copilot.microsoft.com" },
  { id: "grok", name: "Grok", url: "https://grok.com" },
];

function AiPetSpriteSvg({ id }: { id: AiPetSpec["id"] }) {
  switch (id) {
    case "chatgpt":
      return (
        <svg viewBox="0 0 24 26" shapeRendering="crispEdges" aria-hidden="true">
          {/* OpenAI swirl antenna */}
          <rect x="10" y="1" width="4" height="1" fill="#34d399" />
          <rect x="9" y="2" width="1" height="3" fill="#34d399" />
          <rect x="14" y="2" width="1" height="3" fill="#10b981" />
          <rect x="10" y="4" width="4" height="1" fill="#10b981" />
          <rect x="11" y="5" width="2" height="2" fill="#0f766e" />
          {/* Ear pods */}
          <rect x="3" y="11" width="2" height="4" fill="#059669" />
          <rect x="19" y="11" width="2" height="4" fill="#059669" />
          {/* Head/body */}
          <rect x="7" y="7" width="10" height="1" fill="#064e3b" />
          <rect x="5" y="8" width="14" height="10" fill="#10b981" />
          <rect x="6" y="8" width="12" height="3" fill="#34d399" />
          <rect x="7" y="18" width="10" height="1" fill="#065f46" />
          {/* Cute face */}
          <rect x="8" y="12" width="2" height="2" fill="#090d16" />
          <rect x="14" y="12" width="2" height="2" fill="#090d16" />
          <rect x="7" y="14" width="2" height="1" fill="#fda4af" />
          <rect x="15" y="14" width="2" height="1" fill="#fda4af" />
          <rect x="11" y="14" width="2" height="1" fill="#090d16" />
          {/* Little arms */}
          <rect x="3" y="16" width="2" height="3" fill="#34d399" />
          <rect x="19" y="16" width="2" height="3" fill="#34d399" />
          {/* Walking legs */}
          <rect className="pet-leg-a" x="8" y="19" width="2" height="4" fill="#059669" />
          <rect className="pet-leg-b" x="14" y="19" width="2" height="4" fill="#059669" />
        </svg>
      );

    case "gemini":
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
          <defs>
            <mask id="gem-sparkle-mask">
              <rect x="11" y="1" width="2" height="2" fill="#fff" />
              <rect x="10" y="3" width="4" height="2" fill="#fff" />
              <rect x="8" y="5" width="8" height="2" fill="#fff" />
              <rect x="6" y="7" width="12" height="1" fill="#fff" />
              <rect x="4" y="8" width="16" height="1" fill="#fff" />
              <rect x="1" y="9" width="22" height="2" fill="#fff" />
              <rect x="4" y="11" width="16" height="1" fill="#fff" />
              <rect x="6" y="12" width="12" height="1" fill="#fff" />
              <rect x="9" y="13" width="6" height="2" fill="#fff" />
              <rect x="10" y="15" width="4" height="2" fill="#fff" />
              <rect x="11" y="17" width="2" height="2" fill="#fff" />
            </mask>
            <radialGradient id="gem-red" cx="12" cy="2" r="9.5" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#ea4335" />
              <stop offset="45%" stopColor="#ea4335" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#ea4335" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="gem-yellow" cx="2" cy="10" r="10.5" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#fbbc04" />
              <stop offset="48%" stopColor="#fbbc04" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#fbbc04" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="gem-green" cx="12" cy="18" r="9.5" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#34a853" />
              <stop offset="45%" stopColor="#34a853" stopOpacity="0.92" />
              <stop offset="100%" stopColor="#34a853" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Official 4-color Google Gemini sparkle gradient sweep */}
          <g mask="url(#gem-sparkle-mask)">
            <rect x="0" y="0" width="24" height="20" fill="#4285f4" />
            <rect x="0" y="0" width="24" height="20" fill="url(#gem-green)" />
            <rect x="0" y="0" width="24" height="20" fill="url(#gem-red)" />
            <rect x="0" y="0" width="24" height="20" fill="url(#gem-yellow)" />
          </g>
          {/* Cute wider eyes with sparkle & blush */}
          <rect x="7" y="8" width="3" height="3" fill="#090d16" />
          <rect x="14" y="8" width="3" height="3" fill="#090d16" />
          <rect x="7" y="8" width="1" height="1" fill="#ffffff" />
          <rect x="14" y="8" width="1" height="1" fill="#ffffff" />
          <rect x="6" y="11" width="2" height="1" fill="#fecdd3" />
          <rect x="16" y="11" width="2" height="1" fill="#fecdd3" />
          <rect x="11" y="11" width="2" height="1" fill="#090d16" />
          {/* Little walking legs */}
          <rect className="pet-leg-a" x="8" y="18" width="2" height="4" fill="#34a853" />
          <rect className="pet-leg-b" x="14" y="18" width="2" height="4" fill="#4285f4" />
        </svg>
      );

    case "claude":
      return (
        <svg viewBox="0 0 24 22" shapeRendering="crispEdges" aria-hidden="true">
          {/* Terracotta Anthropic crab silhouette */}
          <rect x="5" y="4" width="14" height="10" fill="#d97757" />
          <rect x="6" y="4" width="12" height="2" fill="#e58c6d" />
          {/* Side block claws */}
          <rect x="2" y="7" width="3" height="4" fill="#c25e3e" />
          <rect x="19" y="7" width="3" height="4" fill="#c25e3e" />
          {/* Pixel eyes */}
          <rect x="8" y="7" width="2" height="3" fill="#090d16" />
          <rect x="14" y="7" width="2" height="3" fill="#090d16" />
          {/* 4 crab legs */}
          <rect className="pet-leg-a" x="6" y="14" width="2" height="5" fill="#b45335" />
          <rect className="pet-leg-b" x="10" y="14" width="2" height="5" fill="#b45335" />
          <rect className="pet-leg-a" x="13" y="14" width="2" height="5" fill="#b45335" />
          <rect className="pet-leg-b" x="17" y="14" width="2" height="5" fill="#b45335" />
        </svg>
      );

    case "deepseek":
      return (
        <svg viewBox="0 0 26 24" shapeRendering="crispEdges" aria-hidden="true">
          {/* Water spout droplets */}
          <rect className="pet-wing" x="9" y="1" width="2" height="2" fill="#93c5fd" />
          <rect className="pet-wing" x="14" y="1" width="2" height="2" fill="#93c5fd" />
          <rect x="11" y="3" width="3" height="3" fill="#60a5fa" />
          {/* Whale body */}
          <rect x="6" y="6" width="13" height="10" fill="#2563eb" />
          <rect x="8" y="6" width="9" height="3" fill="#60a5fa" />
          <rect x="19" y="10" width="2" height="4" fill="#1d4ed8" />
          {/* Tail fluke */}
          <rect x="21" y="8" width="3" height="2" fill="#3b82f6" />
          <rect x="21" y="12" width="3" height="2" fill="#2563eb" />
          {/* White ribbed belly */}
          <rect x="6" y="14" width="12" height="4" fill="#f8fafc" />
          <rect x="9" y="15" width="1" height="3" fill="#cbd5e1" />
          <rect x="12" y="15" width="1" height="3" fill="#cbd5e1" />
          <rect x="15" y="15" width="1" height="3" fill="#cbd5e1" />
          {/* Eye & blush */}
          <rect x="9" y="10" width="2" height="2" fill="#090d16" />
          <rect x="14" y="10" width="2" height="2" fill="#090d16" />
          <rect x="7" y="12" width="2" height="1" fill="#fda4af" />
          {/* Flipper */}
          <rect className="pet-leg-a" x="13" y="15" width="3" height="2" fill="#3b82f6" />
        </svg>
      );

    case "perplexity":
      return (
        <svg viewBox="0 0 24 25" shapeRendering="crispEdges" aria-hidden="true">
          {/* Owl ear tufts */}
          <rect x="5" y="2" width="2" height="2" fill="#0d9488" />
          <rect x="17" y="2" width="2" height="2" fill="#0d9488" />
          {/* Owl head/torso */}
          <rect x="6" y="4" width="12" height="15" fill="#14b8a6" />
          <rect x="8" y="12" width="8" height="6" fill="#5eead4" />
          {/* Wings */}
          <rect className="pet-wing" x="4" y="10" width="2" height="7" fill="#0f766e" />
          <rect className="pet-wing" x="18" y="10" width="2" height="7" fill="#0f766e" />
          {/* Cyan square glasses & eyes */}
          <rect x="6" y="6" width="5" height="5" fill="#083344" />
          <rect x="13" y="6" width="5" height="5" fill="#083344" />
          <rect x="7" y="7" width="3" height="3" fill="#f8fafc" />
          <rect x="14" y="7" width="3" height="3" fill="#f8fafc" />
          <rect x="8" y="8" width="2" height="2" fill="#090d16" />
          <rect x="15" y="8" width="2" height="2" fill="#090d16" />
          <rect x="11" y="8" width="2" height="1" fill="#67e8f9" />
          {/* Beak */}
          <rect x="11" y="10" width="2" height="2" fill="#fbbf24" />
          {/* Feet */}
          <rect className="pet-leg-a" x="8" y="19" width="2" height="3" fill="#0f766e" />
          <rect className="pet-leg-b" x="14" y="19" width="2" height="3" fill="#0f766e" />
        </svg>
      );

    case "copilot":
      return (
        <svg viewBox="0 0 28 24" shapeRendering="crispEdges" aria-hidden="true">
          <defs>
            <linearGradient id="cop-wing-l" x1="1" y1="3" x2="10" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="48%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#22c55e" />
            </linearGradient>
            <linearGradient id="cop-wing-r" x1="18" y1="3" x2="27" y2="18" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="42%" stopColor="#a855f7" />
              <stop offset="75%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#fbbf24" />
            </linearGradient>
          </defs>
          {/* Full Copilot-palette sweeping ribbon wings */}
          <g className="pet-wing">
            {/* Left wing: Cyan -> Sky -> Emerald */}
            <rect x="3" y="3" width="6" height="2" fill="#67e8f9" />
            <rect x="1" y="5" width="9" height="4" fill="url(#cop-wing-l)" />
            <rect x="2" y="9" width="8" height="4" fill="url(#cop-wing-l)" />
            <rect x="3" y="13" width="7" height="3" fill="#22c55e" />
            <rect x="5" y="16" width="5" height="2" fill="#4ade80" />
            {/* Right wing: Blue -> Violet -> Pink -> Amber */}
            <rect x="19" y="3" width="6" height="2" fill="#60a5fa" />
            <rect x="18" y="5" width="9" height="4" fill="url(#cop-wing-r)" />
            <rect x="18" y="9" width="8" height="4" fill="url(#cop-wing-r)" />
            <rect x="18" y="13" width="7" height="3" fill="#f43f5e" />
            <rect x="18" y="16" width="5" height="2" fill="#fbbf24" />
          </g>
          {/* Antennae */}
          <rect x="11" y="1" width="1" height="3" fill="#38bdf8" />
          <rect x="16" y="1" width="1" height="3" fill="#a855f7" />
          {/* Head & torso */}
          <rect x="10" y="4" width="8" height="1" fill="#7dd3fc" />
          <rect x="9" y="5" width="10" height="12" fill="#e0f2fe" />
          <rect x="10" y="12" width="8" height="5" fill="#ddd6fe" />
          {/* Face */}
          <rect x="11" y="7" width="2" height="2" fill="#090d16" />
          <rect x="15" y="7" width="2" height="2" fill="#090d16" />
          <rect x="11" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="15" y="7" width="1" height="1" fill="#ffffff" />
          <rect x="10" y="9" width="2" height="1" fill="#fda4af" />
          <rect x="16" y="9" width="2" height="1" fill="#fda4af" />
          <rect x="13" y="9" width="2" height="1" fill="#090d16" />
          {/* Legs */}
          <rect className="pet-leg-a" x="11" y="17" width="2" height="4" fill="#10b981" />
          <rect className="pet-leg-b" x="15" y="17" width="2" height="4" fill="#6366f1" />
        </svg>
      );

    case "grok":
      return (
        <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true">
          {/* Grok diagonal orbital ring (top-right to bottom-left behind core) */}
          <rect x="19" y="3" width="2" height="2" fill="#f8fafc" />
          <rect x="17" y="4" width="2" height="2" fill="#e2e8f0" />
          <rect x="3" y="17" width="2" height="2" fill="#f8fafc" />
          <rect x="5" y="16" width="2" height="2" fill="#e2e8f0" />
          {/* Luminous black-hole eclipse rim */}
          <rect x="8" y="4" width="8" height="1" fill="#94a3b8" />
          <rect x="6" y="5" width="3" height="1" fill="#e2e8f0" />
          <rect x="5" y="6" width="1" height="4" fill="#cbd5e1" />
          {/* Dark obsidian black-hole core */}
          <rect x="7" y="5" width="10" height="12" fill="#0f172a" />
          <rect x="5" y="7" width="14" height="8" fill="#18181b" />
          <rect x="8" y="5" width="8" height="2" fill="#27272a" />
          {/* Subtle lower-edge ring sweep (keeps face clear) */}
          <rect x="6" y="15" width="3" height="1" fill="#f8fafc" />
          <rect x="9" y="14" width="3" height="1" fill="#e2e8f0" />
          <rect x="15" y="7" width="3" height="1" fill="#cbd5e1" />
          {/* Friendly bright eyes, rosy cheeks & tiny smile */}
          <rect x="8" y="9" width="2" height="3" fill="#38bdf8" />
          <rect x="14" y="9" width="2" height="3" fill="#38bdf8" />
          <rect x="8" y="9" width="1" height="1" fill="#ffffff" />
          <rect x="14" y="9" width="1" height="1" fill="#ffffff" />
          <rect x="7" y="12" width="2" height="1" fill="#fda4af" />
          <rect x="15" y="12" width="2" height="1" fill="#fda4af" />
          <rect x="11" y="12" width="2" height="1" fill="#e2e8f0" />
          {/* Little arms & walking legs */}
          <rect x="3" y="11" width="2" height="2" fill="#334155" />
          <rect x="19" y="11" width="2" height="2" fill="#334155" />
          <rect className="pet-leg-a" x="8" y="17" width="2" height="4" fill="#334155" />
          <rect className="pet-leg-b" x="14" y="17" width="2" height="4" fill="#334155" />
        </svg>
      );
  }
}

interface PetPhysics {
  x: number;
  vx: number;
  dir: 1 | -1;
  pauseLeft: number;
  hopTimer: number;
  hovered: boolean;
}

interface AiPetsParadeProps {
  mode?: "bar" | "floating";
}

interface FloatingOrbitSpec {
  leftPct: number;
  topPct: number;
  rx: number;
  ry: number;
  speed: number;
  phase: number;
  tilt: number;
}

// Zero-gravity orbital anchors around the floating boy (clear of top HUD & lower search bar)
const FLOATING_ORBITS: FloatingOrbitSpec[] = [
  { leftPct: 33, topPct: 33, rx: 10, ry: 12, speed: 1.05, phase: 0.0, tilt: -8 },   // ChatGPT (mid-left)
  { leftPct: 62, topPct: 18, rx: 12, ry: 10, speed: 0.95, phase: 1.1, tilt: 7 },    // Gemini (upper-right)
  { leftPct: 58, topPct: 34, rx: 9, ry: 11, speed: 1.18, phase: 2.0, tilt: -5 },    // Claude (near raised hand!)
  { leftPct: 36, topPct: 56, rx: 11, ry: 9, speed: 1.0, phase: 3.1, tilt: 9 },      // DeepSeek (lower-left)
  { leftPct: 65, topPct: 48, rx: 10, ry: 13, speed: 0.9, phase: 4.2, tilt: -7 },    // Perplexity (mid-right)
  { leftPct: 68, topPct: 61, rx: 11, ry: 10, speed: 1.1, phase: 5.0, tilt: 6 },     // Copilot (lower-right near Jordans)
  { leftPct: 32, topPct: 19, rx: 10, ry: 11, speed: 0.88, phase: 2.6, tilt: -6 },   // Grok (upper-left)
];

export const AiPetsParade = memo(function AiPetsParade({ mode = "bar" }: AiPetsParadeProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const physicsRef = useRef<PetPhysics[]>(
    AI_PETS.map((_, idx) => ({
      x: 10 + idx * 62,
      vx: (idx % 2 === 0 ? 1 : -1) * (20 + (idx % 4) * 5),
      dir: idx % 2 === 0 ? 1 : -1,
      pauseLeft: 0,
      hopTimer: 0,
      hovered: false,
    })),
  );

  useEffect(() => {
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const PET_W = 40;
    let rafId = 0;
    let prevTs = performance.now();
    const startTs = prevTs;

    if (mode === "floating") {
      const syncFloating = (now: number) => {
        const t = reducedMotion ? 0 : (now - startTs) / 1000;
        for (let i = 0; i < AI_PETS.length; i++) {
          const el = itemRefs.current[i];
          const orb = FLOATING_ORBITS[i % FLOATING_ORBITS.length];
          if (!el) continue;
          if (physicsRef.current[i].hovered) {
            el.classList.add("is-paused");
            continue;
          }
          el.classList.remove("is-paused");
          const ang = t * orb.speed + orb.phase;
          const ox = Math.cos(ang) * orb.rx;
          const oy = Math.sin(ang * 1.15) * orb.ry;
          const rot = Math.sin(ang * 0.85) * orb.tilt;
          el.style.transform = `translate3d(${ox.toFixed(1)}px, ${oy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
        }
        if (!reducedMotion) {
          rafId = window.requestAnimationFrame(syncFloating);
        }
      };

      rafId = window.requestAnimationFrame(syncFloating);
      return () => window.cancelAnimationFrame(rafId);
    }

    const syncStaticPositions = () => {
      const trackWidth = trackRef.current?.clientWidth || 340;
      const usable = Math.max(PET_W, trackWidth - PET_W);
      const step = usable / Math.max(1, AI_PETS.length - 1);
      AI_PETS.forEach((_, idx) => {
        const el = itemRefs.current[idx];
        const x = Math.round(idx * step);
        physicsRef.current[idx].x = x;
        if (el) el.style.transform = `translate3d(${x}px, 0, 0)`;
      });
    };

    if (reducedMotion) {
      syncStaticPositions();
      return;
    }

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - prevTs) / 1000);
      prevTs = now;
      const trackWidth = trackRef.current?.clientWidth || 340;
      const maxX = Math.max(24, trackWidth - PET_W);

      for (let i = 0; i < AI_PETS.length; i++) {
        const st = physicsRef.current[i];
        const el = itemRefs.current[i];
        if (!el) continue;

        if (st.x > maxX) st.x = maxX;

        if (st.hovered) {
          el.classList.add("is-paused");
          el.style.transform = `translate3d(${st.x.toFixed(1)}px, 0, 0)`;
          continue;
        }

        if (st.pauseLeft > 0) {
          st.pauseLeft -= dt;
          el.classList.add("is-paused");
        } else {
          el.classList.remove("is-paused");
          st.x += st.vx * dt;

          if (st.x <= 2) {
            st.x = 2;
            st.vx = Math.abs(st.vx);
            st.dir = 1;
          } else if (st.x >= maxX) {
            st.x = maxX;
            st.vx = -Math.abs(st.vx);
            st.dir = -1;
          } else if (Math.random() < dt * 0.14) {
            // Brief natural idle pause like vscode-pets
            st.pauseLeft = 0.9 + Math.random() * 1.4;
          } else if (Math.random() < dt * 0.12 && st.hopTimer <= 0) {
            st.hopTimer = 0.36;
          }
        }

        let hopY = 0;
        if (st.hopTimer > 0) {
          st.hopTimer = Math.max(0, st.hopTimer - dt);
          const p = 1 - st.hopTimer / 0.36;
          hopY = -Math.sin(p * Math.PI) * 7;
        }

        el.dataset.dir = st.dir === -1 ? "left" : "right";
        el.style.transform = `translate3d(${st.x.toFixed(1)}px, ${hopY.toFixed(1)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [mode]);

  return (
    <div
      ref={trackRef}
      className={mode === "floating" ? "ai-pets-floating-field" : "ai-pets-track"}
      aria-label="AI Assistants"
    >
      {AI_PETS.map((pet, idx) => {
        const isHot = hoveredId === pet.id;
        const orb = FLOATING_ORBITS[idx % FLOATING_ORBITS.length];
        return (
          <a
            key={pet.id}
            ref={(node) => {
              itemRefs.current[idx] = node;
            }}
            href={pet.url}
            className={`ai-pet-link${mode === "floating" ? " is-floating" : ""}${isHot ? " is-hot" : ""}`}
            style={
              mode === "floating"
                ? { left: `${orb.leftPct}%`, top: `${orb.topPct}%` }
                : undefined
            }
            aria-label={pet.name}
            onPointerEnter={() => {
              physicsRef.current[idx].hovered = true;
              setHoveredId(pet.id);
            }}
            onPointerLeave={() => {
              physicsRef.current[idx].hovered = false;
              setHoveredId((cur) => (cur === pet.id ? null : cur));
            }}
            onFocus={() => {
              physicsRef.current[idx].hovered = true;
              setHoveredId(pet.id);
            }}
            onBlur={() => {
              physicsRef.current[idx].hovered = false;
              setHoveredId((cur) => (cur === pet.id ? null : cur));
            }}
          >
            <span className="ai-pet-bubble" role="tooltip">
              {pet.name}
            </span>
            <span className="ai-pet-sprite">
              <AiPetSpriteSvg id={pet.id} />
            </span>
          </a>
        );
      })}
    </div>
  );
});
