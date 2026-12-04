/**
 * Omnibox command palette: turns the text typed in the search bar into a short list of actionable
 * results (engine prefixes, todo, shortcut jump, calculator, epoch, time zones, dev utilities).
 * Pure and synchronous so it can be unit-tested; HeroSearch only renders and executes the results.
 */
import { formatCalcResult, tryCalculate } from "./calc";
import {
  base64Decode,
  base64Encode,
  decodeJwt,
  describeExpiry,
  formatJson,
  generateUuids,
  looksPrintable,
  urlDecode,
  urlEncode,
} from "./devTools";
import { relativeTimeId } from "./relativeTime";
import { SEARCH_ENGINES } from "./search";
import type { SearchEngineId, ShortcutItem, TodoItem } from "../types";

export type PaletteAction =
  | { type: "navigate"; url: string }
  | { type: "copy"; text: string }
  | { type: "fill"; text: string }
  | { type: "todo-add"; text: string }
  | { type: "todo-toggle"; id: string }
  | { type: "tab-focus"; tabId: number; windowId: number }
  | { type: "grant-permission"; kind: BrowserKind | "all" }
  | { type: "reload" }
  | { type: "none" };

/** Which browser data a lookup reads: open tabs, bookmarks or history (see browserSearch.ts). */
export type BrowserKind = "tab" | "bookmark" | "history";

export type PaletteItemIcon =
  | "search"
  | "calc"
  | "clock"
  | "code"
  | "todo"
  | "link"
  | "help"
  | "tab"
  | "star"
  | "history"
  | "shield";

export interface PaletteItem {
  id: string;
  icon: PaletteItemIcon;
  title: string;
  subtitle?: string;
  /** Multi-line preformatted body (pretty JSON, JWT payload). */
  detail?: string;
  mono?: boolean;
  /** Page this row opens, so the list can show its favicon. */
  pageUrl?: string;
  /** Small source label shown on the right, e.g. "Tab" or "Riwayat". */
  badge?: string;
  action: PaletteAction;
  /** Highlighted by default, so plain Enter runs it (explicit commands only). */
  primary?: boolean;
  done?: boolean;
}

export interface PaletteContext {
  gitlabUrl: string;
  shortcuts: ShortcutItem[];
  todos: TodoItem[];
  now?: Date;
  localTimeZone?: string;
}

const MAX_ITEMS = 8;

export const ENGINE_ALIASES: Readonly<Record<string, SearchEngineId>> = {
  google: "google",
  bing: "bing",
  ddg: "duckduckgo",
  duck: "duckduckgo",
  brave: "brave",
  pp: "perplexity",
  pplx: "perplexity",
  perplexity: "perplexity",
  yt: "youtube",
  youtube: "youtube",
  gh: "github",
  github: "github",
  gl: "gitlab",
  gitlab: "gitlab",
  mdn: "mdn",
};

function preview(text: string, max = 56): string {
  const oneLine = text.replace(/\s+/g, " ").trim();
  return oneLine.length > max ? `${oneLine.slice(0, max - 1)}…` : oneLine;
}

function normalizeBase(raw: string): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "https://gitlab.com";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

// --- Engine prefixes --------------------------------------------------------------------------

