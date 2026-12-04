import type { AppSettings, ShortcutItem, TodoItem } from "../types";
import { SEARCH_ENGINES } from "./search";
import { formatYmd } from "./sholatCore";

export const DEFAULT_SETTINGS: AppSettings = {
  userName: "Teman",
  character: "boy",
  theme: "auto",
  wallpaperPreset: "orbit",
  animateBackground: true,
  customWallpaper: "",
  glassBlur: 8,
  clock24h: true,
  showSeconds: false,
  showGreeting: true,
  voiceLang: "id-ID",
  searchEngine: "google",
  activeWorkspaceTab: "todo",
  weatherUnit: "C",
  useGPS: false,
  weatherLocation: {
    name: "Jakarta",
    latitude: -6.2088,
    longitude: 106.8456,
    source: "default",
  },
  sholat: {
    enabled: true,
    mode: "indonesia",
    cityId: "1301",
    cityName: "KOTA JAKARTA",
    latitude: -6.2088,
    longitude: 106.8456,
    source: "default",
    reminderMinutes: 10,
    fullScreenAlert: true,
    browserNotifications: true,
  },
  dev: {
    githubToken: "",
    githubUsername: "",
    gitlabUrl: "https://gitlab.com",
    gitlabToken: "",
    localhostPorts: [3000, 5173, 8080],
    vaptTargets: [
      "Go Fiber 2.52.9",
      "Lumen 9.1.5",
      "Nuxt 2.18.1",
      "Vue 2.7.16",
      "Vuetify 2.7.2",
      "SvelteKit 2.70.4",
      "Nuxt 3.21.6",
      "FastAPI",
      "Go 1.25.0",
      "Node.js 22",
    ],
    weatherReactiveBg: true,
  },
};

export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  { id: "sc-1", name: "GitHub", url: "https://github.com" },
  { id: "sc-2", name: "GitLab", url: "https://gitlab.com" },
  { id: "sc-3", name: "MDN Docs", url: "https://developer.mozilla.org" },
  { id: "sc-4", name: "DevDocs", url: "https://devdocs.io" },
  { id: "sc-5", name: "Gmail", url: "https://mail.google.com" },
  { id: "sc-6", name: "Quran.com", url: "https://quran.com" },
];

const hasChromeStorage =
  typeof chrome !== "undefined" && Boolean(chrome.storage?.local);

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function mergeDeep<T>(base: T, override: unknown): T {
  if (!isPlainObject(override) || !isPlainObject(base)) {
    return structuredClone(base);
  }
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [key, val] of Object.entries(override)) {
    if (UNSAFE_KEYS.has(key)) continue;
    if (isPlainObject(val) && isPlainObject(out[key])) {
      out[key] = mergeDeep(out[key], val);
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out as T;
}

export function sanitizeWallpaperUrl(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed || /["'\\\r\n]/.test(trimmed)) return "";
  if (/^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : "";
  } catch {
    return "";
  }
}

const VALID_SEARCH_ENGINES = new Set(Object.keys(SEARCH_ENGINES));
const VALID_CHARACTERS = new Set(["boy", "girl", "hijab"]);
const VALID_THEMES = new Set(["auto", "light", "dark"]);
const VALID_WALLPAPERS = new Set(["orbit", "aboutyou", "beacon", "aurora", "prism", "ocean", "sunset", "emerald", "picsum", "custom"]);

export function sanitizeSettings(raw: unknown): AppSettings {
  const merged = mergeDeep(DEFAULT_SETTINGS, raw);
  if (!VALID_SEARCH_ENGINES.has(merged.searchEngine)) merged.searchEngine = "google";
  if (!VALID_CHARACTERS.has(merged.character)) merged.character = "boy";
  if (!VALID_THEMES.has(merged.theme)) merged.theme = "auto";
  if (!VALID_WALLPAPERS.has(merged.wallpaperPreset)) merged.wallpaperPreset = "orbit";
  if (merged.weatherUnit !== "C" && merged.weatherUnit !== "F") merged.weatherUnit = "C";
  if (merged.voiceLang !== "id-ID" && merged.voiceLang !== "en-US") merged.voiceLang = "id-ID";

  merged.userName = typeof merged.userName === "string" ? merged.userName.slice(0, 64) : DEFAULT_SETTINGS.userName;
  merged.customWallpaper = sanitizeWallpaperUrl(merged.customWallpaper);
  merged.glassBlur = Number.isFinite(Number(merged.glassBlur))
    ? Math.min(24, Math.max(2, Number(merged.glassBlur)))
    : DEFAULT_SETTINGS.glassBlur;

  if (!Number.isFinite(Number(merged.weatherLocation.latitude))) {
    merged.weatherLocation.latitude = DEFAULT_SETTINGS.weatherLocation.latitude;
  }
  if (!Number.isFinite(Number(merged.weatherLocation.longitude))) {
    merged.weatherLocation.longitude = DEFAULT_SETTINGS.weatherLocation.longitude;
  }
  merged.sholat.enabled = Boolean(merged.sholat.enabled);
  if (!Number.isFinite(Number(merged.sholat.latitude))) {
    merged.sholat.latitude = DEFAULT_SETTINGS.sholat.latitude;
  }
  if (!Number.isFinite(Number(merged.sholat.longitude))) {
    merged.sholat.longitude = DEFAULT_SETTINGS.sholat.longitude;
  }
  merged.sholat.reminderMinutes = Number.isFinite(Number(merged.sholat.reminderMinutes))
    ? Math.max(0, Number(merged.sholat.reminderMinutes))
    : DEFAULT_SETTINGS.sholat.reminderMinutes;

  merged.dev.githubToken = typeof merged.dev.githubToken === "string" ? merged.dev.githubToken : "";
  merged.dev.githubUsername = typeof merged.dev.githubUsername === "string" ? merged.dev.githubUsername : "";
  merged.dev.gitlabUrl = typeof merged.dev.gitlabUrl === "string" && merged.dev.gitlabUrl.trim()
    ? merged.dev.gitlabUrl
    : DEFAULT_SETTINGS.dev.gitlabUrl;
  merged.dev.gitlabToken = typeof merged.dev.gitlabToken === "string" ? merged.dev.gitlabToken : "";

  merged.dev.vaptTargets = Array.isArray(merged.dev.vaptTargets)
    ? merged.dev.vaptTargets.filter((t): t is string => typeof t === "string" && t.trim().length > 0).map((t) => t.trim())
    : structuredClone(DEFAULT_SETTINGS.dev.vaptTargets);
  if (merged.dev.vaptTargets.length === 0) {
    merged.dev.vaptTargets = structuredClone(DEFAULT_SETTINGS.dev.vaptTargets);
  }

  merged.dev.localhostPorts = Array.isArray(merged.dev.localhostPorts)
    ? Array.from(
        new Set(
          merged.dev.localhostPorts
            .map((p) => Number(p))
            .filter((p) => Number.isInteger(p) && p >= 1 && p <= 65535),
        ),
      ).sort((a, b) => a - b)
    : structuredClone(DEFAULT_SETTINGS.dev.localhostPorts);
  if (merged.dev.localhostPorts.length === 0) {
    merged.dev.localhostPorts = structuredClone(DEFAULT_SETTINGS.dev.localhostPorts);
  }

  return merged;
}

export function sanitizeShortcuts(raw: unknown): ShortcutItem[] {
  if (!Array.isArray(raw)) return structuredClone(DEFAULT_SHORTCUTS);
  const valid: ShortcutItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    if (typeof item.id !== "string" || typeof item.name !== "string" || typeof item.url !== "string") continue;
    try {
      const parsed = new URL(item.url);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        valid.push({ id: item.id, name: item.name.slice(0, 60), url: parsed.href });
      }
    } catch {
      // Skip invalid URLs
    }
  }
  return valid;
}

