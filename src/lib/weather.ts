import type {
  CitySearchResult,
  HourlyForecastPoint,
  WeatherData,
  WeatherLocation,
  WeatherMood,
  WeatherUnit,
} from "../types";
import { getRaw, setRaw } from "./storage";

const CACHE_TTL_MS = 20 * 60 * 1000;

export type WeatherIconKind = "sun" | "moon" | "partly" | "cloud" | "rain" | "storm";

export function describeWeatherCode(
  code: number,
  isDay: boolean,
): { label: string; icon: WeatherIconKind; mood: WeatherMood } {
  if (code === 0) {
    return {
      label: isDay ? "Cerah" : "Cerah Malam",
      icon: isDay ? "sun" : "moon",
      mood: isDay ? "clear" : "night",
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: "Cerah Berawan",
      icon: isDay ? "partly" : "moon",
      mood: isDay ? "clear" : "night",
    };
  }
  if (code === 3 || code === 45 || code === 48) {
    return {
      label: code === 3 ? "Berawan" : "Berkabut",
      icon: "cloud",
      mood: "cloudy",
    };
  }
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code)) {
    return { label: "Hujan", icon: "rain", mood: "rain" };
  }
  if ([95, 96, 99].includes(code)) {
    return { label: "Hujan Petir", icon: "storm", mood: "storm" };
  }
  return { label: "Berawan", icon: "cloud", mood: "cloudy" };
}

export function formatTemp(tempC: number, unit: WeatherUnit): string {
  const val = unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
  return `${Math.round(val)}°${unit}`;
}

export function resolveWeatherMood(data: WeatherData | null, enabled: boolean): WeatherMood {
  if (!enabled || !data) return "none";
  return describeWeatherCode(data.weatherCode, Boolean(data.isDay)).mood;
}

export type SimTimeOfDay = "pagi" | "siang" | "sore" | "malam";
export type SimWeatherKind = "clear" | "partly" | "cloudy" | "fog" | "rain" | "storm";

export const SIM_TIME_OPTIONS: ReadonlyArray<{
  id: SimTimeOfDay;
  label: string;
  hour: number;
  isDay: number;
}> = [
  { id: "pagi", label: "Pagi", hour: 8, isDay: 1 },
  { id: "siang", label: "Siang", hour: 13, isDay: 1 },
  { id: "sore", label: "Sore", hour: 16, isDay: 1 },
  { id: "malam", label: "Malam", hour: 21, isDay: 0 },
];

export const SIM_WEATHER_OPTIONS: ReadonlyArray<{
  id: SimWeatherKind;
  label: string;
  code: number;
  icon: WeatherIconKind;
}> = [
  { id: "clear", label: "Cerah", code: 0, icon: "sun" },
  { id: "partly", label: "Cerah Berawan", code: 2, icon: "partly" },
  { id: "cloudy", label: "Berawan", code: 3, icon: "cloud" },
  { id: "fog", label: "Berkabut", code: 45, icon: "cloud" },
  { id: "rain", label: "Hujan", code: 61, icon: "rain" },
  { id: "storm", label: "Hujan Petir", code: 95, icon: "storm" },
];

export function applyWeatherSimulation(
  base: WeatherData | null,
  time: SimTimeOfDay | null,
  kind: SimWeatherKind | null,
  nowHour = new Date().getHours(),
): { weather: WeatherData | null; simulatedHour: number | null } {
  const timeSpec = time ? SIM_TIME_OPTIONS.find((t) => t.id === time) : undefined;
  const kindSpec = kind ? SIM_WEATHER_OPTIONS.find((k) => k.id === kind) : undefined;
  if (!timeSpec && !kindSpec) {
    return { weather: base, simulatedHour: null };
  }
  const simulatedHour = timeSpec ? timeSpec.hour : null;
  const realIsDay = nowHour >= 5 && nowHour < 18 ? 1 : 0;
  const isDay = timeSpec ? timeSpec.isDay : (base?.isDay ?? realIsDay);
  if (!base && !kindSpec) {
    return { weather: null, simulatedHour };
  }
  return {
    simulatedHour,
    weather: {
      latitude: base?.latitude ?? -6.2088,
      longitude: base?.longitude ?? 106.8456,
      tempC: base?.tempC ?? 27,
      apparentTempC: base?.apparentTempC ?? 29,
      weatherCode: kindSpec ? kindSpec.code : (base?.weatherCode ?? 0),
      isDay,
      hourly: base?.hourly ?? [],
      fetchedAt: base?.fetchedAt ?? Date.now(),
    },
  };
}

export function parseForecastTimestampMs(timeIso: string, utcOffsetSeconds?: number): number {
  if (typeof utcOffsetSeconds === "number" && Number.isFinite(utcOffsetSeconds)) {
    return Date.parse(`${timeIso}Z`) - utcOffsetSeconds * 1000;
  }
  return new Date(timeIso).getTime();
}

export async function fetchWeather(
  loc: WeatherLocation,
  forceRefresh = false,
): Promise<WeatherData> {
  const cacheKey = "weatherCache";
  const cached = await getRaw<WeatherData | null>(cacheKey, null);

  if (
    !forceRefresh &&
    cached &&
    Array.isArray(cached.hourly) &&
    cached.hourly.length > 0 &&
    cached.latitude === loc.latitude &&
    cached.longitude === loc.longitude &&
    Date.now() - cached.fetchedAt < CACHE_TTL_MS
  ) {
    return cached;
  }

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(
    loc.latitude,
  )}&longitude=${encodeURIComponent(
    loc.longitude,
  )}&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability&forecast_days=2&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    utc_offset_seconds?: number;
    current: {
      temperature_2m: number;
      apparent_temperature?: number;
      weather_code: number;
      is_day: number;
    };
    hourly?: {
      time: string[];
      temperature_2m: number[];
      weather_code: number[];
      precipitation_probability?: number[];
    };
  };

  const nowMs = Date.now();
  const hourly: HourlyForecastPoint[] = [];
  if (json.hourly?.time) {
    for (let i = 0; i < json.hourly.time.length; i++) {
      const timeIso = json.hourly.time[i];
      const ts = parseForecastTimestampMs(timeIso, json.utc_offset_seconds);
      if (Number.isNaN(ts) || ts < nowMs - 45 * 60 * 1000) continue;
      hourly.push({
        timeIso,
        hourLabel: timeIso.slice(11, 16),
        tempC: json.hourly.temperature_2m[i],
        weatherCode: json.hourly.weather_code[i],
        precipProb: json.hourly.precipitation_probability?.[i] ?? 0,
      });
      if (hourly.length >= 10) break;
    }
  }

  const payload: WeatherData = {
    latitude: loc.latitude,
    longitude: loc.longitude,
    tempC: json.current.temperature_2m,
    apparentTempC: json.current.apparent_temperature,
    weatherCode: json.current.weather_code,
    isDay: json.current.is_day,
    hourly,
    fetchedAt: Date.now(),
  };
  await setRaw(cacheKey, payload);
  return payload;
}

export async function searchCities(query: string): Promise<CitySearchResult[]> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    query,
  )}&count=6&language=id&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as { results?: CitySearchResult[] };
  return json.results || [];
}
