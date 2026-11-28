import { memo, useEffect, useMemo, useRef, type FormEvent } from "react";
import { Button, Input, Menu, type MenuEntry } from "glisse";
import {
  buildSearchTargetUrl,
  SEARCH_ENGINES,
} from "../lib/search";
import type { HeroSceneMode, SearchEngineId, ThemeMode, WallpaperPreset } from "../types";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  MoonIcon,
  PaletteIcon,
  SearchEngineIcon,
  SettingsGearIcon,
  ThemeIcon,
} from "./Icons";

interface HeroSearchProps {
  engine: SearchEngineId;
  gitlabUrl: string;
  theme: ThemeMode;
  heroScene: HeroSceneMode;
  wallpaperPreset: WallpaperPreset;
  weatherReactiveBg: boolean;
  onEngineChange: (engine: SearchEngineId) => void;
  onCycleTheme: () => void;
  onHeroSceneChange: (mode: HeroSceneMode) => void;
  onSelectWallpaper: (preset: WallpaperPreset) => void;
  onToggleWeatherReactive: () => void;
  onPreviewPrayerAlert: () => void;
  onOpenSettings: () => void;
  onFocusChange?: (focused: boolean) => void;
}

const WALLPAPER_ITEMS: Array<{ id: WallpaperPreset; label: string }> = [
  { id: "aurora", label: "Liquid Aurora" },
  { id: "prism", label: "Liquid Prism" },
  { id: "ocean", label: "Ocean Glass" },
  { id: "sunset", label: "Warm Sunset" },
  { id: "emerald", label: "Emerald Night" },
  { id: "picsum", label: "Foto Harian" },
];

export const HeroSearch = memo(function HeroSearch({
  engine,
  gitlabUrl,
  theme,
  heroScene,
  wallpaperPreset,
  weatherReactiveBg,
  onEngineChange,
  onCycleTheme,
  onHeroSceneChange,
  onSelectWallpaper,
  onToggleWeatherReactive,
  onPreviewPrayerAlert,
  onOpenSettings,
  onFocusChange,
}: HeroSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const safeEngine: SearchEngineId =
    engine in SEARCH_ENGINES ? engine : "google";

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputRef.current?.value.trim() ?? "";
    if (!trimmed) return;
    window.location.href = buildSearchTargetUrl(trimmed, safeEngine, gitlabUrl);
  };

  const activeEngine = SEARCH_ENGINES[safeEngine];

  const engineMenuItems = useMemo<MenuEntry[]>(
    () =>
      (Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((id) => ({
        label: safeEngine === id ? `${SEARCH_ENGINES[id].label} ✓` : SEARCH_ENGINES[id].label,
        icon: <SearchEngineIcon engine={id} />,
        onSelect: () => {
          onEngineChange(id);
          requestAnimationFrame(() => inputRef.current?.focus());
        },
      })),
    [safeEngine, onEngineChange],
  );

  const quickMenuItems = useMemo<MenuEntry[]>(
    () => [
      {
        label: "Karakter Melayang (Air Jordan)",
        icon: heroScene === "antigravity" ? <CheckIcon /> : undefined,
        onSelect: () => onHeroSceneChange("antigravity"),
      },
      {
        label: "Karakter Proyektor Tengah",
        icon: heroScene === "projector" ? <CheckIcon /> : undefined,
        onSelect: () => onHeroSceneChange("projector"),
      },
      "separator",
      ...WALLPAPER_ITEMS.map((wp) => ({
        label: wp.label,
        icon: wallpaperPreset === wp.id ? <CheckIcon /> : undefined,
        onSelect: () => onSelectWallpaper(wp.id),
      })),
      "separator",
      {
        label: "Nuansa Cahaya Cuaca",
        icon: weatherReactiveBg ? <CheckIcon /> : undefined,
        onSelect: onToggleWeatherReactive,
      },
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
    [
      heroScene,
      wallpaperPreset,
      weatherReactiveBg,
      onHeroSceneChange,
      onSelectWallpaper,
      onToggleWeatherReactive,
      onPreviewPrayerAlert,
      onOpenSettings,
    ],
  );

  return (
    <form
      className="search-form"
      autoComplete="off"
      onSubmit={handleSubmit}
      onFocusCapture={() => onFocusChange?.(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          onFocusChange?.(false);
        }
      }}
    >
      <div className="search-bar-row">
        <Input
          ref={inputRef}
          type="search"
          className="search-input-field"
          defaultValue=""
          placeholder={`Cari di ${activeEngine.label}... (Tekan /)`}
          aria-label="Kolom pencarian omnibox"
        />
        <Button
          type="submit"
          variant="filled"
          className="search-submit-btn"
          icon={<ArrowRightIcon />}
          aria-label="Cari"
        />
      </div>

      <div className="omnibox-sub-row">
        <Menu
          className="search-engine-menu"
          aria-label={`Pilih mesin pencari (aktif: ${activeEngine.label})`}
          icon={
            <span className="engine-pill-trigger">
              <SearchEngineIcon engine={safeEngine} />
              <span>{activeEngine.shortLabel}</span>
              <ChevronDownIcon />
            </span>
          }
          align="start"
          items={engineMenuItems}
        />

        <div className="hero-dock-tools" aria-label="Kontrol tampilan dan pengaturan">
          <Button
            className="dock-tool-btn"
            icon={<ThemeIcon theme={theme} />}
            title="Ganti tema (Auto / Terang / Gelap)"
            aria-label="Ganti tema"
            onClick={onCycleTheme}
          />

          <Menu
            className="dock-tool-menu"
            aria-label="Pilih latar cepat"
            icon={<PaletteIcon />}
            align="end"
            items={quickMenuItems}
          />

          <Button
            className="dock-tool-btn"
            icon={<SettingsGearIcon />}
            title="Pengaturan"
            aria-label="Buka pengaturan"
            onClick={onOpenSettings}
          />
        </div>
      </div>
    </form>
  );
});