export function sanitizeTodos(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return [];
  const valid: TodoItem[] = [];
  for (const item of raw) {
    if (!isPlainObject(item) || typeof item.id !== "string" || typeof item.text !== "string") continue;
    valid.push({
      id: item.id,
      text: item.text.slice(0, 240),
      done: Boolean(item.done),
      pinned: Boolean(item.pinned),
    });
  }
  return valid;
}

export async function getRaw<T>(key: string, fallback: T): Promise<T> {
  if (hasChromeStorage) {
    const result = await chrome!.storage!.local!.get(key);
    return result[key] !== undefined ? (result[key] as T) : fallback;
  }
  try {
    const raw = localStorage.getItem(`lgtab_${key}`);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function setRaw<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage) {
    await chrome!.storage!.local!.set({ [key]: value });
    return;
  }
  try {
    localStorage.setItem(`lgtab_${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in standalone preview
  }
}

const LEGACY_VAPT_TARGETS = ["Node.js 22", "Go 1.22", "SvelteKit"];

export async function getSettings(): Promise<AppSettings> {
  const saved = await getRaw<Record<string, unknown>>("settings", {});
  // Users still on the old built-in stack list get the new default; custom lists stay untouched
  if (isPlainObject(saved) && isPlainObject(saved.dev) && JSON.stringify(saved.dev.vaptTargets) === JSON.stringify(LEGACY_VAPT_TARGETS)) {
    const { vaptTargets: _legacy, ...restDev } = saved.dev;
    saved.dev = restDev;
  }
  return sanitizeSettings(saved);
}

export type PartialAppSettings = Partial<
  Omit<AppSettings, "sholat" | "weatherLocation" | "dev">
> & {
  sholat?: Partial<AppSettings["sholat"]>;
  weatherLocation?: Partial<AppSettings["weatherLocation"]>;
  dev?: Partial<AppSettings["dev"]>;
};

let settingsWriteQueue: Promise<unknown> = Promise.resolve();

function enqueueSettingsOp<T>(fn: () => Promise<T>): Promise<T> {
  const next = settingsWriteQueue.then(fn, fn);
  settingsWriteQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function saveSettings(partial: PartialAppSettings | unknown): Promise<AppSettings> {
  return enqueueSettingsOp(async () => {
    const current = await getSettings();
    const next = sanitizeSettings(mergeDeep(current, partial));
    await setRaw("settings", next);
    return next;
  });
}

export async function loadInitialTodos(now = new Date()): Promise<TodoItem[]> {
  const today = formatYmd(now);
  const lastTodoDate = await getRaw("todoLastDate", today);
  let savedTodos = sanitizeTodos(await getRaw<TodoItem[]>("todos", []));

  if (lastTodoDate !== today) {
    savedTodos = savedTodos
      .filter((t) => t.pinned || !t.done)
      .map((t) => (t.pinned ? { ...t, done: false } : t));
    await setRaw("todos", savedTodos);
    await setRaw("todoLastDate", today);
  }
  return savedTodos;
}

export function resetAllStorage(): Promise<{
  settings: AppSettings;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
}> {
  return enqueueSettingsOp(async () => {
    const settings = structuredClone(DEFAULT_SETTINGS);
    const shortcuts = structuredClone(DEFAULT_SHORTCUTS);
    const todos: TodoItem[] = [];
    await setRaw("settings", settings);
    await setRaw("shortcuts", shortcuts);
    await setRaw("todos", todos);
    return { settings, shortcuts, todos };
  });
}
