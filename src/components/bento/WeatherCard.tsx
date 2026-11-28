import { memo, useState } from "react";
import { Button } from "glisse";
import { describeWeatherCode, formatTemp } from "../../lib/weather";
import type { WeatherData, WeatherLocation, WeatherUnit } from "../../types";
import { ExpandToggleIcon, WeatherIcon } from "../Icons";

interface WeatherCardProps {
  weather: WeatherData | null;
  weatherOffline: boolean;
  location: WeatherLocation;
  unit: WeatherUnit;
  weatherReactiveBg: boolean;
  onToggleReactiveBg: () => void;
  onOpenWeatherSettings: () => void;
}

export const WeatherCard = memo(function WeatherCard({
  weather,
  weatherOffline,
  location,
  unit,
  weatherReactiveBg,
  onToggleReactiveBg,
  onOpenWeatherSettings,
}: WeatherCardProps) {
  const [expanded, setExpanded] = useState(false);

  const desc = weather
    ? describeWeatherCode(weather.weatherCode, Boolean(weather.isDay))
    : null;
  const hourly = weather?.hourly ?? [];

  return (
    <article
      className={`lg-panel bento-tile tile-weather${expanded ? " is-expanded" : ""}`}
      aria-label="Cuaca Interaktif"
    >
      <div className="bento-header">
        <button
          type="button"
          className="weather-click-trigger"
          onClick={() => setExpanded((v) => !v)}
          title="Klik untuk lihat prakiraan per jam"
        >
          <span className="bento-icon-badge" aria-hidden="true">
            <WeatherIcon kind={desc?.icon ?? "sun"} />
          </span>
          <div>
            <h2 className="section-title">
              {weather ? formatTemp(weather.tempC, unit) : "--°"}{" "}
              <span className="weather-card-cond">
                {weatherOffline ? "Offline" : desc?.label ?? "Memuat..."}
              </span>
            </h2>
            <p className="bento-sub-info">
              {location.name}
              {weather?.apparentTempC !== undefined
                ? ` • Terasa ${formatTemp(weather.apparentTempC, unit)}`
                : ""}
            </p>
          </div>
        </button>

        <div className="bento-actions">
          <Button
            className="bento-chip-btn"
            variant={weatherReactiveBg ? "filled" : "glass"}
            title="Sesuaikan nuansa cahaya kaca latar belakang dengan cuaca"
            onClick={onToggleReactiveBg}
          >
            {weatherReactiveBg ? "Nuansa" : "Statis"}
          </Button>
          <Button
            className="bento-icon-btn"
            icon={<ExpandToggleIcon expanded={expanded} />}
            aria-label={expanded ? "Tutup prakiraan per jam" : "Lihat prakiraan per jam"}
            onClick={() => setExpanded((v) => !v)}
          />
        </div>
      </div>

      {expanded ? (
        hourly.length > 0 ? (
          <>
            <div className="hourly-forecast-strip" aria-label="Prakiraan cuaca per jam">
              {hourly.map((pt) => {
                const hDesc = describeWeatherCode(pt.weatherCode, true);
                return (
                  <div key={pt.timeIso} className="hourly-slot">
                    <span className="hourly-time">{pt.hourLabel}</span>
                    <span className="hourly-icon" aria-hidden="true">
                      <WeatherIcon kind={hDesc.icon} />
                    </span>
                    <strong className="hourly-temp">{formatTemp(pt.tempC, unit)}</strong>
                    <span className="hourly-rain">{pt.precipProb}%</span>
                  </div>
                );
              })}
            </div>
            <div className="bento-footer-row">
              <Button className="bento-chip-btn" onClick={onOpenWeatherSettings}>
                Ubah Kota Cuaca
              </Button>
            </div>
          </>
        ) : (
          <p className="bento-muted-note">Data prakiraan per jam belum tersedia.</p>
        )
      ) : (
        <div className="weather-compact-summary">
          {hourly.slice(0, 4).map((pt) => (
            <span key={pt.timeIso} className="weather-mini-pill">
              {pt.hourLabel} · {formatTemp(pt.tempC, unit)}
            </span>
          ))}
          <button
            type="button"
            className="bento-more-link inline"
            onClick={() => setExpanded(true)}
          >
            Detail per jam →
          </button>
        </div>
      )}
    </article>
  );
});
