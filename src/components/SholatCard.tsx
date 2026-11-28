import { memo } from "react";
import { Button } from "glisse";
import { DISPLAY_SLOTS, toDateForTime } from "../lib/sholat";
import type { NextPrayerInfo, PrayerSchedule, SholatSettings } from "../types";
import { ChevronDownIcon, MoonIcon } from "./Icons";

interface SholatCardProps {
  sholatSettings: SholatSettings;
  todaySchedule: PrayerSchedule | null;
  nextPrayer: NextPrayerInfo | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onOpenCityDialog: () => void;
  onPreviewAlert: () => void;
}

export const SholatCard = memo(function SholatCard({
  sholatSettings,
  todaySchedule,
  nextPrayer,
  loading,
  error,
  onRetry,
  onOpenCityDialog,
  onPreviewAlert,
}: SholatCardProps) {
  const displayCity = todaySchedule?.cityName || sholatSettings.cityName || "KOTA JAKARTA";
  const sourceLabel = sholatSettings.mode === "international" ? "AlAdhan" : "myQuran Kemenag";
  const mins = Number(sholatSettings.reminderMinutes || 0);
  const now = new Date();

  return (
    <section className="lg-panel sholat-card" aria-label="Jadwal Sholat Hari Ini">
      <div className="sholat-card-header">
        <div className="sholat-title-group">
          <span className="sholat-badge-icon" aria-hidden="true">
            <MoonIcon />
          </span>
          <div>
            <div className="sholat-heading-row">
              <h2 className="section-title">Jadwal Sholat</h2>
              <Button
                className="sholat-city-chip"
                title="Ubah kota jadwal sholat"
                onClick={onOpenCityDialog}
              >
                <span>{displayCity}</span>
                <ChevronDownIcon />
              </Button>
            </div>
            <p className="sholat-sub-info">
              {error
                ? "Gagal memuat jadwal (periksa koneksi internet)"
                : todaySchedule
                  ? `${todaySchedule.dateLabel} • ${sourceLabel}`
                  : "Memuat jadwal hari ini..."}
            </p>
          </div>
        </div>

        <div className="sholat-header-actions">
          <span className="sholat-reminder-chip">
            {mins > 0 ? `Pengingat ${mins}m` : "Pengingat Mati"}
          </span>
          <Button
            className="sholat-preview-btn"
            title="Pratinjau pengingat layar penuh"
            onClick={onPreviewAlert}
          >
            Pratinjau Adzan
          </Button>
        </div>
      </div>

      <div className="sholat-times-grid" aria-live="polite">
        {error ? (
          <div className="sholat-error-box">
            <span>Jadwal sholat gagal dimuat. Periksa koneksi internet Anda.</span>
            <Button onClick={onRetry}>Muat Ulang</Button>
          </div>
        ) : loading || !todaySchedule ? (
          DISPLAY_SLOTS.map((slot) => (
            <div key={slot.key} className="prayer-slot is-skeleton">
              <span className="prayer-slot-name">{slot.label}</span>
              <strong className="prayer-slot-time">--:--</strong>
            </div>
          ))
        ) : (
          DISPLAY_SLOTS.map((slot) => {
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
          })
        )}
      </div>
    </section>
  );
});
