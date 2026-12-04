/**
 * Palette lookups over the browser's own data: open tabs, bookmarks and history.
 *
 * Everything that needs no browser API (prefix parsing, ranking, turning entries into palette rows)
 * is pure and unit-tested. The browser APIs sit behind optional permissions that are requested the
 * first time a prefix is used, so the install-time warning stays small.
 */
import type { BrowserKind, PaletteAction, PaletteItem, PaletteItemIcon } from "./palette";
import { relativeTimeId } from "./relativeTime";

export const BROWSER_PERMISSION: Readonly<Record<BrowserKind, string>> = {
  tab: "tabs",
  bookmark: "bookmarks",
  history: "history",
};

const KIND_NOUN: Readonly<Record<BrowserKind, string>> = {
  tab: "tab terbuka",
  bookmark: "bookmark",
  history: "riwayat",
};

const KIND_ICON: Readonly<Record<BrowserKind, PaletteItemIcon>> = {
  tab: "tab",
  bookmark: "star",
  history: "history",
};

const KIND_LABEL: Readonly<Record<BrowserKind, string>> = { tab: "Tab", bookmark: "Bookmark", history: "Riwayat" };

/** Chrome-only: lets the list show site icons from the browser's local cache. Asked on its own (see ensureFaviconAccess). */
const FAVICON_PERMISSION = "favicon";

const RESULT_LIMIT = 8;

// --- Prefix parsing ---------------------------------------------------------------------------

/** `short` prefixes are one letter, so they only count when a space follows ("b react"). */
const PREFIXES: Readonly<Record<string, { kind: BrowserKind; short: boolean }>> = {
  tab: { kind: "tab", short: false },
  tabs: { kind: "tab", short: false },
  bm: { kind: "bookmark", short: false },
  bookmark: { kind: "bookmark", short: false },
  bookmarks: { kind: "bookmark", short: false },
  b: { kind: "bookmark", short: true },
  hist: { kind: "history", short: false },
  history: { kind: "history", short: false },
  h: { kind: "history", short: true },
};

export interface BrowserQuery {
  kind: BrowserKind;
  term: string;
  /** The prefix was followed by whitespace: clearly a command, so its first action may be preselected. */
  deliberate: boolean;
}

export function parseBrowserQuery(input: string): BrowserQuery | null {
  const text = input.replace(/^\s+/, "");
  const m = /^(\S+)(\s[\s\S]*)?$/.exec(text);
  if (!m) return null;
  const key = m[1].toLowerCase();
  // own keys only: "constructor" / "toString" are not prefixes
  if (!Object.hasOwn(PREFIXES, key)) return null;
  const prefix = PREFIXES[key];
  const rest = m[2] ?? "";
  const deliberate = rest.length > 0;
  if (prefix.short && !deliberate) return null;
  return { kind: prefix.kind, term: rest.trim(), deliberate };
}

// --- Entries and ranking ----------------------------------------------------------------------

export interface BrowserEntry {
  kind: BrowserKind;
  id: string;
  title: string;
  url: string;
  /** Epoch ms: last access (tab), last visit (history) or date added (bookmark). */
  time?: number;
  visits?: number;
  tabId?: number;
  windowId?: number;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function startsWord(haystack: string, token: string): boolean {
  let from = 0;
  for (;;) {
    const idx = haystack.indexOf(token, from);
    if (idx < 0) return false;
    if (idx === 0 || !/[\p{L}\p{N}]/u.test(haystack[idx - 1])) return true;
    from = idx + 1;
  }
}

function scoreToken(title: string, url: string, host: string, token: string): number | null {
  if (title.startsWith(token)) return 100;
  if (startsWord(title, token)) return 70;
  if (title.includes(token)) return 45;
  if (host.startsWith(token) || host.includes(`.${token}`)) return 40;
  if (url.includes(token)) return 20;
  return null;
}

function dedupeKey(entry: BrowserEntry): string {
  return entry.url.replace(/#.*$/, "").replace(/\/+$/, "");
}

/**
 * Keeps entries where every word of `term` matches the title or URL, best match first, then most
 * recent. An empty term keeps everything, newest first. Bookmarks and history are deduplicated by
 * URL; two tabs on the same page stay two tabs.
 */
export function rankBrowserEntries(entries: BrowserEntry[], term: string, limit = RESULT_LIMIT): BrowserEntry[] {
  const tokens = term.toLowerCase().split(/\s+/).filter(Boolean);
  const scored: Array<{ entry: BrowserEntry; score: number; order: number }> = [];

  entries.forEach((entry, order) => {
    let score = 0;
    if (tokens.length > 0) {
      const title = entry.title.toLowerCase();
      const url = entry.url.toLowerCase();
      const host = hostOf(entry.url);
      for (const token of tokens) {
        const s = scoreToken(title, url, host, token);
        if (s === null) return;
        score += s;
      }
    }
    scored.push({ entry, score, order });
  });

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      (b.entry.time ?? 0) - (a.entry.time ?? 0) ||
      (b.entry.visits ?? 0) - (a.entry.visits ?? 0) ||
      a.order - b.order,
  );

  const seen = new Set<string>();
  const out: BrowserEntry[] = [];
  for (const { entry } of scored) {
    if (entry.kind !== "tab") {
      const key = dedupeKey(entry);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    out.push(entry);
    if (out.length >= limit) break;
  }
  return out;
}

// --- Palette rows -----------------------------------------------------------------------------

export function displayUrl(url: string, max = 64): string {
  let out = url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      const path = parsed.pathname === "/" ? "" : parsed.pathname;
      out = `${parsed.hostname.replace(/^www\./, "")}${path}${parsed.search}`;
    }
  } catch {
    // keep the raw string
  }
  return out.length > max ? `${out.slice(0, max - 1)}…` : out;
}

