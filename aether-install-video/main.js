import { clamp, seg, eo, hash } from "/core/lib.js";
import * as UI from "./ui.js";
import * as MS from "./mascot.js";
import * as FM from "./film.js";

const Q = new URLSearchParams(location.search);
const NOSUBS = Q.has("nosubs");
const wL = document.getElementById("wL");
const wD = document.getElementById("wD");
const spr = document.getElementById("spr");
const hudEl = document.getElementById("hud");
const mbg = document.getElementById("mbg");
const mbw = document.getElementById("mbw");

async function optJson(url) {
  try {
    const r = await fetch(url);
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

const words = (await optJson("voices/words.json")) || {};
words.__dur = (await optJson("voices/dur.json")) || null;
FM.build(words);

window.DUR = FM.DUR;
window.EV = FM.EV.slice().sort((a, b) => a.t - b.t);
window.SUBS = FM.SUBS.map((s) => ({
  t0: s.t0,
  t1: s.t1,
  text: s.text.replace(/[{}]/g, ""),
}));
window.TEXTS = (t) => {
  const out = [];
  if (t >= FM.T.footerIn && t <= FM.DUR) {
    out.push({
      id: "store-foot",
      text: "Also free on Microsoft Edge Add-ons & Firefox Add-ons (AMO)",
      x0: 620,
      y0: 820,
      x1: 1300,
      y1: 870,
    });
  }
  return out;
};

const tf = ([cx, cy, z]) => `translate(960px,540px) scale(${z}) translate(${-cx}px,${-cy}px)`;

function render(t) {
  const F = FM.frame(t);
  const [cx, cy, z] = F.cam;
  const html = UI.desk(F.deskTime) + UI.browserWin(F.win);
  const D = F.dark;
  const base = D.base === "L" ? wL : wD;
  const over = D.over ? (D.over === "L" ? wL : wD) : null;

  base.innerHTML = html;
  base.style.display = "";
  base.style.clipPath = "";
  base.style.zIndex = 1;

  if (over) {
    over.innerHTML = html;
    over.style.display = "";
    over.style.zIndex = 2;
  } else {
    (base === wL ? wD : wL).style.display = "none";
  }

  for (const el of [wL, wD, spr]) el.style.transform = tf(F.cam);

  const cache = {};
  const A = (key, fx = 0.5, fy = 0) => {
    const el = cache[key] !== undefined ? cache[key] : (cache[key] = base.querySelector(`[data-a="${key}"]`));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      x: (r.left + r.width * fx - 960) / z + cx,
      y: (r.top + r.height * fy - 540) / z + cy,
      w: r.width / z,
      h: r.height / z,
    };
  };

  if (over) {
    const c = A(D.at, 0.5, 0.5) || { x: 960, y: 540 };
    over.style.clipPath = `circle(${D.r}px at ${c.x}px ${c.y}px)`;
  }

  // Motion blur on whip pans
  const [px, py] = FM.camAt(t - 1 / 30);
  const vx = (cx - px) * z;
  const vy = (cy - py) * z;
  const bx = Math.min(30, Math.max(0, Math.abs(vx) - 24) * 0.32);
  const by = Math.min(30, Math.max(0, Math.abs(vy) - 24) * 0.32);
  mbg.setAttribute("stdDeviation", `${bx.toFixed(2)} ${by.toFixed(2)}`);
  mbw.style.filter = bx > 0.6 || by > 0.6 ? "url(#mb)" : "";

  spr.innerHTML = renderSprites(F, t, A, z);
  renderHud(F, t, A, z, cx, cy);
}

function renderSprites(F, t, A, z) {
  const T = FM.T;
  let h = "";
  const act = F.actors[0];
  const c = act.eval(t, A, F);
  if (c) {
    h += MS.sprite(c);
    const s = act.seg(t);
    if (s && s.folder) {
      h += MS.FOLDER_PROP(c.x + 6 * c.px, c.y - 7 * c.px, 5);
    }
    for (const j of act.jumps) {
      if (t >= j.t1 && t < j.t1 + 0.4) {
        const L = act.eval(j.t1 + 0.001, A, F);
        if (L) h += MS.dust(L.x, L.y, seg(t, j.t1, j.t1 + 0.4), Math.max(3, L.px * 0.7), 6, j.t1 * 10);
      }
    }
    const top = c.y - c.px * 11;
    if (t > T.spawn && t < T.spawn + 0.6) {
      const k = seg(t, T.spawn, T.spawn + 0.6);
      h += MS.SPARK(c.x - 50 - k * 25, top - 10, 5, "#38BDF8", 1 - k);
      h += MS.SPARK(c.x + 50 + k * 25, top - 20, 5, "#7DD3FC", 1 - k);
    }
    if (t > T.devClick && t < T.devClick + 0.9) {
      h += MS.BANG(c.x - 56, top - 24, 5, 1 - seg(t, T.devClick + 0.6, T.devClick + 0.9));
    }
    if (t > T.extLand && t < T.extLand + 1.1) {
      h += MS.CHECK(c.x + 44, top - 24, 5, 1 - seg(t, T.extLand + 0.7, T.extLand + 1.1));
    }
    if (t > T.clockLand && t < T.clockLand + 0.8) {
      const k = seg(t, T.clockLand, T.clockLand + 0.8);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        h += MS.SPARK(
          c.x + Math.cos(a) * (35 + k * 90),
          c.y - 30 + Math.sin(a) * (25 + k * 65),
          5,
          i % 2 ? "#38BDF8" : "#FBBF24",
          1 - k
        );
      }
    }
  }

  const cu = F.cursor.eval(t, A);
  if (cu) {
    if (cu.sp > 850) {
      for (let i = 1; i <= 3; i++) {
        const g = F.cursor.eval(t - i * 0.012, A);
        if (g) h += cursorSvg(g.x, g.y, 1, cu.op * 0.16 * ((4 - i) / 3), z);
      }
    }
    if (cu.ring > 0) {
      h += `<div class="ring" style="left:${cu.x - 24 * cu.ring - 4}px;top:${cu.y - 24 * cu.ring - 4}px;width:${48 * cu.ring + 8}px;height:${48 * cu.ring + 8}px;opacity:${(1 - cu.ring) * 0.85};border-width:${3 / z}px"></div>`;
    }
    h += cursorSvg(cu.x, cu.y, cu.sc, cu.op, z);
  }
  return h;
}

