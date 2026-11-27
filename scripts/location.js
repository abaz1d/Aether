/* ==========================================================================
   Device Geolocation (GPS) & IP Location Fallback Module
   Inspired by MaterialYouNewTab's GPS + ipinfo.io mechanism
   ========================================================================== */

(() => {
  const GPS_TIMEOUT_MS = 7000;
  const LOCATION_CACHE_TTL_MS = 30 * 60 * 1000;

  function getDeviceCoordinates() {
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
        }
      );
    });
  }

  async function reverseGeocode(latitude, longitude) {
    try {
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(
        latitude
      )}&longitude=${encodeURIComponent(longitude)}&localityLanguage=id`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();

      const adminList = json.localityInfo?.administrative || [];
      const regencyCandidate = adminList.find((item) =>
        /\b(kota|kabupaten)\b/i.test(item.name || "")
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
        ].filter(Boolean),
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

  async function fetchIPLocation() {
    const res = await fetch("https://ipinfo.io/json");
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json.loc) throw new Error("IP location missing coordinates");
    const [latStr, lonStr] = String(json.loc).split(",");
    const latitude = Number(latStr);
    const longitude = Number(lonStr);
    if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
      throw new Error("Invalid IP coordinates");
    }
    return {
      name: json.city || json.region || "Lokasi IP",
      adminNames: [json.city, json.region].filter(Boolean),
      countryCode: json.country || "",
      latitude,
      longitude,
      source: "ip",
    };
  }

  async function resolveLocation({ preferGPS = false, bypassCache = false } = {}) {
    const cache = await window.AppStorage.getRaw("deviceLocationCache", null);
    if (
      !bypassCache &&
      cache &&
      Date.now() - cache.fetchedAt < LOCATION_CACHE_TTL_MS &&
      (!preferGPS || cache.source === "gps")
    ) {
      return cache;
    }

    let resolved = null;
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

    await window.AppStorage.setRaw("deviceLocationCache", resolved);
    return resolved;
  }

  window.LocationModule = {
    getDeviceCoordinates,
    reverseGeocode,
    fetchIPLocation,
    resolveLocation,
  };
})();
