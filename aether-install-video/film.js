// Timeline & choreography for "Installing Aether" (Mascot Screencast)
import { clamp, lerp, seg, ss, eio, eo, hash } from "/core/lib.js";
import * as MS from "./mascot.js";

export const BPM = 104;
export const B = 60 / BPM;
export const DUR = 44.5;

export const VO = {
  v01: 0.9,
  v02: 4.1,
  v03: 7.7,
  v04: 12.4,
  v05: 15.8,
  v06: 19.3,
  v07: 29.5,
  v08: 35.8,
  v09: 39.2,
};

let WORDS = {};
let DUR_MAP = {};
export const EV = [];
export const SUBS = [];
export const T = {};

const ev = (t, type, o = {}) => EV.push({ t: +t.toFixed(3), type, ...o });

const EASE = {
  eio,
  ss,
  eo,
  whip: (x) => {
    x = clamp(x);
    return x < 0.5 ? 16 * x ** 5 : 1 - (-2 * x + 2) ** 5 / 2;
  },
};

const CAM0 = [960, 540, 1.06];
const MOVES = [];
const cam = (t0, d, to, e = "eio") => MOVES.push({ t0, d, to, e });

export function camAt(t) {
  let v = [CAM0[0], CAM0[1], Math.log(CAM0[2])];
  for (const m of MOVES) {
    if (t <= m.t0) break;
    const p = EASE[m.e]((t - m.t0) / m.d);
    v = [
      lerp(v[0], m.to[0], p),
      lerp(v[1], m.to[1], p),
      lerp(v[2], Math.log(m.to[2]), p),
    ];
  }
  return [
    v[0] + Math.sin(t * 0.7) * 1.1,
    v[1] + Math.sin(t * 0.53 + 1) * 0.8,
    Math.exp(v[2]),
  ];
}

class Actor {
  constructor(px = 6) {
    this.px = px;
    this.segs = [];
    this.jumps = [];
  }
  add(s) {
    this.segs.push(s);
    return this;
  }
  stand(t0, t1, at, o = {}) {
    return this.add({ k: "stand", t0, t1, at, ...o });
  }
  walk(t0, t1, from, to, o = {}) {
    for (let t = t0 + 0.06; t < t1; t += 0.11) ev(t, "step", { v: 0.5 });
    return this.add({ k: "walk", t0, t1, from, to, ...o });
  }
  jump(t0, t1, from, to, h = 110, o = {}) {
    this.jumps.push({ t0, t1 });
    ev(t0 - 0.02, "jump", { d: t1 - t0 });
    ev(t1, "land", { v: o.big ? 1 : 0.6 });
    return this.add({ k: "jump", t0, t1, from, to, h, ...o });
  }
  hide(t0, t1) {
    return this.add({ k: "hide", t0, t1 });
  }
  seg(t) {
    let s = null;
    for (const x of this.segs) {
      if (x.t0 <= t && t < x.t1) return x;
      if (x.t0 <= t) s = x;
    }
    return s;
  }
  eval(t, A, ctx) {
    const s = this.seg(t);
    if (!s || s.k === "hide") return null;
    const px = s.px || this.px;
    let pos = null;
    let legs = "stand";
    let flip = s.flip || false;
    let sq = 0;
    let rot = 0;
    let arms = "down";
    let eyes = "n";
    const P = (f) => (typeof f === "function" ? f(A, t) : f);

    if (s.k === "stand") pos = P(s.at);
    if (s.k === "walk") {
      const a = P(s.from);
      const b = P(s.to);
      if (!a || !b) return null;
      const p = ss(seg(t, s.t0, s.t1));
      pos = { x: lerp(a.x, b.x, p), y: lerp(a.y, b.y, p) };
      legs = Math.floor(t * 9) % 2 ? "walkA" : "walkB";
      flip = b.x < a.x;
    }
    if (s.k === "jump") {
      const a = P(s.from);
      const b = P(s.to);
      if (!a || !b) return null;
      const p = seg(t, s.t0, s.t1);
      const ap = Math.min(a.y, b.y) - s.h;
      const cy = 2 * ap - (a.y + b.y) / 2;
      pos = {
        x: lerp(a.x, b.x, p),
        y: (1 - p) ** 2 * a.y + 2 * (1 - p) * p * cy + p * p * b.y,
      };
      legs = "tuck";
      flip = b.x < a.x - 2 ? true : b.x > a.x + 2 ? false : flip;
      sq = p < 0.5 ? -0.22 * (1 - p * 2) : -0.12 * (p * 2 - 1);
      arms = "up";
    }
    if (!pos) return null;

    for (const j of this.jumps) {
      if (t >= j.t0 - 0.14 && t < j.t0) sq = Math.max(sq, 0.28 * ss(seg(t, j.t0 - 0.14, j.t0)));
      if (t >= j.t1 && t < j.t1 + 0.22) {
        const k = seg(t, j.t1, j.t1 + 0.22);
        sq = 0.34 * (1 - k) * Math.cos(k * 7);
      }
    }
    if (s.k === "stand" && !s.still) {
      const bp = ((t % B) + B) % B;
      if (bp < 0.12) sq += 0.07 * Math.sin((bp / 0.12) * Math.PI);
    }

    const bl = Math.floor(t / 2.8);
    const bt = t - bl * 2.8 - hash(bl * 3.7 + this.px) * 1.8;
    if (bt > 0 && bt < 0.1) eyes = "blink";
    if (s.eyes) {
      const e = typeof s.eyes === "function" ? s.eyes(t, A, ctx) : s.eyes;
      if (e && !(eyes === "blink" && (e === "n" || e === "l" || e === "r"))) eyes = e;
    }
    if (s.arms) arms = typeof s.arms === "function" ? s.arms(t) : s.arms;
    if (s.legs) legs = s.legs;
    if (s.sq) sq += s.sq(t);

    const x = Math.round(pos.x / (px / 2)) * (px / 2);
    return {
      x,
      y: pos.y,
      px,
      flip,
      sq,
      rot,
      legs,
      arms,
      eyes,
      op: s.op ? s.op(t) : 1,
      shadow: s.k === "jump" ? 0 : 1,
    };
  }
}

