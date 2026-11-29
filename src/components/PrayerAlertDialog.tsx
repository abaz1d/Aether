import { Button } from "glisse";
import { PRAYER_QUOTES } from "../lib/sholat";
import { CloseIcon } from "./Icons";
import { NativeDialog } from "./NativeDialog";

interface PrayerAlertDialogProps {
  alert: {
    city: string;
    label: string;
    timeStr: string;
    quoteIndex: number;
  } | null;
  onClose: () => void;
}

export function PrayerAlertDialog({ alert, onClose }: PrayerAlertDialogProps) {
  const quote = PRAYER_QUOTES[(alert?.quoteIndex ?? 0) % PRAYER_QUOTES.length];

  return (
    <NativeDialog
      open={Boolean(alert)}
      onClose={onClose}
      className="lg-dialog prayer-alert-dialog"
      ariaLabelledBy="prayerAlertHeading"
    >
      {alert ? (
        <>
          <div className="dialog-header">
            <h2 id="prayerAlertHeading">Waktu Sholat {alert.label || "Dzuhur"}</h2>
            <Button
              icon={<CloseIcon />}
              aria-label="Tutup pengingat sholat"
              onClick={onClose}
            />
          </div>

          <div className="dialog-body prayer-alert-body">
            <div className="prayer-alert-summary">
              <span className="prayer-alert-time">{alert.timeStr || "12:00"}</span>
              <span className="prayer-alert-city">{alert.city || "Lokasi Anda"}</span>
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
