import type { NetworkStatusResult, PortCheckResult } from "../types";
import { inspectPortResponse } from "./portProbe";
import { getRaw, setRaw } from "./storage";

const NETWORK_CACHE_TTL_MS = 5 * 60 * 1000;

export interface IpInfoPayload {
  ip?: string;
  org?: string;
  city?: string;
  region?: string;
  country?: string;
  loc?: string;
}

let inflightIpInfo: Promise<{ json: IpInfoPayload; latencyMs: number }> | null = null;

export async function fetchIpInfoShared(): Promise<{ json: IpInfoPayload; latencyMs: number }> {
  if (!inflightIpInfo) {
    const start = performance.now();
    inflightIpInfo = fetch("https://ipinfo.io/json", {
      cache: "no-store",
      signal: AbortSignal.timeout(3500),
    })
      .then(async (res) => {
        const latencyMs = Math.max(1, Math.round(performance.now() - start));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = (await res.json()) as IpInfoPayload;
        return { json, latencyMs };
      })
      .finally(() => {
        inflightIpInfo = null;
      });
  }
  return inflightIpInfo;
}

const PORT_BODY_LIMIT_BYTES = 24_000;

/** Reads at most `maxBytes` of a response body; any failure just yields what was read so far. */
async function readBodyCapped(res: Response, maxBytes: number): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let text = "";
  let received = 0;
  try {
    while (received < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      received += value.byteLength;
      text += decoder.decode(value, { stream: true });
    }
  } catch {
    // a slow or streaming server: keep the partial text, the port is still alive
  } finally {
    void reader.cancel().catch(() => undefined);
  }
  return text;
}

async function probePort(port: number): Promise<PortCheckResult> {
  const url = `http://localhost:${port}/`;
  const start = performance.now();

  // 1) Readable probe. Works in the installed extension (host_permissions covers localhost) and
  //    yields title/framework. In a plain dev preview CORS rejects it and we fall through.
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: { Accept: "text/html,*/*;q=0.8" },
      signal: AbortSignal.timeout(1400),
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - start));
    const contentType = res.headers.get("content-type");
    const headers = {
      server: res.headers.get("server"),
      poweredBy: res.headers.get("x-powered-by"),
      contentType,
    };
    const readable = !contentType || /text\/|html|xml/i.test(contentType);
    const body = readable ? await readBodyCapped(res, PORT_BODY_LIMIT_BYTES) : "";
    void res.body?.cancel().catch(() => undefined);
    const { title, framework } = inspectPortResponse(body, headers);
    return { port, alive: true, latencyMs, httpStatus: res.status, title, framework };
  } catch (err) {
    // A server that is up but slow is "off" like before; do not spend a second timeout on it.
    if (err instanceof DOMException && (err.name === "TimeoutError" || err.name === "AbortError")) {
      return { port, alive: false, latencyMs: null };
    }
  }

  // 2) Opaque probe: only tells whether something is listening.
  try {
    await fetch(url, { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(1100) });
    return { port, alive: true, latencyMs: Math.max(1, Math.round(performance.now() - start)) };
  } catch {
    return { port, alive: false, latencyMs: null };
  }
}

export async function checkLocalhostPorts(ports: number[]): Promise<PortCheckResult[]> {
  const unique = [...new Set(ports.filter((p) => Number.isInteger(p) && p > 0 && p <= 65535))];
  return Promise.all(unique.map(probePort));
}

async function detectLocalIpBestEffort(): Promise<string | null> {
  if (typeof RTCPeerConnection === "undefined") return null;
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ip: string | null, pc?: RTCPeerConnection) => {
      if (settled) return;
      settled = true;
      try {
        pc?.close();
      } catch {
        // ignore cleanup error
      }
      resolve(ip);
    };

    try {
      const pc = new RTCPeerConnection({ iceServers: [] });
      const timer = window.setTimeout(() => finish(null, pc), 700);
      pc.createDataChannel("");
      pc.onicecandidate = (event) => {
        const candidate = event.candidate?.candidate;
        if (!candidate) return;
        const match = candidate.match(/\b((?:192\.168|10\.|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3})\b/);
        if (match) {
          window.clearTimeout(timer);
          finish(match[1], pc);
        }
      };
      void pc.createOffer().then((offer) => pc.setLocalDescription(offer)).catch(() => finish(null, pc));
    } catch {
      finish(null);
    }
  });
}

export async function checkNetworkStatus(forceRefresh = false): Promise<NetworkStatusResult> {
  const online = navigator.onLine;
  const conn = (
    navigator as Navigator & {
      connection?: { effectiveType?: string; downlink?: number };
    }
  ).connection;

  if (online && !forceRefresh) {
    const cached = await getRaw<NetworkStatusResult | null>("networkStatusCache", null);
    if (
      cached &&
      cached.online &&
      cached.publicIp &&
      !cached.publicIp.startsWith("Gagal") &&
      !cached.publicIp.startsWith("Terbatas") &&
      Date.now() - cached.checkedAt < NETWORK_CACHE_TTL_MS
    ) {
      return cached;
    }
  }

  let publicIp = "Offline";
  let ispOrOrg = "Tidak terhubung";
  let cityCountry = "-";
  let latencyMs: number | null = null;
  let ok = false;

  const localIpPromise = detectLocalIpBestEffort();

  if (online) {
    try {
      const { json, latencyMs: measured } = await fetchIpInfoShared();
      latencyMs = measured;
      publicIp = json.ip || "Tidak diketahui";
      ispOrOrg = json.org || "Terhubung";
      cityCountry = [json.city, json.country].filter(Boolean).join(", ") || "-";
      ok = Boolean(json.ip);
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("HTTP ")) {
        publicIp = "Terbatas";
        ispOrOrg = err.message;
      } else {
        publicIp = "Gagal deteksi IP";
        ispOrOrg = "Timeout / Blocked";
      }
    }
  }

  const localIp = await localIpPromise;
  const result: NetworkStatusResult = {
    online,
    publicIp,
    ispOrOrg,
    cityCountry,
    localIp,
    latencyMs,
    effectiveType: conn?.effectiveType ?? null,
    downlinkMbps: typeof conn?.downlink === "number" ? conn.downlink : null,
    checkedAt: Date.now(),
  };

  if (ok) {
    await setRaw("networkStatusCache", result);
  }
  return result;
}