class Cursor {
  constructor() {
    this.moves = [];
    this.clicks = [];
    this.vis = [];
  }
  show(t0, t1) {
    this.vis.push([t0, t1]);
    return this;
  }
  move(t0, t1, to, arc = 40) {
    this.moves.push({ t0, t1, to, arc });
    return this;
  }
  click(t) {
    this.clicks.push(t);
    ev(t, "click");
    return this;
  }
  eval(t, A) {
    let op = 0;
    for (const [a, b] of this.vis) {
      op = Math.max(op, Math.min(seg(t, a, a + 0.15), 1 - seg(t, b - 0.2, b)));
    }
    if (op <= 0) return null;
    let p = null;
    let prev = null;
    for (const m of this.moves) {
      const to = m.to(A, t);
      if (!to) continue;
      if (t < m.t0) break;
      if (!prev) {
        p = to;
        prev = to;
        continue;
      }
      const k = seg(t, m.t0, m.t1);
      const e = eio(k);
      const from = prev;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const L = Math.hypot(dx, dy) || 1;
      p = {
        x: lerp(from.x, to.x, e) - (dy / L) * m.arc * Math.sin(Math.PI * e),
        y: lerp(from.y, to.y, e) + (dx / L) * m.arc * Math.sin(Math.PI * e),
        sp: (Math.abs(Math.sin(Math.PI * k)) * L) / Math.max(0.01, m.t1 - m.t0),
      };
      prev = k >= 1 ? to : from;
      if (k < 1) break;
    }
    if (!p) return null;
    let sc = 1;
    let ring = 0;
    for (const c of this.clicks) {
      if (t >= c && t < c + 0.1) sc = 0.82;
      if (t >= c && t < c + 0.45) ring = seg(t, c, c + 0.45);
    }
    return { ...p, op, sc, ring };
  }
}

const at = (key, fx = 0.5, fy = 0, dx = 0, dy = 0) => {
  let last = null;
  return (A) => {
    const p = A(key, fx, fy);
    if (p) last = { x: p.x + dx, y: p.y + dy };
    return last;
  };
};
const pt = (x, y) => () => ({ x, y });

let L, CUR;

