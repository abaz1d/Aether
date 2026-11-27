/* ==========================================================================
   Weather Module (Keyless Open-Meteo Forecast + Geocoding)
   ========================================================================== */

(() => {
  const CACHE_TTL_MS = 20 * 60 * 1000;

  function describeWeatherCode(code, isDay) {
    if (code === 0) return { label: isDay ? "Cerah" : "Cerah Malam", icon: isDay ? "sun" : "moon" };
    if (code === 1 || code === 2) return { label: "Cerah Berawan", icon: "partly" };
    if (code === 3) return { label: "Berawan", icon: "cloud" };
    if (code === 45 || code === 48) return { label: "Berkabut", icon: "cloud" };
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) {
      return { label: "Hujan", icon: "rain" };
    }
    if ([95, 96, 99].includes(code)) return { label: "Hujan Petir", icon: "storm" };
    return { label: "Berawan", icon: "cloud" };
  }

  function iconSvg(kind) {
    switch (kind) {
      case "moon":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';
      case "partly":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41M15.947 12.65a4 4 0 0 0-5.925-4.128"/><path d="M13 22H7a5 5 0 1 1 4.9-6H13a3 3 0 0 1 0 6Z"/></svg>';
      case "rain":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242"/><path d="M16 14v6M8 14v6M12 16v6"/></svg>';
      case "storm":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16.326A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 .5 8.973"/><path d="m13 12-3 5h4l-3 5"/></svg>';
      case "cloud":
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>';
      default:
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
    }
  }

  function formatTemp(tempC, unit) {
    const val = unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
    return `${Math.round(val)}°${unit}`;
  }

  function renderWeather(data, settings) {
    const tempEl = document.getElementById("weatherTemp");
    const metaEl = document.getElementById("weatherMeta");
    const iconEl = document.getElementById("weatherIcon");
    if (!tempEl || !metaEl || !iconEl) return;

    const unit = settings.weatherUnit || "C";
    const info = describeWeatherCode(data.weatherCode, Boolean(data.isDay));
    tempEl.textContent = formatTemp(data.tempC, unit);
    metaEl.textContent = `${settings.weatherLocation.name} • ${info.label}`;
    iconEl.innerHTML = iconSvg(info.icon);
  }

  async function load(settings, forceRefresh = false) {
    const loc = settings.weatherLocation;
    const cacheKey = "weatherCache";
    const cached = await window.AppStorage.getRaw(cacheKey, null);

    if (
      !forceRefresh &&
      cached &&
      cached.latitude === loc.latitude &&
      cached.longitude === loc.longitude &&
      Date.now() - cached.fetchedAt < CACHE_TTL_MS
    ) {
      renderWeather(cached, settings);
      return;
    }

    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
        loc.latitude
      )}&longitude=${encodeURIComponent(
        loc.longitude
      )}&current=temperature_2m,weather_code,is_day&timezone=auto`;

      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const payload = {
        latitude: loc.latitude,
        longitude: loc.longitude,
        tempC: json.current.temperature_2m,
        weatherCode: json.current.weather_code,
        isDay: json.current.is_day,
        fetchedAt: Date.now(),
      };
      await window.AppStorage.setRaw(cacheKey, payload);
      renderWeather(payload, settings);
    } catch {
      const metaEl = document.getElementById("weatherMeta");
      if (metaEl) metaEl.textContent = `${loc.name} • Offline`;
    }
  }

  async function searchCities(query) {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      query
    )}&count=6&language=id&format=json`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    return json.results || [];
  }

  function init(settings) {
    const pill = document.getElementById("weatherPill");
    pill?.addEventListener("click", () => {
      const dlg = document.getElementById("settingsDialog");
      dlg?.showModal();
      document.getElementById("weatherCitySearchInput")?.focus();
    });
    load(settings);
  }

  window.WeatherModule = { init, load, searchCities };
})();
