import { useCallback, useEffect, useMemo, useState } from "react";
import {
  browserSearchItems,
  hasAskedBrowserAccess,
  searchBrowser,
  searchBrowserSuggestions,
  suggestionItems,
  type BrowserQuery,
  type BrowserSearchState,
  type SuggestionResult,
} from "./browserSearch";
import type { BrowserKind, PaletteItem } from "./palette";

interface Resolved {
  kind: BrowserKind;
  term: string;
  nonce: number;
  state: BrowserSearchState;
}

/**
 * Runs the async tab / bookmark / history lookup for a parsed prefix query. `items` is null when the
 * input is not a browser query at all, so the caller falls back to the regular palette. Rows from an
 * older term stay on screen while the next lookup runs, but are never preselected.
 */
export function useBrowserSearch(query: BrowserQuery | null): { items: PaletteItem[] | null; refresh: () => void } {
  const [resolved, setResolved] = useState<Resolved | null>(null);
  const [nonce, setNonce] = useState(0);
  const kind = query?.kind ?? null;
  const term = query?.term ?? "";

  useEffect(() => {
    if (kind === null) return;
    let cancelled = false;
    void searchBrowser({ kind, term }).then((state) => {
      if (!cancelled) setResolved({ kind, term, nonce, state });
    });
    return () => {
      cancelled = true;
    };
  }, [kind, term, nonce]);

  const refresh = useCallback(() => setNonce((n) => n + 1), []);

  const items = useMemo(() => {
    if (!query) return null;
    if (!resolved || resolved.kind !== query.kind) return [];
    const list = browserSearchItems(query, resolved.state);
    const fresh = resolved.term === query.term && resolved.nonce === nonce;
    return fresh ? list : list.map((item) => (item.primary ? { ...item, primary: false } : item));
  }, [query, resolved, nonce]);

  return { items, refresh };
}

/**
 * Suggestions from open tabs, bookmarks and history for a plain query (no prefix), like a regular
 * omnibox. `term` is null when suggestions do not apply. Rows of the previous term stay until the
 * next lookup lands; none of them is ever preselected, so Enter still searches what was typed.
 */
export function useBrowserSuggestions(term: string | null, tick: number): PaletteItem[] {
  const [resolved, setResolved] = useState<{ result: SuggestionResult } | null>(null);

  useEffect(() => {
    if (term === null) {
      setResolved((prev) => (prev === null ? prev : null));
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchBrowserSuggestions(term).then((result) => {
        if (!cancelled) setResolved({ result });
      });
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [term, tick]);

  return useMemo(
    () => (term === null || !resolved ? [] : suggestionItems(resolved.result, hasAskedBrowserAccess())),
    [term, resolved],
  );
}
