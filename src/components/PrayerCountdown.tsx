import { memo, useEffect, useState } from "react";

function formatRemaining(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}j ${m}m lagi`;
  if (m > 0) return `${m}m ${String(s).padStart(2, "0")}d lagi`;
  return s > 0 ? `${s}d lagi` : "sekarang";
}

/** Live countdown to the next prayer; ticks on its own so the parent doesn't re-render. */
export const PrayerCountdown = memo(function PrayerCountdown({ targetMs }: { targetMs: number }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  const remaining = targetMs - now;
  return (
    <span className={`prayer-countdown${remaining < 15 * 60_000 ? " is-soon" : ""}`}>
      {formatRemaining(remaining)}
    </span>
  );
});
