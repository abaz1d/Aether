/** Indonesian relative time label ("3 jam lalu", "2 hari lagi") for past and future instants. */
export function relativeTimeId(targetMs: number, nowMs: number = Date.now()): string {
  const diff = targetMs - nowMs;
  const abs = Math.abs(diff);
  if (abs < 45_000) return diff < 0 ? "baru saja" : "sebentar lagi";

  const units: ReadonlyArray<readonly [number, string]> = [
    [86_400_000, "hari"],
    [3_600_000, "jam"],
    [60_000, "mnt"],
  ];
  for (const [ms, label] of units) {
    if (abs >= ms) {
      const n = Math.floor(abs / ms);
      return diff < 0 ? `${n} ${label} lalu` : `${n} ${label} lagi`;
    }
  }
  return diff < 0 ? "1 mnt lalu" : "1 mnt lagi";
}
