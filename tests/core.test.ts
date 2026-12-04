import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveNextPrayer } from "../src/lib/sholat.ts";
import { canTransitionDisplay, supportsTopLayerExit, waitElementAnimations } from "../src/lib/presence.ts";
import { buildSearchTargetUrl } from "../src/lib/search.ts";
import { formatYmd, getLocationSignature } from "../src/lib/sholatCore.ts";
import {
  DEFAULT_SETTINGS,
  loadInitialTodos,
  mergeDeep,
  sanitizeSettings,
  sanitizeWallpaperUrl,
  saveSettings,
} from "../src/lib/storage.ts";
import { compareSemver, parseVaptTarget } from "../src/lib/vapt.ts";
import {
  applyWeatherSimulation,
  describeWeatherCode,
  matchCachedWeather,
  parseForecastTimestampMs,
  resolveWeatherSceneProfile,
} from "../src/lib/weather.ts";

function installMockLocalStorage() {
  const store = new Map<string, string>();
  (globalThis as Record<string, unknown>).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
  return store;
}

describe("vapt target parser & version comparison", () => {
  it("parses Node.js major, two-part, and full semver targets", () => {
    assert.deepEqual(parseVaptTarget("Node.js 22"), {
      raw: "Node.js 22",
      kind: "node",
      major: "22",
      version: undefined,
      label: "Node.js 22",
    });
    assert.deepEqual(parseVaptTarget("Node.js 22.11"), {
      raw: "Node.js 22.11",
      kind: "node",
      major: "22",
      version: "22.11.0",
      label: "Node.js 22.11",
    });
    assert.deepEqual(parseVaptTarget("node v22.14.1"), {
      raw: "node v22.14.1",
      kind: "node",
      major: "22",
      version: "22.14.1",
      label: "Node.js 22.14.1",
    });
  });

  it("normalizes aliased and unknown package versions", () => {
    const go = parseVaptTarget("Go 1.25");
    assert.equal(go.ecosystem, "Go");
    assert.equal(go.pkg, "stdlib");
    assert.equal(go.version, "1.25.0");

    const custom = parseVaptTarget("axios 1.6");
    assert.equal(custom.ecosystem, "npm");
    assert.equal(custom.pkg, "axios");
    assert.equal(custom.version, "1.6.0");

    const explicit = parseVaptTarget("PyPI:requests@2.31.0");
    assert.equal(explicit.ecosystem, "PyPI");
    assert.equal(explicit.pkg, "requests");
    assert.equal(explicit.version, "2.31.0");
  });

  it("compares semver strings numerically", () => {
    assert.equal(compareSemver("v22.14.0", "22.11.0") > 0, true);
    assert.equal(compareSemver("v22.11.0", "22.11.0"), 0);
    assert.equal(compareSemver("v22.9.0", "22.11.0") < 0, true);
  });
});

describe("sholat schedule & signature helpers", () => {
  const today = {
    cityName: "KOTA JAKARTA",
    subuh: "04:30",
    terbit: "05:45",
    dzuhur: "11:50",
    ashar: "15:10",
    maghrib: "17:55",
    isya: "19:05",
    dateLabel: "29-11-2026",
  };
  const tomorrow = { ...today, subuh: "04:31" };

  it("resolves next prayer today and rolls over to tomorrow Subuh after Isya", () => {
    const midday = new Date(2026, 10, 29, 12, 0, 0);
    const nextMidday = resolveNextPrayer(midday, today, tomorrow);
    assert.equal(nextMidday?.key, "ashar");
    assert.equal(nextMidday?.isTomorrow, false);

    const lateNight = new Date(2026, 10, 29, 22, 15, 0);
    const nextLate = resolveNextPrayer(lateNight, today, tomorrow);
    assert.equal(nextLate?.key, "subuh");
    assert.equal(nextLate?.timeStr, "04:31");
    assert.equal(nextLate?.isTomorrow, true);
  });

  it("formats local YYYY-MM-DD and distinct location signatures", () => {
    assert.equal(formatYmd(new Date(2026, 10, 29, 0, 30, 0)), "2026-11-29");
    assert.equal(
      getLocationSignature({ mode: "indonesia", cityId: "1638", latitude: 0, longitude: 0 }),
      "id:1638",
    );
    assert.equal(
      getLocationSignature({ mode: "international", cityId: "1301", latitude: 51.5, longitude: -0.1 }),
      "intl:51.5:-0.1",
    );
  });
});

