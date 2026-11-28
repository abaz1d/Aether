import { memo, useEffect, useRef, type FormEvent } from "react";
import { Button, SearchField, SegmentedControl } from "glisse";
import { buildSearchTargetUrl, SEARCH_ENGINES } from "../lib/search";
import type { SearchEngineId } from "../types";
import { ArrowRightIcon } from "./Icons";

interface HeroSearchProps {
  engine: SearchEngineId;
  onEngineChange: (engine: SearchEngineId) => void;
}

const ENGINE_ITEMS = (Object.keys(SEARCH_ENGINES) as SearchEngineId[]).map((id) => ({
  value: id,
  label: SEARCH_ENGINES[id].shortLabel,
}));

export const HeroSearch = memo(function HeroSearch({ engine, onEngineChange }: HeroSearchProps) {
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = inputRef.current?.value.trim() ?? "";
    if (!trimmed) return;
    window.location.href = buildSearchTargetUrl(trimmed, engine);
  };

  const activeEngine = SEARCH_ENGINES[engine] || SEARCH_ENGINES.google;

  return (
    <form className="search-form" autoComplete="off" onSubmit={handleSubmit}>
      <div className="search-bar-row">
        <SearchField
          ref={inputRef}
          className="search-input-field"
          defaultValue=""
          placeholder={`Cari di ${activeEngine.label} atau ketik URL... (Tekan /)`}
          aria-label="Kolom pencarian"
        />
        <Button
          type="submit"
          variant="filled"
          className="search-submit-btn"
          icon={<ArrowRightIcon />}
          aria-label="Cari"
        />
      </div>

      <SegmentedControl
        className="engine-segmented"
        aria-label="Pilih mesin pencari"
        items={ENGINE_ITEMS}
        value={engine}
        onValueChange={(val) => {
          onEngineChange(val as SearchEngineId);
          inputRef.current?.focus();
        }}
      />
    </form>
  );
});
