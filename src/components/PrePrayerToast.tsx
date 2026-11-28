import { Button, Glass } from "glisse";
import { CloseIcon, MoonIcon } from "./Icons";

interface PrePrayerToastProps {
  info: {
    label: string;
    timeStr: string;
    minutesLeft: number;
  } | null;
  onDismiss: () => void;
}

export function PrePrayerToast({ info, onDismiss }: PrePrayerToastProps) {
  if (!info) return null;

  return (
    <Glass className="pre-prayer-toast" role="status" aria-live="polite">
      <div className="toast-icon" aria-hidden="true">
        <MoonIcon />
      </div>
      <div className="toast-body">
        <strong>Menjelang Sholat {info.label}</strong>
        <span>
          {info.minutesLeft} menit lagi ({info.timeStr}) • Persiapkan diri untuk sholat
        </span>
      </div>
      <Button
        icon={<CloseIcon />}
        aria-label="Tutup pengingat"
        onClick={onDismiss}
      />
    </Glass>
  );
}