describe("storage merge, sanitization, concurrency, and daily todo reset", () => {
  it("blocks prototype pollution and repairs malformed backup payloads", () => {
    const malicious = JSON.parse('{"__proto__":{"polluted":true},"userName":"Ali"}');
    const merged = mergeDeep(DEFAULT_SETTINGS, malicious);
    assert.equal(({} as Record<string, unknown>).polluted, undefined);
    assert.equal(merged.userName, "Ali");

    const repaired = sanitizeSettings({
      customWallpaper: 'javascript:alert(1)"',
      glassBlur: 999,
      dev: {
        vaptTargets: "not-an-array",
        localhostPorts: ["bad", -5, 3000, 3000, 8080],
      },
    });
    assert.equal(repaired.customWallpaper, "");
    assert.equal(repaired.glassBlur, 24);
    assert.deepEqual(repaired.dev.vaptTargets, DEFAULT_SETTINGS.dev.vaptTargets);
    assert.deepEqual(repaired.dev.localhostPorts, [3000, 8080]);
    assert.equal(sanitizeWallpaperUrl("https://example.com/bg.jpg"), "https://example.com/bg.jpg");
    assert.equal(sanitizeWallpaperUrl('https://example.com/a")'), "");
  });

  it("serializes concurrent saveSettings writes without dropping fields", async () => {
    installMockLocalStorage();
    await Promise.all([
      saveSettings({ userName: "Budi" }),
      saveSettings({ glassBlur: 14 }),
      saveSettings({ sholat: { reminderMinutes: 15, enabled: false } }),
    ]);
    const final = await saveSettings({});
    assert.equal(final.userName, "Budi");
    assert.equal(final.glassBlur, 14);
    assert.equal(final.sholat.reminderMinutes, 15);
    assert.equal(final.sholat.enabled, false);
    assert.equal(final.sholat.cityId, DEFAULT_SETTINGS.sholat.cityId);
  });

  it("resets completed todos and unchecks pinned todos on local day rollover", async () => {
    const store = installMockLocalStorage();
    store.set("lgtab_todoLastDate", JSON.stringify("2026-11-28"));
    store.set(
      "lgtab_todos",
      JSON.stringify([
        { id: "1", text: "Pinned done", done: true, pinned: true },
        { id: "2", text: "Normal done", done: true, pinned: false },
        { id: "3", text: "Still open", done: false, pinned: false },
      ]),
    );
    const todos = await loadInitialTodos(new Date(2026, 10, 29, 0, 10, 0));
    assert.deepEqual(todos, [
      { id: "1", text: "Pinned done", done: false, pinned: true },
      { id: "3", text: "Still open", done: false, pinned: false },
    ]);
  });
});

