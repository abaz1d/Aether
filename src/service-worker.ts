/* ==========================================================================
   Manifest V3 Service Worker — Background Sholat Reminder Alarms
   Follows MV3 rules: no mutable global state, async/await, chrome.alarms
   ========================================================================== */

import {
  FARDHU_KEYS,
  fetchScheduleForDate,
  formatYmd,
  getLocationSignature,
  type ScheduleCache,
} from "./lib/sholatCore";
import type { SholatSettings } from "./types";

const DEFAULT_SHOLAT: Pick<
  SholatSettings,
  "enabled" | "mode" | "cityId" | "cityName" | "latitude" | "longitude" | "reminderMinutes" | "browserNotifications"
> = {
  enabled: true,
  mode: "indonesia",
  cityId: "1301",
  cityName: "KOTA JAKARTA",
  latitude: -6.2088,
  longitude: 106.8456,
  reminderMinutes: 10,
  browserNotifications: true,
};

let scheduleQueue: Promise<void> = Promise.resolve();

async function getSholatSettings() {
  const res = await chrome?.storage?.local?.get("settings");
  const settings = res?.settings as { sholat?: Partial<SholatSettings> } | undefined;
  return { ...DEFAULT_SHOLAT, ...(settings?.sholat || {}) };
}

async function runSchedulePrayerAlarms(): Promise<void> {
  if (!chrome?.storage?.local || !chrome?.alarms) return;
  try {
    const sholatCfg = await getSholatSettings();
    if (!sholatCfg.enabled) {
      await chrome.alarms.clearAll();
      return;
    }

    const res = await chrome.storage.local.get("sholatScheduleCache");
    const cache = res.sholatScheduleCache as ScheduleCache | undefined;
    const now = new Date();
    const todayYmd = formatYmd(now);
    const sig = getLocationSignature(sholatCfg);

    let todaySchedule =
      cache?.date === todayYmd && cache?.signature === sig && cache.today
        ? cache.today
        : null;

    if (!todaySchedule) {
      todaySchedule = await fetchScheduleForDate(now, sholatCfg);
      await chrome.storage.local.set({
        sholatScheduleCache: {
          date: todayYmd,
          signature: sig,
          today: todaySchedule,
          tomorrow: null,
          updatedAt: Date.now(),
        } satisfies ScheduleCache,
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

    for (const p of FARDHU_KEYS) {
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
            { when: preMs },
          );
        }
      }
    }
  } catch (err) {
    console.warn("Gagal menjadwalkan alarm sholat:", err);
  }
}

function schedulePrayerAlarms(): Promise<void> {
  scheduleQueue = scheduleQueue.then(runSchedulePrayerAlarms, runSchedulePrayerAlarms);
  return scheduleQueue;
}

chrome?.runtime?.onInstalled?.addListener(() => {
  void schedulePrayerAlarms();
});

chrome?.runtime?.onStartup?.addListener(() => {
  void schedulePrayerAlarms();
});

chrome?.action?.onClicked.addListener(() => {
  void chrome?.tabs?.create({});
});

chrome?.runtime?.onMessage?.addListener((message, _sender, sendResponse) => {
  if (typeof message === "object" && message !== null && (message as { type?: string }).type === "RESCHEDULE_PRAYER_ALARMS") {
    void schedulePrayerAlarms().then(() => sendResponse({ ok: true }));
    return true;
  }
  return false;
});

chrome?.storage?.onChanged?.addListener((changes, area) => {
  if (area === "local" && changes.settings) {
    void schedulePrayerAlarms();
  }
});

chrome?.alarms?.onAlarm.addListener(async (alarm) => {
  if (alarm.name === "prayer_daily_refresh") {
    await schedulePrayerAlarms();
    return;
  }

  const sholatCfg = await getSholatSettings();
  if (!sholatCfg.enabled || !sholatCfg.browserNotifications) return;

  const [kind, prayerLabel, timeStr, extra] = alarm.name.split("|");
  if (kind === "prayer_main") {
    chrome?.notifications?.create(`notif-${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: `Waktu Sholat ${prayerLabel} Telah Tiba`,
      message: `${timeStr} • ${extra || sholatCfg.cityName}. Mari tunaikan sholat.`,
      priority: 2,
    });
  } else if (kind === "prayer_pre") {
    chrome?.notifications?.create(`notif-${Date.now()}`, {
      type: "basic",
      iconUrl: "icons/icon-128.png",
      title: `Menjelang Sholat ${prayerLabel}`,
      message: `${extra} menit lagi menuju waktu ${prayerLabel} (${timeStr}).`,
      priority: 1,
    });
  }
});
