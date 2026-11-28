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
            <linearGradient id="gem-star-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f43f5e" />
              <stop offset="48%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
          </defs>
          {/* Star crown */}
          <rect x="11" y="1" width="2" height="2" fill="#f43f5e" />
          <rect x="10" y="3" width="4" height="3" fill="url(#gem-star-grad)" />
          {/* Wide star arms */}
          <rect x="3" y="7" width="18" height="3" fill="url(#gem-star-grad)" />
          <rect x="5" y="10" width="14" height="6" fill="url(#gem-star-grad)" />
          {/* Lower star points */}
          <rect x="6" y="16" width="4" height="3" fill="#34d399" />
          <rect x="14" y="16" width="4" height="3" fill="#3b82f6" />
          {/* Side hands */}
          <rect x="3" y="12" width="2" height="2" fill="#34d399" />
          <rect x="19" y="12" width="2" height="2" fill="#60a5fa" />
          {/* Eyes & blush */}
          <rect x="8" y="10" width="2" height="2" fill="#090d16" />
          <rect x="14" y="10" width="2" height="2" fill="#090d16" />
          <rect x="7" y="12" width="2" height="1" fill="#fecdd3" />
          <rect x="15" y="12" width="2" height="1" fill="#fecdd3" />
          <rect x="11" y="12" width="2" height="1" fill="#090d16" />
          {/* Legs */}
          <rect className="pet-leg-a" x="8" y="19" width="2" height="4" fill="#10b981" />
          <rect className="pet-leg-b" x="14" y="19" width="2" height="4" fill="#3b82f6" />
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
        <svg viewBox="0 0 26 24" shapeRendering="crispEdges" aria-hidden="true">
          {/* Rainbow butterfly wings */}
          <g className="pet-wing">
            <rect x="2" y="4" width="6" height="6" fill="#38bdf8" />
            <rect x="18" y="4" width="6" height="6" fill="#818cf8" />
            <rect x="3" y="10" width="5" height="6" fill="#34d399" />
            <rect x="18" y="10" width="5" height="6" fill="#f472b6" />
            <rect x="5" y="15" width="4" height="3" fill="#fbbf24" />
            <rect x="17" y="15" width="4" height="3" fill="#fb923c" />
          </g>
          {/* Antennae */}
          <rect x="10" y="1" width="1" height="3" fill="#a855f7" />
          <rect x="15" y="1" width="1" height="3" fill="#38bdf8" />
          {/* Head & torso */}
          <rect x="8" y="4" width="10" height="13" fill="#bae6fd" />
          <rect x="9" y="12" width="8" height="5" fill="#c4b5fd" />
          {/* Face */}
          <rect x="10" y="7" width="2" height="2" fill="#090d16" />
          <rect x="14" y="7" width="2" height="2" fill="#090d16" />
          <rect x="9" y="9" width="2" height="1" fill="#fda4af" />
          <rect x="15" y="9" width="2" height="1" fill="#fda4af" />
          <rect x="12" y="9" width="2" height="1" fill="#090d16" />
          {/* Legs */}
          <rect className="pet-leg-a" x="10" y="17" width="2" height="4" fill="#6366f1" />
          <rect className="pet-leg-b" x="14" y="17" width="2" height="4" fill="#0ea5e9" />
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

export const AiPetsParade = memo(function AiPetsParade() {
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
  }, []);

  return (
    <div ref={trackRef} className="ai-pets-track" aria-label="AI Assistants">
      {AI_PETS.map((pet, idx) => {
        const isHot = hoveredId === pet.id;
        return (
          <a
            key={pet.id}
            ref={(node) => {
              itemRefs.current[idx] = node;
            }}
            href={pet.url}
            className={`ai-pet-link${isHot ? " is-hot" : ""}`}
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
