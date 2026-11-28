import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { HeroSearch } from "./components/HeroSearch";
import { LiquidClock } from "./components/LiquidClock";
import { PrayerAlertDialog } from "./components/PrayerAlertDialog";
import { PrePrayerToast } from "./components/PrePrayerToast";
import { SettingsDialog } from "./components/SettingsDialog";
import { SholatCard } from "./components/SholatCard";
import { SholatCityDialog } from "./components/SholatCityDialog";
import { ShortcutDialog } from "./components/ShortcutDialog";
import { TopBar } from "./components/TopBar";
import { WallpaperLayer } from "./components/WallpaperLayer";
import { WorkspaceDock } from "./components/WorkspaceDock";
import { resolveLocation } from "./lib/location";
import {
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
  saveSettings,
  setRaw,
} from "./lib/storage";
import { fetchWeather } from "./lib/weather";
import type {
  AppSettings,
  CitySearchResult,
  DetectedLocation,
  IndonesiaCity,
  PrayerSchedule,
  SearchEngineId,
  ShortcutItem,
  ThemeMode,
  TodoItem,
  WallpaperPreset,
  WorkspaceTabId,
} from "./types";

const THEME_ORDER: ThemeMode[] = ["auto", "light", "dark"];

export function App() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [shortcuts, setShortcuts] = useState<ShortcutItem[]>(DEFAULT_SHORTCUTS);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [weather, setWeather] = useState<Awaited<ReturnType<typeof fetchWeather>> | null>(null);
  const [weatherOffline, setWeatherOffline] = useState(false);

  const [todaySchedule, setTodaySchedule] = useState<PrayerSchedule | null>(null);
  const [tomorrowSchedule, setTomorrowSchedule] = useState<PrayerSchedule | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleError, setScheduleError] = useState(false);
  const [prayerEpoch, setPrayerEpoch] = useState(0);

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
  const [focusWeatherInSettings, setFocusWeatherInSettings] = useState(false);
  const [cityDialogOpen, setCityDialogOpen] = useState(false);
  const [shortcutDialogState, setShortcutDialogState] = useState<{
    open: boolean;
    item: ShortcutItem | null;
  }>({ open: false, item: null });

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const lastPreKeyRef = useRef("");
  const lastMainKeyRef = useRef("");

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", settings.theme || "auto");
    document.documentElement.style.setProperty("--lg-blur", `${Number(settings.glassBlur) || 8}px`);
  }, [settings.theme, settings.glassBlur]);

  const loadWeather = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    try {
      const data = await fetchWeather(cfg.weatherLocation, forceRefresh);
      setWeather(data);
      setWeatherOffline(false);
    } catch {
      setWeatherOffline(true);
    }
  }, []);

  const loadSholat = useCallback(async (cfg: AppSettings, forceRefresh = false) => {
    setScheduleLoading(true);
    setScheduleError(false);
    try {
      const { today, tomorrow } = await loadPrayerSchedules(cfg.sholat, forceRefresh);
      setTodaySchedule(today);
      setTomorrowSchedule(tomorrow);
      setScheduleError(false);
    } catch {
      setScheduleError(true);
    } finally {
      setScheduleLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const [loadedSettings, loadedShortcuts, loadedTodos] = await Promise.all([
        getSettings(),
        getRaw<ShortcutItem[]>("shortcuts", structuredClone(DEFAULT_SHORTCUTS)),
        loadInitialTodos(),
      ]);
      if (!active) return;

      setSettings(loadedSettings);
      setShortcuts(loadedShortcuts);
      setTodos(loadedTodos);
      setHydrated(true);

      void loadWeather(loadedSettings);
      void loadSholat(loadedSettings);

      const needsAutoDetect =
        Boolean(loadedSettings.useGPS) || loadedSettings.weatherLocation.source === "default";
      if (!needsAutoDetect) return;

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
          nextCfg.sholat.source === "default" ||
          (nextCfg.useGPS && nextCfg.sholat.source !== "manual")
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
  }, [loadWeather, loadSholat]);

  const nextPrayer = useMemo(
    () => resolveNextPrayer(new Date(), todaySchedule, tomorrowSchedule),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [todaySchedule, tomorrowSchedule, prayerEpoch],
  );

  // Schedule exact boundary timers for pre-prayer toast & prayer transition (no 1s App re-render)
  useEffect(() => {
    if (!hydrated || !todaySchedule || !nextPrayer) return;

    const nowMs = Date.now();
    const targetMs = nextPrayer.target.getTime();
    const reminderMinutes = Number(settings.sholat.reminderMinutes || 0);
    const todayKey = nextPrayer.target.toISOString().slice(0, 10);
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
  }, [hydrated, todaySchedule, nextPrayer, settings.sholat.reminderMinutes, loadSholat]);

  const handleUpdateSettings = useCallback(
    async (partial: Parameters<typeof saveSettings>[0]) => {
      const next = await saveSettings(partial);
      setSettings(next);
    },
    [],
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

  const handleEngineChange = useCallback(async (engine: SearchEngineId) => {
    const next = await saveSettings({ searchEngine: engine });
    setSettings(next);
  }, []);

  const handleTabChange = useCallback(async (tab: WorkspaceTabId) => {
    const next = await saveSettings({ activeWorkspaceTab: tab });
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

  const handleSaveShortcut = useCallback(
    async (name: string, url: string, existingId: string | null) => {
      setShortcuts((prev) => {
        const next = existingId
          ? prev.map((s) => (s.id === existingId ? { ...s, name, url } : s))
          : [...prev, { id: `sc-${Date.now()}`, name, url }];
        void setRaw("shortcuts", next);
        return next;
      });
    },
    [],
  );

  const handleDeleteShortcut = useCallback(async (id: string) => {
    setShortcuts((prev) => {
      const next = prev.filter((s) => s.id !== id);
      void setRaw("shortcuts", next);
      return next;
    });
  }, []);

  const handleAddTodo = useCallback((text: string) => {
    setTodos((prev) => {
      const next = [...prev, { id: `td-${Date.now()}`, text, done: false, pinned: false }];
      void setRaw("todos", next);
      return next;
    });
  }, []);

  const handleToggleTodo = useCallback((id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
      void setRaw("todos", next);
      return next;
    });
  }, []);

  const handlePinTodo = useCallback((id: string) => {
    setTodos((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t));
      void setRaw("todos", next);
      return next;
    });
  }, []);

  const handleDeleteTodo = useCallback((id: string) => {
    setTodos((prev) => {
      const next = prev.filter((t) => t.id !== id);
      void setRaw("todos", next);
      return next;
    });
  }, []);

  const handleImportBackup = useCallback(
    async (data: { settings?: AppSettings; shortcuts?: ShortcutItem[]; todos?: TodoItem[] }) => {
      if (data.settings) {
        const next = await saveSettings(data.settings);
        setSettings(next);
        void loadWeather(next, true);
        void loadSholat(next, true);
      }
      if (Array.isArray(data.shortcuts)) {
        setShortcuts(data.shortcuts);
        await setRaw("shortcuts", data.shortcuts);
      }
      if (Array.isArray(data.todos)) {
        setTodos(data.todos);
        await setRaw("todos", data.todos);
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

  const handleOpenWeatherSettings = useCallback(() => {
    setFocusWeatherInSettings(true);
    setSettingsOpen(true);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setFocusWeatherInSettings(false);
    setSettingsOpen(true);
  }, []);

  const handleOpenCityDialog = useCallback(() => setCityDialogOpen(true), []);
  const handleRetrySholat = useCallback(() => void loadSholat(settingsRef.current, true), [loadSholat]);
  const handleEditShortcut = useCallback(
    (item: ShortcutItem | null) => setShortcutDialogState({ open: true, item }),
    [],
  );

  return (
    <>
      <WallpaperLayer
        preset={settings.wallpaperPreset}
        animated={settings.animateBackground !== false}
        customWallpaper={settings.customWallpaper}
      />

      <PrePrayerToast info={prePrayerToast} onDismiss={() => setPrePrayerToast(null)} />

      <main className="dashboard">
        <TopBar
          weather={weather}
          weatherOffline={weatherOffline}
          weatherLocation={settings.weatherLocation}
          weatherUnit={settings.weatherUnit}
          nextPrayer={nextPrayer}
          scheduleError={scheduleError}
          theme={settings.theme}
          wallpaperPreset={settings.wallpaperPreset}
          onOpenWeatherSettings={handleOpenWeatherSettings}
          onOpenCityDialog={handleOpenCityDialog}
          onCycleTheme={() => void handleCycleTheme()}
          onSelectWallpaper={(preset) => void handleSelectWallpaper(preset)}
          onPreviewPrayerAlert={handlePreviewPrayerAlert}
          onOpenSettings={handleOpenSettings}
        />

        <section className="hero-section" aria-label="Jam dan Pencarian">
          <LiquidClock
            userName={settings.userName}
            clock24h={settings.clock24h}
            showSeconds={settings.showSeconds}
          />
          <HeroSearch engine={settings.searchEngine} onEngineChange={(e) => void handleEngineChange(e)} />
        </section>

        <SholatCard
          sholatSettings={settings.sholat}
          todaySchedule={todaySchedule}
          nextPrayer={nextPrayer}
          loading={scheduleLoading}
          error={scheduleError}
          onRetry={handleRetrySholat}
          onOpenCityDialog={handleOpenCityDialog}
          onPreviewAlert={handlePreviewPrayerAlert}
        />

        <WorkspaceDock
          activeTab={settings.activeWorkspaceTab}
          shortcuts={shortcuts}
          todos={todos}
          onTabChange={(tab) => void handleTabChange(tab)}
          onEditShortcut={handleEditShortcut}
          onAddTodo={handleAddTodo}
          onToggleTodo={handleToggleTodo}
          onPinTodo={handlePinTodo}
          onDeleteTodo={handleDeleteTodo}
        />
      </main>

      <SettingsDialog
        open={settingsOpen}
        focusWeatherSearch={focusWeatherInSettings}
        settings={settings}
        shortcuts={shortcuts}
        todos={todos}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onToggleGPS={handleToggleGPS}
        onSelectWeatherCity={handleSelectWeatherCity}
        onOpenSholatCityDialog={() => {
          setSettingsOpen(false);
          setCityDialogOpen(true);
        }}
        onImportBackup={handleImportBackup}
        onResetAll={handleResetAll}
      />

      <SholatCityDialog
        open={cityDialogOpen}
        sholatSettings={settings.sholat}
        onClose={() => setCityDialogOpen(false)}
        onSelectIndonesiaCity={handleSelectIndonesiaSholatCity}
        onSelectGlobalCity={handleSelectGlobalSholatCity}
        onDetectedLocation={handleDetectedSholatLocation}
      />

      <ShortcutDialog
        open={shortcutDialogState.open}
        editingItem={shortcutDialogState.item}
        onClose={() => setShortcutDialogState({ open: false, item: null })}
        onSave={handleSaveShortcut}
        onDelete={handleDeleteShortcut}
      />

      <PrayerAlertDialog alert={prayerAlert} onClose={() => setPrayerAlert(null)} />
    </>
  );
}

export default App;
