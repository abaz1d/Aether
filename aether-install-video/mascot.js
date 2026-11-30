// Lumi: Aether's 14x12 pixel-art glass-orb guide sprite + crisp pixel props
export const BODY = "#38BDF8";
export const SHADE = "#0284C7";
export const GLINT = "#E0F2FE";
export const EYE = "#0F172A";

export function grid({ eyes = "n", arms = "down", legs = "stand" } = {}) {
  const P = new Map();
  const put = (c, r, v = 1) => P.set(`${c},${r}`, v);

  // Rounded 10x8 orb head/body (cols 2..11, rows 1..8)
  for (let r = 2; r <= 7; r++) for (let c = 2; c <= 11; c++) put(c, r, 1);
  for (let c = 3; c <= 10; c++) { put(c, 1, 1); put(c, 8, 1); }
  // Glass glint top-left
  put(4, 2, 3); put(5, 2, 3); put(4, 3, 3);
  // Bottom rim shading
  for (let c = 3; c <= 10; c++) put(c, 8, 4);

  // Arms
  if (arms === "up") {
    for (const r of [1, 2, 3, 4]) { put(0, r, 1); put(1, r, 1); put(12, r, 1); put(13, r, 1); }
  } else if (arms === "wave") {
    put(0, 5, 1); put(1, 5, 1);
    for (const r of [1, 2, 3, 4]) { put(12, r, 1); put(13, r, 1); }
  } else if (arms !== "tuck") {
    for (const r of [5, 6]) { put(0, r, 1); put(1, r, 1); put(12, r, 1); put(13, r, 1); }
  }

  // Legs (rows 9..10)
  const L = {
    stand: [[4, 2], [9, 2]],
    walkA: [[4, 2], [9, 1]],
    walkB: [[4, 1], [9, 2]],
    tuck: [[4, 1], [9, 1]],
    none: [],
  }[legs] || [[4, 2], [9, 2]];
  for (const [c, h] of L) {
    for (let r = 9; r < 9 + h; r++) {
      put(c, r, 4);
      put(c + 1, r, 4);
    }
  }

  // Eyes
  const E = {
    n: [[4, 4], [4, 5], [9, 4], [9, 5]],
    r: [[5, 4], [5, 5], [10, 4], [10, 5]],
    l: [[3, 4], [3, 5], [8, 4], [8, 5]],
    u: [[4, 3], [4, 4], [9, 3], [9, 4]],
    d: [[4, 5], [4, 6], [9, 5], [9, 6]],
    blink: [[4, 5], [9, 5]],
    happy: [[3, 5], [4, 4], [5, 5], [8, 5], [9, 4], [10, 5]],
    wide: [[4, 3], [4, 4], [4, 5], [9, 3], [9, 4], [9, 5]],
    shut: [[3, 5], [4, 5], [5, 5], [8, 5], [9, 5], [10, 5]],
  }[eyes] || [[4, 4], [4, 5], [9, 4], [9, 5]];
  for (const [c, r] of E) put(c, r, 2);

  return [...P].map(([k, v]) => {
    const [c, r] = k.split(",").map(Number);
    return [c, r, v];
  });
}

export function sprite({ x, y, px = 6, flip = false, sq = 0, rot = 0, op = 1, shadow = 0, ...pose }) {
  const G = grid(pose);
  const fills = { 1: BODY, 2: EYE, 3: GLINT, 4: SHADE };
  let s = "";
  for (let [c, r, v] of G) {
    if (flip) c = 13 - c;
    s += `<rect x="${c}" y="${r}" width="1.04" height="1.04" fill="${fills[v]}"/>`;
  }
  const sy = 1 - sq;
  const sx = 1 + sq * 0.7;
  const w = 14 * px * sx;
  const h = 11 * px * sy;
  const sh =
    shadow > 0
      ? `<div style="position:absolute;left:${x - 5.5 * px}px;top:${y - px * 0.4}px;width:${11 * px}px;height:${px * 0.8}px;border-radius:50%;background:rgba(15,23,42,${0.18 * shadow})"></div>`
      : "";
  return (
    sh +
    `<svg class="px" viewBox="0 0 14 11" width="${w}" height="${h}" style="left:${x - w / 2}px;top:${y - h}px;opacity:${op};transform:rotate(${rot}rad);transform-origin:50% 60%" shape-rendering="crispEdges">${s}</svg>`
  );
}

export function pixart(rows, { x, y, px = 6, pal, op = 1 }) {
  let s = "";
  rows.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (pal[ch]) s += `<rect x="${c}" y="${r}" width="1.04" height="1.04" fill="${pal[ch]}"/>`;
    })
  );
  const W = rows[0].length;
  const H = rows.length;
  return `<svg class="px" viewBox="0 0 ${W} ${H}" width="${W * px}" height="${H * px}" style="left:${x}px;top:${y}px;opacity:${op}" shape-rendering="crispEdges">${s}</svg>`;
}

export const FOLDER_PROP = (x, y, px = 5, op = 1) =>
  pixart(
    ["yyy.....", "yyyyyyyy", "ybbbbbbb", "ybbbbbbb", "ybbbbbbb", "yyyyyyyy"],
    { x, y, px, op, pal: { y: "#FBBF24", b: "#FDE68A" } }
  );

export const SPARK = (x, y, px = 5, col = "#38BDF8", op = 1) =>
  pixart(["..y..", "..y..", "yy.yy", "..y..", "..y.."], {
    x: x - 2.5 * px,
    y: y - 2.5 * px,
    px,
    op,
    pal: { y: col },
  });

export const CHECK = (x, y, px = 6, op = 1) =>
  pixart([".....g", "....gg", "g..gg.", "gggg..", ".gg..."], {
    x,
    y,
    px,
    op,
    pal: { g: "#10B981" },
  });

export const BANG = (x, y, px = 5, op = 1) =>
  pixart(
    [".kkk.", "kwwwk", "kwkwk", "kwkwk", "kwwwk", "kwkwk", "kwwwk", ".kkk.", "..k.."],
    { x, y, px, op, pal: { w: "#ffffff", k: EYE } }
  );

export function dust(x, y, t, px = 5, n = 6, seed = 1) {
  if (t <= 0 || t >= 1) return "";
  let s = "";
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const k = (i >> 1) + 1;
    const e = 1 - Math.pow(1 - t, 2);
    const dx = side * (16 + k * 14 + ((seed * 7 + i * 13) % 9)) * e;
    const dy = -(7 + k * 4) * Math.sin(Math.PI * t * 0.9);
    const sz = px * (1 - t * 0.7);
    s += `<div style="position:absolute;left:${x + dx - sz / 2}px;top:${y + dy - sz}px;width:${sz}px;height:${sz}px;background:#94A3B8;opacity:${1 - t}"></div>`;
  }
  return s;
}
