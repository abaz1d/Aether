import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import { Input } from "glisse";
import type { NetworkStatusResult, PortCheckResult } from "../../types";
import { CheckIcon, CloseIcon, CopyIcon, RefreshIcon } from "../Icons";

interface SkyDevSatelliteProps {
  status: NetworkStatusResult | null;
  networkLoading: boolean;
  ports: number[];
  portResults: PortCheckResult[];
  portsLoading: boolean;
  onRefreshNetwork: () => void;
  onRefreshPorts: () => void;
  onAddPort: (port: number) => void;
  onRemovePort: (port: number) => void;
}

export const SkyDevSatellite = memo(function SkyDevSatellite({
  status,
  networkLoading,
  ports,
  portResults,
  portsLoading,
  onRefreshNetwork,
  onRefreshPorts,
  onAddPort,
  onRemovePort,
}: SkyDevSatelliteProps) {
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [editingPorts, setEditingPorts] = useState(false);
  const [copiedIp, setCopiedIp] = useState(false);
  const [portInput, setPortInput] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pinnedOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setPinnedOpen(false);
        setEditingPorts(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPinnedOpen(false);
        setEditingPorts(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [pinnedOpen]);

  const online = status?.online ?? navigator.onLine;
  const publicIp = status?.publicIp ?? "Memeriksa...";
  const canCopy = Boolean(status?.publicIp && status.publicIp !== "Offline");
  const activePorts = portResults.filter((r) => r.alive).length;

  const handleCopyIp = async () => {
    if (!canCopy || !status?.publicIp) return;
    try {
      await navigator.clipboard.writeText(status.publicIp);
      setCopiedIp(true);
      window.setTimeout(() => setCopiedIp(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddPort = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(portInput.trim());
    if (!Number.isInteger(num) || num < 1 || num > 65535) return;
    onAddPort(num);
    setPortInput("");
  };

  return (
    <div
      ref={containerRef}
      className={`hero-satellite-sky${pinnedOpen ? " is-open" : ""}`}
      aria-label="Satelit Jaringan, IP, dan Port Localhost"
    >
      <button
        type="button"
        className="sky-satellite-trigger"
        aria-label={`Satelit Dev: ${online ? "Online" : "Offline"}, IP ${publicIp}, ${activePorts}/${ports.length} port aktif. Hover atau klik untuk detail`}
        aria-expanded={pinnedOpen}
        onClick={() =>
          setPinnedOpen((prev) => {
            if (prev) setEditingPorts(false);
            return !prev;
          })
        }
      >
        <img
          src="/assets/sky-satellite.webp"
          alt=""
          width={320}
          height={181}
          decoding="async"
          className="sky-satellite-img"
        />
        <span
          className={`sky-satellite-beacon${online ? " is-alive" : " is-warn"}`}
          aria-hidden="true"
        />
      </button>

      <div
        className="hero-satellite-popover"
        role="dialog"
        aria-label="Status Jaringan, IP, dan Port Localhost"
      >
        <div className="hero-satellite-panel">
          <div className="companion-popover-head">
            <span className="companion-net-status">
              <span className={`port-dot${online ? " is-alive" : " is-warn"}`} aria-hidden="true" />
              <span>
                {online
                  ? `Online${status?.latencyMs ? ` · ${status.latencyMs}ms` : ""}`
                  : "Offline"}
                {online && status?.effectiveType ? ` · ${status.effectiveType.toUpperCase()}` : ""}
              </span>
            </span>
            <button
              type="button"
              className="companion-mini-btn"
              aria-label="Cek ulang jaringan dan IP"
              title="Cek ulang jaringan"
              disabled={networkLoading}
              onClick={onRefreshNetwork}
            >
              <RefreshIcon />
            </button>
          </div>

          <div className="network-stats-grid">
            <div className="network-stat-row">
              <span className="network-label">IP Publik</span>
              <div className="network-ip-val">
                <code>{publicIp}</code>
                {canCopy ? (
                  <button
                    type="button"
                    className="inline-copy-btn"
                    aria-label="Salin IP publik"
                    title="Salin IP publik"
                    onClick={() => void handleCopyIp()}
                  >
                    {copiedIp ? <CheckIcon /> : <CopyIcon />}
                  </button>
                ) : null}
              </div>
            </div>
            <div className="network-stat-row">
              <span className="network-label">IP Lokal</span>
              <code className="network-mono">{status?.localIp ?? "Terproteksi mDNS"}</code>
            </div>
            <div className="network-stat-row">
              <span className="network-label">ISP / Lokasi</span>
              <span className="network-val-text" title={status?.ispOrOrg}>
                {status?.cityCountry && status.cityCountry !== "-"
                  ? status.cityCountry
                  : status?.ispOrOrg ?? "-"}
              </span>
            </div>
          </div>

          <div className="companion-popover-section">
            <div className="companion-popover-head">
              <span className="companion-section-title">
                Localhost Ports <b>{activePorts}/{ports.length}</b>
              </span>
              <div className="companion-head-actions">
                <button
                  type="button"
                  className="companion-mini-btn"
                  aria-label="Pindai ulang port localhost"
                  title="Pindai ulang port"
                  disabled={portsLoading}
                  onClick={onRefreshPorts}
                >
                  <RefreshIcon />
                </button>
                <button
                  type="button"
                  className={`companion-mini-btn${editingPorts ? " is-active" : ""}`}
                  aria-label={editingPorts ? "Selesai kelola port" : "Kelola port localhost"}
                  aria-expanded={editingPorts}
                  title="Tambah atau hapus port"
                  onClick={() => {
                    setPinnedOpen(true);
                    setEditingPorts((v) => !v);
                  }}
                >
                  <span aria-hidden="true">{editingPorts ? "−" : "+"}</span>
                </button>
              </div>
            </div>

            <div className="companion-popover-ports">
              {ports.map((port) => {
                const portInfo = portResults.find((r) => r.port === port);
                const alive = Boolean(portInfo?.alive);
                return (
                  <div key={port} className={`port-item${alive ? " is-alive" : ""}`}>
                    <a
                      className="port-link"
                      href={`http://localhost:${port}`}
                      title={alive ? `Buka http://localhost:${port}` : `Port :${port} tidak aktif`}
                    >
                      <span className={`port-dot${alive ? " is-alive" : ""}`} aria-hidden="true" />
                      <strong className="port-num">:{port}</strong>
                      <span className="port-meta">
                        {alive ? `${portInfo?.latencyMs ?? 1}ms` : "Off"}
                      </span>
                    </a>
                    {editingPorts ? (
                      <button
                        type="button"
                        className="port-remove-btn"
                        aria-label={`Hapus port ${port}`}
                        onClick={() => onRemovePort(port)}
                      >
                        <CloseIcon />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>

            {editingPorts ? (
              <form className="bento-inline-form" onSubmit={handleAddPort}>
                <Input
                  className="bento-inline-input"
                  type="number"
                  min={1}
                  max={65535}
                  value={portInput}
                  onValueChange={setPortInput}
                  placeholder="Tambah port (4000)"
                  aria-label="Nomor port localhost"
                />
                <button type="submit" className="companion-add-btn">
                  Tambah
                </button>
              </form>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
});
