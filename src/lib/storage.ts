import type { AppSettings, ShortcutItem, TodoItem } from "../types";

export const DEFAULT_SETTINGS: AppSettings = {
  userName: "Teman",
  theme: "auto",
  wallpaperPreset: "aurora",
  animateBackground: true,
  customWallpaper: "",
  glassBlur: 8,
  clock24h: true,
  showSeconds: false,
  searchEngine: "google",
  activeWorkspaceTab: "shortcuts",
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
};

export const DEFAULT_SHORTCUTS: ShortcutItem[] = [
  { id: "sc-1", name: "YouTube", url: "https://www.youtube.com" },
  { id: "sc-2", name: "GitHub", url: "https://github.com" },
  { id: "sc-3", name: "Gmail", url: "https://mail.google.com" },
  { id: "sc-4", name: "Drive", url: "https://drive.google.com" },
  { id: "sc-5", name: "Calendar", url: "https://calendar.google.com" },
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

export async function getSettings(): Promise<AppSettings> {
  const saved = await getRaw<Partial<AppSettings>>("settings", {});
  return mergeDeep(DEFAULT_SETTINGS, saved);
}

export async function saveSettings(
  partial: Partial<Omit<AppSettings, "sholat" | "weatherLocation">> & {
    sholat?: Partial<AppSettings["sholat"]>;
    weatherLocation?: Partial<AppSettings["weatherLocation"]>;
  },
): Promise<AppSettings> {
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
