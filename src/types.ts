export type ThemeMode = "auto" | "light" | "dark";
export type CharacterPreset = "boy" | "girl" | "hijab";
export type WallpaperPreset =
  | "orbit"
  | "aboutyou"
  | "beacon"
  | "aurora"
  | "prism"
  | "ocean"
  | "sunset"
  | "emerald"
  | "picsum"
  | "custom";
export type SearchEngineId =
  | "google"
  | "bing"
  | "duckduckgo"
  | "brave"
  | "perplexity"
  | "youtube"
  | "github"
  | "gitlab"
  | "mdn";
export type WorkspaceTabId = "todo" | "shortcuts" | "ai";
export type WeatherUnit = "C" | "F";
export type SholatMode = "indonesia" | "international";
export type LocationSource = "default" | "gps" | "ip" | "manual";
export type WeatherMood = "none" | "clear" | "cloudy" | "fog" | "rain" | "storm" | "night";

export interface WeatherLocation {
  name: string;
  latitude: number;
  longitude: number;
  source: LocationSource;
}

export interface SholatSettings {
  enabled: boolean;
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

export interface DevSettings {
  githubToken: string;
  githubUsername: string;
  gitlabUrl: string;
  gitlabToken: string;
  localhostPorts: number[];
  vaptTargets: string[];
  weatherReactiveBg: boolean;
}

export interface AppSettings {
  userName: string;
  character: CharacterPreset;
  theme: ThemeMode;
  wallpaperPreset: WallpaperPreset;
  animateBackground: boolean;
  customWallpaper: string;
  glassBlur: number;
  clock24h: boolean;
  showSeconds: boolean;
  showGreeting: boolean;
  voiceLang: VoiceLang;
  searchEngine: SearchEngineId;
  activeWorkspaceTab: WorkspaceTabId;
  weatherUnit: WeatherUnit;
  useGPS: boolean;
  weatherLocation: WeatherLocation;
  sholat: SholatSettings;
  dev: DevSettings;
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

export interface HourlyForecastPoint {
  timeIso: string;
  hourLabel: string;
  tempC: number;
  weatherCode: number;
  precipProb: number;
}

export interface WeatherData {
  latitude: number;
  longitude: number;
  tempC: number;
  apparentTempC?: number;
  weatherCode: number;
  isDay: number;
  hourly: HourlyForecastPoint[];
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

export type VoiceLang = "id-ID" | "en-US";

export interface NextPrayerInfo {
  key: "subuh" | "dzuhur" | "ashar" | "maghrib" | "isya";
  label: string;
  timeStr: string;
  target: Date;
  isTomorrow: boolean;
}

export interface CommitBullet {
  id: string;
  source: "github" | "gitlab";
  repo: string;
  message: string;
  sha: string;
  url?: string;
  timestamp: string;
}

export interface CommitFeedResult {
  bullets: CommitBullet[];
  scopeLabel: string;
  warnings: string[];
  fetchedAt: number;
}

export interface VulnerabilityItem {
  id: string;
  summary: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "INFO";
  url: string;
  published?: string;
}

export interface VaptWatchResult {
  target: string;
  label: string;
  statusText: string;
  vulns: VulnerabilityItem[];
  error?: string;
}

export interface PortCheckResult {
  port: number;
  alive: boolean;
  latencyMs: number | null;
  /** Only filled when the page may read the response (installed extension with localhost host access). */
  title?: string | null;
  framework?: string | null;
  httpStatus?: number | null;
}

export interface NetworkStatusResult {
  online: boolean;
  publicIp: string;
  ispOrOrg: string;
  cityCountry: string;
  localIp: string | null;
  latencyMs: number | null;
  effectiveType: string | null;
  downlinkMbps: number | null;
  checkedAt: number;
}

export type GitLabMrRole = "review" | "assigned" | "mine";

export interface GitLabMergeRequestItem {
  id: number;
  iid: number;
  projectId: number;
  sourceProjectId: number;
  repo: string;
  title: string;
  url: string;
  draft: boolean;
  author: string;
  sourceBranch: string;
  targetBranch: string;
  hasConflicts: boolean;
  /** GitLab's detailed_merge_status (e.g. "mergeable", "ci_must_pass"), falling back to merge_status. */
  mergeStatus: string | null;
  updatedAt: string;
  roles: GitLabMrRole[];
  /** Latest pipeline status for the MR's source branch, when one was found. */
  pipelineStatus: string | null;
}

export interface GitLabPipelineItem {
  id: number;
  projectId: number;
  repo: string;
  ref: string;
  status: string;
  url: string;
  sha: string;
  updatedAt: string;
  isMergeRequestPipeline: boolean;
}

export type GitLabWorkErrorKind = "auth" | "network" | "other";

export interface GitLabWorkResult {
  baseUrl: string;
  username: string | null;
  mrs: GitLabMergeRequestItem[];
  /** Latest pipeline per branch that needs attention: failed or still running. */
  pipelines: GitLabPipelineItem[];
  failedPipelines: number;
  warnings: string[];
  errorKind: GitLabWorkErrorKind | null;
  fetchedAt: number;
}
