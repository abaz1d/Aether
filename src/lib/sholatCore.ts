import type { NextPrayerInfo, PrayerSchedule, SholatSettings } from "../types";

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

export function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDmy(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${d}-${m}-${y}`;
}

export function cleanTime(raw: unknown): string {
  if (!raw) return "00:00";
  const match = String(raw).match(/(\d{1,2}:\d{2})/);
  if (!match) return "00:00";
  const [h, m] = match[1].split(":");
  return `${h.padStart(2, "0")}:${m.padStart(2, "0")}`;
}

export function getLocationSignature(sholatCfg: Pick<SholatSettings, "mode" | "latitude" | "longitude" | "cityId">): string {
  return sholatCfg.mode === "international"
    ? `intl:${sholatCfg.latitude}:${sholatCfg.longitude}`
    : `id:${sholatCfg.cityId || "1301"}`;
}

export interface ScheduleCache {
  date: string;
  signature: string;
  today: PrayerSchedule;
  tomorrow: PrayerSchedule | null;
  updatedAt: number;
}

export async function fetchScheduleForDate(
  dateObj: Date,
  sholatCfg: Pick<SholatSettings, "mode" | "latitude" | "longitude" | "cityId" | "cityName">,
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