export function build(words) {
  WORDS = words || {};
  DUR_MAP = WORDS.__dur || {
    v01: 2.3,
    v02: 2.7,
    v03: 2.5,
    v04: 2.4,
    v05: 2.0,
    v06: 3.1,
    v07: 2.4,
    v08: 1.6,
    v09: 2.6,
  };

  EV.length = 0;
  MOVES.length = 0;
  SUBS.length = 0;

  L = new Actor(6);
  CUR = new Cursor();

  const caps = {
    v01: "Installing {Aether} takes under a minute.",
    v02: "Download {aether-chromium.zip} from GitHub Releases,",
    v03: "and extract it into a folder you will keep.",
    v04: "Next, open {chrome://extensions} in your browser,",
    v05: "and flip {Developer mode} on.",
    v06: "Click {Load unpacked}, then select the extracted folder.",
    v07: "Open a new tab, and click {Keep it}.",
    v08: "Welcome to {Aether}.",
    v09: "Also free on {Edge Add-ons} and {Firefox}.",
  };

  for (const [id, t] of Object.entries(VO)) {
    ev(t, "vo", { id });
    if (caps[id]) {
      const d = DUR_MAP[id] || 2.4;
      SUBS.push({ id, t0: t - 0.05, t1: t + Math.max(1.8, d + 0.55), text: caps[id] });
    }
  }

  // Key timings
  T.clickZip = 3.5;
  T.spawn = 4.2;
  T.wipe1 = 11.4;
  T.devClick = 16.6;
  T.loadClick = 19.9;
  T.rowClick = 21.8;
  T.selClick = 23.6;
  T.extLand = 25.0;
  T.wipe2 = 28.4;
  T.newTabKey = 29.6;
  T.keepClick = 35.0;
  T.darkReveal = 35.1;
  T.clockLand = 37.5;
  T.footerIn = 39.0;

  // Sound cues
  ev(T.spawn, "pop");
  ev(T.wipe1, "wipe");
  ev(T.wipe2, "wipe");
  ev(T.newTabKey, "enter");
  ev(T.keepClick, "hit");
  ev(T.darkReveal, "darkon");
  ev(T.extLand, "merge");
  ev(T.footerIn, "pop");

  // Camera moves
  cam(0.8, 1.8, [720, 480, 1.35], "eio");
  cam(4.0, 1.1, [540, 740, 1.38], "whip");
  cam(7.3, 1.0, [1320, 720, 1.32], "whip");
  cam(12.2, 0.9, [960, 210, 1.36], "whip");
  cam(15.2, 0.9, [1450, 215, 1.6], "eio");
  cam(18.0, 0.9, [480, 275, 1.48], "whip");
  cam(20.1, 0.7, [960, 540, 1.24], "eio");
  cam(24.0, 0.9, [560, 450, 1.36], "eio");
  cam(29.3, 0.8, [960, 290, 1.22], "whip");
  cam(31.4, 1.8, [1460, 285, 1.72], "eio"); // spotlight push-in to Keep it
  cam(35.3, 1.5, [960, 550, 1.04], "eio"); // pull back to full Aether New Tab

  // Cursor path
  CUR.show(1.2, 43.0)
    .move(1.2, 1.2, pt(1050, 460))
    .move(2.1, 3.3, at("zip-btn", 0.3, 0.5))
    .click(T.clickZip)
    .move(14.5, 16.4, at("dev-toggle", 0.5, 0.5))
    .click(T.devClick)
    .move(18.0, 19.7, at("load-btn", 0.5, 0.5))
    .click(T.loadClick)
    .move(20.6, 21.6, at("picker-row", 0.4, 0.5))
    .click(T.rowClick)
    .move(22.1, 23.4, at("select-btn", 0.5, 0.5))
    .click(T.selClick)
    .move(31.5, 34.2, at("keep-btn", 0.5, 0.5))
    .click(T.keepClick)
    .move(36.0, 38.0, pt(1540, 680));

  // Mascot choreography
  L.hide(0, T.spawn)
    .jump(T.spawn, T.spawn + 0.55, at("dl-bar", 0.25, 0.3), at("dl-bar", 0.55, 0), 90, { eyes: "wide" })
    .stand(T.spawn + 0.55, 7.4, at("dl-bar", 0.55, 0), { eyes: "r" })
    .jump(7.4, 8.15, at("dl-bar", 0.55, 0), at("folder-card", 0.35, 0), 140, { eyes: "r" })
    .stand(8.15, 11.4, at("folder-card", 0.35, 0), { eyes: "d", folder: true })
    .hide(11.4, 12.2)
    .jump(12.2, 12.8, at("urlbar", 0.2, 0), at("urlbar", 0.45, 0), 80)
    .stand(12.8, 15.1, at("urlbar", 0.45, 0), { eyes: "r" })
    .jump(15.1, 15.9, at("urlbar", 0.45, 0), at("dev-toggle", 0.5, 0), 120)
    .stand(15.9, 17.6, at("dev-toggle", 0.5, 0), {
      eyes: (t) => (t > T.devClick ? "happy" : "d"),
      arms: (t) => (t > T.devClick ? "up" : "down"),
    })
    .jump(17.6, 18.4, at("dev-toggle", 0.5, 0), at("load-btn", 0.5, 0), 120)
    .stand(18.4, 24.3, at("load-btn", 0.5, 0), { eyes: "d" })
    .jump(24.3, T.extLand, at("load-btn", 0.5, 0), at("ext-card", 0.5, 0), 110, { big: true })
    .stand(T.extLand, 28.4, at("ext-card", 0.5, 0), { eyes: "happy", arms: "wave" })
    .hide(28.4, 29.3)
    .stand(29.3, 35.1, at("keep-bar", 0.25, 0), { eyes: "r" })
    .jump(35.1, T.clockLand, at("keep-bar", 0.25, 0), at("clock-card", 0.5, 0), 150, { big: true })
    .stand(T.clockLand, DUR, at("clock-card", 0.5, 0), {
      eyes: (t) => (t > 41.2 ? "shut" : "happy"),
      arms: (t) => (t > 38.0 && t < 40.5 ? "wave" : "down"),
    });
}

