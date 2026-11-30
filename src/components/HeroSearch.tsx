import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Button, Input, Menu, type MenuEntry } from "glisse";
import {
  buildSearchTargetUrl,
  SEARCH_ENGINES,
} from "../lib/search";
import { resolvePalette, type PaletteItem, type PaletteItemIcon } from "../lib/palette";
import { useAnimatedPresence } from "../lib/presence";
import { useVoiceSearch, VOICE_LANG_LABEL } from "../lib/voice";
import type {
  SearchEngineId,
  ShortcutItem,
  ThemeMode,
  TodoItem,
  VoiceLang,
  WallpaperPreset,
} from "../types";
import {
  ArrowRightIcon,
  CheckIcon,
  ChevronDownIcon,
  CommandHelpIcon,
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
  wallpaperPreset: WallpaperPreset;
  weatherReactiveBg: boolean;
  onEngineChange: (engine: SearchEngineId) => void;
  onCycleTheme: () => void;
  onSelectWallpaper: (preset: WallpaperPreset) => void;
  onToggleWeatherReactive: () => void;
  onPreviewPrayerAlert?: () => void;
  onOpenSettings: () => void;
  onFocusChange?: (focused: boolean) => void;
  voiceLang: VoiceLang;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
  onAddTodo: (text: string) => void;
  onToggleTodo: (id: string) => void;
}

const PALETTE_GLYPH: Record<PaletteItemIcon, string> = {
  search: "⌕",
  calc: "=",
  clock: "◷",
  code: "{ }",
  todo: "☐",
  link: "↗",
  help: "?",
};

