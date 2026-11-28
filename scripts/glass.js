/* ==========================================================================
   Glisse Component Controllers (Vanilla JS)
   Mirrors 0kzh/glisse: glass.tsx, button.tsx, segments.tsx, switch.tsx, slider.tsx
   ========================================================================== */

(() => {
  const {
    GLASS,
    held,
    clamp,
    createSpring,
    createLens,
    createBackdropLens,
    fitBackdropLens,
    paintRim,
    onThemeChange,
    refitting,
    refractsBackdrop,
    fitSelection,
  } = window.GlisseCore;

  /* ------------------------------------------------------------------------
     Refraction attachment (glass.tsx / refraction.ts)
     ------------------------------------------------------------------------ */
  const mountedRefraction = new WeakSet();

  function attachRefraction(element, { selection = false, bendsBackdrop = false } = {}) {
    if (!element || mountedRefraction.has(element)) return;
    mountedRefraction.add(element);

    const canRefract = refractsBackdrop() && !element.closest("dialog");

    if (selection) {
      const properties = canRefract && bendsBackdrop ? ["--lg-rim", "--lg-rim-bright", "--lg-filter"] : ["--lg-rim", "--lg-rim-bright"];
      refitting(element, () => fitSelection(element, canRefract && bendsBackdrop), properties);
      return;
    }

    const applyGlassSurface = () => {
      paintRim(element);
      if (canRefract) fitBackdropLens(element, GLASS);
    };

    const properties = canRefract ? ["--lg-rim", "--lg-filter"] : ["--lg-rim"];
    const fitting = refitting(element, applyGlassSurface, properties);
    onThemeChange(() => {
      applyGlassSurface();
      fitting.refit();
    });
  }

  /* ------------------------------------------------------------------------
     Spring Press Physics (press.ts)
     ------------------------------------------------------------------------ */
  const POINTER_FEEL = { grow: 6, press: [417.6, 29.2], release: [230, 23.7] };
  const TOUCH_FEEL = { grow: 15, press: [515, 27.3], release: [250, 11.8] };
  const mountedPress = new WeakSet();

  function attachPress(el) {
    if (!el || mountedPress.has(el)) return;
    mountedPress.add(el);

    const value = [1, 1, 0, 0];
    const paint = () => {
      el.style.scale = `${value[0]} ${value[1]}`;
      el.style.translate = `${value[2]}px ${value[3]}px`;
    };
    const springs = value.map((initial, i) =>
      createSpring(initial, POINTER_FEEL.release[0], POINTER_FEEL.release[1], (next) => {
        value[i] = next;
        paint();
      })
    );

    let pointer = null;

    const target = (next, [stiffness, damping]) => {
      springs.forEach((spring, i) => {
        spring.tune(stiffness, damping);
        spring.set(next[i] ?? 0);
      });
    };

    const track = (event) => {
      if (!pointer) return;
      const { box, feel } = pointer;
      el.style.setProperty("--lg-x", `${((event.clientX - box.left) / Math.max(1, box.width)) * 100}%`);
      el.style.setProperty("--lg-y", `${((event.clientY - box.top) / Math.max(1, box.height)) * 100}%`);

      const { width, height } = box;
      const base = 1 + feel.grow / Math.max(1, width, height);
      const aspect = Math.max(0.25, width / Math.max(1, height));
      const dx = (event.clientX - pointer.x) / aspect;
      const dy = event.clientY - pointer.y;
      const length = Math.hypot(dx, dy);
      if (!length) return target([base, base, 0, 0], feel.press);

      const nx = dx / length;
      const ny = dy / length;
      const rubber = 1 - 1 / (1 + length / Math.max(1, height) / (5 * aspect));
      const stretch = 1 + (6 / Math.max(1, height)) * rubber * Math.abs(Math.abs(nx) - Math.abs(ny));
      const horizontal = Math.abs(nx) > Math.abs(ny);
      target(
        [
          base * (horizontal ? stretch : 1 / stretch),
          base * (horizontal ? 1 / stretch : stretch),
          nx * 8 * rubber,
          ny * 8 * rubber,
        ],
        feel.press
      );
    };

    const move = (event) => {
      if (event.pointerId === pointer?.id) track(event);
    };

    const end = (event) => {
      if (event && event.pointerId !== pointer?.id) return;
      const feel = pointer?.feel ?? POINTER_FEEL;
      pointer = null;
      delete el.dataset.pressed;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      target([1, 1, 0, 0], feel.release);
    };

    el.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0 || pointer || el.matches(":disabled")) return;
      pointer = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        box: el.getBoundingClientRect(),
        feel: event.pointerType === "mouse" ? POINTER_FEEL : TOUCH_FEEL,
      };
      el.dataset.pressed = "";
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", end);
      window.addEventListener("pointercancel", end);
      track(event);
    });

    window.addEventListener("blur", () => end());
  }

  /* ------------------------------------------------------------------------
     Segmented Control & Tab Bar (segments.tsx)
     ------------------------------------------------------------------------ */
  const SEGMENT_LENS = {
    strength: 0.3,
    strengthProperty: "--lg-segment-bend",
    dispersion: 0.1,
    depth: 2.5,
    dome: 0,
    splay: 1,
  };
  const REST_SPRINGS = [1024, 58.9, 676, 47.8];
  const DRAG_SPRINGS = [2500, 94, 576, 44.2];
  const UNDER_THRESHOLD = 0.5;
  const NAV_KEYS = ["ArrowLeft", "ArrowRight", "Home", "End"];
  const segmentedControllers = new WeakMap();

  function buildSegmentedCopy(labelText) {
    const copy = document.createElement("span");
    copy.className = "lg-tab-copy";
    const text = document.createElement("span");
    text.className = "lg-tab-text";
    text.textContent = labelText;
    copy.appendChild(text);
    return copy;
  }

  function mountSegmented(bar) {
    if (!bar || segmentedControllers.has(bar)) return;

    const tabs = [...bar.querySelectorAll(".lg-tab")];
    if (tabs.length === 0) return;

    // Remove legacy static thumb if present in HTML
    bar.querySelectorAll(":scope > .lg-segmented-thumb").forEach((el) => el.remove());

    const glass = document.createElement("span");
    glass.className = "lg-glass lg-tab-bar-glass";
    glass.setAttribute("aria-hidden", "true");

    const thumb = document.createElement("span");
    thumb.className = "lg-segmented-thumb";
    thumb.setAttribute("aria-hidden", "true");

    const labels = document.createElement("span");
    labels.className = "lg-tab-labels";
    labels.setAttribute("role", "none");

    const lensed = document.createElement("span");
    lensed.className = "lg-tab-labels lg-tab-lensed";
    lensed.setAttribute("aria-hidden", "true");

    const tint = document.createElement("span");
    tint.className = "lg-tab-tint";
    tint.setAttribute("aria-hidden", "true");

    const row = document.createElement("span");
    row.className = "lg-tab-row";
    tint.appendChild(row);

    const lens = document.createElement("span");
    lens.className = "lg-glass lg-tab-lens";
    lens.setAttribute("aria-hidden", "true");

    const lensedCopies = [];
    let maxTextWidth = 0;

    tabs.forEach((tab) => {
      const labelText = tab.textContent.trim();
      tab.textContent = "";
      const face = document.createElement("span");
      face.className = "lg-tab-face";
      const text = document.createElement("span");
      text.className = "lg-tab-text";
      text.textContent = labelText;
      face.appendChild(text);
      tab.appendChild(face);
      labels.appendChild(tab);

      const copyA = buildSegmentedCopy(labelText);
      lensedCopies.push(copyA);
      lensed.appendChild(copyA);
      row.appendChild(buildSegmentedCopy(labelText));
    });

    bar.replaceChildren(glass, thumb, labels, lensed, tint, lens);

    attachRefraction(glass);
    attachRefraction(lens, { selection: true, bendsBackdrop: true });

    // Measure natural label width once mounted so tabs never clip Indonesian labels
    const computeTabWidth = () => {
      maxTextWidth = 0;
      tabs.forEach((tab) => {
        const span = tab.querySelector(".lg-tab-text");
        if (span) {
          const prevW = tab.style.width;
          tab.style.width = "auto";
          maxTextWidth = Math.max(maxTextWidth, Math.ceil(span.getBoundingClientRect().width));
          tab.style.width = prevW;
        }
      });
      if (maxTextWidth > 0) {
        bar.style.setProperty("--lg-tab-width", `${Math.max(74, maxTextWidth + 24)}px`);
      }
    };
    computeTabWidth();

    let slot = 0;
    let width = 0;
    let height = 0;
    let inset = 0;
    let padding = 0;
    let growX = 24;
    let growY = 16;
    let active = -1;
    let shown = false;
    let settleFrame = 0;
    let gesture = null;
    const state = { x: 0, lift: 0 };

    const refraction = createLens(lens, lensed, SEGMENT_LENS, labels);
    let lensing = false;

    const mark = () => {
      bar.toggleAttribute("data-away", active < 0 || Math.abs(state.x - active * slot) > 0.5);
    };

    const measure = () => {
      const style = getComputedStyle(bar);
      padding = parseFloat(style.paddingLeft) || 0;
      slot = (bar.clientWidth - padding - (parseFloat(style.paddingRight) || 0)) / tabs.length;
      inset = parseFloat(style.getPropertyValue("--lg-thumb-inset")) || 0;
      width = Math.max(1, slot - 2 * inset);
      height = Math.max(1, lens.offsetHeight);
      growX = parseFloat(style.getPropertyValue("--lg-lens-grow-x")) || 0;
      growY = parseFloat(style.getPropertyValue("--lg-lens-grow-y")) || 0;
    };

    const paint = () => {
      const { x, lift } = state;
      const sx = 1 + (growX / width) * lift;
      const sy = 1 + (growY / height) * lift;
      const transform = `translateX(${x}px) scale(${sx}, ${sy})`;
      lens.style.transform = tint.style.transform = transform;
      thumb.style.transform = transform;
      lens.style.setProperty("--lg-lift", String(clamp(lift, 0, 1)));
      lens.style.setProperty("--lg-lift-y", String(sy));
      row.style.transform = `scale(${1 / sx}, ${1 / sy}) translate(${-x + (sx - 1) * (inset + width / 2)}px, ${(sy - 1) * (inset + height / 2)}px)`;
      if (!gesture && lift < 0.01) delete bar.dataset.refracting;
      mark();
      if ((lift > 0.01) !== lensing) {
        lensing = lift > 0.01;
        bar.toggleAttribute("data-lensing", lensing);
        refraction.setActive(lensing);
      }
      const amount = clamp(lift, 0, 1);
      const under = clamp((lift - UNDER_THRESHOLD) / (1 - UNDER_THRESHOLD), 0, 1);
      lens.style.setProperty("--lg-rest", String(clamp(1 - lift / UNDER_THRESHOLD, 0, 1)));
      lens.style.setProperty("--lg-under", String(under));
      bar.toggleAttribute("data-under", lift > UNDER_THRESHOLD);
      refraction.update(amount);
    };

    const xSpring = createSpring(0, REST_SPRINGS[0], REST_SPRINGS[1], (value) => {
      state.x = value;
      paint();
    });
    const liftSpring = createSpring(0, REST_SPRINGS[2], REST_SPRINGS[3], (value) => {
      state.lift = value;
      paint();
    });

    const move = (target, lifted, instant = false) => {
      const [slideStiff, slideDamp, liftStiff, liftDamp] = gesture ? DRAG_SPRINGS : REST_SPRINGS;
      xSpring.tune(slideStiff, slideDamp);
      liftSpring.tune(liftStiff, liftDamp);
      xSpring.set(target, instant);
      liftSpring.set(lifted ? 1 : 0, instant);
    };

    const settle = (instant = false) => {
      mark();
      if (gesture) return;
      const show = active >= 0;
      if (show) delete bar.dataset.hidden;
      else bar.dataset.hidden = "";
      if (show) move(active * slot, false, instant || !shown);
      shown = show;
    };

    const position = (event) =>
      clamp(gesture.anchor + event.clientX - gesture.x, 0, slot * (tabs.length - 1));

    const light = (event, box) => {
      glass.style.setProperty("--lg-x", `${clamp(((event.clientX - box.left) / Math.max(1, box.width)) * 100, 0, 100)}%`);
      lens.style.setProperty(
        "--lg-x",
        `${clamp(((event.clientX - box.left - padding - inset - state.x) / width) * 100, 0, 100)}%`
      );
    };

    const release = () => {
      const old = gesture;
      gesture = null;
      delete bar.dataset.lifted;
      delete lens.dataset.pressed;
      if (old && bar.hasPointerCapture(old.id)) bar.releasePointerCapture(old.id);
      return old;
    };

    let suppressClick = false;

    bar.addEventListener("pointerdown", (event) => {
      const tab = event.target instanceof Element ? event.target.closest(".lg-tab") : null;
      if (!event.isPrimary || event.button !== 0 || gesture || !tab) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      measure();
      bar.toggleAttribute("data-light", parseFloat(getComputedStyle(lens).getPropertyValue("--lg-lens-shine")) < 0);
      const box = bar.getBoundingClientRect();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        anchor: tabs.indexOf(tab) * slot,
        moved: false,
        box,
        at: performance.now(),
      };
      suppressClick = false;
      bar.dataset.lifted = "";
      bar.dataset.refracting = "";
      delete bar.dataset.hidden;
      lens.dataset.pressed = "";
      light(event, box);
      move(gesture.anchor, true, !shown);
      shown = true;
    });

    window.addEventListener("pointermove", (event) => {
      if (event.pointerId !== gesture?.id) return;
      if (!gesture.moved && Math.abs(event.clientX - gesture.x) > 6) {
        gesture.moved = true;
        bar.setPointerCapture(event.pointerId);
      }
      if (gesture.moved) move(position(event), true);
      light(event, gesture.box);
    });

    const onPointerEnd = (event) => {
      if (event.pointerId !== gesture?.id) return;
      if (event.type === "lostpointercapture" && event.target !== bar) return;
      const index = Math.round(position(event) / Math.max(1, slot));
      const { moved, box } = release();
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      if (event.type === "pointerup" && (moved || near)) {
        suppressClick = true;
        settleFrame = requestAnimationFrame(() => {
          settleFrame = 0;
          settle();
        });
        tabs[index]?.click();
      } else {
        suppressClick = moved;
        settle();
      }
    };

    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    bar.addEventListener("lostpointercapture", onPointerEnd);

    bar.addEventListener(
      "touchmove",
      (event) => {
        if (gesture && event.cancelable && held(gesture.at, gesture.moved)) event.preventDefault();
      },
      { passive: false }
    );

    bar.addEventListener(
      "click",
      (event) => {
        if (event.isTrusted && suppressClick && event.detail !== 0) {
          suppressClick = false;
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true
    );

    bar.addEventListener("keydown", (event) => {
      const tab = event.target instanceof Element ? event.target.closest(".lg-tab") : null;
      if (!tab || !NAV_KEYS.includes(event.key)) return;
      event.preventDefault();
      const current = tabs.indexOf(tab);
      const index =
        event.key === "Home"
          ? 0
          : event.key === "End"
            ? tabs.length - 1
            : (current + (event.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length;
      tabs[index]?.focus();
      tabs[index]?.click();
    });

    const syncFromAttributes = () => {
      let selectedIdx = tabs.findIndex(
        (t) => t.getAttribute("aria-checked") === "true" || t.getAttribute("aria-selected") === "true"
      );
      if (selectedIdx < 0) selectedIdx = 0;
      tabs.forEach((t, i) => {
        t.toggleAttribute("data-selected", i === selectedIdx);
        t.tabIndex = i === selectedIdx ? 0 : -1;
        lensedCopies[i]?.toggleAttribute("data-selected", i === selectedIdx);
      });
      bar.style.setProperty("--lg-index", String(selectedIdx));
      bar.style.setProperty("--lg-tabs", String(tabs.length));
      cancelAnimationFrame(settleFrame);
      settleFrame = 0;
      active = selectedIdx;
      settle();
    };

    const observer = new ResizeObserver(() => {
      computeTabWidth();
      measure();
      if (!gesture) settle(true);
    });
    observer.observe(bar);

    const attrObserver = new MutationObserver(syncFromAttributes);
    tabs.forEach((t) => attrObserver.observe(t, { attributes: true, attributeFilter: ["aria-checked", "aria-selected"] }));

    measure();
    bar.dataset.ready = "";
    syncFromAttributes();

    segmentedControllers.set(bar, { syncFromAttributes });
  }

  function updateSegmentedThumb(container) {
    if (!container) return;
    if (!segmentedControllers.has(container)) {
      mountSegmented(container);
      return;
    }
    segmentedControllers.get(container)?.syncFromAttributes();
  }

  /* ------------------------------------------------------------------------
     Switch (switch.tsx) — 3-Spring + Magnifying Optical Lens Thumb
     ------------------------------------------------------------------------ */
  const SWITCH_TRAVEL = 57.9 * 0.375;
  const SWITCH_LENS = {
    strength: 0.45,
    strengthProperty: "--lg-switch-bend",
    dispersion: 1,
    depth: 2,
    dome: 6,
    splay: 0.4,
  };
  const mountedSwitches = new WeakSet();

  function mountSwitch(el) {
    if (!el || mountedSwitches.has(el)) return;
    mountedSwitches.add(el);

    el.innerHTML = `
      <span class="lg-switch-bed" aria-hidden="true">
        <span class="lg-switch-track"><span class="lg-switch-fill"></span></span>
      </span>
      <span class="lg-switch-bed lg-switch-inset" aria-hidden="true">
        <span class="lg-switch-track"><span class="lg-switch-fill"></span></span>
      </span>
      <span class="lg-switch-thumb" aria-hidden="true"><span class="lg-thumb-face"></span></span>
    `;

    const bed = el.querySelector(".lg-switch-bed:not(.lg-switch-inset)");
    const insetBed = el.querySelector(".lg-switch-inset");
    const fills = [...el.querySelectorAll(".lg-switch-fill")];
    const thumb = el.querySelector(".lg-switch-thumb");
    const face = el.querySelector(".lg-thumb-face");

    const lens = createLens(thumb, insetBed, SWITCH_LENS, bed);
    let x = 0;
    let scale = 0.65;
    const paint = () => {
      thumb.style.transform = `translate(${x}px, -50%) scale(${scale})`;
      lens.update();
    };

    const isChecked = () => el.getAttribute("aria-checked") === "true";
    const initial = isChecked() ? 1 : 0;

    const position = createSpring(initial, 1000, 80, (value) => {
      x = value * SWITCH_TRAVEL;
      paint();
    });
    const color = createSpring(initial, 1000, 80, (value) => {
      for (const fill of fills) fill.style.opacity = String(clamp(value, 0, 1));
    });
    const lift = createSpring(0, 2000, 80, (value) => {
      scale = 0.65 + 0.25 * value;
      face.style.opacity = String(1 - 0.85 * clamp(value, 0, 1));
      el.style.setProperty("--lg-lift", String(clamp(value, 0, 1)));
      lens.setActive(value > 0.01);
      paint();
    });

    position.paint();
    color.paint();
    lift.paint();

    const syncSprings = () => {
      const targetVal = isChecked() ? 1 : 0;
      position.set(targetVal);
      color.set(targetVal);
    };

    const attrObserver = new MutationObserver(syncSprings);
    attrObserver.observe(el, { attributes: true, attributeFilter: ["aria-checked"] });

    let gesture = null;
    let suppressTrailingClick = false;
    let suppressTimer = 0;

    const armSuppressClick = () => {
      suppressTrailingClick = true;
      clearTimeout(suppressTimer);
      suppressTimer = setTimeout(() => {
        suppressTrailingClick = false;
      }, 300);
    };

    const settle = (next) => {
      const old = gesture;
      gesture = null;
      lift.set(0);
      if (old && el.hasPointerCapture(old.id)) el.releasePointerCapture(old.id);
      if (next === undefined || next === isChecked()) {
        syncSprings();
        return;
      }
      el.click();
      requestAnimationFrame(syncSprings);
    };

    el.addEventListener("pointerdown", (event) => {
      if (!event.isPrimary || event.button !== 0 || el.disabled) return;
      event.preventDefault();
      suppressTrailingClick = false;
      clearTimeout(suppressTimer);
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        from: isChecked() ? 1 : 0,
        moved: false,
        at: performance.now(),
        box: el.getBoundingClientRect(),
      };
      el.setPointerCapture(event.pointerId);
      lift.set(1);
    });

    el.addEventListener("pointermove", (event) => {
      if (event.pointerId !== gesture?.id) return;
      const dx = event.clientX - gesture.x;
      const dy = Math.abs(event.clientY - gesture.y);
      if (!held(gesture.at, gesture.moved) && dy > 10 && dy > Math.abs(dx) + 4) {
        armSuppressClick();
        settle();
        return;
      }
      if (!gesture.moved && Math.abs(dx) < 4) return;
      gesture.moved = true;
      const value = gesture.from + dx / SWITCH_TRAVEL;
      const overshoot = value < 0 ? value : value > 1 ? value - 1 : 0;
      position.set(clamp(value, 0, 1) + overshoot / 22);
      color.set(value > 0.5 ? 1 : 0);
    });

    el.addEventListener("pointerup", (event) => {
      if (event.pointerId !== gesture?.id) return;
      armSuppressClick();
      const { from, x: startX, moved, box } = gesture;
      const value = from + (event.clientX - startX) / SWITCH_TRAVEL;
      const near = event.clientY >= box.top - 24 && event.clientY <= box.bottom + 24;
      settle(moved ? value > 0.5 : near ? !isChecked() : undefined);
    });

    const cancel = () => {
      if (!gesture) return;
      armSuppressClick();
      settle();
    };
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", cancel);
    el.addEventListener(
      "touchmove",
      (event) => {
        if (gesture && event.cancelable && held(gesture.at, gesture.moved)) event.preventDefault();
      },
      { passive: false }
    );

    el.addEventListener(
      "click",
      (event) => {
        if (event.isTrusted && suppressTrailingClick && event.detail !== 0) {
          suppressTrailingClick = false;
          clearTimeout(suppressTimer);
          event.preventDefault();
          event.stopPropagation();
        }
      },
      true
    );
  }

  /* ------------------------------------------------------------------------
     Slider (slider.tsx) — Magnifying Optical Lens Thumb
     ------------------------------------------------------------------------ */
  const SLIDER_LENS = {
    strength: 0.75,
    strengthProperty: "--lg-slider-bend",
    dispersion: 0.65,
    depth: 2,
    dome: 5,
    splay: 0.5,
  };
  const sliderSyncers = new WeakMap();

  function mountSlider(root) {
    if (!root || sliderSyncers.has(root)) return;
    const input = root.querySelector('input[type="range"]');
    if (!input) return;

    const bed = document.createElement("span");
    bed.className = "lg-slider-bed";
    bed.setAttribute("aria-hidden", "true");
    bed.innerHTML = '<span class="lg-slider-track"><span class="lg-slider-fill"></span></span>';

    const magnified = document.createElement("span");
    magnified.className = "lg-slider-bed lg-slider-magnified";
    magnified.setAttribute("aria-hidden", "true");
    magnified.innerHTML = '<span class="lg-slider-track"><span class="lg-slider-fill"></span></span>';

    const thumb = document.createElement("span");
    thumb.className = "lg-slider-thumb";
    thumb.setAttribute("aria-hidden", "true");
    const face = document.createElement("span");
    face.className = "lg-thumb-face";
    thumb.appendChild(face);

    root.prepend(bed, magnified, thumb);

    const lens = createLens(thumb, magnified, SLIDER_LENS, bed);
    const lift = createSpring(0, 2000, 80, (amount) => {
      const lifted = clamp(amount, 0, 1);
      thumb.style.scale = String(0.6 + 0.4 * amount);
      root.style.setProperty("--lg-lift", String(lifted));
      face.style.opacity = String(1 - 0.85 * lifted);
      lens.setActive(amount > 0.01);
      lens.update();
    });

    const syncProgress = () => {
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      const val = Number(input.value || min);
      const progress = max > min ? clamp((val - min) / (max - min), 0, 1) : 0;
      root.style.setProperty("--lg-progress", String(progress));
      lens.update();
    };

    const hold = () => {
      if (!input.disabled) lift.set(1);
    };
    const release = () => lift.set(0);

    input.addEventListener("pointerdown", hold);
    ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach((ev) => input.addEventListener(ev, release));
    window.addEventListener("pointerup", release);
    input.addEventListener("input", syncProgress);

    syncProgress();
    sliderSyncers.set(root, syncProgress);
    sliderSyncers.set(input, syncProgress);
  }

  function syncSlider(inputOrRoot) {
    sliderSyncers.get(inputOrRoot)?.();
  }

  /* ------------------------------------------------------------------------
     Dialogs & Auto-Discovery
     ------------------------------------------------------------------------ */
  function initDialogs() {
    document.addEventListener("click", (event) => {
      const closeBtn = event.target instanceof Element ? event.target.closest("[data-close-dialog]") : null;
      if (closeBtn) {
        const dlg = document.getElementById(closeBtn.dataset.closeDialog);
        if (dlg && dlg.open) dlg.close();
        return;
      }

      const dlg = event.target;
      if (dlg instanceof HTMLDialogElement && dlg.open && dlg.getAttribute("closedby") === "any") {
        const rect = dlg.getBoundingClientRect();
        const clickedInDialog =
          event.clientX >= rect.left &&
          event.clientX <= rect.right &&
          event.clientY >= rect.top &&
          event.clientY <= rect.bottom;
        if (!clickedInDialog || dlg.classList.contains("prayer-alert-dialog")) {
          if (!event.target.closest(".prayer-alert-card")) {
            dlg.close();
          }
        }
      }
    });
  }

  function hydrateSubtree(root = document) {
    root.querySelectorAll?.(".lg-glass:not(.lg-dialog):not(.lg-tab-bar-glass):not(.lg-tab-lens)").forEach((el) => {
      attachRefraction(el);
    });
    root.querySelectorAll?.(".lg-button, .lg-pill").forEach((el) => {
      attachPress(el);
    });
    root.querySelectorAll?.(".lg-segmented").forEach(mountSegmented);
    root.querySelectorAll?.(".lg-switch").forEach(mountSwitch);
    root.querySelectorAll?.(".lg-slider").forEach(mountSlider);
  }

  function initGlassSheen() {
    let pendingRaf = 0;
    let lastEvent = null;

    document.addEventListener(
      "pointermove",
      (event) => {
        lastEvent = event;
        if (pendingRaf) return;
        pendingRaf = requestAnimationFrame(() => {
          pendingRaf = 0;
          const ev = lastEvent;
          if (!ev || !(ev.target instanceof Element)) return;
          const glass = ev.target.closest(".lg-glass:not(.lg-dialog):not(.lg-tab-lens)");
          if (!glass) return;
          const rect = glass.getBoundingClientRect();
          const x = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 100;
          const y = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 100;
          glass.style.setProperty("--lg-x", `${x.toFixed(1)}%`);
          glass.style.setProperty("--lg-y", `${y.toFixed(1)}%`);
        });
      },
      { passive: true }
    );
  }

  window.GlassUI = {
    init() {
      hydrateSubtree(document);
      initGlassSheen();
      initDialogs();

      // Automatically hydrate dynamically injected controls (e.g. error retry buttons)
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          for (const node of m.addedNodes) {
            if (node instanceof Element) {
              if (node.matches?.(".lg-button, .lg-pill, .lg-glass")) {
                if (node.classList.contains("lg-glass") && !node.classList.contains("lg-dialog")) {
                  attachRefraction(node);
                }
                if (node.matches(".lg-button, .lg-pill")) {
                  attachPress(node);
                }
              }
              hydrateSubtree(node);
            }
          }
        }
      });
      observer.observe(document.body, { childList: true, subtree: true });

      // Refresh segmented thumbs when a dialog opens
      const dlgObserver = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.attributeName === "open" && m.target.hasAttribute("open")) {
            requestAnimationFrame(() => {
              m.target.querySelectorAll(".lg-segmented").forEach(updateSegmentedThumb);
              m.target.querySelectorAll(".lg-slider").forEach(syncSlider);
            });
          }
        }
      });
      document.querySelectorAll("dialog").forEach((dlg) => dlgObserver.observe(dlg, { attributes: true }));
    },
    updateSegmentedThumb,
    syncSlider,
    hydrateSubtree,
  };
})();