describe("weather code mapping and forecast timezone parsing", () => {
  it("classifies freezing rain consistently as rain", () => {
    for (const code of [56, 57, 66, 67]) {
      assert.equal(describeWeatherCode(code, true).mood, "rain");
    }
  });

  it("parses Open-Meteo local wall-clock timestamps using utc_offset_seconds", () => {
    // 00:00 in London (UTC+0) vs 07:00 in Jakarta (UTC+7) are the exact same UTC instant
    const londonTs = parseForecastTimestampMs("2026-11-29T00:00", 0);
    const jakartaTs = parseForecastTimestampMs("2026-11-29T07:00", 7 * 3600);
    assert.equal(londonTs, jakartaTs);
    assert.equal(londonTs, Date.parse("2026-11-29T00:00:00Z"));
  });

  it("simulates time and weather combinations including offline fallback", () => {
    const pagiHujan = applyWeatherSimulation(null, "pagi", "rain", 22);
    assert.equal(pagiHujan.simulatedHour, 8);
    assert.equal(pagiHujan.weather?.weatherCode, 61);
    assert.equal(pagiHujan.weather?.isDay, 1);

    const malamCerah = applyWeatherSimulation(pagiHujan.weather, "malam", "clear", 10);
    assert.equal(malamCerah.simulatedHour, 21);
    assert.equal(malamCerah.weather?.weatherCode, 0);
    assert.equal(malamCerah.weather?.isDay, 0);

    const reset = applyWeatherSimulation(null, null, null, 10);
    assert.equal(reset.simulatedHour, null);
    assert.equal(reset.weather, null);
  });

  it("maps weather codes to distinct realistic rain intensities, fog, lightning, and time phases", () => {
    assert.equal(describeWeatherCode(45, true).mood, "fog");
    assert.equal(describeWeatherCode(48, false).mood, "fog");

    const drizzle = resolveWeatherSceneProfile(53, true, 9);
    const rain = resolveWeatherSceneProfile(61, true, 13);
    const heavy = resolveWeatherSceneProfile(65, true, 16);
    const storm = resolveWeatherSceneProfile(95, false, 21);
    const fog = resolveWeatherSceneProfile(45, true, 8);

    assert.equal(drizzle.timePhase, "morning");
    assert.equal(rain.timePhase, "day");
    assert.equal(heavy.timePhase, "evening");
    assert.equal(storm.timePhase, "night");

    assert.equal(drizzle.condition, "drizzle");
    assert.equal(rain.condition, "rain");
    assert.equal(heavy.condition, "heavy_rain");
    assert.equal(storm.condition, "storm");
    assert.equal(fog.condition, "fog");

    assert.equal(drizzle.rainIntensity < rain.rainIntensity, true);
    assert.equal(rain.rainIntensity < heavy.rainIntensity, true);
    assert.equal(storm.hasLightning, true);
    assert.equal(rain.hasLightning, false);
    assert.equal(fog.fogDensity > 0.7, true);
  });

  it("reuses recent cached weather for the same location and rejects stale or mismatched entries", () => {
    const loc = { name: "Jakarta", latitude: -6.2088, longitude: 106.8456, source: "default" as const };
    const now = 1_700_000_000_000;
    const base = {
      latitude: loc.latitude,
      longitude: loc.longitude,
      tempC: 31,
      weatherCode: 3,
      isDay: 1,
      hourly: [],
      fetchedAt: now - 30 * 60 * 1000,
    };

    assert.equal(matchCachedWeather(base, loc, now), base);
    assert.equal(matchCachedWeather({ ...base, fetchedAt: now - 7 * 60 * 60 * 1000 }, loc, now), null);
    assert.equal(matchCachedWeather({ ...base, latitude: -7.25 }, loc, now), null);
    assert.equal(matchCachedWeather(null, loc, now), null);
  });
});

describe("search engine URL builder and validation", () => {
  it("builds search URLs for Bing and additional engines and sanitizes searchEngine", () => {
    assert.equal(
      buildSearchTargetUrl("liquid glass", "bing"),
      "https://www.bing.com/search?q=liquid%20glass",
    );
    assert.equal(
      buildSearchTargetUrl("liquid glass", "brave"),
      "https://search.brave.com/search?q=liquid%20glass",
    );
    assert.equal(
      buildSearchTargetUrl("liquid glass", "perplexity"),
      "https://www.perplexity.ai/search?q=liquid%20glass",
    );
    assert.equal(
      buildSearchTargetUrl("liquid glass", "youtube"),
      "https://www.youtube.com/results?search_query=liquid%20glass",
    );
    assert.equal(sanitizeSettings({ searchEngine: "bing" }).searchEngine, "bing");
    assert.equal(sanitizeSettings({ searchEngine: "unknown" }).searchEngine, "google");
    assert.equal(DEFAULT_SETTINGS.character, "boy");
    assert.equal(sanitizeSettings({ character: "girl" }).character, "girl");
    assert.equal(sanitizeSettings({ character: "hijab" }).character, "hijab");
    assert.equal(sanitizeSettings({ character: "invalid" }).character, "boy");
    assert.equal(DEFAULT_SETTINGS.wallpaperPreset, "orbit");
    assert.equal(sanitizeSettings({ wallpaperPreset: "aboutyou" }).wallpaperPreset, "aboutyou");
    assert.equal(sanitizeSettings({ wallpaperPreset: "beacon" }).wallpaperPreset, "beacon");
    assert.equal(sanitizeSettings({ wallpaperPreset: "unknown" }).wallpaperPreset, "orbit");
  });
});

describe("modal & popover presence animation helpers", () => {
  it("gracefully handles non-DOM environments and awaits element animations", async () => {
    assert.equal(canTransitionDisplay(), false);
    assert.equal(supportsTopLayerExit(), false);

    let resolved = false;
    const fakeEl = {
      getAnimations: () => [
        {
          finished: new Promise<void>((r) => {
            setTimeout(() => {
              resolved = true;
              r();
            }, 15);
          }),
        },
      ],
    } as unknown as Element;

    await waitElementAnimations(fakeEl, true, 200);
    assert.equal(resolved, true);
  });
});
