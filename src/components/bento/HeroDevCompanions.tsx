import { memo, useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { Button, Input } from "glisse";
import { hasCommitSourceConfigured } from "../../lib/commits";
import type { SkyTimePhase, SkyWeatherCondition } from "../../lib/weather";
import type {
  CommitFeedResult,
  DevSettings,
  GitLabWorkResult,
  NetworkStatusResult,
  PortCheckResult,
} from "../../types";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  GitBranchIcon,
  RefreshIcon,
  SettingsGearIcon,
} from "../Icons";
import { GitLabWorkPanel, type GitLabWorkTab } from "./GitLabWorkPanel";
import { SkyCloudSvg } from "./SkyCloudSvg";

interface SkyDevSatelliteProps {
  status: NetworkStatusResult | null;
  networkLoading: boolean;
  ports: number[];
  portResults: PortCheckResult[];
  portsLoading: boolean;
  timePhase: SkyTimePhase;
  weatherCondition: SkyWeatherCondition;
  onRefreshNetwork: () => void;
  onRefreshPorts: () => void;
  onAddPort: (port: number) => void;
  onRemovePort: (port: number) => void;
}

interface SkyGitUfoProps {
  devSettings: DevSettings;
  feed: CommitFeedResult | null;
  loading: boolean;
  timePhase: SkyTimePhase;
  weatherCondition: SkyWeatherCondition;
  onRefresh: () => void;
  onOpenTokenSettings: () => void;
  work: GitLabWorkResult | null;
  workLoading: boolean;
  onRefreshWork: () => void;
  onGrantWorkAccess: () => void;
}

function useOutsideEscapeDismiss(
  isOpen: boolean,
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void,
) {
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        onClose();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, containerRef, onClose]);
}

