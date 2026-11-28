import type { SearchEngineId } from "../types";

function normalizeBaseUrl(raw: string, fallback: string): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return fallback;
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export const SEARCH_ENGINES: Record<
  SearchEngineId,
  { label: string; shortLabel: string; buildUrl: (q: string, gitlabUrl?: string) => string }
> = {
  google: {
    label: "Google",
    shortLabel: "Google",
    buildUrl: (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    label: "DuckDuckGo",
    shortLabel: "DDG",
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  github: {
    label: "GitHub",
    shortLabel: "GitHub",
    buildUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  },
  gitlab: {
    label: "GitLab",
    shortLabel: "GitLab",
    buildUrl: (q, gitlabUrl = "https://gitlab.com") =>
      `${normalizeBaseUrl(gitlabUrl, "https://gitlab.com")}/search?search=${encodeURIComponent(q)}`,
  },
  mdn: {
    label: "MDN Web Docs",
    shortLabel: "MDN",
    buildUrl: (q) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(q)}`,
  },
};

export interface QuickSearchTarget {
  id: string;
  label: string;
  homeUrl: (gitlabUrl?: string) => string;
  searchUrl: (q: string, gitlabUrl?: string) => string;
}

export const QUICK_SEARCH_TARGETS: QuickSearchTarget[] = [
  {
    id: "mdn",
    label: "MDN",
    homeUrl: () => "https://developer.mozilla.org",
    searchUrl: (q) => `https://developer.mozilla.org/en-US/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "github",
    label: "GitHub",
    homeUrl: () => "https://github.com",
    searchUrl: (q) => `https://github.com/search?q=${encodeURIComponent(q)}`,
  },
  {
    id: "gitlab",
    label: "GitLab",
    homeUrl: (gitlabUrl = "https://gitlab.com") =>
      normalizeBaseUrl(gitlabUrl, "https://gitlab.com"),
    searchUrl: (q, gitlabUrl = "https://gitlab.com") =>
      `${normalizeBaseUrl(gitlabUrl, "https://gitlab.com")}/search?search=${encodeURIComponent(q)}`,
  },
  {
    id: "docs",
    label: "Docs",
    homeUrl: () => "https://devdocs.io",
    searchUrl: (q) => `https://devdocs.io/#q=${encodeURIComponent(q)}`,
  },
];

export function looksLikeUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  if (/^https?:\/\//i.test(value)) return true;
  if (/^localhost(:\d+)?(\/|$)/i.test(value)) return true;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+([:/?#].*)?$/i.test(value);
}

export function buildSearchTargetUrl(
  query: string,
  engineId: SearchEngineId,
  gitlabUrl?: string,
): string {
  if (looksLikeUrl(query)) {
    return /^https?:\/\//i.test(query) ? query : `https://${query}`;
  }
  const engine = SEARCH_ENGINES[engineId] || SEARCH_ENGINES.google;
  return engine.buildUrl(query, gitlabUrl);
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
