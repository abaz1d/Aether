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
  bing: {
    label: "Bing",
    shortLabel: "Bing",
    buildUrl: (q) => `https://www.bing.com/search?q=${encodeURIComponent(q)}`,
  },
  duckduckgo: {
    label: "DuckDuckGo",
    shortLabel: "DDG",
    buildUrl: (q) => `https://duckduckgo.com/?q=${encodeURIComponent(q)}`,
  },
  brave: {
    label: "Brave Search",
    shortLabel: "Brave",
    buildUrl: (q) => `https://search.brave.com/search?q=${encodeURIComponent(q)}`,
  },
  perplexity: {
    label: "Perplexity",
    shortLabel: "Perplexity",
    buildUrl: (q) => `https://www.perplexity.ai/search?q=${encodeURIComponent(q)}`,
  },
  youtube: {
    label: "YouTube",
    shortLabel: "YouTube",
    buildUrl: (q) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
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
