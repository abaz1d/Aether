import { Button, Glass } from "glisse";
import { PRAYER_QUOTES } from "../lib/sholat";
import { MoonIcon } from "./Icons";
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
      className="prayer-alert-dialog"
      ariaLabelledBy="prayerAlertHeading"
    >
      <Glass className="prayer-alert-card">
        <div className="prayer-alert-icon" aria-hidden="true">
          <MoonIcon />
        </div>
        <p className="prayer-alert-city">{alert?.city || "LOKASI ANDA"}</p>
        <h2 id="prayerAlertHeading" className="prayer-alert-title">
          Waktu Sholat {alert?.label || "Dzuhur"} Telah Tiba
        </h2>
        <p className="prayer-alert-time">{alert?.timeStr || "12:00"}</p>
        <blockquote className="prayer-alert-quote">
          "{quote.text}"
          <footer>{quote.source}</footer>
        </blockquote>
        <Button
          variant="filled"
          className="prayer-alert-close"
          autoFocus
          onClick={onClose}
        >
          Selesai &amp; Tutup
        </Button>
      </Glass>
    </NativeDialog>
  );
}
