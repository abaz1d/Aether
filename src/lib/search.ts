import type { SearchEngineId } from "../types";

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { label: string; shortLabel: string; url: string }
> = {
  google: {
    label: "Google",
    shortLabel: "Google",
    url: "https://www.google.com/search?q=",
  },
  duckduckgo: {
    label: "DuckDuckGo",
    shortLabel: "DDG",
    url: "https://duckduckgo.com/?q=",
  },
  youtube: {
    label: "YouTube",
    shortLabel: "YouTube",
    url: "https://www.youtube.com/results?search_query=",
  },
  bing: {
    label: "Bing",
    shortLabel: "Bing",
    url: "https://www.bing.com/search?q=",
  },
  wikipedia: {
    label: "Wikipedia",
    shortLabel: "Wiki",
    url: "https://id.wikipedia.org/wiki/Special:Search?search=",
  },
};

export function looksLikeUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  if (/^https?:\/\//i.test(value)) return true;
  if (/^localhost(:\d+)?(\/|$)/i.test(value)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([:/?#].*)?$/i.test(value);
}

export function buildSearchTargetUrl(query: string, engineId: SearchEngineId): string {
  if (looksLikeUrl(query)) {
    return /^https?:\/\//i.test(query) ? query : `https://${query}`;
  }
  const engine = SEARCH_ENGINES[engineId] || SEARCH_ENGINES.google;
  return `${engine.url}${encodeURIComponent(query)}`;
}

export function normalizeShortcutUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
}

export function getFaviconUrl(url: string): string {
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  } catch {
    return "";
  }
}
