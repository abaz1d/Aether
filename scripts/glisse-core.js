/* ==========================================================================
   Glisse Optical Refraction, Lens & Spring Physics Core (Vanilla JS Port)
   Ported directly from https://github.com/0kzh/glisse (MIT License)
   ========================================================================== */

(() => {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  const erf = (x) => Math.tanh(1.7724538509 * x);

  /* ------------------------------------------------------------------------
     svg.ts — Shared hidden SVG <defs> container
     ------------------------------------------------------------------------ */
  let sharedDefs;

  function svg(name, attributes = {}) {
    const element = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) {
      element.setAttribute(key, String(value));
    }
    return element;
  }

  function container() {
    if (sharedDefs && sharedDefs.isConnected) return sharedDefs;
    const root = svg("svg", { width: 0, height: 0, "aria-hidden": "true" });
    root.style.cssText = "position:absolute;pointer-events:none";
    sharedDefs = svg("defs", {});
    root.append(sharedDefs);
    document.body.append(root);
    return sharedDefs;
  }

  /* ------------------------------------------------------------------------
     hold.ts — Touch hold threshold (UIScrollView delay parity)
     ------------------------------------------------------------------------ */
  const HOLD = 150;
  const held = (at, moved) => moved || performance.now() - at >= HOLD;

  /* ------------------------------------------------------------------------
     spring.ts — Analytical damped spring solver
     ------------------------------------------------------------------------ */
  const movingSprings = new Set();
  let springFrame = 0;
  let lastSpringTime = 0;

  function advanceSpring(s, dt) {
    const x = s.value - s.target;
    const v = s.velocity;
    const half = s.damping / 2;
    const discriminant = half * half - s.stiffness;

    if (Math.abs(discriminant) < 1e-4) {
      const decay = Math.exp(-half * dt);
      const b = v + half * x;
      s.value = s.target + decay * (x + b * dt);
      s.velocity = decay * (v - half * b * dt);
    } else if (discriminant > 0) {
      const root = Math.sqrt(discriminant);
      const r1 = -half + root;
      const r2 = -half - root;
      const a = (v - r2 * x) / (r1 - r2);
      const b = x - a;
      s.value = s.target + a * Math.exp(r1 * dt) + b * Math.exp(r2 * dt);
      s.velocity = a * r1 * Math.exp(r1 * dt) + b * r2 * Math.exp(r2 * dt);
    } else {
      const omega = Math.sqrt(-discriminant);
      const decay = Math.exp(-half * dt);
      const cos = Math.cos(omega * dt);
      const sin = Math.sin(omega * dt);
      s.value = s.target + decay * (x * cos + ((v + half * x) / omega) * sin);
      s.velocity = decay * (v * cos - ((half * v + s.stiffness * x) / omega) * sin);
    }
  }

  function tickSprings(time) {
    springFrame = 0;
    const dt = Math.min(0.1, Math.max(0, (time - lastSpringTime) / 1000));
    lastSpringTime = time;
    for (const s of movingSprings) {
      advanceSpring(s, dt);
      if (Math.abs(s.value - s.target) < 1e-4 && Math.abs(s.velocity) < 1e-3) {
        s.value = s.target;
        s.velocity = 0;
        movingSprings.delete(s);
      }
      s.paint(s.value);
    }
    if (movingSprings.size) springFrame = requestAnimationFrame(tickSprings);
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function createSpring(value, stiffness, damping, paint) {
    const s = { value, target: value, velocity: 0, stiffness, damping, paint };
    return {
      paint: () => paint(s.value),
      set(target, instant = false) {
        s.target = target;
        if (instant || document.hidden || prefersReducedMotion()) {
          s.value = target;
          s.velocity = 0;
          movingSprings.delete(s);
          paint(target);
          return;
        }
        movingSprings.add(s);
        if (!springFrame) {
          lastSpringTime = Number(document.timeline?.currentTime ?? performance.now());
          springFrame = requestAnimationFrame(tickSprings);
        }
      },
      tune(nextStiffness, nextDamping) {
        s.stiffness = nextStiffness;
        s.damping = nextDamping;
      },
      stop() {
        movingSprings.delete(s);
      },
    };
  }

  /* ------------------------------------------------------------------------
     lens.ts — Displacement maps, Snell bezel, chromatic dispersion & SVG filter
     ------------------------------------------------------------------------ */
  const DARK_LIGHT = { angle: 45, glow: 0.4, spread: 0.5, glowPower: 1.5, edge: 0.5, edgeWidth: 2, edgePower: 1.5 };
  const LIGHT_LIGHT = { angle: 30, glow: 0.4, spread: 0.5, glowPower: 2, edge: 0.5, edgeWidth: 1.5, edgePower: 1 };

  function distance(x, y, halfWidth, halfHeight, radius) {
    const qx = Math.abs(x) - halfWidth + radius;
    const qy = Math.abs(y) - halfHeight + radius;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
  }

  function arc(sag, half) {
    const radius = (half * half + sag * sag) / (2 * sag);
    let sum = 0;
    for (let i = 0; i <= 200; i++) {
      const x = (i / 200) * half;
      const slopeVal = x / Math.sqrt(radius * radius - x * x);
      sum += i === 0 || i === 200 ? slopeVal / 2 : slopeVal;
    }
    const mean = sum / 200;
    return { radius, scale: mean > 0 ? 0.5 / mean : 1 };
  }

  const slope = (x, arcData) => {
    const inside = Math.min(x, 0.999 * arcData.radius);
    return (inside / Math.sqrt(arcData.radius * arcData.radius - inside * inside)) * arcData.scale;
  };

  const BEZEL = (() => {
    const samples = new Float32Array(256);
    let most = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = Math.max(0.004, i / (samples.length - 1));
      const surface = (1 - (1 - t) ** 4) ** 0.25;
      const incident = Math.atan((1 - t) ** 3 / surface ** 3);
      const refracted = Math.asin(Math.sin(incident) / 1.5);
      samples[i] = Math.tan(incident - refracted) * (0.6 + surface);
      most = Math.max(most, samples[i]);
    }
    return samples.map((sample) => sample / most);
  })();

  function bezel(t) {
    const at = clamp(t, 0, 1) * (BEZEL.length - 1);
    const lower = Math.floor(at);
    const a = BEZEL[lower];
    return a + (BEZEL[Math.min(lower + 1, BEZEL.length - 1)] - a) * (at - lower);
  }

  function depthOf({ width, height }, options) {
    const depth = options.depth * (options.relative ? Math.min(width, height) : 1);
    return options.maxDepth === undefined ? depth : Math.min(depth, options.maxDepth);
  }

  function puller(shape, options) {
    const halfWidth = shape.width / 2;
    const halfHeight = shape.height / 2;
    const radius = clamp(shape.radius, 0, Math.min(halfWidth, halfHeight));
    const depth = depthOf(shape, options);

    if (options.bezel) {
      const round = clamp(Math.max(radius, depth), 0, Math.min(halfWidth, halfHeight));
      return (x, y, pull) => {
        pull.edge = distance(x, y, halfWidth, halfHeight, radius);
        pull.x = pull.y = pull.amount = 0;
        if (pull.edge >= 0 || depth <= 0 || -pull.edge >= depth) return;
        const qx = Math.abs(x) - halfWidth + round;
        const qy = Math.abs(y) - halfHeight + round;
        if (qx > 0 && qy > 0) {
          const length = Math.hypot(qx, qy);
          pull.x = (Math.sign(x) * qx) / length;
          pull.y = (Math.sign(y) * qy) / length;
        } else if (qx > qy) {
          pull.x = Math.sign(x);
        } else {
          pull.y = Math.sign(y);
        }
        pull.amount = bezel(-pull.edge / depth);
      };
    }

    const dome = options.dome * (options.relative ? Math.min(shape.width, shape.height) : 1);
    const { splay } = options;
    const innerWidth = Math.max(0, halfWidth - depth);
    const innerHeight = Math.max(0, halfHeight - depth);
    const innerRadius = clamp(radius, 0, Math.min(innerWidth, innerHeight));
    const ramp = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6;
    const sag = Math.max(0.01, Math.min(dome, Math.min(halfWidth, halfHeight) - 1));
    const across = dome > 0 ? arc(sag, halfWidth) : null;
    const down = dome > 0 ? arc(sag, halfHeight) : null;
    const reach = 0.5 * Math.min(halfWidth, halfHeight);

    return (x, y, pull) => {
      pull.edge = distance(x, y, halfWidth, halfHeight, radius);
      pull.x = pull.y = pull.amount = 0;
      if (pull.edge >= 0) return;
      const ax = Math.abs(x);
      const ay = Math.abs(y);
      let dx = across ? Math.sign(x) * slope(ax, across) : clamp(x / halfWidth, -1, 1);
      let dy = down ? Math.sign(y) * slope(ay, down) : clamp(y / halfHeight, -1, 1);

      if (splay < 1 && reach > 0) {
        const keepX = Math.max(0, 1 - (halfHeight - ay) / reach) * (1 - splay);
        const keepY = Math.max(0, 1 - (halfWidth - ax) / reach) * (1 - splay);
        if (keepX > 0.001 || keepY > 0.001) {
          const before = Math.hypot(dx, dy);
          dx *= 1 - keepX;
          dy *= 1 - keepY;
          const after = Math.hypot(dx, dy);
          if (after > 0.001) {
            dx *= before / after;
            dy *= before / after;
          }
        }
      }
      pull.x = dx;
      pull.y = dy;
      pull.amount = 0.5 * (1 + erf(distance(x, y, innerWidth, innerHeight, innerRadius) * ramp));
    };
  }

  const bends = ({ edge, amount }) => Math.min(1, amount * 20, -edge);

  function lensMap(shape, options, light, density) {
    const { width, height } = shape;
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const pullAcross = new Uint8ClampedArray(columns * rows * 4);
    const pullDown = new Uint8ClampedArray(columns * rows * 4);
    const caught = new Uint8ClampedArray(columns * rows * 4);
    const shapeMask = new Uint8ClampedArray(columns * rows * 4);
    const grey = (data, i, value, alpha = 255) => {
      data[i] = data[i + 1] = data[i + 2] = value;
      data[i + 3] = alpha;
    };

    const pullAt = puller(shape, options);
    const pull = { edge: 0, x: 0, y: 0, amount: 0 };
    const cos = Math.cos((light.angle * Math.PI) / 180);
    const sin = Math.sin((light.angle * Math.PI) / 180);
    const glowStart = (1 - light.spread) * Math.SQRT2;
    const glowRange = light.spread * Math.SQRT2;

    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const i = (row * columns + column) * 4;
        const x = ((column + 0.5) / columns) * width - halfWidth;
        const y = ((row + 0.5) / rows) * height - halfHeight;
        pullAt(x, y, pull);
        const { edge, amount: falloff } = pull;
        const inside = Math.round(255 * clamp(-edge, 0, 1));
        if (edge >= 0) {
          grey(shapeMask, i, 0, inside);
          grey(pullAcross, i, 128);
          grey(pullDown, i, 128);
          grey(caught, i, 128, 0);
          continue;
        }

        grey(shapeMask, i, Math.round(255 * falloff), inside);
        grey(pullAcross, i, Math.round((0.5 - 0.5 * pull.x * falloff) * 255));
        grey(pullDown, i, Math.round((0.5 - 0.5 * pull.y * falloff) * 255));

        const facing = Math.abs(clamp(x / halfWidth, -1, 1) * cos + clamp(y / halfHeight, -1, 1) * sin);
        const glow =
          glowRange > 0.001 ? light.glow * clamp((facing - glowStart) / glowRange, 0, 1) ** light.glowPower * falloff : 0;
        const rim = light.edge * Math.max(0, 1 + edge / light.edgeWidth) * facing ** light.edgePower;
        const amount = Math.min(1, glow + rim);
        grey(caught, i, Math.round(127 * amount + 128), Math.round(255 * bends(pull)));
      }
    }
    return { columns, rows, across: pullAcross, down: pullDown, light: caught, shape: shapeMask };
  }

  const encodedMaps = new Map();

  function encodeMap(key, draw) {
    const cached = encodedMaps.get(key);
    if (cached) return cached;
    const map = draw();
    const canvas = document.createElement("canvas");
    canvas.width = map.columns;
    canvas.height = map.rows;
    const context = canvas.getContext("2d");
    if (!context) return null;
    const image = context.createImageData(map.columns, map.rows);
    const png = (data) => {
      image.data.set(data);
      context.putImageData(image, 0, 0);
      return canvas.toDataURL();
    };
    const result = {
      across: png(map.across),
      down: png(map.down),
      light: png(map.light),
      shape: png(map.shape),
    };
    encodedMaps.set(key, result);
    return result;
  }

  const boxUnits = () =>
    /AppleWebKit\//.test(navigator.userAgent) && !/Chrom(?:e|ium)\//.test(navigator.userAgent);

  const CHANNELS = [
    "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0",
    "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0",
    "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0",
  ];

  const matrix = (input, values, result) => svg("feColorMatrix", { in: input, type: "matrix", values, result });
  const sum = (a, b, k2, k3, result) => svg("feComposite", { in: a, in2: b, operator: "arithmetic", k2, k3, result });

  function spread(k) {
    return [
      ...CHANNELS.map((channel, i) => matrix(`ray-${k}-${i}`, `${channel}  0 0 0 0.3333 0`, `light-${k}-${i}`)),
      sum(`light-${k}-0`, `light-${k}-1`, 1, 1, `light-${k}-01`),
      sum(`light-${k}-01`, `light-${k}-2`, 1, 1, `spread-${k}`),
      matrix(`spread-${k}`, "3 0 0 0 0  0 3 0 0 0  0 0 3 0 0  0 0 0 1 0", `bent-${k}`),
    ];
  }

  function inked(k, page) {
    const white = page === "light" ? 1 : 0;
    const steps = [];
    const own = (i) =>
      [0, 1, 2]
        .map((r) => (r === i ? `${[0, 1, 2].map((c) => (c === i ? (white ? -1 : 1) : 0)).join(" ")} 0 ${white}` : "0 0 0 0 0"))
        .join("  ") + "  0 0 0 1 0";
    CHANNELS.forEach((_, i) => {
      const ray = `ray-${k}-${i}`;
      steps.push(
        matrix(ray, "0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1", `cover-${k}-${i}`),
        matrix(ray, "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0", `covers-${k}-${i}`),
        matrix(ray, own(i), `inks-${k}-${i}`)
      );
    });
    steps.push(
      svg("feBlend", { in: `cover-${k}-0`, in2: `cover-${k}-1`, mode: "lighten", result: `most-${k}-01` }),
      svg("feBlend", { in: `most-${k}-01`, in2: `cover-${k}-2`, mode: "lighten", result: `most-${k}` }),
      matrix(`most-${k}`, `0 0 0 0 ${white}  0 0 0 0 ${white}  0 0 0 0 ${white}  1 0 0 0 0`, `inked-${k}`)
    );
    let at = `inked-${k}`;
    CHANNELS.forEach((_, i) => {
      const [gain, loss] = white ? [`covers-${k}-${i}`, `inks-${k}-${i}`] : [`inks-${k}-${i}`, `covers-${k}-${i}`];
      steps.push(
        sum(at, gain, i === 0 ? 0.5 : 1, 0.5, `inked-${k}-${i}a`),
        sum(`inked-${k}-${i}a`, loss, 1, -0.5, `inked-${k}-${i}b`)
      );
      at = `inked-${k}-${i}b`;
    });
    const double = svg("feComponentTransfer", { in: at, result: `bent-${k}` });
    double.append(svg("feFuncA", { type: "linear", slope: 2, intercept: 0 }));
    steps.push(double);
    return steps;
  }

  function buildFilterGraph(lenses, box, standIn) {
    const unit = box ? "objectBoundingBox" : "userSpaceOnUse";
    const filter = svg("filter", { filterUnits: unit, primitiveUnits: unit, "color-interpolation-filters": "sRGB" });
    if (box) {
      for (const [key, value] of Object.entries({ x: 0, y: 0, width: 1, height: 1 })) {
        filter.setAttribute(key, String(value));
      }
    }

    const single = lenses.length === 1;
    const parts = lenses.map(({ maps, shine, blur, ink }, k) => {
      const merged = (name) => (single ? name : `${name}-${k}`);
      const image = (href, result) => svg("feImage", { href, preserveAspectRatio: "none", result });
      const boxed = [
        image(maps.across, `across-${k}`),
        image(maps.down, `down-${k}`),
        image(maps.light, merged("raw")),
        svg("feFlood", { "flood-color": "rgb(128, 128, 128)", result: `neutral-${k}` }),
      ];
      if (standIn) boxed.push(image(maps.shape, merged("shape")));
      filter.append(...boxed);

      for (const pull of ["across", "down"]) {
        const half = svg("feComponentTransfer", { in: `${pull}-grey-${k}`, result: `${pull}-pull-${k}` });
        half.append(svg("feFuncA", { type: "linear", slope: 0, intercept: 0.5 }));
        filter.append(
          svg("feComposite", { in: `${pull}-${k}`, in2: `neutral-${k}`, operator: "over", result: `${pull}-grey-${k}` }),
          half
        );
      }

      const rays = CHANNELS.map((_, i) => {
        const across = svg("feDisplacementMap", {
          in: "SourceGraphic",
          in2: `across-pull-${k}`,
          xChannelSelector: "R",
          yChannelSelector: "A",
          result: `across-${k}-${i}`,
        });
        const down = svg("feDisplacementMap", {
          in: `across-${k}-${i}`,
          in2: `down-pull-${k}`,
          xChannelSelector: "A",
          yChannelSelector: "R",
          result: `ray-${k}-${i}`,
        });
        boxed.push(across);
        filter.append(across, down);
        return [across, down];
      });
      filter.append(...(ink ? inked(k, ink) : spread(k)));

      let soften;
      if (blur) {
        soften = svg("feGaussianBlur", { in: `bent-${k}`, result: `soft-${k}` });
        const weight = image(maps.shape, `weight-${k}`);
        boxed.push(weight);
        filter.append(
          weight,
          svg("feColorMatrix", { in: `weight-${k}`, type: "matrix", values: "0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1 0 0 0 0", result: `bends-${k}` }),
          soften,
          svg("feComposite", { in: `soft-${k}`, in2: `bends-${k}`, operator: "in", result: `soft-in-${k}` }),
          svg("feComposite", { in: `bent-${k}`, in2: `bends-${k}`, operator: "out", result: `sharp-${k}` }),
          svg("feComposite", { in: `soft-in-${k}`, in2: `sharp-${k}`, operator: "arithmetic", k2: 1, k3: 1, result: `softened-${k}` })
        );
      }
      const bent = blur ? `softened-${k}` : `bent-${k}`;
      let lit = bent;
      if (shine > 0) {
        const white = `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 ${-128 / 255}`;
        filter.append(
          svg("feColorMatrix", { in: merged("raw"), type: "matrix", values: white, result: `glint-${k}` }),
          svg("feComposite", { in: `glint-${k}`, in2: bent, operator: "arithmetic", k2: shine, k3: 1, result: `lit-${k}` })
        );
        lit = `lit-${k}`;
      } else if (shine < 0) {
        const row = `0 0 ${shine} 0 ${1 - (128 * shine) / 255}`;
        filter.append(
          svg("feColorMatrix", { in: merged("raw"), type: "matrix", values: `${row}  ${row}  ${row}  0 0 0 0 1`, result: `shade-${k}` }),
          svg("feComposite", { in: `shade-${k}`, in2: bent, operator: "arithmetic", k1: 1, result: `lit-${k}` })
        );
        lit = `lit-${k}`;
      }
      filter.append(svg("feComposite", { in: lit, in2: merged("raw"), operator: "in", result: merged("inside") }));
      return { boxed, rays, soften };
    });

    if (!single) {
      for (const name of ["raw", "inside", ...(standIn ? ["shape"] : [])]) {
        const merge = svg("feMerge", { result: name });
        lenses.forEach((_, k) => merge.append(svg("feMergeNode", { in: `${name}-${k}` })));
        filter.append(merge);
      }
    }

    filter.append(
      svg("feComposite", { in: "SourceGraphic", in2: "raw", operator: "out", result: "outside" }),
      svg("feComposite", { in: "inside", in2: "outside", operator: "arithmetic", k2: 1, k3: 1, result: "seen" })
    );
    if (standIn) filter.append(svg("feComposite", { in: "seen", in2: "shape", operator: "in" }));
    return { filter, parts };
  }

  function placeFilter(filterGraph, placed, across, down, box) {
    if (!box) {
      for (const [key, value] of Object.entries({ x: 0, y: 0, width: across, height: down })) {
        filterGraph.filter.setAttribute(key, String(value));
      }
    }
    placed.forEach((lens, k) => {
      const part = filterGraph.parts[k];
      const spectrum = [1 + 0.2 * lens.dispersion, 1 + 0.1 * lens.dispersion, 1];
      part.rays.forEach(([pullAcross, pullDown], i) => {
        pullAcross.setAttribute("scale", String((box ? lens.reach / across : lens.reach) * spectrum[i]));
        pullDown.setAttribute("scale", String((box ? lens.reach / down : lens.reach) * spectrum[i]));
      });
      const blur = Math.max(lens.blur, 0.01);
      part.soften?.setAttribute("stdDeviation", box ? `${blur / across} ${blur / down}` : String(blur));
      const rect = box
        ? { x: lens.x / across, y: lens.y / down, width: lens.width / across, height: lens.height / down }
        : { x: lens.x, y: lens.y, width: lens.width, height: lens.height };
      for (const element of part.boxed) {
        for (const [key, value] of Object.entries(rect)) element.setAttribute(key, String(value));
      }
    });
  }

  function shapeOf(glass, style = getComputedStyle(glass)) {
    const width = glass.offsetWidth;
    const height = glass.offsetHeight;
    if (!width || !height) return null;
    const corner = style.borderTopLeftRadius;
    const radius = Math.min(
      width / 2,
      height / 2,
      corner.endsWith("%") ? (Math.min(width, height) * parseFloat(corner)) / 100 : parseFloat(corner) || 0
    );
    return { width, height, radius };
  }

  function tuning(style, shape, options) {
    const page = parseFloat(style.getPropertyValue("--lg-lens-shine")) || 0;
    const tuned = options.strengthProperty ? parseFloat(style.getPropertyValue(options.strengthProperty)) : NaN;
    const own = page > 0 ? (options.darkStrength ?? options.strength) : options.strength;
    const strength = Number.isFinite(tuned) ? tuned : own;
    const split = options.dispersionProperty ? parseFloat(style.getPropertyValue(options.dispersionProperty)) : NaN;
    const dispersion = Number.isFinite(split) ? Math.max(0, split) : options.dispersion;
    const reach = strength * (options.bezel ? depthOf(shape, options) : Math.min(shape.width, shape.height));
    return { reach, dispersion, page };
  }

  function fitLens(glass, options) {
    const style = getComputedStyle(glass);
    const shape = shapeOf(glass, style);
    if (!shape) return null;
    const { width, height, radius } = shape;
    const { reach, dispersion, page } = tuning(style, shape, options);
    const shine = options.paintsLight ? 0 : options.shine === undefined ? page : Math.sign(page) * options.shine;
    // Cap total encoded map pixels so large cards compute in <3ms while pills stay crisp at 2x
    const baseDensity = Math.min(window.devicePixelRatio || 1, 2);
    const maxPixels = 90000;
    const area = Math.max(1, width * height);
    const density = area * baseDensity * baseDensity > maxPixels
      ? Math.max(0.25, Math.sqrt(maxPixels / area))
      : baseDensity;
    const theme = page < 0 && !options.paintsLight ? LIGHT_LIGHT : DARK_LIGHT;
    const light = options.edgeWidth === undefined ? theme : { ...theme, edgeWidth: options.edgeWidth };
    const key = [width, height, radius, density.toFixed(3), JSON.stringify(light), JSON.stringify(options)].join("|");
    const maps = encodeMap(key, () => lensMap(shape, options, light, density));
    const blur = options.blur ?? 0;
    const ink = options.ink ? (page < 0 ? "light" : "dark") : undefined;
    return maps ? { maps, key: `${key}|${shine}|${ink}`, shine, ink, blur, reach, dispersion, width, height } : null;
  }

  const surfaces = new Map();
  let madeCount = 0;

  const MASKING = ["image", "position", "size", "repeat", "composite"];

  function maskElement(element, layers) {
    for (const part of MASKING) {
      element.style.removeProperty(`-webkit-mask-${part}`);
      element.style.removeProperty(`mask-${part}`);
    }
    if (!layers) return;
    const values = { ...layers, repeat: "no-repeat", composite: "exclude" };
    for (const part of MASKING) {
      element.style.setProperty(`-webkit-mask-${part}`, part === "composite" ? "xor" : values[part]);
      element.style.setProperty(`mask-${part}`, values[part]);
    }
  }

  function renderSurface(surface) {
    const { content } = surface;
    const across = content.offsetWidth;
    const down = content.offsetHeight;
    const from = content.getBoundingClientRect();
    const shown = [];
    if (across && down) {
      const unit = from.width / across || 1;
      for (const member of surface.members) {
        const at = member.glass.getBoundingClientRect();
        if (!member.fit || !at.width || !at.height) continue;
        const width = at.width / unit;
        const height = at.height / unit;
        const reach =
          member.fit.reach * (Math.min(width, height) / Math.min(member.fit.width, member.fit.height)) * member.amount;
        const { dispersion } = member.fit;
        const blur = member.fit.blur * member.amount;
        member.placed = { x: (at.left - from.left) / unit, y: (at.top - from.top) / unit, width, height, reach, dispersion, blur };
        shown.push(member);
      }
    }
    if (!shown.length) {
      surface.placed = "";
      content.style.removeProperty("filter");
      if (surface.standIn) content.style.removeProperty("visibility");
      surface.standIn = false;
      return;
    }

    const box = boxUnits();
    const standIn = shown.some((member) => member.replaces);
    surface.standIn = standIn;
    const structure = shown.map((member) => member.fit.key).join("\n") + (standIn ? "\nstand-in" : "");
    if (structure !== surface.built || !surface.graph) {
      surface.graph?.filter.remove();
      surface.graph = buildFilterGraph(
        shown.map((member) => member.fit),
        box,
        standIn
      );
      container().append(surface.graph.filter);
      surface.built = structure;
      surface.placed = "";
    }
    const placed = shown.map((member) => member.placed);
    const next = [
      across,
      down,
      ...placed.flatMap(({ x, y, width, height, reach, dispersion, blur }) => [x, y, width, height, reach, dispersion, blur]),
    ]
      .map((value) => value.toFixed(2))
      .join(" ");
    if (next === surface.placed) return;
    surface.placed = next;
    placeFilter(surface.graph, placed, across, down, box);
    surface.graph.filter.id = `${surface.name}-${++surface.version}`;
    content.style.filter = `url("#${surface.graph.filter.id}")`;

    for (const member of shown) {
      if (!member.replaces) continue;
      content.style.visibility = "visible";
      const { x, y, width, height } = member.placed;
      const behind = member.replaces.getBoundingClientRect();
      const unit = from.width / across || 1;
      maskElement(member.replaces, {
        image: `url("${member.fit.maps.shape}"), linear-gradient(#000, #000)`,
        position: `${x + (from.left - behind.left) / unit}px ${y + (from.top - behind.top) / unit}px, 0 0`,
        size: `${width}px ${height}px, 100% 100%`,
      });
    }
  }

  function createLens(glass, content, options, replaces) {
    let surface = surfaces.get(content);
    if (!surface) {
      surface = {
        content,
        lenses: 0,
        members: [],
        name: `glisse-lens-${madeCount++}`,
        standIn: false,
        built: "",
        placed: "",
        version: 0,
      };
      surfaces.set(content, surface);
    }
    const shared = surface;
    shared.lenses++;
    const member = { glass, options, replaces, amount: 1 };
    let active = false;

    const prepare = () => {
      member.fit = fitLens(glass, options) || undefined;
    };

    const lens = {
      setActive(next) {
        if (next === active) return;
        active = next;
        if (active) {
          shared.members.push(member);
          prepare();
        } else {
          const idx = shared.members.indexOf(member);
          if (idx >= 0) shared.members.splice(idx, 1);
          if (replaces) maskElement(replaces);
        }
        renderSurface(shared);
      },
      update(amount) {
        if (amount !== undefined) member.amount = clamp(amount, 0, 1);
        if (active) renderSurface(shared);
      },
      refit() {
        if (!active) return;
        prepare();
        renderSurface(shared);
      },
      destroy() {
        lens.setActive(false);
        if (--shared.lenses > 0) return;
        shared.graph?.filter.remove();
        surfaces.delete(content);
      },
    };
    return lens;
  }

  function createBackdropLens(glass, options) {
    const name = `glisse-bend-${madeCount++}`;
    let fitted = null;
    let built = null;
    let key = "";
    let amount = 0;
    let version = 0;
    const draw = () => {
      if (!fitted || !built) return;
      const { width, height, dispersion, blur } = fitted;
      const reach = fitted.reach * amount;
      placeFilter(built, [{ x: 0, y: 0, width, height, reach, dispersion, blur: blur * amount }], width, height, false);
      built.filter.id = `${name}-${++version}`;
      glass.style.setProperty("--lg-filter", `url("#${built.filter.id}")`);
    };
    return {
      update(next) {
        next = Math.round(clamp(next, 0, 1) * 20) / 20;
        if (next === amount) return;
        amount = next;
        draw();
      },
      refit() {
        fitted = fitLens(glass, options);
        if (!fitted) return;
        if (fitted.key !== key) {
          built?.filter.remove();
          built = buildFilterGraph([{ maps: fitted.maps, shine: 0, blur: fitted.blur }], false, false);
          container().append(built.filter);
          key = fitted.key;
        }
        draw();
      },
      destroy() {
        built?.filter.remove();
        built = null;
        glass.style.removeProperty("--lg-filter");
      },
    };
  }

  const backdropCache = new Map();

  function fitBackdropLens(glass, options) {
    const fitted = fitLens(glass, options);
    if (!fitted) return;
    const { maps, key, shine, reach, dispersion, width, height } = fitted;
    const id = `${key}|${reach}|${dispersion}`;
    let name = backdropCache.get(id);
    if (!name) {
      const built = buildFilterGraph([{ maps, shine }], false, false);
      placeFilter(built, [{ x: 0, y: 0, width, height, reach, dispersion, blur: 0 }], width, height, false);
      name = `glisse-backdrop-${backdropCache.size}`;
      built.filter.id = name;
      container().append(built.filter);
      backdropCache.set(id, name);
    }
    glass.style.setProperty("--lg-filter", `url("#${name}") saturate(1.5)`);
  }

  /* ------------------------------------------------------------------------
     refraction.ts — Rim light map, theme observer, and selection lens
     ------------------------------------------------------------------------ */
  const GLASS = {
    strength: 2,
    strengthProperty: "--lg-glass-bend",
    dispersion: 0.6,
    dispersionProperty: "--lg-glass-dispersion",
    depth: 0.3,
    maxDepth: 36,
    dome: 0,
    splay: 1,
    relative: true,
    bezel: true,
    paintsLight: true,
  };

  const RIM_WIDTH = 1.22;
  const EDGE_WIDTH = 0.5;

  function rimMap({ width, height, radius }, shine, density, edge = [0, 0, 0, 0]) {
    const columns = Math.max(1, Math.round(width * density));
    const rows = Math.max(1, Math.round(height * density));
    const data = new Uint8ClampedArray(columns * rows * 4);
    const halfWidth = width / 2;
    const halfHeight = height / 2;
    const corner = clamp(radius, 0, Math.min(halfWidth, halfHeight));
    const half = 0.5 / density;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = ((column + 0.5) / columns) * width - halfWidth;
        const y = ((row + 0.5) / rows) * height - halfHeight;
        const depth = -distance(x, y, halfWidth, halfHeight, corner);
        if (depth < -half || depth > 2 * RIM_WIDTH) continue;
        const qx = Math.abs(x) - halfWidth + corner;
        const qy = Math.abs(y) - halfHeight + corner;
        let nx = 0;
        let ny = 0;
        if (qx > 0 && qy > 0) {
          const length = Math.hypot(qx, qy);
          nx = (Math.sign(x) * qx) / length;
          ny = (Math.sign(y) * qy) / length;
        } else if (qx > qy) {
          nx = Math.sign(x);
        } else {
          ny = Math.sign(y);
        }
        const facing = Math.abs(nx + ny);
        const along = Math.max(0, depth) / (RIM_WIDTH * Math.sqrt(Math.max(1, facing)));
        const cover = clamp((depth + half) * density, 0, 1);
        const lined = clamp((Math.min(EDGE_WIDTH, depth + half) - Math.max(0, depth - half)) * density, 0, 1);
        const light = along < 1 ? shine * Math.min(1, facing) ** 1.5 * (1 - along ** 1.5) * cover : 0;
        const line = edge[3] * lined * (1 - light);
        const alpha = light + line;
        if (alpha <= 0) continue;
        const i = (row * columns + column) * 4;
        for (let channel = 0; channel < 3; channel++) {
          data[i + channel] = Math.round((255 * light + edge[channel] * line) / alpha);
        }
        data[i + 3] = Math.round(255 * alpha);
      }
    }
    return { columns, rows, data };
  }

  let paletteCtx;
  const rimCache = new Map();

  function parseColour(context, colour) {
    context.fillStyle = "#0000";
    context.fillStyle = colour;
    const value = String(context.fillStyle);
    if (value.startsWith("#")) {
      const [r, g, b] = [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16));
      return [r, g, b, 1];
    }
    const [r = 0, g = 0, b = 0, a = 1] = (value.match(/[\d.]+/g) ?? []).map(Number);
    return [r, g, b, a];
  }

  function paintRim(element) {
    const style = getComputedStyle(element);
    const shape = shapeOf(element, style);
    paletteCtx ??= document.createElement("canvas").getContext("2d");
    if (!shape || !paletteCtx) return;
    const tuned = parseFloat(style.getPropertyValue("--lg-rim-shine"));
    const shine = Number.isFinite(tuned) ? clamp(tuned, 0, 1) : 0.13;
    const edge = parseColour(paletteCtx, style.getPropertyValue("--lg-edge").trim() || "transparent");
    const density = Math.min(window.devicePixelRatio || 1, 3);
    const key = [shape.width, shape.height, shape.radius, shine, edge, density].join("|");
    let url = rimCache.get(key);
    if (!url) {
      const { columns, rows, data } = rimMap(shape, shine, density, edge);
      const canvas = document.createElement("canvas");
      canvas.width = columns;
      canvas.height = rows;
      const context = canvas.getContext("2d");
      if (!context) return;
      const image = context.createImageData(columns, rows);
      image.data.set(data);
      context.putImageData(image, 0, 0);
      url = `url("${canvas.toDataURL()}")`;
      rimCache.set(key, url);
    }
    element.style.setProperty("--lg-rim", url);
    element.setAttribute("data-rim", "");
  }

  const themeRepaints = new Set();
  let unwatchTheme;

  function onThemeChange(repaint) {
    themeRepaints.add(repaint);
    if (!unwatchTheme) {
      const run = () => themeRepaints.forEach((each) => each());
      const observer = new MutationObserver(run);
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme"],
        subtree: true,
      });
      const scheme = window.matchMedia("(prefers-color-scheme: dark)");
      scheme.addEventListener?.("change", run);
      unwatchTheme = () => {
        observer.disconnect();
        scheme.removeEventListener?.("change", run);
      };
    }
    return () => {
      themeRepaints.delete(repaint);
      if (themeRepaints.size) return;
      unwatchTheme?.();
      unwatchTheme = undefined;
    };
  }

  function whenIdle(callback) {
    if ("requestIdleCallback" in window) {
      const handle = requestIdleCallback(callback, { timeout: 500 });
      return () => cancelIdleCallback(handle);
    }
    const handle = setTimeout(callback, 50);
    return () => clearTimeout(handle);
  }

  function refitting(element, fit, properties) {
    let cancel;
    let fitted = false;
    const observer = new ResizeObserver(() => {
      cancel?.();
      cancel = whenIdle(() => {
        fitted = true;
        fit();
      });
    });
    observer.observe(element);
    return {
      refit() {
        if (fitted) fit();
      },
      stop() {
        cancel?.();
        observer.disconnect();
        for (const name of properties) element.style.removeProperty(name);
      },
    };
  }

  const refractsBackdrop = () => /Chrom(?:e|ium)\//.test(navigator.userAgent);

  const selectionCache = new Map();

  function profile(bezelWidth, thickness) {
    const samples = new Float32Array(128);
    let maximum = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = Math.max(0.001, i / (samples.length - 1));
      const surface = (1 - (1 - t) ** 4) ** 0.25;
      const incident = Math.atan((1 - t) ** 3 / surface ** 3);
      const refracted = Math.asin(Math.sin(incident) / 1.5);
      samples[i] = Math.tan(incident - refracted) * (thickness + surface * bezelWidth);
      maximum = Math.max(maximum, samples[i]);
    }
    return { samples, maximum };
  }

  function selectionMaps(width, height, radius) {
    const density = Math.min(window.devicePixelRatio || 1, 2);
    const bezelWidth = clamp(Math.min(width, height) * 0.12, 4, 10);
    const thickness = clamp(Math.min(width, height) * 0.2, 8, 24);
    const { samples, maximum } = profile(bezelWidth, thickness);

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * density);
    canvas.height = Math.ceil(height * density);
    const context = canvas.getContext("2d");
    const field = context.createImageData(canvas.width, canvas.height);
    const shine = context.createImageData(canvas.width, canvas.height);
    const bright = context.createImageData(canvas.width, canvas.height);

    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const px = ((x + 0.5) * width) / canvas.width - width / 2;
        const py = ((y + 0.5) * height) / canvas.height - height / 2;
        const qx = Math.abs(px) - (width / 2 - radius);
        const qy = Math.abs(py) - (height / 2 - radius);
        const ox = Math.max(qx, 0);
        const oy = Math.max(qy, 0);
        const length = Math.hypot(ox, oy);
        const dist = radius - (length + Math.min(Math.max(qx, qy), 0));
        const nx = length > 0 ? (ox / length) * Math.sign(px) : qx > qy ? Math.sign(px) : 0;
        const ny = length > 0 ? (oy / length) * Math.sign(py) : qx > qy ? 0 : Math.sign(py);

        let shift = 0;
        if (dist >= 0 && dist < bezelWidth) {
          const sample = (dist / bezelWidth) * (samples.length - 1);
          const lower = Math.floor(sample);
          const a = samples[lower];
          const b = samples[Math.min(lower + 1, samples.length - 1)];
          shift = a + (b - a) * (sample - lower);
        }

        const i = (y * canvas.width + x) * 4;
        field.data[i] = Math.round(127.5 + ((nx * shift) / maximum) * 127.5);
        field.data[i + 1] = Math.round(127.5 + ((ny * shift) / maximum) * 127.5);
        field.data[i + 2] = 128;
        field.data[i + 3] = 255;

        const light = -(nx + ny) * Math.SQRT1_2;
        const glint = Math.max(light, 0) ** 3;
        const reflected = Math.max(-light, 0) ** 3;
        shine.data[i] = shine.data[i + 1] = shine.data[i + 2] = 255;

        let alpha = 0;
        if (dist >= 0) {
          const bands = [0.18, 0.42, 0.66].map((centre) => Math.exp(-(((dist - centre) / 0.22) ** 2)));
          const peak = Math.max(...bands);
          alpha = peak * (0.06 + 0.8 * glint + 0.35 * reflected) * 0.85;
          for (let channel = 0; channel < 3; channel++) {
            shine.data[i + channel] = Math.round(255 * (0.65 + 0.35 * (peak ? bands[channel] / peak : 0)));
          }
          const wide = [0.4, 0.5, 0.6].map((centre) => Math.exp(-(((dist - centre) / 0.4) ** 2)));
          const top = Math.max(...wide);
          for (let channel = 0; channel < 3; channel++) {
            bright.data[i + channel] = Math.round(255 * (0.85 + 0.15 * (top ? wide[channel] / top : 0)));
          }
          bright.data[i + 3] = Math.round(clamp(top * (0.55 + 0.3 * glint + 0.15 * reflected), 0, 1) * 255);
        }
        shine.data[i + 3] = Math.round(clamp(alpha, 0, 1) * 255);
      }
    }

    context.putImageData(field, 0, 0);
    const displacement = canvas.toDataURL();
    context.putImageData(shine, 0, 0);
    const highlight = canvas.toDataURL();
    context.putImageData(bright, 0, 0);
    const brightHighlight = canvas.toDataURL();
    return { displacement, highlight, brightHighlight, scale: maximum * 2 };
  }

  function selectionLens(width, height, radius) {
    const key = [width, height, radius].join("-");
    const cached = selectionCache.get(key);
    if (cached) return cached;

    const { displacement, highlight, brightHighlight, scale } = selectionMaps(width, height, radius);
    const id = `glisse-selection-${selectionCache.size}`;
    const box = { x: 0, y: 0, width, height };
    const filter = svg("filter", {
      id,
      ...box,
      filterUnits: "userSpaceOnUse",
      primitiveUnits: "userSpaceOnUse",
      "color-interpolation-filters": "sRGB",
    });
    filter.append(svg("feImage", { href: displacement, ...box, preserveAspectRatio: "none", result: "field" }));
    const channels = [
      ["r", 1.035, "1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"],
      ["g", 1, "0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0"],
      ["b", 0.965, "0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0"],
    ];
    for (const [name, factor, values] of channels) {
      filter.append(
        svg("feDisplacementMap", {
          in: "SourceGraphic",
          in2: "field",
          scale: scale * factor,
          xChannelSelector: "R",
          yChannelSelector: "G",
          result: `${name}-ray`,
        }),
        svg("feColorMatrix", { in: `${name}-ray`, type: "matrix", values, result: name })
      );
    }
    filter.append(
      svg("feComposite", { in: "r", in2: "g", operator: "arithmetic", k2: 1, k3: 1, result: "rg" }),
      svg("feComposite", { in: "rg", in2: "b", operator: "arithmetic", k2: 1, k3: 1 })
    );
    container().append(filter);

    const result = { filter: `url("#${id}")`, rim: `url("${highlight}")`, brightRim: `url("${brightHighlight}")` };
    selectionCache.set(key, result);
    return result;
  }

  function fitSelection(element, filtered) {
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    if (!width || !height) return;
    const corner = getComputedStyle(element).borderTopLeftRadius;
    const radius = Math.min(
      width / 2,
      height / 2,
      corner.endsWith("%") ? (Math.min(width, height) * parseFloat(corner)) / 100 : parseFloat(corner)
    );
    const { filter, rim, brightRim } = selectionLens(width, height, radius);
    if (filtered) element.style.setProperty("--lg-filter", filter);
    element.style.setProperty("--lg-rim", rim);
    element.style.setProperty("--lg-rim-bright", brightRim);
  }

  window.GlisseCore = {
    GLASS,
    HOLD,
    held,
    clamp,
    createSpring,
    prefersReducedMotion,
    createLens,
    createBackdropLens,
    fitBackdropLens,
    paintRim,
    onThemeChange,
    refitting,
    refractsBackdrop,
    fitSelection,
  };
})();
