import { memo, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Button, Input, Menu, SegmentedControl, Slider, Switch, type MenuEntry } from "glisse";
import { requestHostAccess } from "../lib/hostAccess";
import type { PartialAppSettings } from "../lib/storage";
import { formatYmd } from "../lib/sholatCore";
import { searchCities } from "../lib/weather";
import type {
  AppSettings,
  CharacterPreset,
  CitySearchResult,
  ShortcutItem,
  ThemeMode,
  TodoItem,
  WallpaperPreset,
  WeatherUnit,
  VoiceLang,
} from "../types";
import { CheckIcon, CloseIcon, PaletteIcon } from "./Icons";
import { NativeDialog } from "./NativeDialog";

export type SettingsFocusSection = "weather" | "dev" | null;

interface SettingsDialogProps {
  open: boolean;
  focusSection: SettingsFocusSection;
  settings: AppSettings;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
  onClose: () => void;
  onUpdateSettings: (partial: PartialAppSettings) => Promise<void>;
  onToggleGPS: (enabled: boolean) => Promise<void>;
  onSelectWeatherCity: (city: CitySearchResult) => Promise<void>;
  onOpenSholatCityDialog: () => void;
  onImportBackup: (data: {
    settings?: unknown;
    shortcuts?: unknown;
    todos?: unknown;
  }) => Promise<void>;
  onResetAll: () => Promise<void>;
}

const WALLPAPER_LABELS: Record<WallpaperPreset, string> = {
  orbit: "Angkasa ke Bumi",
  aboutyou: "About You (1975)",
  beacon: "Mercusuar Monokrom",
  aurora: "Liquid Aurora",
  prism: "Liquid Prism",
  ocean: "Ocean Glass",
  sunset: "Warm Sunset",
  emerald: "Emerald Night",
  picsum: "Foto Harian",
  custom: "Foto Kustom",
};

const SOURCE_LABELS: Record<string, string> = {
  gps: "GPS Perangkat",
  ip: "Deteksi IP Otomatis",
  manual: "Manual",
  default: "Default",
};

const VOICE_LANG_ITEMS = [
  { value: "id-ID", label: "Indonesia" },
  { value: "en-US", label: "English" },
];

const CHARACTER_ITEMS = [
  { value: "boy", label: "Cowok" },
  { value: "girl", label: "Cewek" },
  { value: "hijab", label: "Berhijab" },
];

const THEME_ITEMS = [
  { value: "auto", label: "Auto" },
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
];

const UNIT_ITEMS = [
  { value: "C", label: "°C" },
  { value: "F", label: "°F" },
];

const REMINDER_ITEMS = [
  { value: "0", label: "Mati" },
  { value: "5", label: "5m" },
  { value: "10", label: "10m" },
  { value: "15", label: "15m" },
  { value: "30", label: "30m" },
];