export function entryToPaletteItem(entry: BrowserEntry, now: number = Date.now(), primary = false): PaletteItem {
  const parts = [displayUrl(entry.url)];
  if (entry.time) {
    const verb = entry.kind === "tab" ? "diakses" : entry.kind === "history" ? "dikunjungi" : "disimpan";
    parts.push(`${verb} ${relativeTimeId(entry.time, now)}`);
  }
  if (entry.kind === "history" && entry.visits && entry.visits > 1) parts.push(`${entry.visits}×`);

  const action: PaletteAction =
    entry.kind === "tab" && entry.tabId !== undefined && entry.windowId !== undefined
      ? { type: "tab-focus", tabId: entry.tabId, windowId: entry.windowId }
      : { type: "navigate", url: entry.url };

  return {
    id: entry.id,
    icon: KIND_ICON[entry.kind],
    title: entry.title.trim() || displayUrl(entry.url),
    subtitle: parts.join(" · "),
    pageUrl: entry.url,
    badge: KIND_LABEL[entry.kind],
    action,
    ...(primary ? { primary: true } : {}),
  };
}

export type BrowserSearchState =
  | { status: "ok"; entries: BrowserEntry[] }
  | { status: "needs-permission" }
  | { status: "unavailable"; reason: "not-extension" | "reload" };

function quoteTerm(term: string, max = 28): string {
  return term.length > max ? `${term.slice(0, max - 1)}…` : term;
}

export function browserSearchItems(query: BrowserQuery, state: BrowserSearchState, now: number = Date.now()): PaletteItem[] {
  const noun = KIND_NOUN[query.kind];

  if (state.status === "needs-permission") {
    return [
      {
        id: `grant-${query.kind}`,
        icon: "shield",
        title: `Izinkan pencarian ${noun}`,
        subtitle: `Browser akan meminta izin "${BROWSER_PERMISSION[query.kind]}". Pencocokan berjalan lokal.`,
        action: { type: "grant-permission", kind: query.kind },
        ...(query.deliberate ? { primary: true } : {}),
      },
    ];
  }

  if (state.status === "unavailable") {
    return [
      state.reason === "reload"
        ? {
            id: `reload-${query.kind}`,
            icon: "shield",
            title: "Muat ulang untuk mengaktifkan akses",
            subtitle: "Izin sudah diberikan, tapi halaman ini dimuat sebelum API-nya tersedia",
            action: { type: "reload" },
            ...(query.deliberate ? { primary: true } : {}),
          }
        : {
            id: `unavailable-${query.kind}`,
            icon: "help",
            title: "Hanya tersedia di ekstensi yang terpasang",
            subtitle: "Pencarian tab, bookmark, dan riwayat memakai API browser",
            action: { type: "none" },
          },
    ];
  }

  if (state.entries.length === 0) {
    return [
      {
        id: `empty-${query.kind}`,
        icon: KIND_ICON[query.kind],
        title: query.term ? `Tidak ada ${noun} untuk "${quoteTerm(query.term)}"` : `Belum ada ${noun}`,
        action: { type: "none" },
      },
    ];
  }

  return state.entries.map((entry, index) => entryToPaletteItem(entry, now, index === 0 && query.term.length > 0));
}

// --- Site icons and match highlighting --------------------------------------------------------