export function frame(t) {
  const camPos = camAt(t);

  // Determine active chapter & UI state
  let chap = { no: "01", nm: "Download & Extract", op: 1 };
  let deskTime = "08:00";
  let win = {};
  let keys = null;
  let spot = null;
  let wipe = null;
  let dark = { base: "L", over: null, at: "keep-btn", r: 0 };

  if (t < T.wipe1 + 0.5) {
    win = {
      scene: "github",
      tabTitle: "Release v2.2.0 • traspac/aether",
      url: "github.com/traspac/aether/releases/tag/v2.2.0",
      zipHot: t >= 2.8 && t <= 3.7,
      dlPct: t >= T.clickZip ? clamp((t - T.clickZip) / 2.6) : null,
      folderOpen: t >= 6.8,
    };
  } else if (t < T.wipe2 + 0.5) {
    chap = { no: "02", nm: "Load Unpacked", op: 1 };
    win = {
      scene: "extensions",
      tabTitle: "Extensions",
      url: "chrome://extensions",
      urlFocus: t >= 12.2 && t < 13.8,
      devOn: t >= T.devClick,
      loadHot: t >= 19.2 && t <= 20.1,
      pickerOpen: t >= T.loadClick && t < T.selClick,
      folderSelected: t >= T.rowClick,
      selectHot: t >= 23.0 && t <= 23.7,
      installed: t >= T.selClick,
    };
    if (t >= 12.2 && t < 14.3) {
      keys = { op: Math.min(seg(t, 12.2, 12.4), 1 - seg(t, 14.0, 14.3)), y: 0, keys: ["chrome://extensions", "↵"], dn: t > 12.9 && t < 13.2, label: "Open extensions" };
    }
  } else {
    chap = { no: "03", nm: "Open New Tab", op: 1 };
    const aetherLive = t >= T.newTabKey + 0.3;
    win = {
      scene: "newtab",
      tabTitle: aetherLive ? "Aether • Atmospheric Glass New Tab" : "New Tab",
      url: "New Tab",
      keepPrompt: t >= T.newTabKey + 0.4 && t < T.keepClick + 0.15,
      keepHot: t >= 34.0 && t <= 35.15,
      aetherLive,
      showFooter: t >= T.footerIn,
    };
    if (t >= 29.3 && t < 31.2) {
      keys = { op: Math.min(seg(t, 29.3, 29.5), 1 - seg(t, 30.8, 31.2)), y: 0, keys: ["⌘", "T"], dn: t >= T.newTabKey && t < T.newTabKey + 0.2, label: "New Tab" };
    }
    if (t >= 31.6 && t < T.keepClick + 0.1) {
      spot = { key: "keep-btn", op: Math.min(seg(t, 31.6, 32.3), 1 - seg(t, T.keepClick - 0.1, T.keepClick + 0.1)) };
    }
    if (t >= T.darkReveal) {
      const rp = eo(seg(t, T.darkReveal, T.darkReveal + 1.3));
      if (rp < 1) {
        dark = { base: "L", over: "D", at: "keep-btn", r: rp * 2400 };
      } else {
        dark = { base: "D", over: null, at: "keep-btn", r: 0 };
      }
    }
  }

  // Chapter wipes
  if (t >= T.wipe1 && t < T.wipe1 + 1.0) {
    wipe = { p: seg(t, T.wipe1, T.wipe1 + 1.0), no: "CHAPTER 02", nm: "Load Unpacked" };
  } else if (t >= T.wipe2 && t < T.wipe2 + 1.0) {
    wipe = { p: seg(t, T.wipe2, T.wipe2 + 1.0), no: "CHAPTER 03", nm: "Open New Tab" };
  }

  // Active subtitle
  let cap = null;
  for (const s of SUBS) {
    if (t >= s.t0 && t <= s.t1) {
      const op = Math.min(seg(t, s.t0, s.t0 + 0.15), 1 - seg(t, s.t1 - 0.2, s.t1));
      cap = { text: s.text, op, y: (1 - eo(seg(t, s.t0, s.t0 + 0.2))) * 10 };
      break;
    }
  }

  return {
    cam: camPos,
    deskTime,
    win,
    dark,
    actors: [L],
    cursor: CUR,
    hud: {
      chap,
      keys,
      spot,
      wipe,
      cap,
      dark: dark.base === "D" || (dark.over === "D" && dark.r > 900),
    },
  };
}
