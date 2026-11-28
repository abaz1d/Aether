import { memo, useEffect, useMemo, useState } from "react";
import { Button, Menu, type MenuEntry } from "glisse";
import { formatCountdown } from "../lib/sholat";
import { describeWeatherCode, formatTemp } from "../lib/weather";
import type { NextPrayerInfo, ThemeMode, WallpaperPreset, WeatherData, WeatherLocation, WeatherUnit } from "../types";
import { CheckIcon, MoonIcon, PaletteIcon, SettingsGearIcon, ThemeIcon, WeatherIcon } from "./Icons";

interface TopBarProps {
  weather: WeatherData | null;
  weatherOffline: boolean;
  weatherLocation: WeatherLocation;
  weatherUnit: WeatherUnit;
  nextPrayer: NextPrayerInfo | null;
  scheduleError: boolean;
  theme: ThemeMode;
  wallpaperPreset: WallpaperPreset;
  onOpenWeatherSettings: () => void;
  onOpenCityDialog: () => void;
  onCycleTheme: () => void;
  onSelectWallpaper: (preset: WallpaperPreset) => void;
  onPreviewPrayerAlert: () => void;
  onOpenSettings: () => void;
}

const WALLPAPER_ITEMS: Array<{ id: WallpaperPreset; label: string }> = [
  { id: "aurora", label: "Liquid Aurora" },
  { id: "prism", label: "Liquid Prism" },
  { id: "ocean", label: "Ocean Glass" },
  { id: "sunset", label: "Warm Sunset" },
  { id: "emerald", label: "Emerald Night" },
  { id: "picsum", label: "Foto Harian" },
];

const PrayerCountdown = memo(function PrayerCountdown({
  targetTimeMs,
  disabled,
}: {
  targetTimeMs: number | null;
  disabled: boolean;
}) {
  const [text, setText] = useState(() =>
    targetTimeMs && !disabled ? `-${formatCountdown(targetTimeMs - Date.now())}` : "--:--:--",
  );

  useEffect(() => {
    if (!targetTimeMs || disabled) {
      setText("--:--:--");
      return;
    }
    const update = () => setText(`-${formatCountdown(targetTimeMs - Date.now())}`);
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetTimeMs, disabled]);

  return <span className="sholat-countdown-badge">{text}</span>;
});

export const TopBar = memo(function TopBar({
  weather,
  weatherOffline,
  weatherLocation,
  weatherUnit,
  nextPrayer,
  scheduleError,
  theme,
  wallpaperPreset,
  onOpenWeatherSettings,
  onOpenCityDialog,
  onCycleTheme,
  onSelectWallpaper,
  onPreviewPrayerAlert,
  onOpenSettings,
}: TopBarProps) {
  const weatherDesc = weather
    ? describeWeatherCode(weather.weatherCode, Boolean(weather.isDay))
    : null;

  const weatherMetaText = weatherOffline
    ? `${weatherLocation.name} • Offline`
    : weatherDesc
      ? `${weatherLocation.name} • ${weatherDesc.label}`
      : "Memuat cuaca...";

  const sholatLabel = scheduleError
    ? "Jadwal tidak tersedia"
    : nextPrayer
      ? `${nextPrayer.isTomorrow ? "Subuh Besok" : nextPrayer.label} • ${nextPrayer.timeStr}`
      : "Memuat jadwal...";

  const quickMenuItems = useMemo<MenuEntry[]>(
    () => [
      ...WALLPAPER_ITEMS.map((wp) => ({
        label: wp.label,
        icon: wallpaperPreset === wp.id ? <CheckIcon /> : undefined,
        onSelect: () => onSelectWallpaper(wp.id),
      })),
      "separator",
      {
        label: "Pratinjau Adzan",
        icon: <MoonIcon />,
        onSelect: onPreviewPrayerAlert,
      },
      {
        label: "Pengaturan",
        icon: <SettingsGearIcon />,
        onSelect: onOpenSettings,
      },
    ],
    [wallpaperPreset, onSelectWallpaper, onPreviewPrayerAlert, onOpenSettings],
  );

  return (
    <header className="top-bar">
      <Button
        className="lg-pill weather-pill"
        icon={<WeatherIcon kind={weatherDesc?.icon ?? "sun"} />}
        title="Klik untuk atur lokasi cuaca"
        onClick={onOpenWeatherSettings}
      >
        <span className="weather-info">
          <span className="weather-temp">
            {weather ? formatTemp(weather.tempC, weatherUnit) : "--°"}
          </span>
          <span className="weather-meta">{weatherMetaText}</span>
        </span>
      </Button>

      <div className="top-actions">
        <Button
          className="lg-pill sholat-pill"
          icon={<MoonIcon />}
          title="Klik untuk ubah kota jadwal sholat"
          onClick={onOpenCityDialog}
        >
          <span className="sholat-next-label">{sholatLabel}</span>
          <PrayerCountdown
            targetTimeMs={nextPrayer ? nextPrayer.target.getTime() : null}
            disabled={scheduleError}
          />
        </Button>

        <Button
          icon={<ThemeIcon theme={theme} />}
          title="Ganti tema (Auto / Terang / Gelap)"
          aria-label="Ganti tema"
          onClick={onCycleTheme}
        />

        <Menu
          aria-label="Pilih latar cepat"
          icon={<PaletteIcon />}
          align="end"
          items={quickMenuItems}
        />

        <Button
          icon={<SettingsGearIcon />}
          title="Pengaturan"
          aria-label="Buka pengaturan"
          onClick={onOpenSettings}
        />
      </div>
    </header>
  );
});
