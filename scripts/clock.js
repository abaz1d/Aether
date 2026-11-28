/* ==========================================================================
   Clock & Personalized Greeting Module
   ========================================================================== */

(() => {
  let timerId = null;
  let currentSettings = null;

  function getGreeting(hour) {
    if (hour >= 4 && hour < 11) return "Selamat Pagi";
    if (hour >= 11 && hour < 15) return "Selamat Siang";
    if (hour >= 15 && hour < 18) return "Selamat Sore";
    return "Selamat Malam";
  }

  function formatClock(now, { clock24h, showSeconds }) {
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

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MAP_WIDTH = 260;
  const MAP_HEIGHT = 70;
  let clockFilterVersion = 0;
  let dispCanvases = null;

  function ensureDispCanvases() {
    if (dispCanvases) return dispCanvases;
    const make = () => {
      const c = document.createElement("canvas");
      c.width = MAP_WIDTH;
      c.height = MAP_HEIGHT;
      return c;
    };
    const mask = make();
    const height = make();
    const normal = make();
    dispCanvases = {
      maskCtx: mask.getContext("2d"),
      heightCanvas: mask,
      blurCtx: height.getContext("2d", { willReadFrequently: true }),
      normalCtx: normal.getContext("2d"),
      normalCanvas: normal,
    };
    return dispCanvases;
  }

  function buildClockDisplacementMap(timeStr, fontSize) {
    const { maskCtx, heightCanvas, blurCtx, normalCtx, normalCanvas } = ensureDispCanvases();
    if (!maskCtx || !blurCtx || !normalCtx) return "";

    maskCtx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    maskCtx.save();
    maskCtx.scale(0.5, 0.5);
    maskCtx.fillStyle = "#fff";
    maskCtx.font = `800 ${fontSize}px "SFNS Rounded", "SF Pro Rounded", -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
    maskCtx.textAlign = "center";
    maskCtx.textBaseline = "middle";
    maskCtx.fillText(timeStr, 260, 70);
    maskCtx.restore();

    blurCtx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    blurCtx.save();
    blurCtx.filter = "blur(4.5px)";
    blurCtx.drawImage(heightCanvas, 0, 0);
    blurCtx.restore();

    const src = blurCtx.getImageData(0, 0, MAP_WIDTH, MAP_HEIGHT).data;
    const out = normalCtx.createImageData(MAP_WIDTH, MAP_HEIGHT);
    const dst = out.data;

    for (let y = 0; y < MAP_HEIGHT; y++) {
      const yUp = Math.max(0, y - 1);
      const yDn = Math.min(MAP_HEIGHT - 1, y + 1);
      for (let x = 0; x < MAP_WIDTH; x++) {
        const xLt = Math.max(0, x - 1);
        const xRt = Math.min(MAP_WIDTH - 1, x + 1);
        const dx = src[(y * MAP_WIDTH + xRt) * 4 + 3] - src[(y * MAP_WIDTH + xLt) * 4 + 3];
        const dy = src[(yDn * MAP_WIDTH + x) * 4 + 3] - src[(yUp * MAP_WIDTH + x) * 4 + 3];
        const i = (y * MAP_WIDTH + x) * 4;
        dst[i] = Math.max(0, Math.min(255, Math.round(128 + dx * 0.55)));
        dst[i + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 0.55)));
        dst[i + 2] = 128;
        dst[i + 3] = 255;
      }
    }
    normalCtx.putImageData(out, 0, 0);
    return normalCanvas.toDataURL();
  }

  function updateClockRefraction(timeStr, fontSize) {
    if (!/Chrom(?:e|ium)\//.test(navigator.userAgent)) return;
    const dispImg = document.getElementById("clockDispMap");
    const glassBody = document.getElementById("clockGlassBody");
    const filterEl = dispImg?.closest("filter");
    if (!dispImg || !glassBody || !filterEl) return;

    const url = buildClockDisplacementMap(timeStr, fontSize);
    if (!url) return;
    dispImg.setAttribute("href", url);
    const nextId = `clockLiquidFilter-${++clockFilterVersion % 2}`;
    filterEl.id = nextId;
    glassBody.style.setProperty("--lg-clock-svg-filter", `url("#${nextId}")`);
  }

  function renderCenteredClockText(textEl, timeStr, fontSize) {
    if (!textEl) return;
    textEl.textContent = "";
    textEl.setAttribute("font-size", fontSize);
    const colonDy = -Math.round(fontSize * 0.097 * 10) / 10;
    const parts = timeStr.split(":");

    parts.forEach((part, idx) => {
      if (idx > 0) {
        const colonSpan = document.createElementNS(SVG_NS, "tspan");
        colonSpan.setAttribute("class", "clock-colon");
        colonSpan.setAttribute("dy", colonDy);
        colonSpan.textContent = ":";
        textEl.appendChild(colonSpan);

        const partSpan = document.createElementNS(SVG_NS, "tspan");
        partSpan.setAttribute("dy", -colonDy);
        partSpan.textContent = part;
        textEl.appendChild(partSpan);
      } else {
        const partSpan = document.createElementNS(SVG_NS, "tspan");
        partSpan.textContent = part;
        textEl.appendChild(partSpan);
      }
    });
  }

  function updateLiquidGlassClock(timeStr) {
    const maskText = document.getElementById("clockMaskText");
    const faceText = document.getElementById("clockSvgFaceText");
    const meniscusText = document.getElementById("clockSvgMeniscus");
    const a11yText = document.getElementById("clockTextA11y");

    const fontSize = timeStr.length > 8 ? 84 : (timeStr.length > 5 ? 96 : 124);

    renderCenteredClockText(maskText, timeStr, fontSize);
    renderCenteredClockText(faceText, timeStr, fontSize);
    renderCenteredClockText(meniscusText, timeStr, fontSize);
    updateClockRefraction(timeStr, fontSize);

    if (a11yText) {
      a11yText.textContent = timeStr;
    }
  }

  function render() {
    if (!currentSettings) return;
    const now = new Date();
    const clockEl = document.getElementById("clockDisplay");
    const subEl = document.getElementById("greetingDate");

    if (clockEl) {
      const timeStr = formatClock(now, currentSettings);
      if (clockEl.dataset.time !== timeStr) {
        clockEl.dataset.time = timeStr;
        updateLiquidGlassClock(timeStr);
      }
    }

    if (subEl) {
      const greeting = getGreeting(now.getHours());
      const name = currentSettings.userName?.trim();
      const dateStr = new Intl.DateTimeFormat("id-ID", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(now);
      subEl.textContent = name
        ? `${greeting}, ${name} • ${dateStr}`
        : `${greeting} • ${dateStr}`;
    }
  }

  function start(settings) {
    currentSettings = settings;
    render();
    document.fonts?.ready?.then(() => {
      const clockEl = document.getElementById("clockDisplay");
      const timeStr = clockEl?.dataset.time;
      if (timeStr) {
        const fontSize = timeStr.length > 8 ? 84 : (timeStr.length > 5 ? 96 : 124);
        updateClockRefraction(timeStr, fontSize);
      }
    });
    if (timerId) clearInterval(timerId);
    timerId = setInterval(render, 1000);
  }

  window.ClockModule = {
    start,
    updateSettings(settings) {
      currentSettings = settings;
      render();
    },
  };
})();
