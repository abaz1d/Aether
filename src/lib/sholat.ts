import type {
  DetectedLocation,
  IndonesiaCity,
  NextPrayerInfo,
  PrayerSchedule,
  SholatSettings,
} from "../types";
import { getRaw, setRaw } from "./storage";

export const PRAYER_QUOTES = [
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

export const FARDHU_KEYS: Array<{
  key: NextPrayerInfo["key"];
  label: string;
}> = [
  { key: "subuh", label: "Subuh" },
  { key: "dzuhur", label: "Dzuhur" },
  { key: "ashar", label: "Ashar" },
  { key: "maghrib", label: "Maghrib" },
  { key: "isya", label: "Isya" },
];

export const DISPLAY_SLOTS: Array<{
  key: keyof Pick<PrayerSchedule, "subuh" | "terbit" | "dzuhur" | "ashar" | "maghrib" | "isya">;
  label: string;
}> = [
  { key: "subuh", label: "Subuh" },
  { key: "terbit", label: "Terbit" },
  { key: "dzuhur", label: "Dzuhur" },
  { key: "ashar", label: "Ashar" },
  { key: "maghrib", label: "Maghrib" },
  { key: "isya", label: "Isya" },
];

export function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDmy(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${d}-${m}-${y}`;
}

function cleanTime(raw: unknown): string {
  if (!raw) return "00:00";
  const match = String(raw).match(/(\d{1,2}:\d{2})/);
  if (!match) return "00:00";
  const [h, m] = match[1].split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

export function toDateForTime(baseDate: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(baseDate);
  d.setHours(h, m, 0, 0);
  return d;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, "0");
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
  const s = String(totalSec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}

export function getLocationSignature(sholatCfg: SholatSettings): string {
  return sholatCfg.mode === "international"
    ? `intl:${sholatCfg.latitude}:${sholatCfg.longitude}`
    : `id:${sholatCfg.cityId}`;
}

async function fetchScheduleForDate(
  dateObj: Date,
  sholatCfg: SholatSettings,
): Promise<PrayerSchedule> {
  if (sholatCfg.mode === "international") {
    const dmy = formatDmy(dateObj);
    const url = `https://api.aladhan.com/v1/timings/${dmy}?latitude=${encodeURIComponent(
      sholatCfg.latitude,
    )}&longitude=${encodeURIComponent(sholatCfg.longitude)}&method=20`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      data?: {
        timings?: Record<string, string>;
        date?: { hijri?: { date?: string; day?: string; month?: { en?: string }; year?: string } };
      };
    };
    const t = json.data?.timings || {};
    const hijri = json.data?.date?.hijri;
    return {
      cityName: sholatCfg.cityName,
      subuh: cleanTime(t.Fajr),
      terbit: cleanTime(t.Sunrise),
      dzuhur: cleanTime(t.Dhuhr),
      ashar: cleanTime(t.Asr),
      maghrib: cleanTime(t.Maghrib),
      isya: cleanTime(t.Isha),
      dateLabel: hijri?.date
        ? `${hijri.day} ${hijri.month?.en || ""} ${hijri.year} H`
        : formatYmd(dateObj),
    };
  }

  const ymd = formatYmd(dateObj);
  const cityId = sholatCfg.cityId || "1301";
  const url = `https://api.myquran.com/v2/sholat/jadwal/${encodeURIComponent(cityId)}/${ymd}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    status?: boolean;
    data?: { lokasi?: string; jadwal?: Record<string, string> };
  };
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

interface ScheduleCache {
  date: string;
  signature: string;
  today: PrayerSchedule;
  tomorrow: PrayerSchedule | null;
  updatedAt: number;
}

export async function loadPrayerSchedules(
  sholatCfg: SholatSettings,
  forceRefresh = false,
): Promise<{ today: PrayerSchedule; tomorrow: PrayerSchedule | null }> {
  const now = new Date();
  const todayStr = formatYmd(now);
  const sig = getLocationSignature(sholatCfg);

  const cache = await getRaw<ScheduleCache | null>("sholatScheduleCache", null);
  if (
    !forceRefresh &&
    cache &&
    cache.date === todayStr &&
    cache.signature === sig &&
    cache.today
  ) {
    return { today: cache.today, tomorrow: cache.tomorrow ?? null };
  }

  const tomorrowDate = new Date(now);
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);

  const [today, tomorrow] = await Promise.all([
    fetchScheduleForDate(now, sholatCfg),
    fetchScheduleForDate(tomorrowDate, sholatCfg).catch(() => null),
  ]);

  await setRaw<ScheduleCache>("sholatScheduleCache", {
    date: todayStr,
    signature: sig,
    today,
    tomorrow,
    updatedAt: Date.now(),
  });

  if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
    try {
      await chrome.runtime.sendMessage({ type: "RESCHEDULE_PRAYER_ALARMS" });
    } catch {
      // Ignore when service worker is inactive
    }
  }

  return { today, tomorrow };
}

export function resolveNextPrayer(
  now: Date,
  todaySchedule: PrayerSchedule | null,
  tomorrowSchedule: PrayerSchedule | null,
): NextPrayerInfo | null {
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

let cachedIndonesiaCities: IndonesiaCity[] = [];

export async function ensureIndonesiaCities(): Promise<IndonesiaCity[]> {
  if (cachedIndonesiaCities.length > 0) return cachedIndonesiaCities;
  const cached = await getRaw<{ items: IndonesiaCity[]; fetchedAt: number } | null>(
    "sholatCitiesCache",
    null,
  );
  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (cached && Array.isArray(cached.items) && Date.now() - cached.fetchedAt < sevenDaysMs) {
    cachedIndonesiaCities = cached.items;
    return cachedIndonesiaCities;
  }

  const res = await fetch("https://api.myquran.com/v2/sholat/kota/semua");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { data?: IndonesiaCity[] };
  cachedIndonesiaCities = json.data || [];
  await setRaw("sholatCitiesCache", {
    items: cachedIndonesiaCities,
    fetchedAt: Date.now(),
  });
  return cachedIndonesiaCities;
}

function matchIndonesiaCity(
  cities: IndonesiaCity[],
  detected: DetectedLocation,
): IndonesiaCity | null {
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

export async function resolveSholatForLocation(
  currentSholat: SholatSettings,
  detected: DetectedLocation,
): Promise<SholatSettings> {
  if (!detected.countryCode || detected.countryCode === "ID") {
    try {
      const cities = await ensureIndonesiaCities();
      const matched = matchIndonesiaCity(cities, detected);
      if (matched) {
        return {
          ...currentSholat,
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

  return {
    ...currentSholat,
    mode: "international",
    cityName: detected.name || "Lokasi Perangkat",
    latitude: detected.latitude,
    longitude: detected.longitude,
    source: detected.source || "ip",
  };
}