/** URL of the browser's cached favicon for a page, or null where that API does not exist. */
export function faviconSrc(pageUrl: string, size = 32): string | null {
  const api = typeof chrome !== "undefined" ? chrome : undefined;
  if (!api?.runtime?.getURL) return null;
  try {
    const url = new URL(api.runtime.getURL("/_favicon/"));
    url.searchParams.set("pageUrl", pageUrl);
    url.searchParams.set("size", String(size));
    return url.toString();
  } catch {
    return null;
  }
}

/** Stand-in icon when no favicon is available: the site's first letter on a colour taken from its host. */
export function siteTile(pageUrl: string): { letter: string; hue: number } {
  const host = hostOf(pageUrl) || pageUrl.toLowerCase();
  const letter = /[\p{L}\p{N}]/u.exec(host)?.[0]?.toUpperCase() ?? "•";
  let hash = 5381;
  for (const ch of host) hash = ((hash << 5) + hash + (ch.codePointAt(0) ?? 0)) >>> 0;
  return { letter, hue: hash % 360 };
}

/** Splits text into plain and matching runs for the words typed, so matches can be emphasised. */
export function highlightSegments(text: string, term: string): Array<{ text: string; match: boolean }> {
  const tokens = term.toLowerCase().split(/\s+/).filter(Boolean);
  const lower = text.toLowerCase();
  if (!text || tokens.length === 0 || lower.length !== text.length) return [{ text, match: false }];

  const marked = new Array<boolean>(text.length).fill(false);
  for (const token of tokens) {
    for (let from = 0; ; ) {
      const idx = lower.indexOf(token, from);
      if (idx < 0) break;
      marked.fill(true, idx, idx + token.length);
      from = idx + token.length;
    }
  }

  const out: Array<{ text: string; match: boolean }> = [];
  let start = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || marked[i] !== marked[start]) {
      out.push({ text: text.slice(start, i), match: marked[start] });
      start = i;
    }
  }
  return out;
}

// --- Suggestions while typing -----------------------------------------------------------------

const SUGGESTION_LIMIT = 6;
const SUGGESTION_CAPS: Readonly<Record<BrowserKind, number>> = { tab: 3, bookmark: 3, history: SUGGESTION_LIMIT };
/** Tabs first, then bookmarks, then history; a page that is already listed is not listed again. */
export function mergeSuggestions(
  groups: Readonly<Record<BrowserKind, BrowserEntry[]>>,
  limit = SUGGESTION_LIMIT,
): BrowserEntry[] {
  const out: BrowserEntry[] = [];
  const seen = new Set<string>();
  for (const kind of ALL_BROWSER_KINDS) {
    let taken = 0;
    for (const entry of groups[kind]) {
      if (out.length >= limit || taken >= SUGGESTION_CAPS[kind]) break;
      const key = dedupeKey(entry);
      if (entry.kind !== "tab" && seen.has(key)) continue;
      seen.add(key);
      out.push(entry);
      taken++;
    }
  }
  return out;
}

export interface SuggestionResult {
  entries: BrowserEntry[];
  /** None of the three APIs is allowed yet. */
  needsPermission: boolean;
}

export function suggestionItems(result: SuggestionResult, asked: boolean, now: number = Date.now()): PaletteItem[] {
  if (result.entries.length > 0) {
    return result.entries.map((entry) => entryToPaletteItem(entry, now));
  }
  // Only nudge while the one-time dialog has not been answered; after a refusal stay quiet.
  if (result.needsPermission && !asked) {
    return [
      {
        id: "suggest-grant",
        icon: "shield",
        title: "Aktifkan saran dari tab, bookmark, dan riwayat",
        subtitle: "Satu dialog izin dari browser. Pencocokan berjalan lokal.",
        action: { type: "grant-permission", kind: "all" },
      },
    ];
  }
  return [];
}

// --- Browser APIs -----------------------------------------------------------------------------

function isWebUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

