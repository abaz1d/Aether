import type { AppSettings, ShortcutItem, TodoItem } from "../types";

export const DEFAULT_SETTINGS: AppSettings = {
  userName: "Teman",
  theme: "auto",
  heroScene: "antigravity",
  wallpaperPreset: "aurora",
  animateBackground: true,
  customWallpaper: "",
  glassBlur: 8,
  clock24h: true,
  showSeconds: false,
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

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function mergeDeep<T>(base: T, override: unknown): T {
  if (!isPlainObject(override) || !isPlainObject(base)) {
    return structuredClone(base);
  }
  const out = structuredClone(base) as Record<string, unknown>;
  for (const [key, val] of Object.entries(override)) {
    if (isPlainObject(val) && isPlainObject(out[key])) {
      out[key] = mergeDeep(out[key], val);
    } else if (val !== undefined) {
      out[key] = val;
    }
  }
  return out as T;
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
const VALID_SEARCH_ENGINES = new Set(["google", "duckduckgo", "github", "gitlab", "mdn"]);
const VALID_HERO_SCENES = new Set(["antigravity", "projector"]);

export async function getSettings(): Promise<AppSettings> {
  const saved = await getRaw<Partial<AppSettings>>("settings", {});
  // Users still on the old built-in stack list get the new default; custom lists stay untouched
  if (saved.dev && JSON.stringify(saved.dev.vaptTargets) === JSON.stringify(LEGACY_VAPT_TARGETS)) {
    const { vaptTargets: _legacy, ...restDev } = saved.dev;
    saved.dev = restDev as AppSettings["dev"];
  }
  const merged = mergeDeep(DEFAULT_SETTINGS, saved);
  if (!VALID_SEARCH_ENGINES.has(merged.searchEngine)) {
    merged.searchEngine = "google";
  }
  if (!VALID_HERO_SCENES.has(merged.heroScene)) {
    merged.heroScene = "antigravity";
  }
  return merged;
}

export type PartialAppSettings = Partial<
  Omit<AppSettings, "sholat" | "weatherLocation" | "dev">
> & {
  sholat?: Partial<AppSettings["sholat"]>;
  weatherLocation?: Partial<AppSettings["weatherLocation"]>;
  dev?: Partial<AppSettings["dev"]>;
};

export async function saveSettings(partial: PartialAppSettings): Promise<AppSettings> {
  const current = await getSettings();
  const next = mergeDeep(current, partial);
  await setRaw("settings", next);
  return next;
}

export async function loadInitialTodos(): Promise<TodoItem[]> {
  const today = new Date().toISOString().slice(0, 10);
  const lastTodoDate = await getRaw("todoLastDate", today);
  let savedTodos = await getRaw<TodoItem[]>("todos", []);

  if (lastTodoDate !== today) {
    savedTodos = savedTodos
      .filter((t) => t.pinned || !t.done)
      .map((t) => (t.pinned ? { ...t, done: false } : t));
    await setRaw("todos", savedTodos);
    await setRaw("todoLastDate", today);
  }
  return savedTodos;
}

export async function resetAllStorage(): Promise<{
  settings: AppSettings;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
}> {
  const settings = structuredClone(DEFAULT_SETTINGS);
  const shortcuts = structuredClone(DEFAULT_SHORTCUTS);
  const todos: TodoItem[] = [];
  await setRaw("settings", settings);
  await setRaw("shortcuts", shortcuts);
  await setRaw("todos", todos);
  return { settings, shortcuts, todos };
}
