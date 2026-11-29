import { memo, useEffect, useRef, useState } from "react";
import { Button } from "glisse";
import { useAnimatedPresence } from "../lib/presence";
import {
  describeWeatherCode,
  SIM_TIME_OPTIONS,
  SIM_WEATHER_OPTIONS,
  type SimTimeOfDay,
  type SimWeatherKind,
} from "../lib/weather";
import type { WeatherData } from "../types";
import { CloseIcon, MoonIcon, WeatherIcon } from "./Icons";

interface ConditionSimulatorProps {
  simTime: SimTimeOfDay | null;
  simWeather: SimWeatherKind | null;
  effectiveWeather: WeatherData | null;
  onChangeTime: (time: SimTimeOfDay | null) => void;
  onChangeWeather: (weather: SimWeatherKind | null) => void;
  onPreviewPrePrayerToast: () => void;
  onPreviewPrayerNotification: () => Promise<string | null>;
  onPreviewPrayerAlert: () => void;
  onReset: () => void;
}

export const ConditionSimulator = memo(function ConditionSimulator({
  simTime,
  simWeather,
  effectiveWeather,
  onChangeTime,
  onChangeWeather,
  onPreviewPrePrayerToast,
  onPreviewPrayerNotification,
  onPreviewPrayerAlert,
  onReset,
}: ConditionSimulatorProps) {
  const [open, setOpen] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const {
    mounted: popoverMounted,
    closing: popoverClosing,
    ref: popoverRef,
  } = useAnimatedPresence<HTMLDivElement>(open);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const active = simTime !== null || simWeather !== null;
  const activeTimeLabel = SIM_TIME_OPTIONS.find((t) => t.id === simTime)?.label;
  const activeWeatherLabel = SIM_WEATHER_OPTIONS.find((w) => w.id === simWeather)?.label;
  const activeSummary = [activeTimeLabel, activeWeatherLabel].filter(Boolean).join(" · ");

  const activeIcon = effectiveWeather
    ? describeWeatherCode(effectiveWeather.weatherCode, Boolean(effectiveWeather.isDay)).icon
    : simTime === "malam"
      ? "moon"
      : "sun";

  return (
    <div ref={rootRef} className={`sim-fab-wrap${popoverMounted ? " is-open" : ""}`}>
      {popoverMounted ? (
        <div
          ref={popoverRef}
          className="sim-popover"
          data-closing={popoverClosing ? "" : undefined}
          role="dialog"
          aria-label="Simulasi Kondisi Waktu dan Cuaca"
        >
          <div className="companion-popover-head">
            <span>Simulasi Kondisi</span>
            <div className="vapt-ticker-actions">
              {active ? (
                <button type="button" className="sim-reset-btn" onClick={onReset}>
                  Reset
                </button>
              ) : null}
              <button
                type="button"
                className="companion-mini-btn"
                aria-label="Tutup simulasi kondisi"
                onClick={() => setOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>
          </div>

          <div className="sim-group">
            <span className="sim-group-label">Waktu & Langit</span>
            <div className="sim-chip-grid">
              <button
                type="button"
                className={`sim-chip${simTime === null ? " is-active" : ""}`}
                onClick={() => onChangeTime(null)}
              >
                Real
              </button>
              {SIM_TIME_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`sim-chip${simTime === item.id ? " is-active" : ""}`}
                  onClick={() => onChangeTime(simTime === item.id ? null : item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="sim-group">
            <span className="sim-group-label">Cuaca</span>
            <div className="sim-chip-grid">
              <button
                type="button"
                className={`sim-chip${simWeather === null ? " is-active" : ""}`}
                onClick={() => onChangeWeather(null)}
              >
                Real
              </button>
              {SIM_WEATHER_OPTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`sim-chip${simWeather === item.id ? " is-active" : ""}`}
                  onClick={() => onChangeWeather(simWeather === item.id ? null : item.id)}
                >
                  <WeatherIcon kind={item.icon} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="sim-group">
            <span className="sim-group-label">Simulasi Sholat</span>
            <div className="sim-chip-grid">
              <button
                type="button"
                className="sim-chip"
                onClick={onPreviewPrePrayerToast}
              >
                <MoonIcon />
                <span>Toast Pengingat</span>
              </button>
              <button
                type="button"
                className="sim-chip"
                onClick={() => {
                  setNotifError(null);
                  void onPreviewPrayerNotification().then((err) => setNotifError(err));
                }}
              >
                <MoonIcon />
                <span>Notif Browser</span>
              </button>
              <button
                type="button"
                className="sim-chip"
                onClick={() => {
                  setOpen(false);
                  onPreviewPrayerAlert();
                }}
              >
                <MoonIcon />
                <span>Modal Adzan</span>
              </button>
            </div>
            {notifError ? <p className="sim-note">{notifError}</p> : null}
          </div>
        </div>
      ) : null}

      <Button
        className={`sim-fab-btn${active ? " is-active" : ""}`}
        icon={<WeatherIcon kind={activeIcon} />}
        aria-label="Simulasi kondisi waktu dan cuaca"
        aria-expanded={open}
        title={active ? `Simulasi aktif: ${activeSummary}` : "Simulasi kondisi waktu & cuaca"}
        onClick={() => setOpen((prev) => !prev)}
      >
        {active ? <span className="sim-fab-label">{activeSummary}</span> : undefined}
      </Button>
    </div>
  );
});
