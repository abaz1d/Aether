import { memo, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Input, Menu, type MenuEntry } from "glisse";
import {
  buildSearchTargetUrl,
  SEARCH_ENGINES,
} from "../lib/search";
import { useVoiceSearch, VOICE_LANG_LABEL } from "../lib/voice";
import type { HeroSceneMode, SearchEngineId, ThemeMode, VoiceLang, WallpaperPreset } from "../types";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  MicIcon,
  MoonIcon,
  PaletteIcon,
  SearchEngineIcon,
  SettingsGearIcon,
  StopIcon,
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
  voiceLang: VoiceLang;
}

const WALLPAPER_ITEMS: Array<{ id: WallpaperPreset; label: string }> = [
  { id: "orbit", label: "Angkasa ke Bumi" },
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
  voiceLang,
}: HeroSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const hasText = query.trim().length > 0;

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

  const runSearch = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      window.location.href = buildSearchTargetUrl(trimmed, safeEngine, gitlabUrl);
    },
    [safeEngine, gitlabUrl],
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    runSearch(query);
  };

  const handleTranscript = useCallback(
    (text: string, isFinal: boolean) => {
      setQuery(text);
      if (isFinal && text) runSearch(text);
    },
    [runSearch],
  );

  const voice = useVoiceSearch({ lang: voiceLang, onTranscript: handleTranscript });
  const langInfo = VOICE_LANG_LABEL[voiceLang];

  useEffect(() => {
    if (!voice.listening) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") voice.stop();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [voice.listening, voice.stop]);

  const placeholder = voice.message
    ?? (voice.listening
      ? `Mendengarkan… (${langInfo.name})`
      : `Cari di ${SEARCH_ENGINES[safeEngine].label}... (Tekan /)`);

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
          value={query}
          onValueChange={setQuery}
          placeholder={placeholder}
          aria-label="Kolom pencarian omnibox"
        />
        {hasText && !voice.listening ? (
          <Button
            key="send"
            type="submit"
            variant="filled"
            className="search-submit-btn is-send"
            icon={<ArrowRightIcon />}
            aria-label="Cari"
          />
        ) : (
          <Button
            key="mic"
            type="button"
            variant="filled"
            className={`search-submit-btn is-mic${voice.listening ? " is-listening" : ""}`}
            icon={voice.listening ? <StopIcon /> : <MicIcon />}
            title={voice.listening ? "Berhenti mendengarkan (Esc)" : `Cari dengan suara (${langInfo.name})`}
            aria-label={voice.listening ? "Berhenti mendengarkan" : "Cari dengan suara"}
            aria-pressed={voice.listening}
            onClick={() => (voice.listening ? voice.stop() : voice.start())}
          />
        )}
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