function SettingsDialogBody({
  focusSection,
  settings,
  shortcuts,
  todos,
  onClose,
  onUpdateSettings,
  onToggleGPS,
  onSelectWeatherCity,
  onOpenSholatCityDialog,
  onImportBackup,
  onResetAll,
}: Omit<SettingsDialogProps, "open">) {
  const [nameDraft, setNameDraft] = useState(settings.userName);
  const [blurDraft, setBlurDraft] = useState(settings.glassBlur);
  const [githubTokenDraft, setGithubTokenDraft] = useState(settings.dev.githubToken);
  const [githubUserDraft, setGithubUserDraft] = useState(settings.dev.githubUsername);
  const [gitlabUrlDraft, setGitlabUrlDraft] = useState(settings.dev.gitlabUrl);
  const [gitlabTokenDraft, setGitlabTokenDraft] = useState(settings.dev.gitlabToken);
  const [vaptDraft, setVaptDraft] = useState(settings.dev.vaptTargets.join(", "));
  const [portsDraft, setPortsDraft] = useState(settings.dev.localhostPorts.join(", "));
  const [devSavedNote, setDevSavedNote] = useState<string | null>(null);

  const [weatherQuery, setWeatherQuery] = useState("");
  const [cityResults, setCityResults] = useState<CitySearchResult[] | null>(null);
  const [cityStatus, setCityStatus] = useState<string | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ message: string; tone: "info" | "error" } | null>(
    null,
  );
  const [resetArmed, setResetArmed] = useState(false);

  const wallpaperFileRef = useRef<HTMLInputElement>(null);
  const importFileRef = useRef<HTMLInputElement>(null);
  const weatherInputRef = useRef<HTMLInputElement>(null);
  const devTokenInputRef = useRef<HTMLInputElement>(null);
  const resetTimerRef = useRef<number | null>(null);
  const nameTimerRef = useRef<number | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setNameDraft(settings.userName);
  }, [settings.userName]);

  useEffect(() => {
    setBlurDraft(settings.glassBlur);
  }, [settings.glassBlur]);

  useEffect(() => {
    setGithubTokenDraft(settings.dev.githubToken);
    setGithubUserDraft(settings.dev.githubUsername);
    setGitlabUrlDraft(settings.dev.gitlabUrl);
    setGitlabTokenDraft(settings.dev.gitlabToken);
    setVaptDraft(settings.dev.vaptTargets.join(", "));
    setPortsDraft(settings.dev.localhostPorts.join(", "));
  }, [settings.dev]);

  useEffect(() => {
    if (focusSection === "weather") {
      requestAnimationFrame(() => weatherInputRef.current?.focus());
    } else if (focusSection === "dev") {
      requestAnimationFrame(() => {
        devTokenInputRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        devTokenInputRef.current?.focus();
      });
    }
    return () => {
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      if (nameTimerRef.current) window.clearTimeout(nameTimerRef.current);
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    };
  }, [focusSection]);

  const handleSaveDevConfig = async () => {
    // First statement on purpose: the browser's permission prompt needs the click's user gesture.
    // Declining is fine, the feed still tries the server directly.
    if (gitlabTokenDraft.trim()) {
      await requestHostAccess(gitlabUrlDraft.trim() || "https://gitlab.com");
    }
    const parsedTargets = vaptDraft
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedPorts = Array.from(
      new Set(
        portsDraft
          .split(",")
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isInteger(n) && n >= 1 && n <= 65535),
      ),
    ).sort((a, b) => a - b);

    await onUpdateSettings({
      dev: {
        githubToken: githubTokenDraft.trim(),
        githubUsername: githubUserDraft.trim(),
        gitlabUrl: gitlabUrlDraft.trim() || "https://gitlab.com",
        gitlabToken: gitlabTokenDraft.trim(),
        vaptTargets: parsedTargets.length > 0 ? parsedTargets : settings.dev.vaptTargets,
        localhostPorts: parsedPorts.length > 0 ? parsedPorts : settings.dev.localhostPorts,
      },
    });
    setDevSavedNote("Konfigurasi developer & token tersimpan.");
    window.setTimeout(() => setDevSavedNote(null), 2400);
  };

  const handleNameChange = (val: string) => {
    setNameDraft(val);
    if (nameTimerRef.current) window.clearTimeout(nameTimerRef.current);
    nameTimerRef.current = window.setTimeout(() => {
      void onUpdateSettings({ userName: val });
    }, 220);
  };

  const handleBlurChange = (val: number) => {
    setBlurDraft(val);
    document.documentElement.style.setProperty("--lg-blur", `${val}px`);
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    blurTimerRef.current = window.setTimeout(() => {
      void onUpdateSettings({ glassBlur: val });
    }, 140);
  };

  const handleWeatherSearch = async () => {
    const q = weatherQuery.trim();
    if (!q) return;
    setCityStatus("Mencari kota...");
    setCityResults(null);
    try {
      const results = await searchCities(q);
      setCityResults(results);
      setCityStatus(results.length === 0 ? "Kota tidak ditemukan." : null);
    } catch {
      setCityStatus("Gagal mencari lokasi cuaca.");
    }
  };

  const handleWallpaperUpload = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setFeedback({
        message: "Ukuran gambar maksimal 4 MB agar performa tetap cepat.",
        tone: "error",
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      await onUpdateSettings({
        wallpaperPreset: "custom",
        customWallpaper: String(reader.result || ""),
      });
      setFeedback({ message: "Wallpaper kustom berhasil diterapkan.", tone: "info" });
    };
    reader.readAsDataURL(file);
  };

  const handleExport = () => {
    const safeSettings: AppSettings = {
      ...settings,
      dev: {
        ...settings.dev,
        githubToken: "",
        gitlabToken: "",
      },
    };
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: safeSettings,
      shortcuts,
      todos,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `aether-backup-${formatYmd(new Date())}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result || "{}"));
        await onImportBackup(parsed);
        setFeedback({ message: "Backup berhasil diimpor.", tone: "info" });
      } catch {
        setFeedback({ message: "File backup JSON tidak valid.", tone: "error" });
      }
    };
    reader.readAsText(file);
  };

  const handleResetClick = async () => {
    if (!resetArmed) {
      setResetArmed(true);
      setFeedback({
        message: "Klik tombol Konfirmasi Reset sekali lagi untuk mengembalikan default.",
        tone: "info",
      });
      if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = window.setTimeout(() => setResetArmed(false), 4000);
      return;
    }
    if (resetTimerRef.current) window.clearTimeout(resetTimerRef.current);
    setResetArmed(false);
    await onResetAll();
    setFeedback({ message: "Pengaturan dikembalikan ke default.", tone: "info" });
  };

  const wallpaperMenuItems: MenuEntry[] = (
    Object.keys(WALLPAPER_LABELS) as WallpaperPreset[]
  ).map((preset) => ({
    label: WALLPAPER_LABELS[preset],
    icon: settings.wallpaperPreset === preset ? <CheckIcon /> : undefined,
    onSelect: () => {
      void onUpdateSettings({ wallpaperPreset: preset });
    },
  }));

  const loc = settings.weatherLocation;
  const locationText = gpsLoading
    ? "Mendeteksi lokasi perangkat..."
    : gpsError
      ? gpsError
      : `Lokasi aktif: ${loc.name || "Jakarta"} (${SOURCE_LABELS[loc.source] || "Default"})`;

  return (
    <>
      <div className="dialog-header">
        <h2 id="settingsDialogTitle">Pengaturan</h2>
        <Button icon={<CloseIcon />} aria-label="Tutup pengaturan" onClick={onClose} />
      </div>

      <div className="dialog-body settings-body">
        <section className="settings-group">
          <h3>Personalisasi &amp; Tampilan</h3>
          <div className="setting-row">
            <label htmlFor="settingUserNameInput">Nama Sapaan</label>
            <Input
              id="settingUserNameInput"
              className="setting-input"
              value={nameDraft}
              onValueChange={handleNameChange}
              placeholder="Nama kamu"
              maxLength={32}
            />
          </div>

          <div className="setting-row">
            <span>Tampilkan Sapaan</span>
            <Switch
              checked={Boolean(settings.showGreeting)}
              onCheckedChange={(val) => void onUpdateSettings({ showGreeting: val })}
              aria-label="Tampilkan Sapaan"
            />
          </div>

          <div className="setting-row">
            <div>
              <span>Bahasa Input Suara</span>
              <p className="setting-hint">Dipakai tombol mic di kolom pencarian</p>
            </div>
            <SegmentedControl
              className="setting-segmented"
              aria-label="Bahasa input suara"
              items={VOICE_LANG_ITEMS}
              value={settings.voiceLang}
              onValueChange={(val) => void onUpdateSettings({ voiceLang: val as VoiceLang })}
            />
          </div>

          <div className="setting-row">
            <div>
              <span>Karakter</span>
              <p className="setting-hint">
                {settings.wallpaperPreset === "aboutyou"
                  ? "Digantikan adegan About You (1975) saat tema ini aktif"
                  : "Karakter melayang di layar utama"}
              </p>
            </div>
            <SegmentedControl
              className="setting-segmented character-segmented"
              aria-label="Pilih karakter"
              items={CHARACTER_ITEMS}
              value={settings.character}
              onValueChange={(val) =>
                void onUpdateSettings({ character: val as CharacterPreset })
              }
            />
          </div>

          <div className="setting-row">
            <span>Mode Tema</span>
            <SegmentedControl
              className="setting-segmented theme-segmented"
              aria-label="Mode tema"
              items={THEME_ITEMS}
              value={settings.theme}
              onValueChange={(val) => void onUpdateSettings({ theme: val as ThemeMode })}
            />
          </div>

          <div className="setting-row">
            <div>
              <span>Latar Belakang</span>
              <p className="setting-hint">{WALLPAPER_LABELS[settings.wallpaperPreset]}</p>
            </div>
            <Menu
              aria-label="Pilih Latar Belakang"
              icon={<PaletteIcon />}
              align="end"
              items={wallpaperMenuItems}
            />
          </div>

          {settings.wallpaperPreset === "custom" ? (
            <div className="setting-row">
              <span>Upload Wallpaper</span>
              <div className="inline-actions">
                <input
                  ref={wallpaperFileRef}
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={handleWallpaperUpload}
                />
                <Button onClick={() => wallpaperFileRef.current?.click()}>Pilih Gambar</Button>
              </div>
            </div>
          ) : null}

          <div className="setting-row">
            <span>Animasi Warna Latar</span>
            <Switch
              checked={settings.animateBackground !== false}
              onCheckedChange={(val) => void onUpdateSettings({ animateBackground: val })}
              aria-label="Animasi Warna Latar"
            />
          </div>

          <div className="setting-row">
            <span>Intensitas Blur Kaca ({blurDraft}px)</span>
            <div className="setting-slider-wrap">
              <Slider
                aria-label="Intensitas Blur Kaca"
                min={2}
                max={24}
                step={1}
                value={blurDraft}
                onValueChange={handleBlurChange}
              />
            </div>
          </div>
        </section>

        <section className="settings-group">
          <h3>Jam &amp; Cuaca</h3>
          <div className="setting-row">
            <span>Format 24 Jam</span>
            <Switch
              checked={Boolean(settings.clock24h)}
              onCheckedChange={(val) => void onUpdateSettings({ clock24h: val })}
              aria-label="Format 24 Jam"
            />
          </div>

          <div className="setting-row">
            <span>Tampilkan Detik</span>
            <Switch
              checked={Boolean(settings.showSeconds)}
              onCheckedChange={(val) => void onUpdateSettings({ showSeconds: val })}
              aria-label="Tampilkan Detik"
            />
          </div>

          <div className="setting-row">
            <span>Satuan Suhu</span>
            <SegmentedControl
              className="setting-segmented unit-segmented"
              aria-label="Satuan suhu"
              items={UNIT_ITEMS}
              value={settings.weatherUnit}
              onValueChange={(val) => void onUpdateSettings({ weatherUnit: val as WeatherUnit })}
            />
          </div>

          <div className="setting-row">
            <div>
              <span>Gunakan Lokasi Perangkat (GPS)</span>
              <p className="setting-hint">{locationText}</p>
            </div>
            <Switch
              checked={Boolean(settings.useGPS)}
              onCheckedChange={async (val) => {
                setGpsError(null);
                if (val) setGpsLoading(true);
                try {
                  await onToggleGPS(val);
                } catch {
                  setGpsError("Gagal mengakses lokasi GPS maupun IP.");
                } finally {
                  setGpsLoading(false);
                }
              }}
              aria-label="Gunakan Lokasi Perangkat"
            />
          </div>

          <div className={`setting-row setting-column${settings.useGPS ? " is-dimmed" : ""}`}>
            <label htmlFor="weatherCitySearchInput">Lokasi Cuaca Manual (Open-Meteo)</label>
            <div className="inline-search-row">
              <Input
                ref={weatherInputRef}
                id="weatherCitySearchInput"
                type="search"
                className="setting-input"
                value={weatherQuery}
                onValueChange={setWeatherQuery}
                placeholder="Cari kota cuaca (misal: Bandung)"
                aria-label="Cari kota cuaca"
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleWeatherSearch();
                  }
                }}
              />
              <Button variant="filled" onClick={() => void handleWeatherSearch()}>
                Cari
              </Button>
            </div>

            {cityStatus || cityResults ? (
              <div className="search-results-list">
                {cityStatus ? <p className="todo-empty">{cityStatus}</p> : null}
                {cityResults?.map((city, idx) => (
                  <button
                    key={`${city.name}-${city.latitude}-${idx}`}
                    type="button"
                    className="city-option-btn"
                    onClick={async () => {
                      await onSelectWeatherCity(city);
                      setCityResults(null);
                      setWeatherQuery("");
                    }}
                  >
                    <span>
                      {city.name}, {city.country || ""}
                    </span>
                    <span className="city-option-meta">{city.admin1 || ""}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </section>

        <section className="settings-group">
          <h3>Pengingat Sholat</h3>
          <div className="setting-row">
            <div>
              <span>Aktifkan Pengingat Sholat</span>
              <p className="setting-hint">
                Hitung mundur waktu sholat, pengingat sebelum adzan, dan notifikasi.
              </p>
            </div>
            <Switch
              checked={settings.sholat.enabled}
              onCheckedChange={(val) =>
                void onUpdateSettings({ sholat: { enabled: val } })
              }
              aria-label="Aktifkan pengingat sholat"
            />
          </div>

          {settings.sholat.enabled ? (
            <>
              <div className="setting-row">
                <span>Lokasi Jadwal Sholat</span>
                <Button onClick={onOpenSholatCityDialog}>Ubah Kota</Button>
              </div>

              <div className="setting-row setting-column">
                <span>Ingatkan Sebelum Adzan</span>
                <SegmentedControl
                  className="setting-segmented reminder-segmented"
                  aria-label="Ingatkan sebelum adzan"
                  items={REMINDER_ITEMS}
                  value={String(settings.sholat.reminderMinutes ?? 10)}
                  onValueChange={(val) =>
                    void onUpdateSettings({
                      sholat: { reminderMinutes: Number(val) },
                    })
                  }
                />
              </div>

              <div className="setting-row">
                <span>Layar Penuh Saat Waktu Sholat</span>
                <Switch
                  checked={Boolean(settings.sholat.fullScreenAlert)}
                  onCheckedChange={(val) =>
                    void onUpdateSettings({
                      sholat: { fullScreenAlert: val },
                    })
                  }
                  aria-label="Layar penuh saat waktu sholat"
                />
              </div>

              <div className="setting-row">
                <span>Notifikasi Browser (Background)</span>
                <Switch
                  checked={Boolean(settings.sholat.browserNotifications)}
                  onCheckedChange={(val) =>
                    void onUpdateSettings({
                      sholat: { browserNotifications: val },
                    })
                  }
                  aria-label="Notifikasi browser"
                />
              </div>
            </>
          ) : null}
        </section>

        <section className="settings-group">
          <h3>Developer, Git &amp; VAPT</h3>
          <div className="setting-row">
            <div>
              <span>Nuansa Kaca Mengikuti Cuaca</span>
              <p className="setting-hint">
                Sesuaikan cahaya latar belakang dengan kondisi cerah, mendung, hujan, atau malam.
              </p>
            </div>
            <Switch
              checked={Boolean(settings.dev.weatherReactiveBg)}
              onCheckedChange={(val) =>
                void onUpdateSettings({ dev: { weatherReactiveBg: val } })
              }
              aria-label="Nuansa kaca mengikuti cuaca"
            />
          </div>

          <div className="setting-row setting-column">
            <label htmlFor="devGithubTokenInput">
              GitHub Personal Access Token (opsional, untuk repo privat)
            </label>
            <Input
              ref={devTokenInputRef}
              id="devGithubTokenInput"
              type="password"
              className="setting-input"
              value={githubTokenDraft}
              onValueChange={setGithubTokenDraft}
              placeholder="ghp_... atau github_pat_..."
              autoComplete="off"
            />
          </div>

          <div className="setting-row">
            <label htmlFor="devGithubUserInput">Username GitHub (tanpa token untuk publik)</label>
            <Input
              id="devGithubUserInput"
              className="setting-input"
              value={githubUserDraft}
              onValueChange={setGithubUserDraft}
              placeholder="misal: octocat"
            />
          </div>

          <div className="setting-row">
            <label htmlFor="devGitlabUrlInput">Host GitLab</label>
            <Input
              id="devGitlabUrlInput"
              className="setting-input"
              value={gitlabUrlDraft}
              onValueChange={setGitlabUrlDraft}
              placeholder="https://gitlab.com"
            />
          </div>

          <div className="setting-row setting-column">
            <label htmlFor="devGitlabTokenInput">
              GitLab Personal Access Token (scope read_api)
            </label>
            <Input
              id="devGitlabTokenInput"
              type="password"
              className="setting-input"
              value={gitlabTokenDraft}
              onValueChange={setGitlabTokenDraft}
              placeholder="glpat-..."
              autoComplete="off"
            />
          </div>

          <div className="setting-row setting-column">
            <label htmlFor="devVaptTargetsInput">Stack VAPT &amp; CVE (pisahkan koma)</label>
            <Input
              id="devVaptTargetsInput"
              className="setting-input"
              value={vaptDraft}
              onValueChange={setVaptDraft}
              placeholder="Node.js 22, Go 1.22, SvelteKit"
            />
          </div>

          <div className="setting-row setting-column">
            <label htmlFor="devPortsInput">Port Localhost Dipantau (pisahkan koma)</label>
            <Input
              id="devPortsInput"
              className="setting-input"
              value={portsDraft}
              onValueChange={setPortsDraft}
              placeholder="3000, 5173, 8080"
            />
          </div>

          <div className="inline-actions">
            <Button variant="filled" onClick={() => void handleSaveDevConfig()}>
              Simpan Konfigurasi Dev
            </Button>
            {devSavedNote ? <span className="setting-hint">{devSavedNote}</span> : null}
          </div>
        </section>

        <section className="settings-group">
          <h3>Backup &amp; Reset</h3>
          <div className="inline-actions wrap">
            <Button onClick={handleExport}>Ekspor Pengaturan</Button>
            <input
              ref={importFileRef}
              type="file"
              accept="application/json"
              hidden
              onChange={handleImport}
            />
            <Button onClick={() => importFileRef.current?.click()}>Impor Pengaturan</Button>
            <Button destructive onClick={() => void handleResetClick()}>
              {resetArmed ? "Konfirmasi Reset" : "Reset Default"}
            </Button>
          </div>
          {feedback ? (
            <p
              className="inline-feedback"
              data-tone={feedback.tone}
              role="status"
              aria-live="polite"
            >
              {feedback.message}
            </p>
          ) : null}
        </section>
      </div>
    </>
  );
}

export const SettingsDialog = memo(function SettingsDialog({
  open,
  onClose,
  ...rest
}: SettingsDialogProps) {
  return (
    <NativeDialog
      open={open}
      onClose={onClose}
      className="lg-dialog"
      ariaLabelledBy="settingsDialogTitle"
    >
      <SettingsDialogBody onClose={onClose} {...rest} />
    </NativeDialog>
  );
});