async function collectEntries(
  api: NonNullable<typeof chrome>,
  query: Pick<BrowserQuery, "kind" | "term">,
): Promise<BrowserEntry[] | null> {
  const entries: BrowserEntry[] = [];

  if (query.kind === "tab") {
    const tabs = api.tabs;
    if (!tabs?.query) return null;
    let currentId: number | undefined;
    try {
      currentId = (await tabs.getCurrent?.())?.id;
    } catch {
      // not available on this page: list every tab
    }
    for (const tab of await tabs.query({})) {
      if (tab.id === undefined || tab.id === currentId || !tab.url || tab.url.startsWith("devtools://")) continue;
      entries.push({
        kind: "tab",
        id: `tab-${tab.id}`,
        title: tab.title ?? "",
        url: tab.url,
        time: tab.lastAccessed,
        tabId: tab.id,
        windowId: tab.windowId,
      });
    }
    return entries;
  }

  if (query.kind === "bookmark") {
    const bookmarks = api.bookmarks;
    if (!bookmarks) return null;
    const nodes = query.term ? await bookmarks.search(query.term) : await bookmarks.getRecent(30);
    for (const node of nodes) {
      if (!node.url || !isWebUrl(node.url)) continue;
      entries.push({ kind: "bookmark", id: `bm-${node.id}`, title: node.title, url: node.url, time: node.dateAdded });
    }
    return entries;
  }

  const history = api.history;
  if (!history) return null;
  // startTime 0: the API defaults to the last 24 hours only
  for (const item of await history.search({ text: query.term, maxResults: 60, startTime: 0 })) {
    if (!item.url || !isWebUrl(item.url)) continue;
    entries.push({
      kind: "history",
      id: `hist-${item.id}`,
      title: item.title ?? "",
      url: item.url,
      time: item.lastVisitTime,
      visits: item.visitCount,
    });
  }
  return entries;
}

export async function searchBrowser(query: Pick<BrowserQuery, "kind" | "term">): Promise<BrowserSearchState> {
  const api = typeof chrome !== "undefined" ? chrome : undefined;
  if (!api?.permissions?.contains) return { status: "unavailable", reason: "not-extension" };

  let granted = false;
  try {
    granted = await api.permissions.contains({ permissions: [BROWSER_PERMISSION[query.kind]] });
  } catch {
    granted = false;
  }
  if (!granted) return { status: "needs-permission" };
  accessKnownGranted = true;

  try {
    const entries = await collectEntries(api, query);
    // granted, but this page was loaded before the API appeared
    if (entries === null) return { status: "unavailable", reason: "reload" };
    return { status: "ok", entries: rankBrowserEntries(entries, query.term) };
  } catch {
    return { status: "ok", entries: [] };
  }
}

export async function searchBrowserSuggestions(term: string): Promise<SuggestionResult> {
  const states = await Promise.all(ALL_BROWSER_KINDS.map((kind) => searchBrowser({ kind, term })));
  const groups: Record<BrowserKind, BrowserEntry[]> = { tab: [], bookmark: [], history: [] };
  ALL_BROWSER_KINDS.forEach((kind, i) => {
    const state = states[i];
    if (state.status === "ok") groups[kind] = state.entries;
  });
  return {
    entries: mergeSuggestions(groups),
    needsPermission: states.every((state) => state.status === "needs-permission"),
  };
}

export interface PermissionResult {
  ok: boolean;
  /** Why it failed, in words the palette can show. */
  message?: string;
}

