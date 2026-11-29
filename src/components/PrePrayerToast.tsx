import { useRef } from "react";
import { Button, Glass } from "glisse";
import { useAnimatedPresence } from "../lib/presence";
import { CloseIcon, MoonIcon } from "./Icons";

interface PrePrayerInfo {
  label: string;
  timeStr: string;
  minutesLeft: number;
}

interface PrePrayerToastProps {
  info: PrePrayerInfo | null;
  onDismiss: () => void;
}

export function PrePrayerToast({ info, onDismiss }: PrePrayerToastProps) {
  const lastInfoRef = useRef<PrePrayerInfo | null>(info);
  if (info) {
    lastInfoRef.current = info;
  }
  const { mounted, closing, ref } = useAnimatedPresence<HTMLDivElement>(Boolean(info));
  const activeInfo = info ?? lastInfoRef.current;

  if (!mounted || !activeInfo) return null;

  return (
    <Glass
      ref={ref}
      className="pre-prayer-toast"
      data-closing={closing ? "" : undefined}
      role="status"
      aria-live="polite"
    >
      <div className="toast-icon" aria-hidden="true">
        <MoonIcon />
      </div>
      <div className="toast-body">
        <strong>Menjelang Sholat {activeInfo.label}</strong>
        <span>
          {activeInfo.minutesLeft} menit lagi ({activeInfo.timeStr}) • Persiapkan diri untuk sholat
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
