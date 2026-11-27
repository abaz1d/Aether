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
