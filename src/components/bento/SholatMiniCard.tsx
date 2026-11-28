import { memo, useEffect, useState } from "react";
import { Button } from "glisse";
import { DISPLAY_SLOTS, formatCountdown, toDateForTime } from "../../lib/sholat";
import type { NextPrayerInfo, PrayerSchedule, SholatSettings } from "../../types";
import { ChevronDownIcon, ExpandToggleIcon, MoonIcon } from "../Icons";

interface SholatMiniCardProps {
  sholatSettings: SholatSettings;
  todaySchedule: PrayerSchedule | null;
  nextPrayer: NextPrayerInfo | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onOpenCityDialog: () => void;
  onPreviewAlert: () => void;
}

const SholatCardCountdown = memo(function SholatCardCountdown({
  targetTimeMs,
  disabled,
}: {
  targetTimeMs: number | null;
  disabled: boolean;
}) {
  const [text, setText] = useState(() =>
    targetTimeMs && !disabled ? `-${formatCountdown(targetTimeMs - Date.now())}` : "--:--:--",
  );

  useEffect(() => {
    if (!targetTimeMs || disabled) {
      setText("--:--:--");
      return;
    }
    const update = () => setText(`-${formatCountdown(targetTimeMs - Date.now())}`);
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetTimeMs, disabled]);

  return <span className="sholat-mini-countdown">{text}</span>;
});

export const SholatMiniCard = memo(function SholatMiniCard({
  sholatSettings,
  todaySchedule,
  nextPrayer,
  loading,
  error,
  onRetry,
  onOpenCityDialog,
  onPreviewAlert,
}: SholatMiniCardProps) {
  const [expanded, setExpanded] = useState(false);

  const displayCity = todaySchedule?.cityName || sholatSettings.cityName || "KOTA JAKARTA";
  const now = new Date();

  return (
    <article
      className={`lg-panel bento-tile tile-sholat${expanded ? " is-expanded" : ""}`}
      aria-label="Jadwal Sholat Berikutnya"
    >
      <div className="bento-header">
        <div className="bento-title-group">
          <span className="bento-icon-badge" aria-hidden="true">
            <MoonIcon />
          </span>
          <div>
            <div className="sholat-heading-row">
              <h2 className="section-title">Sholat</h2>
              <Button
                className="sholat-city-chip"
                title="Ubah kota jadwal sholat"
                onClick={onOpenCityDialog}
              >
                <span>{displayCity}</span>
                <ChevronDownIcon />
              </Button>
            </div>
            <p className="bento-sub-info">
              {error
                ? "Gagal memuat jadwal"
                : todaySchedule
                  ? todaySchedule.dateLabel
                  : "Memuat jadwal..."}
            </p>
          </div>
        </div>

        <div className="bento-actions">
          <Button
            className="bento-icon-btn"
            icon={<ExpandToggleIcon expanded={expanded} />}
            aria-label={expanded ? "Ringkas jadwal sholat" : "Lihat semua waktu sholat"}
            onClick={() => setExpanded((v) => !v)}
          />
        </div>
      </div>

      {error ? (
        <div className="sholat-error-box">
          <span>Jadwal gagal dimuat.</span>
          <Button onClick={onRetry}>Muat Ulang</Button>
        </div>
      ) : !expanded ? (
        <div className="sholat-compact-focus">
          <div>
            <span className="sholat-next-tag">
              {nextPrayer?.isTomorrow ? "Berikutnya (Besok)" : "Sholat Berikutnya"}
            </span>
            <div className="sholat-next-row">
              <strong>{nextPrayer ? nextPrayer.label : "Memuat..."}</strong>
              <span className="sholat-next-clock">{nextPrayer ? nextPrayer.timeStr : "--:--"}</span>
            </div>
          </div>
          <SholatCardCountdown
            targetTimeMs={nextPrayer ? nextPrayer.target.getTime() : null}
            disabled={error}
          />
        </div>
      ) : loading || !todaySchedule ? (
        <div className="sholat-times-grid">
          {DISPLAY_SLOTS.map((slot) => (
            <div key={slot.key} className="prayer-slot is-skeleton">
              <span className="prayer-slot-name">{slot.label}</span>
              <strong className="prayer-slot-time">--:--</strong>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="sholat-times-grid">
            {DISPLAY_SLOTS.map((slot) => {
              const timeStr = todaySchedule[slot.key];
              const slotDate = toDateForTime(now, timeStr);
              const isPassed = slotDate.getTime() <= now.getTime();
              const isNext =
                Boolean(nextPrayer) && !nextPrayer!.isTomorrow && nextPrayer!.key === slot.key;

              return (
                <div
                  key={slot.key}
                  className={`prayer-slot${isPassed && !isNext ? " is-passed" : ""}${
                    isNext ? " is-next" : ""
                  }`}
                >
                  <span className="prayer-slot-name">{slot.label}</span>
                  <strong className="prayer-slot-time">{timeStr}</strong>
                  {isNext ? <span className="prayer-slot-badge">Berikutnya</span> : null}
                </div>
              );
            })}
          </div>
          <div className="bento-footer-row">
            <Button className="bento-chip-btn" onClick={onPreviewAlert}>
              Pratinjau Adzan
            </Button>
          </div>
        </>
      )}
    </article>
  );
});