/** Must be called synchronously from a click or key handler: browsers only prompt on a user gesture. */
export async function requestBrowserPermission(kind: BrowserKind | "all"): Promise<PermissionResult> {
  const api = typeof chrome !== "undefined" ? chrome?.permissions : undefined;
  if (!api) return { ok: false, message: "browser ini tidak menyediakan API izin" };
  try {
    const wanted = kind === "all" ? ALL_BROWSER_KINDS.map((k) => BROWSER_PERMISSION[k]) : [BROWSER_PERMISSION[kind]];
    const granted = await api.request({ permissions: wanted });
    if (granted) accessKnownGranted = true;
    if (kind === "all") writeFlag(ASKED_KEY);
    return granted ? { ok: true } : { ok: false, message: "izin ditolak atau dialognya ditutup" };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

/** Learns, without any prompt, whether some browser data access already exists (needed before asking for favicons). */
export async function primeBrowserAccess(): Promise<void> {
  const api = typeof chrome !== "undefined" ? chrome?.permissions : undefined;
  if (!api?.contains || accessKnownGranted) return;
  try {
    for (const kind of ALL_BROWSER_KINDS) {
      if (await api.contains({ permissions: [BROWSER_PERMISSION[kind]] })) {
        accessKnownGranted = true;
        return;
      }
    }
  } catch {
    // unknown stays unknown
  }
}

export type FaviconAccess = "granted" | "denied" | "stale-manifest" | "skipped";

/**
 * Asks for the favicon permission once per page load, and only when the other access already exists:
 * the browser then has no new warning to show, so this is normally silent, and nobody who refused the
 * main request is asked again. Must start synchronously from a click or key press. "stale-manifest"
 * means the installed extension was not reloaded after the manifest gained the permission.
 */
export async function ensureFaviconAccess(): Promise<FaviconAccess> {
  const api = typeof chrome !== "undefined" ? chrome?.permissions : undefined;
  if (!api || !accessKnownGranted || faviconAttempted) return "skipped";
  faviconAttempted = true;
  try {
    return (await api.request({ permissions: [FAVICON_PERMISSION] })) ? "granted" : "denied";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/manifest/i.test(message)) return "stale-manifest";
    faviconAttempted = false; // e.g. no user gesture this time: try again at the next one
    return "skipped";
  }
}

/** Whether the API behind a kind exists on this page right now (granting can lag behind on a loaded page). */
export function browserApiReady(kind: BrowserKind | "all"): boolean {
  if (kind === "all") return ALL_BROWSER_KINDS.every((k) => browserApiReady(k));
  const api = typeof chrome !== "undefined" ? chrome : undefined;
  if (!api) return false;
  if (kind === "tab") return Boolean(api.tabs?.query);
  if (kind === "bookmark") return Boolean(api.bookmarks);
  return Boolean(api.history);
}

export async function waitForBrowserApi(kind: BrowserKind | "all", timeoutMs = 1500): Promise<boolean> {
  const started = Date.now();
  while (!browserApiReady(kind)) {
    if (Date.now() - started >= timeoutMs) return false;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return true;
}

const ALL_BROWSER_KINDS: readonly BrowserKind[] = ["tab", "bookmark", "history"];
const ASKED_KEY = "aether.browserAccessAsked";

/** Set once any of the three data permissions is known to be granted; the favicon request waits for it. */
let accessKnownGranted = false;
let faviconAttempted = false;

/** Test hook: forget what this page load has learned about permissions. */
export function resetBrowserAccessCacheForTests(): void {
  accessKnownGranted = false;
  faviconAttempted = false;
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string): void {
  try {
    localStorage.setItem(key, "1");
  } catch {
    // storage unavailable: it may ask again next time
  }
}

export function hasAskedBrowserAccess(): boolean {
  return readFlag(ASKED_KEY);
}

/**
 * Asks for tabs, bookmarks and history in one dialog, at most once ever, the first time the person
 * clicks into the search box. Returns null when nothing was asked: not an extension, already asked,
 * or the focus did not come from a click or key press (browsers only show the dialog for those).
 * Must be called synchronously from the focus handler.
 */
export async function requestBrowserAccessOnce(): Promise<PermissionResult | null> {
  const api = typeof chrome !== "undefined" ? chrome?.permissions : undefined;
  if (!api) return null;
  if (readFlag(ASKED_KEY)) return null;
  const activation = typeof navigator !== "undefined" ? navigator.userActivation : undefined;
  if (activation && !activation.isActive) return null;
  try {
    // already-granted permissions resolve true without a dialog, so no separate check (it would await)
    const granted = await api.request({ permissions: ALL_BROWSER_KINDS.map((kind) => BROWSER_PERMISSION[kind]) });
    if (granted) accessKnownGranted = true;
    writeFlag(ASKED_KEY); // the dialog was answered; the palette rows stay as the way to ask again
    return granted ? { ok: true } : { ok: false, message: "izin ditolak atau dialognya ditutup" };
  } catch (error) {
    // no dialog was shown (e.g. no user gesture), so keep the right to ask at the next focus
    return { ok: false, message: error instanceof Error ? error.message : String(error) };
  }
}

const PENDING_QUERY_KEY = "aether.pendingQuery";

/** Keeps the typed text across the one reload that makes a freshly granted API show up. */
export function stashPendingQuery(text: string): void {
  try {
    sessionStorage.setItem(PENDING_QUERY_KEY, text);
  } catch {
    // storage unavailable: the text is simply not restored
  }
}

export function takePendingQuery(): string | null {
  try {
    const text = sessionStorage.getItem(PENDING_QUERY_KEY);
    if (text !== null) sessionStorage.removeItem(PENDING_QUERY_KEY);
    return text;
  } catch {
    return null;
  }
}

/** Switches to an open tab (and its window), then closes this new-tab page so it does not pile up. */
export async function focusTab(tabId: number, windowId: number): Promise<void> {
  const api = typeof chrome !== "undefined" ? chrome : undefined;
  if (!api?.tabs?.update) return;

  let currentId: number | undefined;
  try {
    currentId = (await api.tabs.getCurrent?.())?.id;
  } catch {
    currentId = undefined;
  }
  try {
    await api.windows?.update(windowId, { focused: true });
    await api.tabs.update(tabId, { active: true });
  } catch {
    return; // the tab was closed in the meantime
  }
  if (currentId !== undefined && currentId !== tabId) {
    try {
      await api.tabs.remove?.(currentId);
    } catch {
      // leaving the new tab open is harmless
    }
  }
}
