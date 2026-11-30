import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { HeroCenterCard } from "./components/bento/HeroCenterCard";
import { ConditionSimulator } from "./components/ConditionSimulator";
import { PrayerAlertDialog } from "./components/PrayerAlertDialog";
import { PrePrayerToast } from "./components/PrePrayerToast";
import { SettingsDialog, type SettingsFocusSection } from "./components/SettingsDialog";
import { SholatCityDialog } from "./components/SholatCityDialog";
import { VaptTicker } from "./components/VaptTicker";
import { WallpaperLayer } from "./components/WallpaperLayer";
import { fetchDailyCommitSummary, hasCommitSourceConfigured } from "./lib/commits";
import { fetchGitLabWork } from "./lib/gitlabWork";
import { requestHostAccess } from "./lib/hostAccess";
import { checkLocalhostPorts, checkNetworkStatus } from "./lib/devUtils";
import { resolveLocation } from "./lib/location";
import {
  formatYmd,
  loadPrayerSchedules,
  PRAYER_QUOTES,
  resolveNextPrayer,
  resolveSholatForLocation,
} from "./lib/sholat";
import {
  DEFAULT_SETTINGS,
  DEFAULT_SHORTCUTS,
  getRaw,
  getSettings,
  loadInitialTodos,
  resetAllStorage,
  sanitizeSettings,
  sanitizeShortcuts,
  sanitizeTodos,
  saveSettings,
  setRaw,
  type PartialAppSettings,
} from "./lib/storage";
import { fetchGlobalSecurityFeed, fetchVaptWatch } from "./lib/vapt";
import {
  applyWeatherSimulation,
  fetchWeather,
  matchCachedWeather,
  resolveWeatherMood,
  resolveWeatherSceneProfile,
  type SimTimeOfDay,
  type SimWeatherKind,
} from "./lib/weather";
import type {
  AppSettings,
  CitySearchResult,
  CommitFeedResult,
  GitLabWorkResult,
  DetectedLocation,
  IndonesiaCity,
  NetworkStatusResult,
  PortCheckResult,
  PrayerSchedule,
  SearchEngineId,
  ShortcutItem,
  ThemeMode,
  TodoItem,
  VaptWatchResult,
  VulnerabilityItem,
  WallpaperPreset,
  WeatherData,
} from "./types";

const THEME_ORDER: ThemeMode[] = ["auto", "light", "dark"];

