import { useRef } from "react";
import { Button } from "glisse";
import { PRAYER_QUOTES } from "../lib/sholat";
import { CloseIcon } from "./Icons";
import { NativeDialog } from "./NativeDialog";

interface PrayerAlertInfo {
  city: string;
  label: string;
  timeStr: string;
  quoteIndex: number;
}

interface PrayerAlertDialogProps {
  alert: PrayerAlertInfo | null;
  onClose: () => void;
}

export function PrayerAlertDialog({ alert, onClose }: PrayerAlertDialogProps) {
  const lastAlertRef = useRef<PrayerAlertInfo | null>(alert);
  if (alert) {
    lastAlertRef.current = alert;
  }
  const activeAlert = alert ?? lastAlertRef.current;
  const quote = PRAYER_QUOTES[(activeAlert?.quoteIndex ?? 0) % PRAYER_QUOTES.length];

  return (
    <NativeDialog
      open={Boolean(alert)}
      onClose={onClose}
      className="lg-dialog prayer-alert-dialog"
      ariaLabelledBy="prayerAlertHeading"
    >
      {activeAlert ? (
        <>
          <div className="dialog-header">
            <h2 id="prayerAlertHeading">Waktu Sholat {activeAlert.label || "Dzuhur"}</h2>
            <Button
              icon={<CloseIcon />}
              aria-label="Tutup pengingat sholat"
              onClick={onClose}
            />
          </div>

          <div className="dialog-body prayer-alert-body">
            <div className="prayer-alert-summary">
              <span className="prayer-alert-time">{activeAlert.timeStr || "12:00"}</span>
              <span className="prayer-alert-city">{activeAlert.city || "Lokasi Anda"}</span>
            </div>

            <blockquote className="prayer-alert-quote">
              <p>“{quote.text}”</p>
              <footer>{quote.source}</footer>
            </blockquote>

            <div className="dialog-footer prayer-alert-footer">
              <Button variant="filled" autoFocus onClick={onClose}>
                Selesai &amp; Tutup
              </Button>
            </div>
          </div>
        </>
      ) : null}
    </NativeDialog>
  );
}
