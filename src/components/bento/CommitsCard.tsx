import { memo, useState } from "react";
import { Button } from "glisse";
import { hasCommitSourceConfigured } from "../../lib/commits";
import type { CommitFeedResult, DevSettings } from "../../types";
import { CheckIcon, CopyIcon, ExpandToggleIcon, GitBranchIcon, RefreshIcon } from "../Icons";

interface CommitsCardProps {
  devSettings: DevSettings;
  feed: CommitFeedResult | null;
  loading: boolean;
  onRefresh: () => void;
  onOpenTokenSettings: () => void;
}

export const CommitsCard = memo(function CommitsCard({
  devSettings,
  feed,
  loading,
  onRefresh,
  onOpenTokenSettings,
}: CommitsCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const configured = hasCommitSourceConfigured(devSettings);
  const bullets = feed?.bullets ?? [];
  const visibleBullets = expanded ? bullets : bullets.slice(0, 4);
  const isWide = expanded || bullets.length >= 6;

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
    <article
      className={`lg-panel bento-tile tile-commits${isWide ? " is-expanded" : ""}`}
      aria-label="Ringkasan Commit Harian"
    >
      <div className="bento-header">
        <div className="bento-title-group">
          <span className="bento-icon-badge" aria-hidden="true">
            <GitBranchIcon />
          </span>
          <div>
            <h2 className="section-title">Commit Harian</h2>
            <p className="bento-sub-info">
              {configured
                ? `${bullets.length} poin • ${feed?.scopeLabel ?? "Memuat..."}`
                : "GitHub & GitLab Token"}
            </p>
          </div>
        </div>

        <div className="bento-actions">
          {bullets.length > 0 ? (
            <Button
              className="bento-icon-btn"
              icon={copied ? <CheckIcon /> : <CopyIcon />}
              title={copied ? "Tersalin" : "Salin poin commit"}
              aria-label={copied ? "Commit tersalin" : "Salin poin commit"}
              onClick={() => void handleCopy()}
            />
          ) : null}
          {configured ? (
            <Button
              className="bento-icon-btn"
              icon={<RefreshIcon />}
              aria-label="Muat ulang commit"
              disabled={loading}
              onClick={onRefresh}
            />
          ) : null}
          {bullets.length > 0 ? (
            <Button
              className="bento-icon-btn"
              icon={<ExpandToggleIcon expanded={expanded} />}
              aria-label={expanded ? "Ringkas kartu commit" : "Perluas kartu commit"}
              onClick={() => setExpanded((v) => !v)}
            />
          ) : null}
        </div>
      </div>

      {!configured ? (
        <div className="bento-empty-box">
          <p>
            Hubungkan <strong>Personal Access Token</strong> GitHub/GitLab di Pengaturan untuk
            merangkum commit harian lintas project otomatis tanpa token per-repo.
          </p>
          <Button variant="filled" onClick={onOpenTokenSettings}>
            Atur Token Akun
          </Button>
        </div>
      ) : loading && bullets.length === 0 ? (
        <p className="bento-muted-note">Mengambil aktivitas push GitHub / GitLab...</p>
      ) : bullets.length === 0 ? (
        <div className="bento-empty-box">
          <p>
            {feed?.warnings.length
              ? feed.warnings.join(" • ")
              : "Belum ada aktivitas commit terbaru yang terdeteksi."}
          </p>
          <Button onClick={onOpenTokenSettings}>Cek Konfigurasi</Button>
        </div>
      ) : (
        <>
          {feed?.warnings.length ? (
            <p className="bento-warning-line">{feed.warnings.join(" • ")}</p>
          ) : null}
          <ul className="commit-bullet-list">
            {visibleBullets.map((item) => (
              <li key={item.id} className="commit-bullet-item">
                <span className={`source-dot is-${item.source}`} title={item.source} />
                <a className="commit-link" href={item.url || "#"}>
                  <strong className="commit-repo">{item.repo}</strong>
                  <span className="commit-msg">{item.message}</span>
                </a>
                <code className="commit-sha">{item.sha}</code>
              </li>
            ))}
          </ul>
          {!expanded && bullets.length > 4 ? (
            <button
              type="button"
              className="bento-more-link"
              onClick={() => setExpanded(true)}
            >
              +{bullets.length - 4} commit lainnya (klik untuk perluas)
            </button>
          ) : null}
        </>
      )}
    </article>
  );
});
