/* ==========================================================================
   Settings, Theme, Wallpaper & Backup Module
   ========================================================================== */

(() => {
  const THEME_ORDER = ["auto", "light", "dark"];

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme || "auto");
    const icon = document.getElementById("themeToggleIcon");
    if (!icon) return;

    if (theme === "dark") {
      icon.innerHTML =
        '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>';
    } else if (theme === "light") {
      icon.innerHTML =
        '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>';
    } else {
      icon.innerHTML =
        '<circle cx="12" cy="12" r="9"/><path d="M12 3v18a9 9 0 0 0 0-18Z" fill="currentColor" opacity="0.25"/>';
    }
  }

  function applyWallpaper(settings) {
    const layer = document.getElementById("wallpaperLayer");
    const imgEl = document.getElementById("wallpaperImage");
    const customRow = document.getElementById("customWallpaperRow");
    if (!layer || !imgEl) return;

    const preset = settings.wallpaperPreset || "aurora";
    layer.dataset.preset = preset;
    layer.dataset.animated = String(settings.animateBackground !== false);
    if (customRow) customRow.hidden = preset !== "custom";

    if (preset === "picsum") {
      const daySeed = new Date().toISOString().slice(0, 10);
      imgEl.style.backgroundImage = `url("https://picsum.photos/seed/${daySeed}/1920/1080")`;
      imgEl.classList.add("active");
    } else if (preset === "custom" && settings.customWallpaper) {
      imgEl.style.backgroundImage = `url("${settings.customWallpaper}")`;
      imgEl.classList.add("active");
    } else {
      imgEl.style.backgroundImage = "";
      imgEl.classList.remove("active");
    }
  }

  function applyGlassBlur(blurPx) {
    const value = Number(blurPx) || 8;
    document.documentElement.style.setProperty("--lg-blur", `${value}px`);
    const label = document.getElementById("blurValueLabel");
    if (label) label.textContent = `${value}px`;
  }

  function syncSettingsUI(settings) {
    const nameInput = document.getElementById("settingUserName");
    if (nameInput) nameInput.value = settings.userName || "";

    const themeSeg = document.getElementById("settingThemeSegmented");
    themeSeg?.querySelectorAll(".lg-tab").forEach((tab) => {
      tab.setAttribute("aria-checked", String(tab.dataset.themeValue === settings.theme));
    });
    window.GlassUI?.updateSegmentedThumb(themeSeg);

    const wpSelect = document.getElementById("settingWallpaperPreset");
    if (wpSelect) wpSelect.value = settings.wallpaperPreset || "aurora";

    const animSwitch = document.getElementById("settingAnimateBg");
    animSwitch?.setAttribute("aria-checked", String(settings.animateBackground !== false));

    const blurSlider = document.getElementById("settingGlassBlur");
    if (blurSlider) {
      blurSlider.value = String(settings.glassBlur ?? 8);
      window.GlassUI?.syncSlider(blurSlider);
    }

    const switch24h = document.getElementById("settingClock24h");
    switch24h?.setAttribute("aria-checked", String(Boolean(settings.clock24h)));

    const switchSec = document.getElementById("settingShowSeconds");
    switchSec?.setAttribute("aria-checked", String(Boolean(settings.showSeconds)));

    const unitSeg = document.getElementById("settingTempUnitSegmented");
    unitSeg?.querySelectorAll(".lg-tab").forEach((tab) => {
      tab.setAttribute("aria-checked", String(tab.dataset.unit === settings.weatherUnit));
    });
    window.GlassUI?.updateSegmentedThumb(unitSeg);

    const gpsSwitch = document.getElementById("settingUseGPS");
    gpsSwitch?.setAttribute("aria-checked", String(Boolean(settings.useGPS)));

    const loc = settings.weatherLocation || {};
    const sourceLabels = {
      gps: "GPS Perangkat",
      ip: "Deteksi IP Otomatis",
      manual: "Manual",
      default: "Default",
    };
    const statusEl = document.getElementById("weatherLocationStatus");
    if (statusEl) {
      statusEl.textContent = `Lokasi aktif: ${loc.name || "Jakarta"} (${sourceLabels[loc.source] || "Default"})`;
    }
    document.getElementById("weatherManualGroup")?.classList.toggle("is-dimmed", Boolean(settings.useGPS));

    const reminderSel = document.getElementById("settingReminderMinutes");
    if (reminderSel) reminderSel.value = String(settings.sholat.reminderMinutes ?? 10);

    const fsSwitch = document.getElementById("settingFullScreenAlert");
    fsSwitch?.setAttribute("aria-checked", String(Boolean(settings.sholat.fullScreenAlert)));

    const notifSwitch = document.getElementById("settingBrowserNotif");
    notifSwitch?.setAttribute("aria-checked", String(Boolean(settings.sholat.browserNotifications)));
  }

  function bindSwitch(id, onToggle) {
    const el = document.getElementById(id);
    el?.addEventListener("click", async () => {
      const next = el.getAttribute("aria-checked") !== "true";
      el.setAttribute("aria-checked", String(next));
      await onToggle(next);
    });
  }

  function showSettingsFeedback(message = "", tone = "info") {
    const el = document.getElementById("settingsFeedback");
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = "";
      delete el.dataset.tone;
      return;
    }
    el.textContent = message;
    el.dataset.tone = tone;
    el.hidden = false;
  }

  function init(initialSettings) {
    let current = initialSettings;

    applyTheme(current.theme);
    applyWallpaper(current);
    applyGlassBlur(current.glassBlur);
    syncSettingsUI(current);

    document.getElementById("settingsBtn")?.addEventListener("click", async () => {
      showSettingsFeedback("");
      current = await window.AppStorage.getSettings();
      syncSettingsUI(current);
      document.getElementById("settingsDialog")?.showModal();
    });

    document.getElementById("themeToggleBtn")?.addEventListener("click", async () => {
      const idx = THEME_ORDER.indexOf(current.theme);
      const nextTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      current = await window.AppStorage.saveSettings({ theme: nextTheme });
      applyTheme(nextTheme);
      applyWallpaper(current);
      syncSettingsUI(current);
    });

    document.getElementById("settingUserName")?.addEventListener("input", async (event) => {
      current = await window.AppStorage.saveSettings({ userName: event.target.value });
      window.ClockModule?.updateSettings(current);
    });

    document.getElementById("settingThemeSegmented")?.addEventListener("click", async (event) => {
      const btn = event.target.closest(".lg-tab[data-theme-value]");
      if (!btn) return;
      current = await window.AppStorage.saveSettings({ theme: btn.dataset.themeValue });
      applyTheme(current.theme);
      applyWallpaper(current);
      syncSettingsUI(current);
    });

    document.getElementById("settingWallpaperPreset")?.addEventListener("change", async (event) => {
      current = await window.AppStorage.saveSettings({ wallpaperPreset: event.target.value });
      applyWallpaper(current);
      syncSettingsUI(current);
    });

    bindSwitch("settingAnimateBg", async (val) => {
      current = await window.AppStorage.saveSettings({ animateBackground: val });
      applyWallpaper(current);
    });

    document.getElementById("uploadWallpaperBtn")?.addEventListener("click", () => {
      document.getElementById("settingWallpaperFile")?.click();
    });

    document.getElementById("settingWallpaperFile")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.size > 4 * 1024 * 1024) {
        showSettingsFeedback("Ukuran gambar maksimal 4 MB agar performa tetap cepat.", "error");
        return;
      }
      const reader = new FileReader();
      reader.onload = async () => {
        current = await window.AppStorage.saveSettings({
          wallpaperPreset: "custom",
          customWallpaper: String(reader.result || ""),
        });
        applyWallpaper(current);
        syncSettingsUI(current);
        showSettingsFeedback("Wallpaper kustom berhasil diterapkan.");
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("settingGlassBlur")?.addEventListener("input", async (event) => {
      const blur = Number(event.target.value);
      applyGlassBlur(blur);
      current = await window.AppStorage.saveSettings({ glassBlur: blur });
    });

    bindSwitch("settingClock24h", async (val) => {
      current = await window.AppStorage.saveSettings({ clock24h: val });
      window.ClockModule?.updateSettings(current);
    });

    bindSwitch("settingShowSeconds", async (val) => {
      current = await window.AppStorage.saveSettings({ showSeconds: val });
      window.ClockModule?.updateSettings(current);
    });

    document.getElementById("settingTempUnitSegmented")?.addEventListener("click", async (event) => {
      const btn = event.target.closest(".lg-tab[data-unit]");
      if (!btn) return;
      current = await window.AppStorage.saveSettings({ weatherUnit: btn.dataset.unit });
      syncSettingsUI(current);
      window.WeatherModule?.load(current);
    });

    bindSwitch("settingUseGPS", async (val) => {
      current = await window.AppStorage.saveSettings({ useGPS: val });
      if (!val) {
        syncSettingsUI(current);
        return;
      }

      const statusEl = document.getElementById("weatherLocationStatus");
      if (statusEl) statusEl.textContent = "Mendeteksi lokasi perangkat...";
      try {
        const detected = await window.LocationModule.resolveLocation({
          preferGPS: true,
          bypassCache: true,
        });
        current = await window.AppStorage.saveSettings({
          useGPS: true,
          weatherLocation: {
            name: detected.name,
            latitude: detected.latitude,
            longitude: detected.longitude,
            source: detected.source,
          },
        });
        await window.WeatherModule.load(current, true);
        if (current.sholat?.source !== "manual") {
          current = await window.SholatModule.applyDetectedLocation(detected);
        }
      } catch {
        current = await window.AppStorage.saveSettings({ useGPS: false });
        syncSettingsUI(current);
        const statusElAfter = document.getElementById("weatherLocationStatus");
        if (statusElAfter) statusElAfter.textContent = "Gagal mengakses lokasi GPS maupun IP.";
        return;
      }
      syncSettingsUI(current);
    });

    // Weather City Search inside Settings
    async function handleWeatherCitySearch() {
      const input = document.getElementById("weatherCitySearchInput");
      const list = document.getElementById("weatherCityResults");
      const query = input?.value.trim();
      if (!list || !query) return;

      list.hidden = false;
      list.innerHTML = '<p class="todo-empty">Mencari kota...</p>';
      try {
        const results = await window.WeatherModule.searchCities(query);
        list.replaceChildren();
        if (results.length === 0) {
          list.innerHTML = '<p class="todo-empty">Kota tidak ditemukan.</p>';
          return;
        }
        for (const city of results) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "city-option-btn";
          const nameSpan = document.createElement("span");
          nameSpan.textContent = `${city.name}, ${city.country || ""}`;
          const metaSpan = document.createElement("span");
          metaSpan.className = "city-option-meta";
          metaSpan.textContent = city.admin1 || "";
          btn.append(nameSpan, metaSpan);
          btn.addEventListener("click", async () => {
            current = await window.AppStorage.saveSettings({
              useGPS: false,
              weatherLocation: {
                name: city.name,
                latitude: city.latitude,
                longitude: city.longitude,
                source: "manual",
              },
            });
            list.hidden = true;
            input.value = "";
            syncSettingsUI(current);
            await window.WeatherModule.load(current, true);
          });
          list.appendChild(btn);
        }
      } catch {
        list.innerHTML = '<p class="todo-empty">Gagal mencari lokasi cuaca.</p>';
      }
    }

    document.getElementById("weatherCitySearchBtn")?.addEventListener("click", handleWeatherCitySearch);
    document.getElementById("weatherCitySearchInput")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleWeatherCitySearch();
      }
    });

    document.getElementById("openCityFromSettingsBtn")?.addEventListener("click", () => {
      document.getElementById("settingsDialog")?.close();
      window.SholatModule?.openCityDialog();
    });

    document.getElementById("settingReminderMinutes")?.addEventListener("change", async (event) => {
      current = await window.AppStorage.saveSettings({
        sholat: { ...current.sholat, reminderMinutes: Number(event.target.value) },
      });
      window.SholatModule?.updateSettings(current);
    });

    bindSwitch("settingFullScreenAlert", async (val) => {
      current = await window.AppStorage.saveSettings({
        sholat: { ...current.sholat, fullScreenAlert: val },
      });
      window.SholatModule?.updateSettings(current);
    });

    bindSwitch("settingBrowserNotif", async (val) => {
      current = await window.AppStorage.saveSettings({
        sholat: { ...current.sholat, browserNotifications: val },
      });
      window.SholatModule?.updateSettings(current);
    });

    // Backup & Restore
    document.getElementById("exportBackupBtn")?.addEventListener("click", async () => {
      const payload = {
        exportedAt: new Date().toISOString(),
        settings: await window.AppStorage.getSettings(),
        shortcuts: await window.AppStorage.getRaw("shortcuts", []),
        todos: await window.AppStorage.getRaw("todos", []),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `liquid-glass-newtab-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById("importBackupBtn")?.addEventListener("click", () => {
      document.getElementById("importBackupFile")?.click();
    });

    document.getElementById("importBackupFile")?.addEventListener("change", (event) => {
      const file = event.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          if (parsed.settings) current = await window.AppStorage.saveSettings(parsed.settings);
          if (Array.isArray(parsed.shortcuts)) await window.AppStorage.setRaw("shortcuts", parsed.shortcuts);
          if (Array.isArray(parsed.todos)) await window.AppStorage.setRaw("todos", parsed.todos);
          window.location.reload();
        } catch {
          showSettingsFeedback("File backup JSON tidak valid.", "error");
        }
      };
      reader.readAsText(file);
    });

    let resetArmedTimer = null;
    const resetBtn = document.getElementById("resetAllBtn");
    resetBtn?.addEventListener("click", async () => {
      if (resetBtn.dataset.armed !== "true") {
        resetBtn.dataset.armed = "true";
        resetBtn.textContent = "Konfirmasi Reset";
        showSettingsFeedback("Klik tombol Konfirmasi Reset sekali lagi untuk mengembalikan default.");
        clearTimeout(resetArmedTimer);
        resetArmedTimer = setTimeout(() => {
          resetBtn.dataset.armed = "false";
          resetBtn.textContent = "Reset Default";
        }, 4000);
        return;
      }
      clearTimeout(resetArmedTimer);
      await window.AppStorage.resetAll();
      window.location.reload();
    });
  }

  window.SettingsModule = {
    init,
    applyTheme,
    applyWallpaper,
    applyGlassBlur,
    syncSettingsUI,
  };
})();
