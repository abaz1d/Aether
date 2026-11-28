import type { NetworkStatusResult, PortCheckResult } from "../types";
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

export async function checkLocalhostPorts(ports: number[]): Promise<PortCheckResult[]> {
  const unique = [...new Set(ports.filter((p) => Number.isInteger(p) && p > 0 && p <= 65535))];
  return Promise.all(
    unique.map(async (port) => {
      const start = performance.now();
      try {
        await fetch(`http://localhost:${port}/`, {
          mode: "no-cors",
          cache: "no-store",
          signal: AbortSignal.timeout(1100),
        });
        return {
          port,
          alive: true,
          latencyMs: Math.max(1, Math.round(performance.now() - start)),
        };
      } catch {
        return { port, alive: false, latencyMs: null };
      }
    }),
  );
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
