import type { CitySearchResult, WeatherData, WeatherLocation, WeatherUnit } from "../types";
import { getRaw, setRaw } from "./storage";

const CACHE_TTL_MS = 20 * 60 * 1000;

export type WeatherIconKind = "sun" | "moon" | "partly" | "cloud" | "rain" | "storm";

export function describeWeatherCode(
  code: number,
  isDay: boolean,
): { label: string; icon: WeatherIconKind } {
  if (code === 0) {
    return { label: isDay ? "Cerah" : "Cerah Malam", icon: isDay ? "sun" : "moon" };
  }
  if (code === 1 || code === 2) return { label: "Cerah Berawan", icon: "partly" };
  if (code === 3) return { label: "Berawan", icon: "cloud" };
  if (code === 45 || code === 48) return { label: "Berkabut", icon: "cloud" };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) {
    return { label: "Hujan", icon: "rain" };
  }
  if ([95, 96, 99].includes(code)) return { label: "Hujan Petir", icon: "storm" };
  return { label: "Berawan", icon: "cloud" };
}

export function formatTemp(tempC: number, unit: WeatherUnit): string {
  const val = unit === "F" ? (tempC * 9) / 5 + 32 : tempC;
  return `${Math.round(val)}°${unit}`;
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
  )}&current=temperature_2m,weather_code,is_day&timezone=auto`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    current: { temperature_2m: number; weather_code: number; is_day: number };
  };

  const payload: WeatherData = {
    latitude: loc.latitude,
    longitude: loc.longitude,
    tempC: json.current.temperature_2m,
    weatherCode: json.current.weather_code,
    isDay: json.current.is_day,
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
