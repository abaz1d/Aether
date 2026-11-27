/* ==========================================================================
   Application Entrypoint
   ========================================================================== */

async function syncAutoLocation(settings) {
  const needsAutoDetect =
    Boolean(settings.useGPS) || settings.weatherLocation?.source === "default";
  if (!needsAutoDetect) return;

  try {
    const detected = await window.LocationModule.resolveLocation({
      preferGPS: Boolean(settings.useGPS),
    });

    const locChanged =
      detected.latitude !== settings.weatherLocation?.latitude ||
      detected.longitude !== settings.weatherLocation?.longitude ||
      detected.source !== settings.weatherLocation?.source;

    let updated = settings;
    if (locChanged) {
      updated = await window.AppStorage.saveSettings({
        weatherLocation: {
          name: detected.name,
          latitude: detected.latitude,
          longitude: detected.longitude,
          source: detected.source,
        },
      });
      await window.WeatherModule.load(updated, true);
    }

    if (
      updated.sholat?.source === "default" ||
      (updated.useGPS && updated.sholat?.source !== "manual")
    ) {
      const sholatChanged =
        detected.latitude !== updated.sholat?.latitude ||
        detected.longitude !== updated.sholat?.longitude ||
        detected.source !== updated.sholat?.source;
      if (sholatChanged) {
        updated = await window.SholatModule.applyDetectedLocation(detected);
      }
    }

    window.SettingsModule.syncSettingsUI(updated);
  } catch {
    // Keep saved/default location silently when offline or denied
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  window.GlassUI.init();
  const settings = await window.AppStorage.getSettings();

  window.SettingsModule.init(settings);
  window.ClockModule.start(settings);
  window.SearchModule.init(settings);
  window.WeatherModule.init(settings);
  window.SholatModule.init(settings);
  await window.WidgetsModule.init(settings);

  // Resolve device GPS / IP fallback after immediate UI paint
  syncAutoLocation(settings);
});