export function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(DEFAULT_SHORTCUTS);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherOffline, setWeatherOffline] = useState(false);

  const [todaySchedule, setTodaySchedule] = useState<PrayerSchedule | null>(null);
  const [tomorrowSchedule, setTomorrowSchedule] = useState<PrayerSchedule | null>(null);
  const [prayerEpoch, setPrayerEpoch] = useState(0);

  const [commitFeed, setCommitFeed] = useState<CommitFeedResult | null>(null);
  const [commitsLoading, setCommitsLoading] = useState(false);
  const [gitlabWork, setGitlabWork] = useState<GitLabWorkResult | null>(null);
  const [gitlabWorkLoading, setGitlabWorkLoading] = useState(false);

  const [vaptResults, setVaptResults] = useState<VaptWatchResult[]>([]);
  const [kevItems, setKevItems] = useState<VulnerabilityItem[]>([]);
  const [vaptLoading, setVaptLoading] = useState(false);

  const [portResults, setPortResults] = useState<PortCheckResult[]>([]);
  const [portsLoading, setPortsLoading] = useState(false);

  const [networkStatus, setNetworkStatus] = useState<NetworkStatusResult | null>(null);
  const [networkLoading, setNetworkLoading] = useState(false);

  const [prePrayerToast, setPrePrayerToast] = useState<{
    label: string;
    timeStr: string;
    minutesLeft: number;
  } | null>(null);
  const [prayerAlert, setPrayerAlert] = useState<{
    city: string;
    label: string;
    timeStr: string;
    quoteIndex: number;
  } | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocus, setSettingsFocus] = useState<SettingsFocusSection>(null);
  const [cityDialogOpen, setCityDialogOpen] = useState(false);
  const [simTime, setSimTime] = useState<SimTimeOfDay | null>(null);
  const [simWeather, setSimWeather] = useState<SimWeatherKind | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const todosRef = useRef(todos);
  todosRef.current = todos;
  const lastPreKeyRef = useRef("");
  const lastMainKeyRef = useRef("");

  // Layout effect + hydrated gate: the saved theme/blur land in the same commit as the first
  // real paint, so there is no flash of the default (auto/aurora) look.
  const themeAppliedRef = useRef(false);
  useLayoutEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const theme = settings.theme || "auto";
    root.style.setProperty("--lg-blur", `${Number(settings.glassBlur) || 8}px`);
    root.setAttribute("data-boot-wp", settings.wallpaperPreset);

    // A theme switch repaints every glass layer at once while some parts transition and others
    // jump, which reads as a glitch. A view transition snapshots the old look and cross-fades
    // to the new one instead. The first application (hydration) stays instant.
    const applyTheme = () => root.setAttribute("data-theme", theme);
    const doc = document as Document & { startViewTransition?: (update: () => void) => unknown };
    const canAnimate =
      themeAppliedRef.current &&
      root.getAttribute("data-theme") !== theme &&
      typeof doc.startViewTransition === "function" &&
      !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (canAnimate) {
      doc.startViewTransition!(applyTheme);
    } else {
      applyTheme();
    }
    themeAppliedRef.current = true;

    try {
      // Mirrored for public/boot.js so the very first frame of the next tab already matches
      localStorage.setItem("lgtab_theme", theme);
      localStorage.setItem("lgtab_wp", settings.wallpaperPreset);
    } catch {
      // storage unavailable: harmless
    }
  }, [hydrated, settings.theme, settings.glassBlur, settings.wallpaperPreset]);

  const loadWeather = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    try {
      const data = await fetchWeather(cfg.weatherLocation, forceRefresh);
      setWeather((prev) =>
        prev &&
        prev.fetchedAt === data.fetchedAt &&
        prev.latitude === data.latitude &&
        prev.longitude === data.longitude
          ? prev
          : data,
      );
      setWeatherOffline(false);
    } catch {
      setWeatherOffline(true);
    }
  }, []);

  const loadSholat = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    try {
      const { today, tomorrow } = await loadPrayerSchedules(cfg.sholat, forceRefresh);
      setTodaySchedule(today);
      setTomorrowSchedule(tomorrow);
    } catch {
      // Keep previous schedule silently
    }
  }, []);

  const loadCommits = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    if (!hasCommitSourceConfigured(cfg.dev)) {
      setCommitFeed(null);
      return;
    }
    setCommitsLoading(true);
    try {
      const result = await fetchDailyCommitSummary(cfg.dev, forceRefresh);
      setCommitFeed(result);
    } finally {
      setCommitsLoading(false);
    }
  }, []);

  const loadGitLabWork = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    if (!cfg.dev.gitlabToken.trim()) {
      setGitlabWork(null);
      return;
    }
    setGitlabWorkLoading(true);
    try {
      setGitlabWork(await fetchGitLabWork(cfg.dev, forceRefresh));
    } finally {
      setGitlabWorkLoading(false);
    }
  }, []);

  const loadVapt = useCallback(async (targets: string[], forceRefresh = false, githubToken = "") => {
    setVaptLoading(true);
    try {
      const [items, globalFeed] = await Promise.all([
        fetchVaptWatch(targets, forceRefresh),
        fetchGlobalSecurityFeed(forceRefresh, githubToken),
      ]);
      setVaptResults(items);
      setKevItems(globalFeed);
    } finally {
      setVaptLoading(false);
    }
  }, []);

  const loadPorts = useCallback(async (ports: number[]) => {
    setPortsLoading(true);
    try {
      const results = await checkLocalhostPorts(ports);
      setPortResults(results);
    } finally {
      setPortsLoading(false);
    }
  }, []);

  const loadNetwork = useCallback(async (forceRefresh = false) => {
    setNetworkLoading(true);
    try {
      const status = await checkNetworkStatus(forceRefresh);
      setNetworkStatus(status);
    } finally {
      setNetworkLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const [loadedSettings, loadedShortcuts, loadedTodos, rawWeatherCache] = await Promise.all([
        getSettings(),
        getRaw<ShortcutItem[]>("shortcuts", structuredClone(DEFAULT_SHORTCUTS)),
        loadInitialTodos(),
        getRaw<WeatherData | null>("weatherCache", null),
      ]);
      if (!active) return;

      const cachedWeather = matchCachedWeather(rawWeatherCache, loadedSettings.weatherLocation);
      setSettings(loadedSettings);
      setShortcuts(loadedShortcuts);
      setTodos(loadedTodos);
      if (cachedWeather) setWeather(cachedWeather);
      setHydrated(true);

      // Stagger secondary background polls after the 1st-second intro animation settles
      window.setTimeout(() => {
        if (!active) return;
        void loadWeather(loadedSettings);
        if (loadedSettings.sholat.enabled) void loadSholat(loadedSettings);
        void loadNetwork();
      }, 450);

      const needsAutoDetect =
        Boolean(loadedSettings.useGPS) || loadedSettings.weatherLocation.source === "default";
      if (!needsAutoDetect) return;

      await new Promise((r) => window.setTimeout(r, 900));
      if (!active) return;

      try {
        const detected = await resolveLocation({ preferGPS: Boolean(loadedSettings.useGPS) });
        if (!active) return;

        let nextCfg = loadedSettings;
        const locChanged =
          detected.latitude !== loadedSettings.weatherLocation.latitude ||
          detected.longitude !== loadedSettings.weatherLocation.longitude ||
          detected.source !== loadedSettings.weatherLocation.source;

        if (locChanged) {
          nextCfg = await saveSettings({
            weatherLocation: {
              name: detected.name,
              latitude: detected.latitude,
              longitude: detected.longitude,
              source: detected.source,
            },
          });
          if (!active) return;
          setSettings(nextCfg);
          void loadWeather(nextCfg, true);
        }

        if (
          nextCfg.sholat.enabled &&
          (nextCfg.sholat.source === "default" ||
            (nextCfg.useGPS && nextCfg.sholat.source !== "manual"))
        ) {
          const sholatChanged =
            detected.latitude !== nextCfg.sholat.latitude ||
            detected.longitude !== nextCfg.sholat.longitude ||
            detected.source !== nextCfg.sholat.source;
          if (sholatChanged) {
            const nextSholat = await resolveSholatForLocation(nextCfg.sholat, detected);
            nextCfg = await saveSettings({ sholat: nextSholat });
            if (!active) return;
            setSettings(nextCfg);
            void loadSholat(nextCfg, true);
          }
        }
      } catch {
        // Keep saved/default location silently when offline or denied
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, [loadWeather, loadSholat, loadNetwork]);

  // Defer non-urgent dev feeds slightly on initial mount so the opening drop animation stays 60fps
  const commitConfigKey = `${settings.dev.githubToken}|${settings.dev.githubUsername}|${settings.dev.gitlabUrl}|${settings.dev.gitlabToken}`;
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => void loadCommits(settingsRef.current), 750);
    return () => window.clearTimeout(t);
  }, [hydrated, commitConfigKey, loadCommits]);

  const gitlabWorkKey = `${settings.dev.gitlabUrl}|${settings.dev.gitlabToken}`;
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => void loadGitLabWork(settingsRef.current), 1000);
    return () => window.clearTimeout(t);
  }, [hydrated, gitlabWorkKey, loadGitLabWork]);

  const vaptConfigKey = settings.dev.vaptTargets.join("|");
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(
      () => void loadVapt(settingsRef.current.dev.vaptTargets, false, settingsRef.current.dev.githubToken),
      850,
    );
    return () => window.clearTimeout(t);
  }, [hydrated, vaptConfigKey, loadVapt]);

  const portConfigKey = settings.dev.localhostPorts.join(",");
  useEffect(() => {
    if (!hydrated) return;
    const t = window.setTimeout(() => void loadPorts(settingsRef.current.dev.localhostPorts), 950);
    return () => window.clearTimeout(t);
  }, [hydrated, portConfigKey, loadPorts]);

  const nextPrayer = useMemo(
    () => resolveNextPrayer(new Date(), todaySchedule, tomorrowSchedule),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todaySchedule, tomorrowSchedule, prayerEpoch],
  );

  // Schedule exact boundary timers for pre-prayer toast & prayer transition (no 1s App re-render)
  useEffect(() => {
    if (!hydrated || !settings.sholat.enabled || !todaySchedule || !nextPrayer) {
      if (!settings.sholat.enabled) {
        setPrePrayerToast(null);
        setPrayerAlert(null);
      }
      return;
    }

    const nowMs = Date.now();
    const targetMs = nextPrayer.target.getTime();
    const reminderMinutes = Number(settings.sholat.reminderMinutes || 0);
    const todayKey = formatYmd(nextPrayer.target);
    const timers: number[] = [];

    if (reminderMinutes > 0) {
      const preMs = targetMs - reminderMinutes * 60000;
      const delay = preMs - nowMs;
      const showPre = () => {
        const preKey = `${todayKey}:${nextPrayer.key}:pre`;
        if (lastPreKeyRef.current !== preKey) {
          lastPreKeyRef.current = preKey;
          setPrePrayerToast({
            label: nextPrayer.label,
            timeStr: nextPrayer.timeStr,
            minutesLeft: reminderMinutes,
          });
        }
      };

      if (delay <= 0 && targetMs - nowMs > 0 && Math.ceil((targetMs - nowMs) / 60000) <= reminderMinutes) {
        showPre();
      } else if (delay > 0 && delay < 24 * 60 * 60 * 1000) {
        timers.push(window.setTimeout(showPre, delay));
      }
    }

    const arrivalDelay = Math.max(0, targetMs - nowMs);
    if (arrivalDelay < 24 * 60 * 60 * 1000) {
      timers.push(
        window.setTimeout(() => {
          const mainKey = `${todayKey}:${nextPrayer.key}:main`;
          if (lastMainKeyRef.current !== mainKey) {
            lastMainKeyRef.current = mainKey;
            setPrePrayerToast(null);
            if (settingsRef.current.sholat.fullScreenAlert) {
              setPrayerAlert({
                city: todaySchedule.cityName || settingsRef.current.sholat.cityName || "LOKASI ANDA",
                label: nextPrayer.label,
                timeStr: nextPrayer.timeStr,
                quoteIndex: Math.floor(Math.random() * PRAYER_QUOTES.length),
              });
            }
          }
          setPrayerEpoch((e) => e + 1);
          void loadSholat(settingsRef.current, true);
        }, arrivalDelay + 200),
      );
    }

    return () => {
      for (const id of timers) window.clearTimeout(id);
    };
  }, [hydrated, settings.sholat.enabled, todaySchedule, nextPrayer, settings.sholat.reminderMinutes, loadSholat]);

  const handleUpdateSettings = useCallback(
    async (partial: PartialAppSettings) => {
      const next = await saveSettings(partial);
      setSettings(next);
      if (partial.sholat?.enabled) {
        void loadSholat(next);
      }
    },
    [loadSholat],
  );

  const handleCycleTheme = useCallback(async () => {
    const idx = THEME_ORDER.indexOf(settingsRef.current.theme);
    const nextTheme = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    const next = await saveSettings({ theme: nextTheme });
    setSettings(next);
  }, []);

  const handleSelectWallpaper = useCallback(async (preset: WallpaperPreset) => {
    const next = await saveSettings({ wallpaperPreset: preset });
    setSettings(next);
  }, []);

  const handleToggleWeatherReactive = useCallback(async () => {
    const next = await saveSettings({
      dev: { weatherReactiveBg: !settingsRef.current.dev.weatherReactiveBg },
    });
    setSettings(next);
  }, []);

  const handleEngineChange = useCallback(async (engine: SearchEngineId) => {
    const next = await saveSettings({ searchEngine: engine });
    setSettings(next);
  }, []);

  const handleToggleGPS = useCallback(
    async (enabled: boolean) => {
      await handleUpdateSettings({ useGPS: enabled });
      if (!enabled) return;
      try {
        const detected = await resolveLocation({ preferGPS: true, bypassCache: true });
        let nextCfg = await saveSettings({
          useGPS: true,
          weatherLocation: {
            name: detected.name,
            latitude: detected.latitude,
            longitude: detected.longitude,
            source: detected.source,
          },
        });
        setSettings(nextCfg);
        void loadWeather(nextCfg, true);

        if (nextCfg.sholat.source !== "manual") {
          const nextSholat = await resolveSholatForLocation(nextCfg.sholat, detected);
          nextCfg = await saveSettings({ sholat: nextSholat });
          setSettings(nextCfg);
          void loadSholat(nextCfg, true);
        }
      } catch (err) {
        await handleUpdateSettings({ useGPS: false });
        throw err;
      }
    },
    [handleUpdateSettings, loadWeather, loadSholat],
  );

  const handleSelectWeatherCity = useCallback(
    async (city: CitySearchResult) => {
      const nextCfg = await saveSettings({
        useGPS: false,
        weatherLocation: {
          name: city.name,
          latitude: city.latitude,
          longitude: city.longitude,
          source: "manual",
        },
      });
      setSettings(nextCfg);
      await loadWeather(nextCfg, true);
    },
    [loadWeather],
  );

  const handleSelectIndonesiaSholatCity = useCallback(
    async (city: IndonesiaCity) => {
      const nextCfg = await saveSettings({
        sholat: {
          ...settingsRef.current.sholat,
          mode: "indonesia",
          cityId: city.id,
          cityName: city.lokasi,
          source: "manual",
        },
      });
      setSettings(nextCfg);
      await loadSholat(nextCfg, true);
    },
    [loadSholat],
  );

  const handleSelectGlobalSholatCity = useCallback(
    async (city: CitySearchResult) => {
      const nextCfg = await saveSettings({
        sholat: {
          ...settingsRef.current.sholat,
          mode: "international",
          cityName: city.name,
          latitude: city.latitude,
          longitude: city.longitude,
          source: "manual",
        },
      });
      setSettings(nextCfg);
      await loadSholat(nextCfg, true);
    },
    [loadSholat],
  );

  const handleDetectedSholatLocation = useCallback(
    async (detected: DetectedLocation) => {
      const nextSholat = await resolveSholatForLocation(settingsRef.current.sholat, detected);
      const nextCfg = await saveSettings({ sholat: nextSholat });
      setSettings(nextCfg);
      await loadSholat(nextCfg, true);
    },
    [loadSholat],
  );

  const handleAddVaptTarget = useCallback(async (target: string) => {
    const cleaned = target.trim();
    if (!cleaned) return;
    const prev = settingsRef.current.dev.vaptTargets;
    if (prev.some((t) => t.toLowerCase() === cleaned.toLowerCase())) return;
    const next = await saveSettings({ dev: { vaptTargets: [...prev, cleaned] } });
    setSettings(next);
  }, []);

  const handleRemoveVaptTarget = useCallback(async (target: string) => {
    const prev = settingsRef.current.dev.vaptTargets;
    const next = await saveSettings({
      dev: { vaptTargets: prev.filter((t) => t !== target) },
    });
    setSettings(next);
  }, []);

  const handleAddLocalhostPort = useCallback(async (port: number) => {
    const prev = settingsRef.current.dev.localhostPorts;
    if (prev.includes(port)) return;
    const updated = [...prev, port].sort((a, b) => a - b);
    const next = await saveSettings({ dev: { localhostPorts: updated } });
    setSettings(next);
  }, []);

  const handleRemoveLocalhostPort = useCallback(async (port: number) => {
    const prev = settingsRef.current.dev.localhostPorts;
    const next = await saveSettings({
      dev: { localhostPorts: prev.filter((p) => p !== port) },
    });
    setSettings(next);
  }, []);

  const handleImportBackup = useCallback(
    async (data: { settings?: unknown; shortcuts?: unknown; todos?: unknown }) => {
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("Invalid backup payload");
      }
      if (data.settings !== undefined) {
        const sanitized = sanitizeSettings(data.settings);
        await setRaw("settings", sanitized);
        setSettings(sanitized);
        void loadWeather(sanitized, true);
        if (sanitized.sholat.enabled) void loadSholat(sanitized, true);
      }
      if (Array.isArray(data.shortcuts)) {
        const validShortcuts = sanitizeShortcuts(data.shortcuts);
        setShortcuts(validShortcuts);
        await setRaw("shortcuts", validShortcuts);
      }
      if (Array.isArray(data.todos)) {
        const validTodos = sanitizeTodos(data.todos);
        setTodos(validTodos);
        await setRaw("todos", validTodos);
      }
    },
    [loadWeather, loadSholat],
  );

  const handleResetAll = useCallback(async () => {
    const fresh = await resetAllStorage();
    setSettings(fresh.settings);
    setShortcuts(fresh.shortcuts);
    setTodos(fresh.todos);
    void loadWeather(fresh.settings, true);
    void loadSholat(fresh.settings, true);
  }, [loadWeather, loadSholat]);

  const handlePreviewPrayerAlert = useCallback(() => {
    const target = nextPrayer ?? { label: "Dzuhur", timeStr: "11:48" };
    setPrayerAlert({
      city: todaySchedule?.cityName || settingsRef.current.sholat.cityName || "KOTA JAKARTA",
      label: target.label,
      timeStr: target.timeStr,
      quoteIndex: Math.floor(Math.random() * PRAYER_QUOTES.length),
    });
  }, [nextPrayer, todaySchedule]);

  const handlePreviewPrePrayerToast = useCallback(() => {
    const target = nextPrayer ?? { label: "Dzuhur", timeStr: "11:48" };
    setPrePrayerToast({
      label: target.label,
      timeStr: target.timeStr,
      minutesLeft: settingsRef.current.sholat.reminderMinutes || 10,
    });
  }, [nextPrayer]);

  const handlePreviewPrayerNotification = useCallback(async (): Promise<string | null> => {
    const target = nextPrayer ?? { label: "Dzuhur", timeStr: "11:48" };
    const city = todaySchedule?.cityName || settingsRef.current.sholat.cityName || "KOTA JAKARTA";
    const title = `Waktu Sholat ${target.label} Telah Tiba`;
    const message = `${target.timeStr} • ${city}. Mari tunaikan sholat.`;

    if (typeof chrome !== "undefined" && chrome?.notifications?.create) {
      chrome.notifications.create(`sim-prayer-${Date.now()}`, {
        type: "basic",
        iconUrl: "icons/icon-128.png",
        title,
        message,
        priority: 2,
      });
      return null;
    }

    if (typeof Notification === "undefined") {
      return "Browser tidak mendukung Web Notification.";
    }
    const permission =
      Notification.permission === "default"
        ? await Notification.requestPermission()
        : Notification.permission;
    if (permission !== "granted") {
      return "Izin notifikasi ditolak browser.";
    }
    new Notification(title, { body: message, icon: "/icons/icon-128.png" });
    return null;
  }, [nextPrayer, todaySchedule]);

  const handleOpenWeatherSettings = useCallback(() => {
    setSettingsFocus("weather");
    setSettingsOpen(true);
  }, []);

  const handleOpenDevSettings = useCallback(() => {
    setSettingsFocus("dev");
    setSettingsOpen(true);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setSettingsFocus(null);
    setSettingsOpen(true);
  }, []);

  // Todos are written straight through the ref so two quick palette actions never overwrite each other
  const handleAddTodo = useCallback(async (text: string) => {
    const clean = text.trim().slice(0, 240);
    if (!clean) return;
    const next: TodoItem[] = [
      ...todosRef.current,
      {
        id: `td-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        text: clean,
        done: false,
        pinned: false,
      },
    ];
    todosRef.current = next;
    setTodos(next);
    await setRaw("todos", next);
  }, []);

  const handleToggleTodo = useCallback(async (id: string) => {
    const next = todosRef.current.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    todosRef.current = next;
    setTodos(next);
    await setRaw("todos", next);
  }, []);

  const handleRefreshCommits = useCallback(
    () => void loadCommits(settingsRef.current, true),
    [loadCommits],
  );
  const handleRefreshGitLabWork = useCallback(
    () => void loadGitLabWork(settingsRef.current, true),
    [loadGitLabWork],
  );
  // Must start inside the click handler: chrome.permissions.request needs a user gesture
  const handleGrantGitLabAccess = useCallback(async () => {
    const granted = await requestHostAccess(settingsRef.current.dev.gitlabUrl);
    if (granted) await loadGitLabWork(settingsRef.current, true);
  }, [loadGitLabWork]);
  const handleRefreshVapt = useCallback(
    () => void loadVapt(settingsRef.current.dev.vaptTargets, true, settingsRef.current.dev.githubToken),
    [loadVapt],
  );
  const handleRefreshPorts = useCallback(
    () => void loadPorts(settingsRef.current.dev.localhostPorts),
    [loadPorts],
  );

  const { weather: effectiveWeather, simulatedHour } = useMemo(
    () => applyWeatherSimulation(weather, simTime, simWeather),
    [weather, simTime, simWeather],
  );
  const isSimulating = simTime !== null || simWeather !== null;
  const weatherMood = useMemo(
    () => resolveWeatherMood(effectiveWeather, settings.dev.weatherReactiveBg || isSimulating),
    [effectiveWeather, settings.dev.weatherReactiveBg, isSimulating],
  );
  const weatherProfile = useMemo(() => {
    const hourNow = simulatedHour ?? new Date().getHours();
    const isDay = effectiveWeather ? Boolean(effectiveWeather.isDay) : hourNow >= 5 && hourNow < 18;
    return resolveWeatherSceneProfile(effectiveWeather?.weatherCode ?? 0, isDay, hourNow);
  }, [effectiveWeather, simulatedHour]);

  // Stable wrappers: inline arrows would defeat memo() on HeroCenterCard / VaptTicker / dialogs
  const onEngineChange = useCallback((e: SearchEngineId) => void handleEngineChange(e), [handleEngineChange]);
  const onCycleTheme = useCallback(() => void handleCycleTheme(), [handleCycleTheme]);
  const onSelectWallpaper = useCallback(
    (preset: WallpaperPreset) => void handleSelectWallpaper(preset),
    [handleSelectWallpaper],
  );
  const onToggleWeatherReactive = useCallback(
    () => void handleToggleWeatherReactive(),
    [handleToggleWeatherReactive],
  );
  const onAddPort = useCallback((p: number) => void handleAddLocalhostPort(p), [handleAddLocalhostPort]);
  const onRemovePort = useCallback((p: number) => void handleRemoveLocalhostPort(p), [handleRemoveLocalhostPort]);
  const onRefreshNetwork = useCallback(() => void loadNetwork(true), [loadNetwork]);
  const onAddVaptTarget = useCallback((t: string) => void handleAddVaptTarget(t), [handleAddVaptTarget]);
  const onRemoveVaptTarget = useCallback((t: string) => void handleRemoveVaptTarget(t), [handleRemoveVaptTarget]);
  const onDismissPreToast = useCallback(() => setPrePrayerToast(null), []);
  const onCloseSettings = useCallback(() => setSettingsOpen(false), []);
  const onOpenSholatCityDialog = useCallback(() => {
    setSettingsOpen(false);
    setCityDialogOpen(true);
  }, []);
  const onCloseCityDialog = useCallback(() => setCityDialogOpen(false), []);
  const onClosePrayerAlert = useCallback(() => setPrayerAlert(null), []);
  const onResetSimulation = useCallback(() => {
    setSimTime(null);
    setSimWeather(null);
  }, []);

  const companionHints = useMemo(() => {
    if (!settings.sholat.enabled) return [];
    const hints: string[] = [];
    if (nextPrayer) {
      hints.push(
        `${nextPrayer.isTomorrow ? "Subuh Besok" : nextPrayer.label} pukul ${nextPrayer.timeStr}`,
      );
    }
    const activePorts = portResults.filter((p) => p.alive).length;
    const totalAdvisories = vaptResults.reduce((sum, item) => sum + item.vulns.length, 0);
    hints.push(`${activePorts} port aktif • ${totalAdvisories} advisory VAPT`);
    const openTodos = todos.filter((t) => !t.done).length;
    hints.push(`${openTodos} task aktif • Tekan / untuk cari`);
    return hints;
  }, [settings.sholat.enabled, nextPrayer, portResults, vaptResults, todos]);

  // Wait for saved settings so the first paint already uses the user's theme and wallpaper
  if (!hydrated) return null;

  return (
    <>
      <WallpaperLayer
        preset={settings.wallpaperPreset}
        animated={settings.animateBackground !== false}
        customWallpaper={settings.customWallpaper}
        weatherMood={weatherMood}
        timePhase={weatherProfile.timePhase}
        weatherCondition={weatherProfile.condition}
      />

      <PrePrayerToast info={prePrayerToast} onDismiss={onDismissPreToast} />

      <main className="dashboard">
        <section className="fullscreen-stage" aria-label="Panggung Utama dan Ticker VAPT">
          <HeroCenterCard
            userName={settings.userName}
            character={settings.character}
            clock24h={settings.clock24h}
            showSeconds={settings.showSeconds}
            showGreeting={settings.showGreeting}
            engine={settings.searchEngine}
            gitlabUrl={settings.dev.gitlabUrl}
            theme={settings.theme}
            wallpaperPreset={settings.wallpaperPreset}
            weatherReactiveBg={settings.dev.weatherReactiveBg}
            weather={effectiveWeather}
            weatherOffline={simWeather ? false : weatherOffline}
            weatherLocation={settings.weatherLocation}
            weatherUnit={settings.weatherUnit}
            weatherMood={weatherMood}
            simulatedHour={simulatedHour}
            companionHints={companionHints}
            nextPrayerAt={settings.sholat.enabled && nextPrayer ? nextPrayer.target.getTime() : null}
            voiceLang={settings.voiceLang}
            localhostPorts={settings.dev.localhostPorts}
            portResults={portResults}
            portsLoading={portsLoading}
            networkStatus={networkStatus}
            networkLoading={networkLoading}
            devSettings={settings.dev}
            commitFeed={commitFeed}
            commitsLoading={commitsLoading}
            shortcuts={shortcuts}
            todos={todos}
            onAddTodo={handleAddTodo}
            onToggleTodo={handleToggleTodo}
            onEngineChange={onEngineChange}
            onCycleTheme={onCycleTheme}
            onSelectWallpaper={onSelectWallpaper}
            onToggleWeatherReactive={onToggleWeatherReactive}
            onPreviewPrayerAlert={settings.sholat.enabled ? handlePreviewPrayerAlert : undefined}
            onOpenSettings={handleOpenSettings}
            onOpenWeatherSettings={handleOpenWeatherSettings}
            onRefreshPorts={handleRefreshPorts}
            onAddPort={onAddPort}
            onRemovePort={onRemovePort}
            onRefreshNetwork={onRefreshNetwork}
            onRefreshCommits={handleRefreshCommits}
            gitlabWork={gitlabWork}
            gitlabWorkLoading={gitlabWorkLoading}
            onRefreshGitLabWork={handleRefreshGitLabWork}
            onGrantGitLabAccess={handleGrantGitLabAccess}
            onOpenDevSettings={handleOpenDevSettings}
          />

          <VaptTicker
            targets={settings.dev.vaptTargets}
            results={vaptResults}
            kevItems={kevItems}
            loading={vaptLoading}
            onRefresh={handleRefreshVapt}
            onAddTarget={onAddVaptTarget}
            onRemoveTarget={onRemoveVaptTarget}
          />
        </section>
      </main>

      <SettingsDialog
        open={settingsOpen}
        focusSection={settingsFocus}
        settings={settings}
        shortcuts={shortcuts}
        todos={todos}
        onClose={onCloseSettings}
        onUpdateSettings={handleUpdateSettings}
        onToggleGPS={handleToggleGPS}
        onSelectWeatherCity={handleSelectWeatherCity}
        onOpenSholatCityDialog={onOpenSholatCityDialog}
        onImportBackup={handleImportBackup}
        onResetAll={handleResetAll}
      />

      <SholatCityDialog
        open={cityDialogOpen}
        sholatSettings={settings.sholat}
        onClose={onCloseCityDialog}
        onSelectIndonesiaCity={handleSelectIndonesiaSholatCity}
        onSelectGlobalCity={handleSelectGlobalSholatCity}
        onDetectedLocation={handleDetectedSholatLocation}
      />

      <PrayerAlertDialog alert={prayerAlert} onClose={onClosePrayerAlert} />

      <ConditionSimulator
        simTime={simTime}
        simWeather={simWeather}
        effectiveWeather={effectiveWeather}
        onChangeTime={setSimTime}
        onChangeWeather={setSimWeather}
        onPreviewPrePrayerToast={handlePreviewPrePrayerToast}
        onPreviewPrayerNotification={handlePreviewPrayerNotification}
        onPreviewPrayerAlert={handlePreviewPrayerAlert}
        onReset={onResetSimulation}
      />
    </>
  );
}

export default App;