const cursorSvg = (x, y, sc, op, z) => {
  const s = (1.55 * sc) / z;
  return `<svg style="position:absolute;left:${x - 2 * s}px;top:${y - 2 * s}px;opacity:${op};filter:drop-shadow(0 ${2 / z}px ${3 / z}px rgba(0,0,0,.3))" width="${22 * s}" height="${30 * s}" viewBox="0 0 22 30"><path d="M2 2 L2 24 L7.5 18.5 L11 27 L15 25.2 L11.6 17 L19 17 Z" fill="#000" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
};

function renderHud(F, t, A, z, cx, cy) {
  const H = F.hud;
  let h = "";
  const scr = (p) => ({ x: (p.x - cx) * z + 960, y: (p.y - cy) * z + 540 });

  if (H.spot) {
    const p = A(H.spot.key, 0.5, 0.5);
    if (p) {
      const s = scr(p);
      const r = Math.max(p.w, p.h) * z * 0.85 + 36;
      h += `<div class="spot" style="opacity:${H.spot.op};background:radial-gradient(ellipse ${r * 1.6}px ${r}px at ${s.x}px ${s.y}px, transparent 60%, rgba(9,15,30,.58) 100%)"></div>`;
    }
  }
  if (H.chap && !H.wipe) {
    h += `<div class="chap ${H.dark ? "dk" : ""}" style="opacity:${H.chap.op}"><b>${H.chap.no}</b>${H.chap.nm}</div>`;
  }
  if (H.keys) {
    h += `<div class="keys" style="opacity:${H.keys.op};transform:translateY(${H.keys.y}px)">${H.keys.keys.map((k) => `<i class="${H.keys.dn ? "dn" : ""}">${k}</i>`).join("")}<span>${H.keys.label}</span></div>`;
  }
  if (H.cap && !NOSUBS) {
    h += `<div class="cap" style="opacity:${H.cap.op};transform:translate(-50%,${H.cap.y}px)">${H.cap.text.replace(/\{([^}]*)\}/g, "<em>$1</em>")}</div>`;
  }
  if (H.wipe) {
    h += renderWipe(H.wipe, t);
  }
  if (t < 0.45) {
    h += `<div class="fade" style="opacity:${1 - eo(t / 0.45)}"></div>`;
  }
  hudEl.innerHTML = h;
}

function renderWipe(W, t) {
  const S = 60;
  const cols = 32;
  const rows = 18;
  const p = W.p;
  let s = '<div class="wipe">';
  const pal = ["#0284C7", "#0EA5E9", "#0369A1"];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const d = (c / cols) * 0.55 + ((rows - r) / rows) * 0.2 + hash(c * 13.1 + r * 7.7) * 0.12;
      const a = clamp((p / 0.42 - d) / 0.18);
      const b = clamp(((p - 0.55) / 0.42 - d) / 0.18);
      const k = a * (1 - b);
      if (k <= 0) continue;
      const sz = S * k;
      s += `<b style="left:${c * S + (S - sz) / 2}px;top:${r * S + (S - sz) / 2}px;width:${sz + 0.5}px;height:${sz + 0.5}px;background:${pal[Math.floor(hash(c * 3.7 + r * 11.3) * 3)]}"></b>`;
    }
  }
  const lo = clamp(Math.min((p - 0.3) / 0.12, (0.82 - p) / 0.1));
  if (lo > 0) {
    s += `<div class="wlabel" style="opacity:${lo};transform:translateY(calc(-50% + ${(1 - lo) * 16}px))"><div class="no">${W.no}</div><div class="nm">${W.nm}</div></div>`;
    const x = 320 + p * 1280;
    s += MS.sprite({
      x,
      y: 780,
      px: 6,
      legs: Math.floor(t * 12) % 2 ? "walkA" : "walkB",
      op: lo,
    });
  }
  return s + "</div>";
}

window.render = render;
await document.fonts.load("16px Inter");
await document.fonts.load("14px Mono");
render(+(Q.get("t") || 0));
window.READY = true;
