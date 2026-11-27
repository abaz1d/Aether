/* ==========================================================================
   Unified Storage Wrapper (chrome.storage.local + localStorage fallback)
   ========================================================================== */

(() => {
  const DEFAULT_SETTINGS = {
    userName: "Teman",
    theme: "auto", // auto | light | dark
    wallpaperPreset: "aurora", // aurora | prism | ocean | sunset | emerald | picsum | custom
    animateBackground: true,
    customWallpaper: "",
    glassBlur: 18,
    clock24h: true,
    showSeconds: false,
    searchEngine: "google",
    activeWorkspaceTab: "shortcuts",
    weatherUnit: "C",
    useGPS: false,
    weatherLocation: {
      name: "Jakarta",
      latitude: -6.2088,
      longitude: 106.8456,
      source: "default",
    },
    sholat: {
      mode: "indonesia", // indonesia | international
      cityId: "1301",
      cityName: "KOTA JAKARTA",
      latitude: -6.2088,
      longitude: 106.8456,
      source: "default",
      reminderMinutes: 10,
      fullScreenAlert: true,
      browserNotifications: true,
    },
  };

  const DEFAULT_SHORTCUTS = [
    { id: "sc-1", name: "YouTube", url: "https://www.youtube.com" },
    { id: "sc-2", name: "GitHub", url: "https://github.com" },
    { id: "sc-3", name: "Gmail", url: "https://mail.google.com" },
    { id: "sc-4", name: "Drive", url: "https://drive.google.com" },
    { id: "sc-5", name: "Calendar", url: "https://calendar.google.com" },
    { id: "sc-6", name: "Quran.com", url: "https://quran.com" },
  ];

  const hasChromeStorage =
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage && chrome.storage.local);

  function mergeDeep(base, override) {
    if (!override || typeof override !== "object") return structuredClone(base);
    const out = structuredClone(base);
    for (const [key, val] of Object.entries(override)) {
      if (
        val &&
        typeof val === "object" &&
        !Array.isArray(val) &&
        typeof out[key] === "object" &&
        out[key] !== null
      ) {
        out[key] = mergeDeep(out[key], val);
      } else if (val !== undefined) {
        out[key] = val;
      }
    }
    return out;
  }

  async function getRaw(key, fallback = null) {
    if (hasChromeStorage) {
      const result = await chrome.storage.local.get(key);
      return result[key] !== undefined ? result[key] : fallback;
    }
    try {
      const raw = localStorage.getItem(`lgtab_${key}`);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  async function setRaw(key, value) {
    if (hasChromeStorage) {
      await chrome.storage.local.set({ [key]: value });
      return;
    }
    try {
      localStorage.setItem(`lgtab_${key}`, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors in standalone preview
    }
  }

  async function getSettings() {
    const saved = await getRaw("settings", {});
    return mergeDeep(DEFAULT_SETTINGS, saved);
  }

  async function saveSettings(partialOrFull) {
    const current = await getSettings();
    const next = mergeDeep(current, partialOrFull);
    await setRaw("settings", next);
    return next;
  }

  async function resetAll() {
    const defaults = structuredClone(DEFAULT_SETTINGS);
    await setRaw("settings", defaults);
    await setRaw("shortcuts", structuredClone(DEFAULT_SHORTCUTS));
    await setRaw("todos", []);
    return defaults;
  }

  window.AppStorage = {
    DEFAULT_SETTINGS,
    DEFAULT_SHORTCUTS,
    getRaw,
    setRaw,
    getSettings,
    saveSettings,
    resetAll,
  };
})();