function engineItems(engine: SearchEngineId, rest: string, ctx: PaletteContext): PaletteItem[] {
  const meta = SEARCH_ENGINES[engine];
  if (!rest) {
    return [
      {
        id: `engine-${engine}-hint`,
        icon: "search",
        title: `Cari di ${meta.label}…`,
        subtitle: "Ketik kata kunci, lalu Enter",
        action: { type: "none" },
      },
    ];
  }

  const items: PaletteItem[] = [];
  if (engine === "github" && /^[\w.-]+\/[\w.-]+$/.test(rest)) {
    items.push({
      id: "engine-github-repo",
      icon: "link",
      title: `Buka repo ${rest}`,
      subtitle: "github.com",
      pageUrl: "https://github.com/",
      action: { type: "navigate", url: `https://github.com/${rest}` },
      primary: true,
    });
  }
  if (engine === "gitlab" && /^[\w.-]+(?:\/[\w.-]+)+$/.test(rest)) {
    const base = normalizeBase(ctx.gitlabUrl);
    items.push({
      id: "engine-gitlab-repo",
      icon: "link",
      title: `Buka ${rest}`,
      subtitle: base.replace(/^https?:\/\//, ""),
      pageUrl: base,
      action: { type: "navigate", url: `${base}/${rest}` },
      primary: true,
    });
  }
  items.push({
    id: `engine-${engine}-search`,
    icon: "search",
    title: `Cari "${preview(rest, 40)}" di ${meta.label}`,
    subtitle: "Mesin sementara, tidak mengubah pengaturan",
    action: { type: "navigate", url: meta.buildUrl(rest, ctx.gitlabUrl) },
    primary: items.length === 0,
  });
  return items;
}

// --- Shortcut jump ----------------------------------------------------------------------------

function isSubsequence(needle: string, haystack: string): boolean {
  let i = 0;
  for (const ch of haystack) {
    if (ch === needle[i]) i++;
    if (i === needle.length) return true;
  }
  return needle.length === 0;
}

function scoreShortcut(query: string, s: ShortcutItem): number {
  const q = query.toLowerCase();
  if (!q) return 1;
  const name = s.name.toLowerCase();
  const url = s.url.toLowerCase();
  if (name.startsWith(q)) return 4;
  if (name.includes(q)) return 3;
  if (url.includes(q)) return 2;
  if (isSubsequence(q, name)) return 1;
  return 0;
}

function shortcutHost(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function shortcutItems(query: string, ctx: PaletteContext): PaletteItem[] {
  const q = query.trim();
  const ranked = ctx.shortcuts
    .map((s, index) => ({ s, index, score: scoreShortcut(q, s) }))
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 6);

  if (ranked.length === 0) {
    return [
      {
        id: "shortcut-none",
        icon: "link",
        title: q ? `Tidak ada pintasan "${preview(q, 24)}"` : "Belum ada pintasan",
        subtitle: "Tambah pintasan lewat Pengaturan",
        action: { type: "none" },
      },
    ];
  }
  return ranked.map(({ s }, i) => ({
    id: `shortcut-${s.id}`,
    icon: "link" as const,
    title: s.name,
    subtitle: shortcutHost(s.url),
    pageUrl: s.url,
    action: { type: "navigate" as const, url: s.url },
    primary: i === 0 && q.length > 0,
  }));
}

// --- Todo -------------------------------------------------------------------------------------

function todoItems(arg: string | undefined, ctx: PaletteContext): PaletteItem[] {
  const text = (arg ?? "").trim();
  if (text) {
    return [
      {
        id: "todo-add",
        icon: "todo",
        title: `Tambah todo: ${preview(text, 48)}`,
        subtitle: "Enter untuk menyimpan",
        action: { type: "todo-add", text },
        primary: true,
      },
    ];
  }

  const open = ctx.todos.filter((t) => !t.done);
  const done = ctx.todos.filter((t) => t.done);
  const items: PaletteItem[] = [...open, ...done].slice(0, 6).map((t) => ({
    id: `todo-${t.id}`,
    icon: "todo" as const,
    title: t.text,
    subtitle: t.done
      ? "Selesai · Enter untuk batalkan"
      : t.pinned
        ? "Disematkan · Enter untuk selesai"
        : "Enter untuk tandai selesai",
    action: { type: "todo-toggle" as const, id: t.id },
    done: t.done,
  }));

  items.push({
    id: "todo-hint",
    icon: "todo",
    title: items.length === 0 ? "Belum ada todo" : "Tambah todo baru",
    subtitle: "Ketik  t <tugas>  lalu Enter",
    action: { type: "fill", text: "t " },
  });
  return items;
}

// --- Time zones -------------------------------------------------------------------------------

const TIME_ZONES: Readonly<Record<string, string>> = {
  wib: "Asia/Jakarta",
  jakarta: "Asia/Jakarta",
  surabaya: "Asia/Jakarta",
  bandung: "Asia/Jakarta",
  medan: "Asia/Jakarta",
  wita: "Asia/Makassar",
  makassar: "Asia/Makassar",
  bali: "Asia/Makassar",
  wit: "Asia/Jayapura",
  jayapura: "Asia/Jayapura",
  utc: "UTC",
  gmt: "UTC",
  singapore: "Asia/Singapore",
  singapura: "Asia/Singapore",
  "kuala lumpur": "Asia/Kuala_Lumpur",
  bangkok: "Asia/Bangkok",
  hanoi: "Asia/Ho_Chi_Minh",
  manila: "Asia/Manila",
  "hong kong": "Asia/Hong_Kong",
  taipei: "Asia/Taipei",
  shanghai: "Asia/Shanghai",
  beijing: "Asia/Shanghai",
  china: "Asia/Shanghai",
  tokyo: "Asia/Tokyo",
  jepang: "Asia/Tokyo",
  japan: "Asia/Tokyo",
  seoul: "Asia/Seoul",
  delhi: "Asia/Kolkata",
  mumbai: "Asia/Kolkata",
  india: "Asia/Kolkata",
  dubai: "Asia/Dubai",
  doha: "Asia/Qatar",
  riyadh: "Asia/Riyadh",
  mekkah: "Asia/Riyadh",
  mecca: "Asia/Riyadh",
  madinah: "Asia/Riyadh",
  istanbul: "Europe/Istanbul",
  cairo: "Africa/Cairo",
  moscow: "Europe/Moscow",
  london: "Europe/London",
  uk: "Europe/London",
  dublin: "Europe/Dublin",
  paris: "Europe/Paris",
  berlin: "Europe/Berlin",
  amsterdam: "Europe/Amsterdam",
  madrid: "Europe/Madrid",
  rome: "Europe/Rome",
  zurich: "Europe/Zurich",
  "new york": "America/New_York",
  nyc: "America/New_York",
  washington: "America/New_York",
  toronto: "America/Toronto",
  chicago: "America/Chicago",
  denver: "America/Denver",
  "los angeles": "America/Los_Angeles",
  la: "America/Los_Angeles",
  "san francisco": "America/Los_Angeles",
  sf: "America/Los_Angeles",
  seattle: "America/Los_Angeles",
  vancouver: "America/Vancouver",
  "mexico city": "America/Mexico_City",
  "sao paulo": "America/Sao_Paulo",
  sydney: "Australia/Sydney",
  melbourne: "Australia/Melbourne",
  perth: "Australia/Perth",
  auckland: "Pacific/Auckland",
  honolulu: "Pacific/Honolulu",
  lagos: "Africa/Lagos",
  nairobi: "Africa/Nairobi",
  johannesburg: "Africa/Johannesburg",
};

const DEFAULT_ZONES = ["jakarta", "utc", "tokyo", "london", "new york"] as const;

function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function resolveTimeZone(query: string): { tz: string; label: string } | null {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return null;
  const known = Object.hasOwn(TIME_ZONES, q) ? TIME_ZONES[q] : undefined;
  if (known) return { tz: known, label: titleCase(q) };

  const offset = /^(?:utc|gmt)([+-])(\d{1,2})$/.exec(q);
  if (offset) {
    const hours = Number(offset[2]);
    const plus = offset[1] === "+";
    // IANA "Etc/GMT-7" means UTC+7 (inverted sign), valid for UTC-12 .. UTC+14
    if ((plus && hours <= 14) || (!plus && hours <= 12)) {
      if (hours === 0) return { tz: "UTC", label: "UTC" };
      return { tz: `Etc/GMT${plus ? "-" : "+"}${hours}`, label: `UTC${offset[1]}${hours}` };
    }
    return null;
  }

  if (/^[a-z_]+\/[a-z_/+-]+$/i.test(query.trim()) && isValidTimeZone(query.trim())) {
    return { tz: query.trim(), label: query.trim() };
  }
  return null;
}

function titleCase(s: string): string {
  if (s.length <= 3) return s.toUpperCase();
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function tzOffsetMinutes(timeZone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

function describeOffsetDiff(diffMinutes: number): string {
  if (diffMinutes === 0) return "sama dengan zona lokal";
  const sign = diffMinutes > 0 ? "+" : "−";
  const abs = Math.abs(diffMinutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  const body = [h ? `${h} jam` : "", m ? `${m} mnt` : ""].filter(Boolean).join(" ");
  return `${sign}${body} dari zona lokal`;
}

function timeItem(id: string, label: string, tz: string, now: Date, localTz: string, primary = false): PaletteItem {
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
  const date = new Intl.DateTimeFormat("id-ID", {
    timeZone: tz,
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(now);
  const diff = tzOffsetMinutes(tz, now) - tzOffsetMinutes(localTz, now);
  return {
    id,
    icon: "clock",
    title: `${label} · ${time}`,
    subtitle: `${date} · ${describeOffsetDiff(diff)}`,
    action: { type: "copy", text: `${time} ${label}` },
    primary,
  };
}

function timeZoneItems(arg: string | undefined, now: Date, localTz: string): PaletteItem[] {
  const q = (arg ?? "").trim();
  if (!q) {
    return DEFAULT_ZONES.map((key) => {
      const zone = resolveTimeZone(key);
      return zone ? timeItem(`tz-${key}`, zone.label, zone.tz, now, localTz) : null;
    }).filter((x): x is PaletteItem => x !== null);
  }
  const zone = resolveTimeZone(q);
  return zone ? [timeItem("tz-query", zone.label, zone.tz, now, localTz)] : [];
}

// --- Epoch ------------------------------------------------------------------------------------

const EPOCH_MIN_MS = Date.UTC(1990, 0, 1);
const EPOCH_MAX_MS = Date.UTC(2100, 0, 1);

/** Bare 10-digit (seconds) or 13-digit (milliseconds) number inside a sane date range. */
export function parseEpochNumber(text: string): number | null {
  const s = text.trim();
  let ms: number;
  if (/^[1-9]\d{9}$/.test(s)) ms = Number(s) * 1000;
  else if (/^[1-9]\d{12}$/.test(s)) ms = Number(s);
  else return null;
  return ms >= EPOCH_MIN_MS && ms < EPOCH_MAX_MS ? ms : null;
}

const ISO_LIKE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:?\d{2})?)?$/i;

/** Strict "YYYY-MM-DD[ HH:mm[:ss]][Z|±hh:mm]"; no timezone suffix means the local zone. */
export function parseDateInput(text: string): number | null {
  const m = ISO_LIKE.exec(text.trim());
  if (!m) return null;
  const [, y, mo, d, h = "0", mi = "0", s = "0", zone] = m;
  const pad = (v: string) => v.padStart(2, "0");
  let ms: number;
  if (zone) {
    const z = zone.toUpperCase() === "Z" ? "Z" : zone.includes(":") ? zone : `${zone.slice(0, 3)}:${zone.slice(3)}`;
    ms = Date.parse(`${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${mi}:${pad(s)}${z}`);
  } else {
    ms = new Date(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s)).getTime();
  }
  return Number.isFinite(ms) ? ms : null;
}

function formatLocalDateTime(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  }).format(new Date(ms));
}

function epochDetailItems(ms: number, sourceWasMs: boolean, now: Date, localTz: string): PaletteItem[] {
  const local = formatLocalDateTime(ms, localTz);
  const converted = sourceWasMs ? `${Math.floor(ms / 1000)}` : `${ms}`;
  return [
    {
      id: "epoch-local",
      icon: "clock",
      title: local,
      subtitle: `${localTz} · ${relativeTimeId(ms, now.getTime())}`,
      action: { type: "copy", text: local },
    },
    {
      id: "epoch-utc",
      icon: "clock",
      title: new Date(ms).toISOString(),
      subtitle: "UTC (ISO 8601)",
      mono: true,
      action: { type: "copy", text: new Date(ms).toISOString() },
    },
    {
      id: "epoch-unit",
      icon: "clock",
      title: converted,
      subtitle: sourceWasMs ? "detik (Unix)" : "milidetik",
      mono: true,
      action: { type: "copy", text: converted },
    },
  ];
}

function epochItems(arg: string | undefined, now: Date, localTz: string): PaletteItem[] {
  const q = (arg ?? "").trim();
  if (!q || q.toLowerCase() === "now") {
    const ms = now.getTime();
    const sec = String(Math.floor(ms / 1000));
    return [
      { id: "epoch-now-s", icon: "clock", title: sec, subtitle: "Epoch sekarang · detik", mono: true, action: { type: "copy", text: sec } },
      { id: "epoch-now-ms", icon: "clock", title: String(ms), subtitle: "Epoch sekarang · milidetik", mono: true, action: { type: "copy", text: String(ms) } },
    ];
  }

  const numeric = parseEpochNumber(q);
  if (numeric !== null) return epochDetailItems(numeric, q.length === 13, now, localTz);

  const dateMs = parseDateInput(q);
  if (dateMs !== null) {
    const sec = String(Math.floor(dateMs / 1000));
    return [
      { id: "epoch-from-s", icon: "clock", title: sec, subtitle: `${formatLocalDateTime(dateMs, localTz)} · detik`, mono: true, action: { type: "copy", text: sec } },
      { id: "epoch-from-ms", icon: "clock", title: String(dateMs), subtitle: "milidetik", mono: true, action: { type: "copy", text: String(dateMs) } },
    ];
  }
  return [];
}

// --- Developer utilities ----------------------------------------------------------------------

function codeItem(
  id: string,
  title: string,
  text: string,
  extra: Partial<PaletteItem> = {},
): PaletteItem {
  return { id, icon: "code", title, action: { type: "copy", text }, ...extra };
}

function devHint(id: string, title: string, subtitle: string): PaletteItem {
  return { id, icon: "code", title, subtitle, action: { type: "none" } };
}

function jwtItems(arg: string, now: Date): PaletteItem[] {
  if (!arg) return [devHint("jwt-hint", "Dekode JWT", "Tempel token setelah  jwt ")];
  const jwt = decodeJwt(arg);
  if (!jwt) return [devHint("jwt-bad", "Token JWT tidak valid", "Harus 3 bagian (header.payload.signature)")];

  const items: PaletteItem[] = [];
  if (jwt.expiresAtMs !== null) {
    const exp = describeExpiry(jwt.expiresAtMs, now.getTime());
    items.push(
      codeItem("jwt-exp", exp.text, new Date(jwt.expiresAtMs).toISOString(), {
        subtitle: `exp ${new Date(jwt.expiresAtMs).toISOString()}`,
        primary: false,
      }),
    );
  } else {
    items.push(devHint("jwt-noexp", "Tanpa klaim exp", "Token tidak punya masa kedaluwarsa"));
  }

  const claims = ["sub", "iss", "aud"]
    .map((k) => (jwt.payload[k] !== undefined ? `${k}: ${String(jwt.payload[k])}` : ""))
    .filter(Boolean)
    .join(" · ");
  items.push(
    codeItem("jwt-payload", "Payload", jwt.payloadText, {
      subtitle: claims || "Klaim token",
      detail: jwt.payloadText,
    }),
  );
  items.push(
    codeItem("jwt-header", `Header · ${jwt.alg ?? "alg ?"}`, jwt.headerText, {
      subtitle: jwt.hasSignature ? "Hanya didekode, tanda tangan tidak diverifikasi" : "Tanpa tanda tangan",
      detail: jwt.headerText,
    }),
  );
  return items;
}

function base64Items(cmd: string, arg: string): PaletteItem[] {
  if (!arg) return [devHint("b64-hint", "Base64", "Ketik  b64 <teks atau base64>")];
  const items: PaletteItem[] = [];
  const decoded = cmd === "b64e" ? null : base64Decode(arg);
  const canDecode = decoded !== null && looksPrintable(decoded);

  if (canDecode) {
    items.push(codeItem("b64-decode", preview(decoded), decoded, { subtitle: "Base64 → teks", mono: true }));
  } else if (cmd === "b64d") {
    return [devHint("b64-bad", "Bukan Base64 yang valid", "Hasil dekode bukan teks UTF-8")];
  }
  if (cmd !== "b64d") {
    const encoded = base64Encode(arg);
    items.push(codeItem("b64-encode", preview(encoded), encoded, { subtitle: "Teks → Base64", mono: true }));
  }
  return items;
}

function jsonItems(arg: string): PaletteItem[] {
  if (!arg) return [devHint("json-hint", "Format JSON", "Tempel JSON setelah  json ")];
  const pretty = formatJson(arg, "pretty");
  if (!pretty.ok) return [devHint("json-bad", "JSON tidak valid", preview(pretty.error, 90))];
  const mini = formatJson(arg, "minify");
  const lines = pretty.text.split("\n").length;
  const items: PaletteItem[] = [
    codeItem("json-pretty", "Rapikan (pretty)", pretty.text, {
      subtitle: `${lines} baris`,
      detail: lines > 1 ? pretty.text : undefined,
    }),
  ];
  if (mini.ok && mini.text !== pretty.text) {
    items.push(codeItem("json-mini", preview(mini.text), mini.text, { subtitle: `Minify · ${mini.text.length} karakter`, mono: true }));
  }
  return items;
}

function urlItems(arg: string): PaletteItem[] {
  if (!arg) return [devHint("url-hint", "URL encode / decode", "Ketik  url <teks>")];
  const items: PaletteItem[] = [];
  if (/%[0-9a-f]{2}/i.test(arg)) {
    const decoded = urlDecode(arg);
    if (decoded !== null && decoded !== arg) {
      items.push(codeItem("url-decode", preview(decoded), decoded, { subtitle: "URL decode", mono: true }));
    }
  }
  const encoded = urlEncode(arg);
  items.push(codeItem("url-encode", preview(encoded), encoded, { subtitle: "URL encode", mono: true }));
  return items;
}

function uuidItems(arg: string): PaletteItem[] {
  const count = arg ? Number(arg) : 1;
  const uuids = generateUuids(Number.isFinite(count) ? count : 1);
  const items = uuids.map((u, i) =>
    codeItem(`uuid-${i}`, u, u, { subtitle: i === 0 ? "UUID v4 · Enter untuk salin" : "UUID v4", mono: true }),
  );
  if (uuids.length > 1) {
    items.push(codeItem("uuid-all", `Salin semua (${uuids.length})`, uuids.join("\n")));
  }
  return items;
}

// --- Help -------------------------------------------------------------------------------------

function helpItems(): PaletteItem[] {
  const row = (id: string, icon: PaletteItemIcon, title: string, subtitle: string, fill: string): PaletteItem => ({
    id: `help-${id}`,
    icon,
    title,
    subtitle,
    action: { type: "fill", text: fill },
  });
  return [
    row("engine", "search", "gh · gl · mdn · yt · ddg <kata>", "Cari di mesin lain sekali pakai", "gh "),
    row("todo", "todo", "t <tugas>", "Tambah todo · ketik  t  saja untuk daftar", "t "),
    row("jump", "link", "> <nama>", "Lompat ke pintasan", "> "),
    row("calc", "calc", "2*(3+4)  ·  200*15%", "Kalkulator", "2*(3+4)"),
    row("epoch", "clock", "epoch  ·  1767225600  ·  epoch 2026-11-30", "Konversi epoch / tanggal", "epoch"),
    row("tz", "clock", "jam tokyo  ·  tz new york  ·  tz utc+7", "Jam di zona waktu lain", "jam tokyo"),
    row("jwt", "code", "jwt <token>", "Dekode JWT lokal (tidak diverifikasi)", "jwt "),
    row("b64", "code", "b64 <teks>  ·  b64d <base64>", "Base64 encode / decode", "b64 "),
    row("json", "code", "json <teks>", "Rapikan atau minify JSON", "json "),
    row("uuid", "code", "uuid  ·  uuid 5", "Buat UUID v4", "uuid"),
    row("url", "code", "url <teks>", "URL encode / decode", "url "),
    row("tab", "tab", "tab <kata>", "Cari lalu pindah ke tab yang sedang terbuka", "tab "),
    row("bookmark", "star", "b <kata>", "Cari bookmark", "b "),
    row("history", "history", "h <kata>", "Cari riwayat penelusuran", "h "),
  ];
}

// --- Entry point ------------------------------------------------------------------------------

export function resolvePalette(input: string, ctx: PaletteContext): PaletteItem[] {
  const text = input.replace(/^\s+/, "");
  if (!text.trim()) return [];

  const now = ctx.now ?? new Date();
  const localTz = ctx.localTimeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  let m: RegExpExecArray | null;

  if (text.trim() === "?") return helpItems();

  if ((m = /^>\s*([\s\S]*)$/.exec(text))) return shortcutItems(m[1], ctx).slice(0, MAX_ITEMS);

  if ((m = /^(?:t|todo)(?:\s+([\s\S]*))?$/i.exec(text))) return todoItems(m[1], ctx).slice(0, MAX_ITEMS);

  if ((m = /^(\S+)\s+([\s\S]*)$/.exec(text))) {
    const alias = m[1].toLowerCase();
    // own keys only: "constructor" / "toString" are not engines
    const engine = Object.hasOwn(ENGINE_ALIASES, alias) ? ENGINE_ALIASES[alias] : undefined;
    if (engine) return engineItems(engine, m[2].trim(), ctx).slice(0, MAX_ITEMS);
  }

  if ((m = /^(?:jam|time|waktu|tz)(?:\s+([\s\S]*))?$/i.exec(text))) {
    const items = timeZoneItems(m[1], now, localTz);
    if (items.length > 0) return items.slice(0, MAX_ITEMS);
  }

  if ((m = /^(epoch|unix|ts)(?:\s+([\s\S]*))?$/i.exec(text))) {
    const items = epochItems(m[2], now, localTz);
    if (items.length > 0) return items.slice(0, MAX_ITEMS);
  }

  if ((m = /^(jwt|b64|b64e|b64d|json|url|uuid|guid)(?:\s+([\s\S]*))?$/i.exec(text))) {
    const cmd = m[1].toLowerCase();
    const arg = (m[2] ?? "").trim();
    if (cmd === "jwt") return jwtItems(arg, now).slice(0, MAX_ITEMS);
    if (cmd === "json") return jsonItems(arg).slice(0, MAX_ITEMS);
    if (cmd === "url") return urlItems(arg).slice(0, MAX_ITEMS);
    if (cmd === "uuid" || cmd === "guid") return uuidItems(arg).slice(0, MAX_ITEMS + 1);
    return base64Items(cmd, arg).slice(0, MAX_ITEMS);
  }

  const epoch = parseEpochNumber(text);
  if (epoch !== null) return epochDetailItems(epoch, text.trim().length === 13, now, localTz);

  const value = tryCalculate(text);
  if (value !== null) {
    const { display, raw } = formatCalcResult(value);
    return [
      {
        id: "calc-result",
        icon: "calc",
        title: `= ${display}`,
        subtitle: "Pilih lalu Enter untuk menyalin",
        mono: true,
        action: { type: "copy", text: raw },
      },
    ];
  }

  return [];
}
