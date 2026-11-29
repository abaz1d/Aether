import { memo, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Button, Input } from "glisse";
import { useAnimatedPresence } from "../lib/presence";
import type { VaptWatchResult, VulnerabilityItem } from "../types";
import { CloseIcon, ExpandToggleIcon, RefreshIcon, ShieldAlertIcon } from "./Icons";

interface VaptTickerProps {
  targets: string[];
  results: VaptWatchResult[];
  kevItems: VulnerabilityItem[];
  loading: boolean;
  onRefresh: () => void;
  onAddTarget: (target: string) => void;
  onRemoveTarget: (target: string) => void;
}

interface TickerEntry {
  key: string;
  source: string;
  id: string;
  summary: string;
  severity: VulnerabilityItem["severity"];
  url: string;
}

function severityBadge(sev: VulnerabilityItem["severity"]): string {
  if (sev === "CRITICAL") return "CRIT";
  if (sev === "HIGH") return "HIGH";
  if (sev === "MEDIUM") return "MED";
  if (sev === "LOW") return "LOW";
  return "INFO";
}

export const VaptTicker = memo(function VaptTicker({
  targets,
  results,
  kevItems,
  loading,
  onRefresh,
  onAddTarget,
  onRemoveTarget,
}: VaptTickerProps) {
  const [managerOpen, setManagerOpen] = useState(false);
  const [newTarget, setNewTarget] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const {
    mounted: popoverMounted,
    closing: popoverClosing,
    ref: popoverRef,
  } = useAnimatedPresence<HTMLDivElement>(managerOpen);

  useEffect(() => {
    if (!managerOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setManagerOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setManagerOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [managerOpen]);

  const stackFindingsCount = useMemo(
    () => results.reduce((sum, item) => sum + item.vulns.length, 0),
    [results],
  );

  const tickerEntries = useMemo<TickerEntry[]>(() => {
    // Keep the ticker short: newest 3 per stack, 6 global items; stack order = priority order
    const stackItems: TickerEntry[] = results.flatMap((res) =>
      res.vulns.slice(0, 3).map((v, idx) => ({
        key: `stack-${res.target}-${v.id}-${idx}`,
        source: res.label,
        id: v.id,
        summary: v.summary,
        severity: v.severity,
        url: v.url,
      })),
    );

    const kevEntries: TickerEntry[] = kevItems.slice(0, 6).map((item, idx) => ({
      key: `global-${item.id}-${idx}`,
      source: "Global CVE",
      id: item.id,
      summary: item.summary,
      severity: item.severity,
      url: item.url,
    }));

    const combined = [...stackItems, ...kevEntries];
    if (combined.length > 0) return combined;

    if (loading) {
      return [
        {
          key: "loading-placeholder",
          source: "VAPT Watch",
          id: "SCANNING",
          summary: "Memeriksa advisory OSV.dev, rilis keamanan Node.js, dan CISA KEV...",
          severity: "INFO",
          url: "https://osv.dev",
        },
      ];
    }

    return [
      {
        key: "all-clear",
        source: `${targets.length} Stack`,
        id: "AMAN",
        summary: "Tidak ada temuan kerentanan aktif untuk daftar stack terpilih.",
        severity: "INFO",
        url: "https://osv.dev",
      },
    ];
  }, [results, kevItems, loading, targets.length]);

  const durationSeconds = Math.max(32, tickerEntries.length * 8);

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = newTarget.trim();
    if (!cleaned) return;
    onAddTarget(cleaned);
    setNewTarget("");
  };

  return (
    <aside
      ref={rootRef}
      className={`vapt-ticker-bar${popoverMounted ? " is-manager-open" : ""}`}
      aria-label="Running Text Advisory VAPT dan Keamanan"
    >
      <Button
        className={`vapt-tool-btn is-lead${managerOpen ? " is-active" : ""}`}
        icon={<ShieldAlertIcon />}
        aria-label="Kelola daftar stack VAPT"
        aria-expanded={managerOpen}
        title="Kelola daftar stack VAPT"
        onClick={() => setManagerOpen((v) => !v)}
      >
        VAPT LIVE
      </Button>

      <div className="vapt-marquee-viewport">
        <div
          className="vapt-marquee-track"
          style={{ ["--vapt-ticker-duration" as string]: `${durationSeconds}s` }}
        >
          {[0, 1].map((dupIdx) => (
            <div
              key={dupIdx}
              className="vapt-marquee-segment"
              aria-hidden={dupIdx === 1 || undefined}
            >
              {tickerEntries.map((entry) => (
                <a
                  key={`${dupIdx}-${entry.key}`}
                  className="vapt-ticker-item"
                  href={entry.url}
                  target="_blank"
                  rel="noreferrer"
                  tabIndex={dupIdx === 1 ? -1 : undefined}
                  title={`${entry.source} • ${entry.id}: ${entry.summary}`}
                >
                  <span className="vapt-item-source">{entry.source}</span>
                  <span className={`sev-badge is-${entry.severity.toLowerCase()}`}>
                    {severityBadge(entry.severity)}
                  </span>
                  <strong className="vapt-item-id">{entry.id}</strong>
                  <span className="vapt-item-summary">{entry.summary}</span>
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="vapt-ticker-actions">
        <Button
          className="vapt-tool-btn"
          icon={<RefreshIcon />}
          aria-label="Periksa ulang feed VAPT"
          title="Periksa ulang advisory VAPT"
          disabled={loading}
          onClick={onRefresh}
        />
        <Button
          className={`vapt-tool-btn${managerOpen ? " is-active" : ""}`}
          icon={<ExpandToggleIcon expanded={managerOpen} />}
          aria-label={managerOpen ? "Tutup kelola stack VAPT" : "Kelola stack VAPT"}
          aria-expanded={managerOpen}
          title="Kelola stack VAPT"
          onClick={() => setManagerOpen((v) => !v)}
        />
      </div>

      {popoverMounted ? (
        <div
          ref={popoverRef}
          className="vapt-manager-popover"
          data-closing={popoverClosing ? "" : undefined}
          role="dialog"
          aria-label="Kelola Stack VAPT"
        >
          <div className="companion-popover-head">
            <span>Stack VAPT ({targets.length}) • {stackFindingsCount} advisory</span>
            <button
              type="button"
              className="companion-mini-btn"
              aria-label="Tutup panel stack VAPT"
              onClick={() => setManagerOpen(false)}
            >
              <CloseIcon />
            </button>
          </div>

          <div className="vapt-manager-stacks">
            {targets.map((target) => {
              const info = results.find((r) => r.target === target);
              const count = info?.vulns.length ?? 0;
              return (
                <div key={target} className="vapt-manager-chip">
                  <span className="vapt-chip-name">{info?.label ?? target}</span>
                  <span className="vapt-chip-status">
                    {info?.statusText ?? (loading ? "Memuat..." : "-")}
                  </span>
                  {count > 0 ? <em className="vapt-chip-badge">{count}</em> : null}
                  <button
                    type="button"
                    className="port-remove-btn"
                    aria-label={`Hapus stack ${target}`}
                    onClick={() => onRemoveTarget(target)}
                  >
                    <CloseIcon />
                  </button>
                </div>
              );
            })}
          </div>

          <form className="bento-inline-form" onSubmit={handleAdd}>
            <Input
              className="bento-inline-input"
              value={newTarget}
              onValueChange={setNewTarget}
              placeholder="Tambah stack (misal: Next.js, Laravel, Node 22)"
              aria-label="Target package atau runtime VAPT"
            />
            <button type="submit" className="companion-add-btn">
              Tambah
            </button>
          </form>
        </div>
      ) : null}
    </aside>
  );
});
