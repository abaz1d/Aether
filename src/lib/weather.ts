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
const STALE_CACHE_MAX_MS = 6 * 60 * 60 * 1000;

export function matchCachedWeather(
  cached: WeatherData | null,
  loc: WeatherLocation,
  nowMs = Date.now(),
): WeatherData | null {
  if (
    !cached ||
    typeof cached.tempC !== "number" ||
    typeof cached.weatherCode !== "number" ||
    !Number.isFinite(cached.fetchedAt) ||
    cached.latitude !== loc.latitude ||
    cached.longitude !== loc.longitude ||
    nowMs - cached.fetchedAt >= STALE_CACHE_MAX_MS
  ) {
    return null;
  }
  return cached;
}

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
  if (code === 3) {
    return { label: "Berawan", icon: "cloud", mood: "cloudy" };
  }
  if (code === 45 || code === 48) {
    return { label: "Berkabut", icon: "cloud", mood: "fog" };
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
export type SimWeatherKind =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy_rain"
  | "storm";

export type SkyTimePhase = "morning" | "day" | "evening" | "night";
export type SkyWeatherCondition =
  | "clear"
  | "partly"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "heavy_rain"
  | "storm";

export interface WeatherSceneProfile {
  timePhase: SkyTimePhase;
  condition: SkyWeatherCondition;
  /** 0 = dry, ~0.28 = drizzle, ~0.65 = steady rain, 1.0+ = heavy downpour */
  rainIntensity: number;
  /** 0..1 cloud coverage density */
  cloudDensity: number;
  /** 0..1 atmospheric mist/fog density */
  fogDensity: number;
  hasLightning: boolean;
  /** Horizontal wind lean factor */
  wind: number;
}

export function resolveTimePhase(hour: number, isDay: boolean): SkyTimePhase {
  if (!isDay || hour < 5 || hour >= 19) return "night";
  if (hour < 11) return "morning";
  if (hour < 16) return "day";
  return "evening";
}

export function resolveWeatherSceneProfile(
  code: number,
  isDay: boolean,
  hour: number,
): WeatherSceneProfile {
  const timePhase = resolveTimePhase(hour, isDay);

  if (code === 0) {
    return {
      timePhase,
      condition: "clear",
      rainIntensity: 0,
      cloudDensity: 0.24,
      fogDensity: 0,
      hasLightning: false,
      wind: 0.15,
    };
  }
  if (code === 1 || code === 2) {
    return {
      timePhase,
      condition: "partly",
      rainIntensity: 0,
      cloudDensity: code === 1 ? 0.42 : 0.58,
      fogDensity: 0.05,
      hasLightning: false,
      wind: 0.25,
    };
  }
  if (code === 3) {
    return {
      timePhase,
      condition: "cloudy",
      rainIntensity: 0,
      cloudDensity: 0.85,
      fogDensity: 0.14,
      hasLightning: false,
      wind: 0.35,
    };
  }
  if (code === 45 || code === 48) {
    return {
      timePhase,
      condition: "fog",
      rainIntensity: 0,
      cloudDensity: 0.65,
      fogDensity: code === 48 ? 0.95 : 0.82,
      hasLightning: false,
      wind: 0.12,
    };
  }
  if ([51, 53, 55, 56, 57].includes(code)) {
    const intensity = code === 51 || code === 56 ? 0.22 : code === 53 ? 0.32 : 0.42;
    return {
      timePhase,
      condition: "drizzle",
      rainIntensity: intensity,
      cloudDensity: 0.82,
      fogDensity: 0.32,
      hasLightning: false,
      wind: 0.32,
    };
  }
  if ([65, 67, 82].includes(code)) {
    return {
      timePhase,
      condition: "heavy_rain",
      rainIntensity: 1.0,
      cloudDensity: 0.96,
      fogDensity: 0.38,
      hasLightning: false,
      wind: 0.78,
    };
  }
  if ([61, 63, 66, 80, 81].includes(code)) {
    const intensity = code === 61 || code === 80 ? 0.6 : 0.76;
    return {
      timePhase,
      condition: "rain",
      rainIntensity: intensity,
      cloudDensity: 0.9,
      fogDensity: 0.24,
      hasLightning: false,
      wind: 0.52,
    };
  }
  if ([95, 96, 99].includes(code)) {
    return {
      timePhase,
      condition: "storm",
      rainIntensity: code === 95 ? 1.08 : 1.2,
      cloudDensity: 1.0,
      fogDensity: 0.42,
      hasLightning: true,
      wind: 0.95,
    };
  }
  return {
    timePhase,
    condition: "cloudy",
    rainIntensity: 0,
    cloudDensity: 0.75,
    fogDensity: 0.12,
    hasLightning: false,
    wind: 0.3,
  };
}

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
  { id: "drizzle", label: "Gerimis", code: 53, icon: "rain" },
  { id: "rain", label: "Hujan", code: 61, icon: "rain" },
  { id: "heavy_rain", label: "Hujan Deras", code: 65, icon: "rain" },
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
