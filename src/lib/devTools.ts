/** Pure developer helpers behind the omnibox prefixes (jwt, b64, json, uuid, url). Nothing leaves the page. */
import { relativeTimeId } from "./relativeTime";

export type FormatResult = { ok: true; text: string } | { ok: false; error: string };

// --- Base64 (UTF-8 safe, accepts base64url and missing padding) -------------------------------

function bytesToBinary(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return out;
}

export function base64Encode(text: string): string {
  return btoa(bytesToBinary(new TextEncoder().encode(text)));
}

export function base64Decode(input: string): string | null {
  const cleaned = input.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (!cleaned || !/^[A-Za-z0-9+/]*={0,2}$/.test(cleaned)) return null;
  const padded = cleaned + "=".repeat((4 - (cleaned.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return null;
  }
}

/** True for readable text: guards against presenting binary garbage as a "decoded" result. */
export function looksPrintable(text: string): boolean {
  return text.length > 0 && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F�]/.test(text);
}

// --- JWT --------------------------------------------------------------------------------------

export interface JwtDecoded {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  headerText: string;
  payloadText: string;
  alg: string | null;
  issuedAtMs: number | null;
  notBeforeMs: number | null;
  expiresAtMs: number | null;
  hasSignature: boolean;
}

function parseJsonObject(json: string | null): Record<string, unknown> | null {
  if (!json) return null;
  try {
    const value: unknown = JSON.parse(json);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function claimToMs(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? Math.round(value * 1000) : null;
}

/** Decodes (does NOT verify) a JWT. Returns null when it is not a well-formed three-part token. */
export function decodeJwt(raw: string): JwtDecoded | null {
  const token = raw.trim().replace(/^bearer\s+/i, "").replace(/\s+/g, "");
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const header = parseJsonObject(base64Decode(parts[0]));
  const payload = parseJsonObject(base64Decode(parts[1]));
  if (!header || !payload) return null;

  return {
    header,
    payload,
    headerText: JSON.stringify(header, null, 2),
    payloadText: JSON.stringify(payload, null, 2),
    alg: typeof header.alg === "string" ? header.alg : null,
    issuedAtMs: claimToMs(payload.iat),
    notBeforeMs: claimToMs(payload.nbf),
    expiresAtMs: claimToMs(payload.exp),
    hasSignature: parts[2].length > 0,
  };
}

export function describeExpiry(expiresAtMs: number, nowMs: number = Date.now()): { expired: boolean; text: string } {
  const expired = expiresAtMs <= nowMs;
  const when = relativeTimeId(expiresAtMs, nowMs);
  return expired
    ? { expired, text: `Kedaluwarsa ${when}` }
    : { expired, text: `Berlaku, habis ${when}` };
}

// --- JSON -------------------------------------------------------------------------------------

export function formatJson(text: string, mode: "pretty" | "minify"): FormatResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "Kosong" };
  try {
    const value: unknown = JSON.parse(trimmed);
    return { ok: true, text: mode === "pretty" ? JSON.stringify(value, null, 2) : JSON.stringify(value) };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "JSON tidak valid" };
  }
}

// --- UUID -------------------------------------------------------------------------------------

function randomUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function generateUuids(count: number): string[] {
  const n = Math.min(10, Math.max(1, Math.floor(count) || 1));
  return Array.from({ length: n }, randomUuid);
}

// --- URL encoding -----------------------------------------------------------------------------

export function urlEncode(text: string): string {
  return encodeURIComponent(text);
}

export function urlDecode(text: string): string | null {
  try {
    return decodeURIComponent(text);
  } catch {
    return null;
  }
}
