/* ==========================================================================
   Manifest V3 Service Worker — Background Sholat Reminder Alarms
   Follows MV3 rules: no mutable global state, async/await, chrome.alarms
   ========================================================================== */

const FARDHU_PRAYERS = [
  { key: "subuh", label: "Subuh" },
  { key: "dzuhur", label: "Dzuhur" },
  { key: "ashar", label: "Ashar" },
  { key: "maghrib", label: "Maghrib" },
  { key: "isya", label: "Isya" },
];

const DEFAULT_SHOLAT = {
  mode: "indonesia",
  cityId: "1301",
  cityName: "KOTA JAKARTA",
  latitude: -6.2088,
  longitude: 106.8456,
  reminderMinutes: 10,
  browserNotifications: true,
};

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
  const match = String(raw || "").match(/(\d{1,2}:\d{2})/);
  if (!match) return "00:00";
  const [h, m] = match[1].split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

async function getSholatSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  return { ...DEFAULT_SHOLAT, ...(settings?.sholat || {}) };
}

async function fetchTodaySchedule(sholatCfg) {
  const now = new Date();
  const todayYmd = formatYmd(now);

  if (sholatCfg.mode === "international") {
    const url = `https://api.aladhan.com/v1/timings/${formatDmy(now)}?latitude=${encodeURIComponent(
      sholatCfg.latitude
    )}&longitude=${encodeURIComponent(sholatCfg.longitude)}&method=20`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const t = json.data?.timings || {};
    return {
      date: todayYmd,
      cityName: sholatCfg.cityName,
      subuh: cleanTime(t.Fajr),
      terbit: cleanTime(t.Sunrise),
      dzuhur: cleanTime(t.Dhuhr),
      ashar: cleanTime(t.Asr),
      maghrib: cleanTime(t.Maghrib),
      isya: cleanTime(t.Isha),
    };
  }

  const cityId = sholatCfg.cityId || "1301";
  const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(cityId)}/${todayYmd}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const j = json.data?.jadwal;
  if (!j) throw new Error("Missing schedule");
  return {
    date: todayYmd,
    cityName: json.data?.lokasi || sholatCfg.cityName,
    subuh: cleanTime(j.subuh),
    terbit: cleanTime(j.terbit),
    dzuhur: cleanTime(j.dzuhur),
    ashar: cleanTime(j.ashar),
    maghrib: cleanTime(j.maghrib),
    isya: cleanTime(j.isya),
  };
}

async function schedulePrayerAlarms() {
  try {
    const sholatCfg = await getSholatSettings();
    const { sholatScheduleCache } = await chrome.storage.local.get("sholatScheduleCache");
    const todayYmd = formatYmd(new Date());

    let todaySchedule =
      sholatScheduleCache?.date === todayYmd ? sholatScheduleCache.today : null;

    if (!todaySchedule) {
      todaySchedule = await fetchTodaySchedule(sholatCfg);
      await chrome.storage.local.set({
        sholatScheduleCache: {
          date: todayYmd,
          signature:
            sholatCfg.mode === "international"
              ? `intl:${sholatCfg.latitude}:${sholatCfg.longitude}`
              : `id:${sholatCfg.cityId}`,
          today: todaySchedule,
          updatedAt: Date.now(),
        },
      });
    }

    await chrome.alarms.clearAll();

    // Daily midnight refresh alarm
    const nextMidnight = new Date();
    nextMidnight.setDate(nextMidnight.getDate() + 1);
    nextMidnight.setHours(0, 5, 0, 0);
    chrome.alarms.create("prayer_daily_refresh", { when: nextMidnight.getTime() });

    if (!sholatCfg.browserNotifications) return;

    const nowMs = Date.now();
    const reminderOffsetMs = Number(sholatCfg.reminderMinutes || 0) * 60 * 1000;

    for (const p of FARDHU_PRAYERS) {
      const timeStr = todaySchedule[p.key];
      if (!timeStr) continue;
      const [h, m] = timeStr.split(":").map(Number);
      const prayerDate = new Date();
      prayerDate.setHours(h, m, 0, 0);
      const prayerMs = prayerDate.getTime();

      if (prayerMs > nowMs) {
        chrome.alarms.create(`prayer_main|${p.label}|${timeStr}|${todaySchedule.cityName}`, {
          when: prayerMs,
        });
      }

      if (reminderOffsetMs > 0) {
        const preMs = prayerMs - reminderOffsetMs;
        if (preMs > nowMs) {
          chrome.alarms.create(
            `prayer_pre|${p.label}|${timeStr}|${sholatCfg.reminderMinutes}`,
            { when: preMs }
          );
        }
      }
    }
  } catch (err) {
    console.warn("Gagal menjadwalkan alarm sholat:", err);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  schedulePrayerAlarms();
});

chrome.runtime.onStartup.addListener(() => {
  schedulePrayerAlarms();
});

chrome.action.onClicked.addListener(async () => {
  await chrome.tabs.create({});
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "RESCHEDULE_PRAYER_ALARMS") {
    (async () => {
      await schedulePrayerAlarms();
      sendResponse({ ok: true });
    })();
    return true;
  }
  return false;
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings) {
    schedulePrayerAlarms();
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "prayer_daily_refresh") {
    await schedulePrayerAlarms();
    return;
  }

  const sholatCfg = await getSholatSettings();
  if (!sholatCfg.browserNotifications) return;

  const [kind, prayerLabel, timeStr, extra] = alarm.name.split("|");
  if (kind === "prayer_main") {
    chrome.notifications.create(`notif-${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: `Waktu Sholat ${prayerLabel} Telah Tiba`,
      message: `${timeStr} • ${extra || sholatCfg.cityName}. Mari tunaikan sholat.`,
      priority: 2,
    });
  } else if (kind === "prayer_pre") {
    chrome.notifications.create(`notif-${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: `Menjelang Sholat ${prayerLabel}`,
      message: `${extra} menit lagi menuju waktu ${prayerLabel} (${timeStr}).`,
      priority: 1,
    });
  }
});
