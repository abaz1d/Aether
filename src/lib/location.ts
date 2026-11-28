import type { DetectedLocation } from "../types";
import { getRaw, setRaw } from "./storage";

const GPS_TIMEOUT_MS = 7000;
const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;

function getDeviceCoordinates(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Geolocation tidak didukung browser ini"));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      (err) => reject(err),
      {
        enableHighAccuracy: false,
        timeout: GPS_TIMEOUT_MS,
        maximumAge: 10 * 60 * 1000,
      },
    );
  });
}

async function reverseGeocode(
  latitude: number,
  longitude: number,
): Promise<Omit<DetectedLocation, "source">> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
      latitude,
    )}&longitude=${encodeURIComponent(longitude)}&localityLanguage=id`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      city?: string;
      locality?: string;
      principalSubdivision?: string;
      countryCode?: string;
      localityInfo?: { administrative?: Array<{ name?: string }> };
    };

    const adminList = json.localityInfo?.administrative ?? [];
    const regencyCandidate = adminList.find((item) =>
      /\b(kota|kabupaten)\b/i.test(item.name || ""),
    );

    const cityName =
      json.city ||
      regencyCandidate?.name ||
      json.locality ||
      json.principalSubdivision ||
      "Lokasi Perangkat";

    return {
      name: cityName,
      adminNames: [
        json.city,
        regencyCandidate?.name,
        json.locality,
        json.principalSubdivision,
      ].filter((v): v is string => Boolean(v)),
      countryCode: json.countryCode || "",
      latitude,
      longitude,
    };
  } catch {
    return {
      name: "Lokasi Perangkat",
      adminNames: [],
      countryCode: "",
      latitude,
      longitude,
    };
  }
}

async function fetchIPLocation(): Promise<DetectedLocation> {
  const res = await fetch("https://ipinfo.io/json");
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = (await res.json()) as {
    loc?: string;
    city?: string;
    region?: string;
    country?: string;
  };
  if (!json.loc) throw new Error("IP location missing coordinates");
  const [latStr, lonStr] = String(json.loc).split(",");
  const latitude = Number(latStr);
  const longitude = Number(lonStr);
  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    throw new Error("Invalid IP coordinates");
  }
  return {
    name: json.city || json.region || "Lokasi IP",
    adminNames: [json.city, json.region].filter((v): v is string => Boolean(v)),
    countryCode: json.country || "",
    latitude,
    longitude,
    source: "ip",
  };
}

export async function resolveLocation({
  preferGPS = false,
  bypassCache = false,
}: {
  preferGPS?: boolean;
  bypassCache?: boolean;
} = {}): Promise<DetectedLocation> {
  const cache = await getRaw<DetectedLocation | null>("deviceLocationCache", null);
  if (
    !bypassCache &&
    cache &&
    cache.fetchedAt &&
    Date.now() - cache.fetchedAt < LOCATION_CACHE_TTL_MS &&
    (!preferGPS || cache.source === "gps")
  ) {
    return cache;
  }

  let resolved: DetectedLocation | null = null;
  if (preferGPS) {
    try {
      const coords = await getDeviceCoordinates();
      const geo = await reverseGeocode(coords.latitude, coords.longitude);
      resolved = { ...geo, source: "gps", fetchedAt: Date.now() };
    } catch {
      // Fallback to IP location if GPS is denied or unavailable
    }
  }

  if (!resolved) {
    const ipLoc = await fetchIPLocation();
    resolved = { ...ipLoc, fetchedAt: Date.now() };
  }

  await setRaw("deviceLocationCache", resolved);
  return resolved;
}
