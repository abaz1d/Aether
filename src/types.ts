export type ThemeMode = "auto" | "light" | "dark";
export type WallpaperPreset =
  | "aurora"
  | "prism"
  | "ocean"
  | "sunset"
  | "emerald"
  | "picsum"
  | "custom";
export type SearchEngineId = "google" | "duckduckgo" | "youtube" | "bing" | "wikipedia";
export type WorkspaceTabId = "shortcuts" | "ai" | "todo";
export type WeatherUnit = "C" | "F";
export type SholatMode = "indonesia" | "international";
export type LocationSource = "default" | "gps" | "ip" | "manual";

export interface WeatherLocation {
  name: string;
  latitude: number;
  longitude: number;
  source: LocationSource;
}

export interface SholatSettings {
  mode: SholatMode;
  cityId: string;
  cityName: string;
  latitude: number;
  longitude: number;
  source: LocationSource;
  reminderMinutes: number;
  fullScreenAlert: boolean;
  browserNotifications: boolean;
}

export interface AppSettings {
  userName: string;
  theme: ThemeMode;
  wallpaperPreset: WallpaperPreset;
  animateBackground: boolean;
  customWallpaper: string;
  glassBlur: number;
  clock24h: boolean;
  showSeconds: boolean;
  searchEngine: SearchEngineId;
  activeWorkspaceTab: WorkspaceTabId;
  weatherUnit: WeatherUnit;
  useGPS: boolean;
  weatherLocation: WeatherLocation;
  sholat: SholatSettings;
}

export interface ShortcutItem {
  id: string;
  name: string;
  url: string;
}

export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
  pinned: boolean;
}

export interface DetectedLocation {
  name: string;
  adminNames: string[];
  countryCode: string;
  latitude: number;
  longitude: number;
  source: "gps" | "ip";
  fetchedAt?: number;
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  tempC: number;
  weatherCode: number;
  isDay: number;
  fetchedAt: number;
}

export interface CitySearchResult {
  name: string;
  country?: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface IndonesiaCity {
  id: string;
  lokasi: string;
}

export interface PrayerSchedule {
  cityName: string;
  subuh: string;
  terbit: string;
  dzuhur: string;
  ashar: string;
  maghrib: string;
  isya: string;
  dateLabel: string;
}

export interface NextPrayerInfo {
  key: "subuh" | "dzuhur" | "ashar" | "maghrib" | "isya";
  label: string;
  timeStr: string;
  target: Date;
  isTomorrow: boolean;
}
