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

  function render() {
    if (!currentSettings) return;
    const now = new Date();
    const clockEl = document.getElementById("clockDisplay");
    const subEl = document.getElementById("greetingDate");

    if (clockEl) {
      const timeStr = formatClock(now, currentSettings);
      clockEl.textContent = timeStr;
      clockEl.setAttribute("data-text", timeStr);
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