function paletteActionHint(item: PaletteItem): string {
  switch (item.action.type) {
    case "navigate":
      return "↵ Buka";
    case "copy":
      return "↵ Salin";
    case "fill":
      return "↵ Isi";
    case "todo-add":
      return "↵ Tambah";
    case "todo-toggle":
      return item.done ? "↵ Batalkan" : "↵ Selesai";
    default:
      return "";
  }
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
  wallpaperPreset,
  weatherReactiveBg,
  onEngineChange,
  onCycleTheme,
  onSelectWallpaper,
  onToggleWeatherReactive,
  onPreviewPrayerAlert,
  onOpenSettings,
  onFocusChange,
  voiceLang,
  shortcuts,
  todos,
  onAddTodo,
  onToggleTodo,
}: HeroSearchProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [query, setQuery] = useState("");
  const hasText = query.trim().length > 0;

  // Palette state: `selected === null` means "auto" (the primary command, if any); -1 means none.
  const [selected, setSelected] = useState<number | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [copyState, setCopyState] = useState<{ id: string; ok: boolean } | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    setSelected(null);
    setDismissed(false);
  }, []);

  useEffect(
    () => () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    },
    [],
  );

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
      handleQueryChange(text);
      if (isFinal && text) runSearch(text);
    },
    [handleQueryChange, runSearch],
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
      : `Cari di ${SEARCH_ENGINES[safeEngine].label}… (Tekan / · ? untuk perintah)`);

  const activeEngine = SEARCH_ENGINES[safeEngine];

  const items = useMemo(
    () => resolvePalette(query, { gitlabUrl, shortcuts, todos }),
    [query, gitlabUrl, shortcuts, todos],
  );
  const panelOpen = focused && !dismissed && !voice.listening && items.length > 0;
  const lastItemsRef = useRef<PaletteItem[]>(items);
  if (panelOpen) {
    lastItemsRef.current = items;
  }
  const {
    mounted: panelMounted,
    closing: panelClosing,
    ref: panelRef,
  } = useAnimatedPresence<HTMLDivElement>(panelOpen);
  const renderedItems = panelOpen ? items : lastItemsRef.current;
  const autoIndex = items.findIndex((item) => item.primary);
  const effectiveIndex = selected === null ? autoIndex : Math.min(selected, items.length - 1);

  const copyText = useCallback(async (id: string, text: string) => {
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      ok = false;
    }
    setCopyState({ id, ok });
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopyState(null), 1500);
  }, []);

  const runItem = useCallback(
    (item: PaletteItem) => {
      const action = item.action;
      switch (action.type) {
        case "navigate":
          window.location.href = action.url;
          break;
        case "copy":
          void copyText(item.id, action.text);
          break;
        case "fill":
          handleQueryChange(action.text);
          requestAnimationFrame(() => inputRef.current?.focus());
          break;
        case "todo-add":
          onAddTodo(action.text);
          // stay in todo mode so the new task shows up in the list right away
          handleQueryChange("t ");
          break;
        case "todo-toggle":
          onToggleTodo(action.id);
          break;
        default:
          break;
      }
    },
    [copyText, handleQueryChange, onAddTodo, onToggleTodo],
  );

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLFormElement>) => {
    if (event.target !== inputRef.current || event.nativeEvent.isComposing || !panelOpen) return;
    const count = items.length;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSelected(effectiveIndex >= count - 1 ? 0 : effectiveIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSelected(effectiveIndex <= -1 ? count - 1 : effectiveIndex - 1);
    } else if (event.key === "Enter") {
      const item = effectiveIndex >= 0 ? items[effectiveIndex] : undefined;
      if (item) {
        event.preventDefault();
        runItem(item);
      }
    } else if (event.key === "Escape") {
      // closes the panel (and stops the native "clear search field"), so Enter now searches as typed
      event.preventDefault();
      setDismissed(true);
    }
  };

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
      ...(onPreviewPrayerAlert
        ? [
            {
              label: "Pratinjau Adzan",
              icon: <MoonIcon />,
              onSelect: onPreviewPrayerAlert,
            },
          ]
        : []),
      {
        label: "Pengaturan",
        icon: <SettingsGearIcon />,
        onSelect: onOpenSettings,
      },
    ],
    [
      wallpaperPreset,
      weatherReactiveBg,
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
      onKeyDown={handleKeyDown}
      onFocusCapture={() => {
        setFocused(true);
        onFocusChange?.(true);
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setFocused(false);
          onFocusChange?.(false);
        }
      }}
    >
      <div className="search-bar-wrap">
        <div className="search-bar-row">
          <Input
            ref={inputRef}
            type="search"
            className="search-input-field"
            value={query}
            onValueChange={handleQueryChange}
            placeholder={placeholder}
            aria-label="Kolom pencarian omnibox"
            role="combobox"
            aria-expanded={panelOpen}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={panelOpen && effectiveIndex >= 0 ? `${listId}-${effectiveIndex}` : undefined}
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

        {panelMounted && renderedItems.length > 0 ? (
          <div
            ref={panelRef}
            className="omni-panel"
            data-closing={panelClosing ? "" : undefined}
            id={listId}
            role="listbox"
            aria-label="Hasil perintah cepat"
            onMouseDown={(event) => event.preventDefault()}
          >
            <div className="omni-scroll">
              {renderedItems.map((item, index) => {
                const active = panelOpen && index === effectiveIndex;
                const copied = copyState?.id === item.id ? copyState : null;
                const hintText = copied
                  ? copied.ok
                    ? "Tersalin ✓"
                    : "Gagal salin"
                  : active
                    ? paletteActionHint(item)
                    : "";
                return (
                  <div
                    key={item.id}
                    id={`${listId}-${index}`}
                    role="option"
                    aria-selected={active}
                    className={`omni-item${active ? " is-active" : ""}${item.done ? " is-done" : ""}`}
                    onMouseMove={() => {
                      if (selected !== index) setSelected(index);
                    }}
                    onClick={() => runItem(item)}
                  >
                    <span className="omni-icon" aria-hidden="true">
                      {item.icon === "todo" && item.done ? "☑" : PALETTE_GLYPH[item.icon]}
                    </span>
                    <span className="omni-main">
                      <span className={`omni-title${item.mono ? " is-mono" : ""}`}>{item.title}</span>
                      {item.subtitle ? <span className="omni-sub">{item.subtitle}</span> : null}
                      {item.detail ? <pre className="omni-detail">{item.detail}</pre> : null}
                    </span>
                    {hintText ? (
                      <span className={`omni-hint${copied ? (copied.ok ? " is-ok" : " is-error") : ""}`}>
                        {hintText}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="omni-footer" aria-hidden="true">
              ↑↓ pilih · ↵ jalankan · Esc tutup
            </div>
          </div>
        ) : null}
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
            className={`dock-tool-btn${query.trim() === "?" && panelOpen ? " is-active" : ""}`}
            icon={<CommandHelpIcon />}
            title="Daftar perintah cepat (?)"
            aria-label="Daftar perintah cepat"
            aria-pressed={query.trim() === "?" && panelOpen}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              if (query.trim() === "?" && panelOpen) {
                handleQueryChange("");
                setDismissed(true);
                return;
              }
              handleQueryChange("?");
              setFocused(true);
              requestAnimationFrame(() => inputRef.current?.focus());
            }}
          />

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
