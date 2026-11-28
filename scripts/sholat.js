/* ==========================================================================
   Sholat Reminder Module (inspired by adityaputra11/sholat-reminder)
   Sources:
   - Indonesia: api.myquran.com/v2
   - International: api.aladhan.com/v1 + Open-Meteo Geocoding
   ========================================================================== */

(() => {
  const PRAYER_QUOTES = [
    {
      text: "Sesungguhnya sholat itu adalah fardhu yang ditentukan waktunya atas orang-orang yang beriman.",
      source: "QS. An-Nisa: 103",
    },
    {
      text: "Peliharalah semua sholat(mu), dan (peliharalah) sholat wustha. Berdirilah untuk Allah (dalam sholatmu) dengan khusyuk.",
      source: "QS. Al-Baqarah: 238",
    },
    {
      text: "Dirikanlah sholat, sesungguhnya sholat itu mencegah dari (perbuatan) keji dan mungkar.",
      source: "QS. Al-Ankabut: 45",
    },
    {
      text: "Jadikanlah sabar dan sholat sebagai penolongmu. Dan sesungguhnya yang demikian itu sungguh berat, kecuali bagi orang-orang yang khusyuk.",
      source: "QS. Al-Baqarah: 45",
    },
    {
      text: "Amalan yang pertama kali akan dihisab dari seorang hamba pada hari kiamat adalah sholatnya.",
      source: "HR. Tirmidzi & Abu Dawud",
    },
  ];

  const FARDHU_KEYS = [
    { key: "subuh", label: "Subuh" },
    { key: "dzuhur", label: "Dzuhur" },
    { key: "ashar", label: "Ashar" },
    { key: "maghrib", label: "Maghrib" },
    { key: "isya", label: "Isya" },
  ];

  const DISPLAY_SLOTS = [
    { key: "subuh", label: "Subuh", fardhu: true },
    { key: "terbit", label: "Terbit", fardhu: false },
    { key: "dzuhur", label: "Dzuhur", fardhu: true },
    { key: "ashar", label: "Ashar", fardhu: true },
    { key: "maghrib", label: "Maghrib", fardhu: true },
    { key: "isya", label: "Isya", fardhu: true },
  ];

  let currentSettings = null;
  let todaySchedule = null;
  let tomorrowSchedule = null;
  let countdownTimer = null;
  let indonesiaCities = [];
  let searchMode = "indonesia";
  let lastNotifiedPreKey = "";
  let lastAlertMainKey = "";

  function formatYmd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function formatDmy(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${d}-${m}-${y}`;
  }

  function cleanTime(raw) {
    if (!raw) return "00:00";
    const match = String(raw).match(/(\d{1,2}:\d{2})/);
    if (!match) return "00:00";
    const [h, m] = match[1].split(":");
    return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
  }

  function toDateForTime(baseDate, hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    const d = new Date(baseDate);
    d.setHours(h, m, 0, 0);
    return d;
  }

  function formatCountdown(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
    const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const s = String(totalSec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  async function fetchScheduleForDate(dateObj, sholatCfg) {
    if (sholatCfg.mode === "international") {
      const dmy = formatDmy(dateObj);
      const url = `https://api.aladhan.com/v1/timings/${dmy}?latitude=${encodeURIComponent(
        sholatCfg.latitude
      )}&longitude=${encodeURIComponent(sholatCfg.longitude)}&method=20`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const t = json.data?.timings || {};
      return {
        cityName: sholatCfg.cityName,
        subuh: cleanTime(t.Fajr),
        terbit: cleanTime(t.Sunrise),
        dzuhur: cleanTime(t.Dhuhr),
        ashar: cleanTime(t.Asr),
        maghrib: cleanTime(t.Maghrib),
        isya: cleanTime(t.Isha),
        dateLabel: json.data?.date?.hijri?.date
          ? `${json.data.date.hijri.day} ${json.data.date.hijri.month?.en || ""} ${json.data.date.hijri.year} H`
          : formatYmd(dateObj),
      };
    }

    const ymd = formatYmd(dateObj);
    const cityId = sholatCfg.cityId || "1301";
    const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(
      cityId
    )}/${ymd}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.status || !json.data?.jadwal) {
      throw new Error("Jadwal myQuran tidak tersedia");
    }
    const j = json.data.jadwal;
    return {
      cityName: json.data.lokasi || sholatCfg.cityName,
      subuh: cleanTime(j.subuh),
      terbit: cleanTime(j.terbit),
      dzuhur: cleanTime(j.dzuhur),
      ashar: cleanTime(j.ashar),
      maghrib: cleanTime(j.maghrib),
      isya: cleanTime(j.isya),
      dateLabel: j.tanggal || ymd,
    };
  }

  function getLocationSignature(sholatCfg) {
    return sholatCfg.mode === "international"
      ? `intl:${sholatCfg.latitude}:${sholatCfg.longitude}`
      : `id:${sholatCfg.cityId}`;
  }

  function renderSkeletonGrid() {
    lastGridSignature = "";
    const grid = document.getElementById("sholatTimesGrid");
    if (!grid) return;
    grid.replaceChildren();
    for (const slot of DISPLAY_SLOTS) {
      const card = document.createElement("div");
      card.className = "prayer-slot is-skeleton";
      const nameEl = document.createElement("span");
      nameEl.className = "prayer-slot-name";
      nameEl.textContent = slot.label;
      const timeEl = document.createElement("strong");
      timeEl.className = "prayer-slot-time";
      timeEl.textContent = "--:--";
      card.append(nameEl, timeEl);
      grid.appendChild(card);
    }
  }

  function renderErrorGrid() {
    lastGridSignature = "";
    const grid = document.getElementById("sholatTimesGrid");
    if (!grid) return;
    grid.replaceChildren();

    const box = document.createElement("div");
    box.className = "sholat-error-box";
    const msg = document.createElement("span");
    msg.textContent = "Jadwal sholat gagal dimuat. Periksa koneksi internet Anda.";
    const retryBtn = document.createElement("button");
    retryBtn.type = "button";
    retryBtn.className = "lg-glass lg-button";
    retryBtn.textContent = "Muat Ulang";
    retryBtn.addEventListener("click", () => {
      if (currentSettings) loadSchedules(currentSettings, true);
    });
    box.append(msg, retryBtn);
    grid.appendChild(box);
  }

  async function loadSchedules(settings, forceRefresh = false) {
    currentSettings = settings;
    const sholatCfg = settings.sholat;
    const now = new Date();
    const todayStr = formatYmd(now);
    const sig = getLocationSignature(sholatCfg);

    const cache = await window.AppStorage.getRaw("sholatScheduleCache", null);
    if (
      !forceRefresh &&
      cache &&
      cache.date === todayStr &&
      cache.signature === sig &&
      cache.today
    ) {
      todaySchedule = cache.today;
      tomorrowSchedule = cache.tomorrow || null;
      renderScheduleHeader();
      startCountdownLoop();
      return;
    }

    renderSkeletonGrid();

    try {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const [todayRes, tomorrowRes] = await Promise.all([
        fetchScheduleForDate(now, sholatCfg),
        fetchScheduleForDate(tomorrow, sholatCfg).catch(() => null),
      ]);

      todaySchedule = todayRes;
      tomorrowSchedule = tomorrowRes;

      await window.AppStorage.setRaw("sholatScheduleCache", {
        date: todayStr,
        signature: sig,
        today: todaySchedule,
        tomorrow: tomorrowSchedule,
        updatedAt: Date.now(),
      });

      if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
        try {
          await chrome.runtime.sendMessage({ type: "RESCHEDULE_PRAYER_ALARMS" });
        } catch {
          // Ignore when service worker is inactive
        }
      }

      renderScheduleHeader();
      startCountdownLoop();
    } catch {
      const subEl = document.getElementById("sholatSubInfo");
      if (subEl) subEl.textContent = "Gagal memuat jadwal (periksa koneksi internet)";
      const pillLabel = document.getElementById("sholatNextLabel");
      const pillBadge = document.getElementById("sholatCountdownBadge");
      if (pillLabel) pillLabel.textContent = "Jadwal tidak tersedia";
      if (pillBadge) pillBadge.textContent = "--:--:--";
      renderErrorGrid();
    }
  }

  function renderScheduleHeader() {
    if (!currentSettings) return;
    const cityNameEl = document.getElementById("sholatCityName");
    const subInfoEl = document.getElementById("sholatSubInfo");
    const reminderChip = document.getElementById("sholatReminderChip");

    const displayCity =
      todaySchedule?.cityName || currentSettings.sholat.cityName || "KOTA JAKARTA";
    if (cityNameEl) cityNameEl.textContent = displayCity;

    if (subInfoEl && todaySchedule) {
      const sourceLabel =
        currentSettings.sholat.mode === "international" ? "AlAdhan" : "myQuran Kemenag";
      subInfoEl.textContent = `${todaySchedule.dateLabel} • Sumber: ${sourceLabel}`;
    }

    if (reminderChip) {
      const mins = Number(currentSettings.sholat.reminderMinutes || 0);
      reminderChip.textContent = mins > 0 ? `Pengingat: ${mins} mnt` : "Pengingat: Mati";
    }
  }

  function resolveNextPrayer(now) {
    if (!todaySchedule) return null;

    for (const p of FARDHU_KEYS) {
      const timeStr = todaySchedule[p.key];
      const target = toDateForTime(now, timeStr);
      if (target.getTime() > now.getTime()) {
        return {
          key: p.key,
          label: p.label,
          timeStr,
          target,
          isTomorrow: false,
        };
      }
    }

    // Past Isya: roll over to tomorrow's Subuh
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextSubuhTime = tomorrowSchedule?.subuh || todaySchedule.subuh;
    return {
      key: "subuh",
      label: "Subuh",
      timeStr: nextSubuhTime,
      target: toDateForTime(tomorrow, nextSubuhTime),
      isTomorrow: true,
    };
  }

  let lastGridSignature = "";

  function renderPrayerGrid(now, nextInfo) {
    const grid = document.getElementById("sholatTimesGrid");
    if (!grid || !todaySchedule) return;

    const states = DISPLAY_SLOTS.map((slot) => {
      const timeStr = todaySchedule[slot.key];
      const slotDate = toDateForTime(now, timeStr);
      const isPassed = slotDate.getTime() <= now.getTime();
      const isNext = Boolean(nextInfo) && !nextInfo.isTomorrow && nextInfo.key === slot.key;
      return { slot, timeStr, isPassed, isNext };
    });

    const sig = states.map((s) => `${s.slot.key}:${s.timeStr}:${s.isPassed}:${s.isNext}`).join("|");
    if (sig === lastGridSignature) return;
    lastGridSignature = sig;

    grid.replaceChildren();

    for (const { slot, timeStr, isPassed, isNext } of states) {
      const card = document.createElement("div");
      card.className = "prayer-slot";
      if (isPassed && !isNext) card.classList.add("is-passed");
      if (isNext) card.classList.add("is-next");

      const nameEl = document.createElement("span");
      nameEl.className = "prayer-slot-name";
      nameEl.textContent = slot.label;

      const timeEl = document.createElement("strong");
      timeEl.className = "prayer-slot-time";
      timeEl.textContent = timeStr;

      card.append(nameEl, timeEl);

      if (isNext) {
        const badge = document.createElement("span");
        badge.className = "prayer-slot-badge";
        badge.textContent = "Berikutnya";
        card.appendChild(badge);
      }

      grid.appendChild(card);
    }
  }

  function showPrePrayerToast(prayerLabel, timeStr, minutesLeft) {
    const toast = document.getElementById("prePrayerToast");
    const title = document.getElementById("prePrayerTitle");
    const msg = document.getElementById("prePrayerMessage");
    if (!toast || !title || !msg) return;
    title.textContent = `Menjelang Sholat ${prayerLabel}`;
    msg.textContent = `${minutesLeft} menit lagi (${timeStr}) • Persiapkan diri untuk sholat`;
    toast.hidden = false;
  }

  function showFullScreenPrayerAlert(prayerLabel, timeStr) {
    const dlg = document.getElementById("prayerAlertDialog");
    if (!dlg) return;

    const cityEl = document.getElementById("prayerAlertCity");
    const titleEl = document.getElementById("prayerAlertHeading");
    const timeEl = document.getElementById("prayerAlertTime");
    const quoteEl = document.getElementById("prayerAlertQuote");

    const quote = PRAYER_QUOTES[Math.floor(Math.random() * PRAYER_QUOTES.length)];
    if (cityEl) {
      cityEl.textContent =
        todaySchedule?.cityName || currentSettings?.sholat?.cityName || "LOKASI ANDA";
    }
    if (titleEl) titleEl.textContent = `Waktu Sholat ${prayerLabel} Telah Tiba`;
    if (timeEl) timeEl.textContent = timeStr;
    if (quoteEl) {
      quoteEl.replaceChildren();
      quoteEl.appendChild(document.createTextNode(`"${quote.text}"`));
      const footer = document.createElement("footer");
      footer.textContent = quote.source;
      quoteEl.appendChild(footer);
    }

    if (!dlg.open) dlg.showModal();
  }

  function tickCountdown() {
    if (!todaySchedule || !currentSettings) return;
    const now = new Date();
    const nextInfo = resolveNextPrayer(now);
    if (!nextInfo) return;

    const diffMs = nextInfo.target.getTime() - now.getTime();
    const countdownStr = formatCountdown(diffMs);

    const pillLabel = document.getElementById("sholatNextLabel");
    const pillBadge = document.getElementById("sholatCountdownBadge");
    if (pillLabel) {
      pillLabel.textContent = nextInfo.isTomorrow
        ? `Subuh Besok • ${nextInfo.timeStr}`
        : `${nextInfo.label} • ${nextInfo.timeStr}`;
    }
    if (pillBadge) pillBadge.textContent = `-${countdownStr}`;

    renderPrayerGrid(now, nextInfo);

    const reminderMinutes = Number(currentSettings.sholat.reminderMinutes || 0);
    const remainingMinutes = Math.ceil(diffMs / 60000);
    const todayKey = formatYmd(nextInfo.target);

    if (
      reminderMinutes > 0 &&
      remainingMinutes === reminderMinutes &&
      diffMs > 0
    ) {
      const preKey = `${todayKey}:${nextInfo.key}:pre`;
      if (lastNotifiedPreKey !== preKey) {
        lastNotifiedPreKey = preKey;
        showPrePrayerToast(nextInfo.label, nextInfo.timeStr, reminderMinutes);
      }
    }

    if (diffMs <= 1000) {
      const mainKey = `${todayKey}:${nextInfo.key}:main`;
      if (lastAlertMainKey !== mainKey) {
        lastAlertMainKey = mainKey;
        const toast = document.getElementById("prePrayerToast");
        if (toast) toast.hidden = true;
        if (currentSettings.sholat.fullScreenAlert) {
          showFullScreenPrayerAlert(nextInfo.label, nextInfo.timeStr);
        }
        // Refresh schedule if day rolled over
        setTimeout(() => loadSchedules(currentSettings, true), 1500);
      }
    }
  }

  function startCountdownLoop() {
    if (countdownTimer) clearInterval(countdownTimer);
    tickCountdown();
    countdownTimer = setInterval(tickCountdown, 1000);
  }

  async function ensureIndonesiaCities() {
    if (indonesiaCities.length > 0) return indonesiaCities;
    const cached = await window.AppStorage.getRaw("sholatCitiesCache", null);
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    if (cached && Array.isArray(cached.items) && Date.now() - cached.fetchedAt < sevenDaysMs) {
      indonesiaCities = cached.items;
      return indonesiaCities;
    }

    const res = await fetch("https://api.myquran.com/v2/sholat/kota/semua");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    indonesiaCities = json.data || [];
    await window.AppStorage.setRaw("sholatCitiesCache", {
      items: indonesiaCities,
      fetchedAt: Date.now(),
    });
    return indonesiaCities;
  }

  function matchIndonesiaCity(cities, detected) {
    const candidates = [detected.name, ...(detected.adminNames || [])]
      .filter(Boolean)
      .map((s) => s.toUpperCase().trim());

    for (const raw of candidates) {
      const clean = raw.replace(/^(KOTA|KAB\.?|KABUPATEN)\s+/i, "").trim();
      const exact = cities.find((c) => {
        const stripped = c.lokasi.replace(/^(KOTA|KAB\.?)\s+/i, "").trim();
        return c.lokasi === raw || stripped === clean;
      });
      if (exact) return exact;
    }

    for (const raw of candidates) {
      const clean = raw.replace(/^(KOTA|KAB\.?|KABUPATEN)\s+/i, "").trim();
      if (clean.length < 3) continue;
      const partial = cities.find((c) => c.lokasi.includes(clean));
      if (partial) return partial;
    }
    return null;
  }

  async function applyDetectedLocation(detected) {
    if (!detected) return currentSettings;
    let nextSholat = null;

    if (!detected.countryCode || detected.countryCode === "ID") {
      try {
        const cities = await ensureIndonesiaCities();
        const matched = matchIndonesiaCity(cities, detected);
        if (matched) {
          nextSholat = {
            ...currentSettings.sholat,
            mode: "indonesia",
            cityId: matched.id,
            cityName: matched.lokasi,
            latitude: detected.latitude,
            longitude: detected.longitude,
            source: detected.source || "ip",
          };
        }
      } catch {
        // Fallback to international AlAdhan coordinates below
      }
    }

    if (!nextSholat) {
      nextSholat = {
        ...currentSettings.sholat,
        mode: "international",
        cityName: detected.name || "Lokasi Perangkat",
        latitude: detected.latitude,
        longitude: detected.longitude,
        source: detected.source || "ip",
      };
    }

    currentSettings = await window.AppStorage.saveSettings({ sholat: nextSholat });
    await loadSchedules(currentSettings, true);
    return currentSettings;
  }

  function renderCityOptions(items, mode) {
    const list = document.getElementById("sholatCityList");
    if (!list) return;
    list.replaceChildren();

    if (items.length === 0) {
      const empty = document.createElement("p");
      empty.className = "todo-empty";
      empty.textContent = "Kota tidak ditemukan.";
      list.appendChild(empty);
      return;
    }

    for (const item of items.slice(0, 40)) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "city-option-btn";

      const isActive =
        mode === "indonesia"
          ? currentSettings?.sholat?.mode === "indonesia" &&
            currentSettings?.sholat?.cityId === item.id
          : false;
      if (isActive) btn.classList.add("is-active");

      const nameSpan = document.createElement("span");
      nameSpan.textContent = mode === "indonesia" ? item.lokasi : `${item.name}, ${item.country || ""}`;

      const metaSpan = document.createElement("span");
      metaSpan.className = "city-option-meta";
      metaSpan.textContent =
        mode === "indonesia"
          ? `ID: ${item.id}`
          : `${Number(item.latitude).toFixed(2)}, ${Number(item.longitude).toFixed(2)}`;

      btn.append(nameSpan, metaSpan);
      btn.addEventListener("click", async () => {
        const nextSholat =
          mode === "indonesia"
            ? {
                ...currentSettings.sholat,
                mode: "indonesia",
                cityId: item.id,
                cityName: item.lokasi,
                source: "manual",
              }
            : {
                ...currentSettings.sholat,
                mode: "international",
                cityName: item.name,
                latitude: item.latitude,
                longitude: item.longitude,
                source: "manual",
              };

        currentSettings = await window.AppStorage.saveSettings({ sholat: nextSholat });
        document.getElementById("sholatCityDialog")?.close();
        await loadSchedules(currentSettings, true);
      });
      list.appendChild(btn);
    }
  }

  async function refreshCitySearchResults(query) {
    const list = document.getElementById("sholatCityList");
    if (!list) return;

    if (searchMode === "indonesia") {
      try {
        if (indonesiaCities.length === 0) {
          list.innerHTML = '<p class="todo-empty">Memuat daftar kota Indonesia...</p>';
        }
        const cities = await ensureIndonesiaCities();
        const q = query.trim().toLowerCase();
        const filtered = q
          ? cities.filter((c) => c.lokasi.toLowerCase().includes(q))
          : cities;
        renderCityOptions(filtered, "indonesia");
      } catch {
        list.innerHTML = '<p class="todo-empty">Gagal memuat kota dari myQuran.</p>';
      }
      return;
    }

    if (query.trim().length < 2) {
      list.innerHTML = '<p class="todo-empty">Ketik minimal 2 huruf nama kota global...</p>';
      return;
    }
    try {
      list.innerHTML = '<p class="todo-empty">Mencari koordinat kota...</p>';
      const results = await window.WeatherModule.searchCities(query.trim());
      renderCityOptions(results, "international");
    } catch {
      list.innerHTML = '<p class="todo-empty">Gagal mencari lokasi global.</p>';
    }
  }

  function setCityDialogFeedback(message = "", tone = "info") {
    const el = document.getElementById("sholatCityFeedback");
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

  function openCityDialog() {
    const dlg = document.getElementById("sholatCityDialog");
    const searchInput = document.getElementById("sholatCitySearchInput");
    const modeSeg = document.getElementById("sholatModeSegmented");
    if (!dlg || !searchInput) return;

    setCityDialogFeedback("");
    searchMode = currentSettings?.sholat?.mode || "indonesia";
    modeSeg?.querySelectorAll(".lg-tab").forEach((tab) => {
      tab.setAttribute("aria-checked", String(tab.dataset.sholatMode === searchMode));
    });
    window.GlassUI?.updateSegmentedThumb(modeSeg);
    searchInput.value = "";
    dlg.showModal();
    searchInput.focus();
    refreshCitySearchResults("");
  }

  function init(settings) {
    currentSettings = settings;
    const cityBtn = document.getElementById("sholatCityBtn");
    const sholatPill = document.getElementById("sholatPill");
    const testBtn = document.getElementById("testPrayerAlertBtn");
    const closeAlertBtn = document.getElementById("closePrayerAlertBtn");
    const dismissToastBtn = document.getElementById("dismissPrePrayerBtn");
    const modeSeg = document.getElementById("sholatModeSegmented");
    const citySearchInput = document.getElementById("sholatCitySearchInput");
    const useDeviceLocBtn = document.getElementById("sholatUseDeviceLocBtn");

    cityBtn?.addEventListener("click", openCityDialog);
    sholatPill?.addEventListener("click", openCityDialog);

    useDeviceLocBtn?.addEventListener("click", async () => {
      const originalText = useDeviceLocBtn.textContent;
      useDeviceLocBtn.disabled = true;
      useDeviceLocBtn.textContent = "Mendeteksi...";
      setCityDialogFeedback("");
      try {
        const detected = await window.LocationModule.resolveLocation({
          preferGPS: true,
          bypassCache: true,
        });
        await applyDetectedLocation(detected);
        document.getElementById("sholatCityDialog")?.close();
      } catch {
        setCityDialogFeedback("Gagal mendeteksi lokasi perangkat. Pastikan izin lokasi diaktifkan.", "error");
      } finally {
        useDeviceLocBtn.disabled = false;
        useDeviceLocBtn.textContent = originalText;
      }
    });

    testBtn?.addEventListener("click", () => {
      const next = resolveNextPrayer(new Date()) || { label: "Dzuhur", timeStr: "11:48" };
      showFullScreenPrayerAlert(next.label, next.timeStr);
    });

    closeAlertBtn?.addEventListener("click", () => {
      document.getElementById("prayerAlertDialog")?.close();
    });

    dismissToastBtn?.addEventListener("click", () => {
      const toast = document.getElementById("prePrayerToast");
      if (toast) toast.hidden = true;
    });

    modeSeg?.addEventListener("click", (event) => {
      const btn = event.target.closest(".lg-tab[data-sholat-mode]");
      if (!btn) return;
      searchMode = btn.dataset.sholatMode;
      modeSeg.querySelectorAll(".lg-tab").forEach((tab) => {
        tab.setAttribute("aria-checked", String(tab.dataset.sholatMode === searchMode));
      });
      window.GlassUI?.updateSegmentedThumb(modeSeg);
      refreshCitySearchResults(citySearchInput?.value || "");
    });

    let debounceTimer = null;
    citySearchInput?.addEventListener("input", () => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        refreshCitySearchResults(citySearchInput.value);
      }, 220);
    });

    loadSchedules(settings);
  }

  window.SholatModule = {
    init,
    openCityDialog,
    reload: loadSchedules,
    applyDetectedLocation,
    updateSettings(settings) {
      currentSettings = settings;
      renderScheduleHeader();
      tickCountdown();
    },
  };
})();