export const SkyDevSatellite = memo(function SkyDevSatellite({
  status,
  networkLoading,
  ports,
  portResults,
  portsLoading,
  timePhase,
  weatherCondition,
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

  useOutsideEscapeDismiss(pinnedOpen, containerRef, () => {
    setPinnedOpen(false);
    setEditingPorts(false);
  });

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
      <div className="sky-companion-cloud-back is-sat" aria-hidden="true">
        <SkyCloudSvg id="sat-cloud-back" timePhase={timePhase} condition={weatherCondition} />
      </div>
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
        <span className="sky-companion-aura" aria-hidden="true" />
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
      <div className="sky-companion-cloud-front is-sat" aria-hidden="true">
        <SkyCloudSvg
          id="sat-cloud-front"
          timePhase={timePhase}
          condition={weatherCondition}
          variant="wisp"
        />
      </div>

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
                const tag = alive ? portInfo?.framework || portInfo?.title || null : null;
                const detail = alive
                  ? [
                      portInfo?.framework,
                      portInfo?.title,
                      portInfo?.httpStatus ? `HTTP ${portInfo.httpStatus}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "";
                return (
                  <div key={port} className={`port-item${alive ? " is-alive" : ""}`}>
                    <a
                      className="port-link"
                      href={`http://localhost:${port}`}
                      target="_blank"
                      rel="noreferrer"
                      title={
                        alive
                          ? `Buka http://localhost:${port} di tab baru${detail ? ` — ${detail}` : ""}`
                          : `Port :${port} tidak aktif`
                      }
                    >
                      <span className={`port-dot${alive ? " is-alive" : ""}`} aria-hidden="true" />
                      <strong className="port-num">:{port}</strong>
                      <span className="port-meta">
                        {alive ? `${portInfo?.latencyMs ?? 1}ms` : "Off"}
                      </span>
                      {tag ? <span className="port-tag">{tag}</span> : null}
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

export const SkyGitUfo = memo(function SkyGitUfo({
  devSettings,
  feed,
  loading,
  timePhase,
  weatherCondition,
  onRefresh,
  onOpenTokenSettings,
  work,
  workLoading,
  onRefreshWork,
  onGrantWorkAccess,
}: SkyGitUfoProps) {
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"commits" | GitLabWorkTab>("commits");
  const containerRef = useRef<HTMLDivElement>(null);

  useOutsideEscapeDismiss(pinnedOpen, containerRef, () => setPinnedOpen(false));

  const configured = hasCommitSourceConfigured(devSettings);
  const bullets = feed?.bullets ?? [];
  const gitlabReady = Boolean(devSettings.gitlabToken.trim());
  const activeTab = gitlabReady ? tab : "commits";
  const reviewCount = work ? work.mrs.filter((m) => m.roles.includes("review")).length : 0;
  const failedCount = work?.failedPipelines ?? 0;
  const attention = reviewCount + failedCount;

  const handleCopy = async () => {
    if (bullets.length === 0) return;
    const text = bullets.map((b) => `• [${b.repo}] ${b.message} (${b.sha})`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      ref={containerRef}
      className={`hero-ufo-sky${pinnedOpen ? " is-open" : ""}`}
      aria-label="UFO Commit Harian GitHub dan GitLab"
    >
      <div className="sky-companion-cloud-back is-ufo" aria-hidden="true">
        <SkyCloudSvg id="ufo-cloud-back" timePhase={timePhase} condition={weatherCondition} />
      </div>
      <button
        type="button"
        className="sky-ufo-trigger"
        aria-label={`Commit Harian: ${
          configured ? `${bullets.length} poin` : "Belum terhubung token"
        }${attention > 0 ? `, ${reviewCount} MR menunggu review, ${failedCount} pipeline gagal` : ""}. Hover atau klik untuk detail`}
        aria-expanded={pinnedOpen}
        onClick={() => setPinnedOpen((v) => !v)}
      >
        <span className="sky-companion-aura is-ufo" aria-hidden="true" />
        <img
          src="/assets/sky-ufo.webp"
          alt=""
          width={320}
          height={242}
          decoding="async"
          className="sky-ufo-img"
        />
        <span
          className={`sky-ufo-beacon${
            bullets.length > 0 ? " is-alive" : configured ? " is-idle" : " is-warn"
          }`}
          aria-hidden="true"
        />
        {attention > 0 ? (
          <span className="sky-ufo-badge" aria-hidden="true">
            {attention > 9 ? "9+" : attention}
          </span>
        ) : null}
      </button>
      <div className="sky-companion-cloud-front is-ufo" aria-hidden="true">
        <SkyCloudSvg
          id="ufo-cloud-front"
          timePhase={timePhase}
          condition={weatherCondition}
          variant="wisp"
        />
      </div>

      <div
        className="hero-ufo-popover"
        role="dialog"
        aria-label="Ringkasan Commit Harian"
      >
        <div className="hero-satellite-panel">
          <div className="companion-popover-head">
            {gitlabReady ? (
              <div className="ufo-tabs" role="tablist" aria-label="Aktivitas GitLab">
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "commits"}
                  className={`ufo-tab${activeTab === "commits" ? " is-active" : ""}`}
                  onClick={() => setTab("commits")}
                >
                  Commit
                  {bullets.length > 0 ? <b>{bullets.length}</b> : null}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "mr"}
                  className={`ufo-tab${activeTab === "mr" ? " is-active" : ""}`}
                  onClick={() => setTab("mr")}
                >
                  MR
                  {reviewCount > 0 ? <b className="is-alert">{reviewCount}</b> : null}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "pipeline"}
                  className={`ufo-tab${activeTab === "pipeline" ? " is-active" : ""}`}
                  onClick={() => setTab("pipeline")}
                >
                  CI
                  {failedCount > 0 ? <b className="is-alert">{failedCount}</b> : null}
                </button>
              </div>
            ) : (
              <span className="companion-section-title">
                <GitBranchIcon />
                <span>Commit Harian</span>
                {configured ? <b>{bullets.length}</b> : null}
              </span>
            )}
            <div className="companion-head-actions">
              {bullets.length > 0 && activeTab === "commits" ? (
                <button
                  type="button"
                  className="companion-mini-btn"
                  aria-label={copied ? "Commit tersalin" : "Salin poin commit"}
                  title={copied ? "Tersalin" : "Salin poin commit"}
                  onClick={() => void handleCopy()}
                >
                  {copied ? <CheckIcon /> : <CopyIcon />}
                </button>
              ) : null}
              {configured ? (
                <button
                  type="button"
                  className="companion-mini-btn"
                  aria-label={activeTab === "commits" ? "Muat ulang commit" : "Muat ulang MR dan pipeline"}
                  title={activeTab === "commits" ? "Muat ulang commit" : "Muat ulang MR dan pipeline"}
                  disabled={activeTab === "commits" ? loading : workLoading}
                  onClick={activeTab === "commits" ? onRefresh : onRefreshWork}
                >
                  <RefreshIcon />
                </button>
              ) : null}
              <button
                type="button"
                className="companion-mini-btn"
                aria-label="Atur token GitHub / GitLab"
                title="Pengaturan token"
                onClick={() => {
                  setPinnedOpen(false);
                  onOpenTokenSettings();
                }}
              >
                <SettingsGearIcon />
              </button>
            </div>
          </div>

          {activeTab !== "commits" ? (
            <GitLabWorkPanel
              tab={activeTab}
              work={work}
              loading={workLoading}
              onRefresh={onRefreshWork}
              onGrantAccess={onGrantWorkAccess}
            />
          ) : !configured ? (
            <div className="ufo-empty-box">
              <p>
                Hubungkan <strong>Personal Access Token</strong> GitHub/GitLab di Pengaturan untuk
                merangkum commit harian lintas project otomatis.
              </p>
              <Button
                variant="filled"
                onClick={() => {
                  setPinnedOpen(false);
                  onOpenTokenSettings();
                }}
              >
                Atur Token Akun
              </Button>
            </div>
          ) : loading && bullets.length === 0 ? (
            <p className="bento-muted-note">Mengambil aktivitas push GitHub / GitLab...</p>
          ) : bullets.length === 0 ? (
            <div className="ufo-empty-box">
              <p>
                {feed?.warnings.length
                  ? feed.warnings.join(" • ")
                  : "Belum ada aktivitas commit terbaru yang terdeteksi."}
              </p>
              <Button
                onClick={() => {
                  setPinnedOpen(false);
                  onOpenTokenSettings();
                }}
              >
                Cek Konfigurasi
              </Button>
            </div>
          ) : (
            <>
              {feed?.warnings.length ? (
                <p className="bento-warning-line">{feed.warnings.join(" • ")}</p>
              ) : null}
              <ul className="commit-bullet-list ufo-commit-list">
                {bullets.slice(0, 8).map((item) => (
                  <li key={item.id} className="commit-bullet-item">
                    <span className={`source-dot is-${item.source}`} title={item.source} />
                    <a
                      className="commit-link"
                      href={item.url || "#"}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <strong className="commit-repo">{item.repo}</strong>
                      <span className="commit-msg">{item.message}</span>
                    </a>
                    <code className="commit-sha">{item.sha}</code>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
});
