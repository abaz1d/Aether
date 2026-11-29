import { memo } from "react";
import { Button } from "glisse";
import { describeMergeStatus } from "../../lib/gitlabWork";
import { relativeTimeId } from "../../lib/relativeTime";
import type { GitLabMergeRequestItem, GitLabPipelineItem, GitLabWorkResult } from "../../types";

export type GitLabWorkTab = "mr" | "pipeline";

interface GitLabWorkPanelProps {
  tab: GitLabWorkTab;
  work: GitLabWorkResult | null;
  loading: boolean;
  onRefresh: () => void;
  onGrantAccess: () => void;
}

const SECTION_LIMIT = 5;

type Tone = "bad" | "run" | "ok" | "idle";

function pipelineTone(status: string): Tone {
  if (status === "failed") return "bad";
  if (status === "success") return "ok";
  if (status === "canceled" || status === "skipped" || status === "manual") return "idle";
  return "run";
}

const PIPELINE_LABEL: Record<string, string> = {
  failed: "Gagal",
  running: "Berjalan",
  pending: "Antre",
  created: "Dibuat",
  preparing: "Disiapkan",
  waiting_for_resource: "Menunggu resource",
  scheduled: "Terjadwal",
  success: "Lulus",
};

function timeAgo(iso: string): string {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? relativeTimeId(ms) : "";
}

function MrRow({ mr }: { mr: GitLabMergeRequestItem }) {
  const status = describeMergeStatus(mr.mergeStatus);
  const meta = [`${mr.repo}!${mr.iid}`, mr.author, status, timeAgo(mr.updatedAt)].filter(Boolean).join(" · ");
  return (
    <li className="work-item">
      <a className="work-link" href={mr.url} target="_blank" rel="noreferrer" title={mr.title}>
        <span className="work-title">
          {mr.draft ? <b className="work-chip is-muted">Draft</b> : null}
          <span className="work-title-text">{mr.title}</span>
        </span>
        <span className="work-meta">{meta}</span>
      </a>
      <span className="work-flags">
        {mr.hasConflicts ? (
          <b className="work-chip is-bad" title="Ada konflik merge">
            Konflik
          </b>
        ) : null}
        {mr.pipelineStatus ? (
          <span
            className={`work-dot is-${pipelineTone(mr.pipelineStatus)}`}
            title={`Pipeline: ${PIPELINE_LABEL[mr.pipelineStatus] ?? mr.pipelineStatus}`}
          />
        ) : null}
      </span>
    </li>
  );
}

function PipelineRow({ pipeline }: { pipeline: GitLabPipelineItem }) {
  const label = PIPELINE_LABEL[pipeline.status] ?? pipeline.status;
  const branch = pipeline.isMergeRequestPipeline ? pipeline.ref.replace(/^refs\/merge-requests\/(\d+)\/.*/, "MR !$1") : pipeline.ref;
  const meta = [label, pipeline.sha, timeAgo(pipeline.updatedAt)].filter(Boolean).join(" · ");
  return (
    <li className="work-item">
      <span className={`work-dot is-${pipelineTone(pipeline.status)}`} aria-hidden="true" />
      <a className="work-link" href={pipeline.url} target="_blank" rel="noreferrer" title={`${pipeline.repo} · ${pipeline.ref}`}>
        <span className="work-title">
          <strong className="work-repo">{pipeline.repo}</strong>
          <span className="work-title-text">{branch}</span>
        </span>
        <span className="work-meta">{meta}</span>
      </a>
    </li>
  );
}

function MrSection({ title, items, empty }: { title: string; items: GitLabMergeRequestItem[]; empty: string }) {
  const shown = items.slice(0, SECTION_LIMIT);
  const rest = items.length - shown.length;
  return (
    <section className="work-section">
      <h4 className="work-section-title">
        {title} <b>{items.length}</b>
      </h4>
      {items.length === 0 ? (
        <p className="bento-muted-note">{empty}</p>
      ) : (
        <ul className="work-list">
          {shown.map((mr) => (
            <MrRow key={mr.id} mr={mr} />
          ))}
          {rest > 0 ? <li className="work-more">+{rest} lagi</li> : null}
        </ul>
      )}
    </section>
  );
}

export const GitLabWorkPanel = memo(function GitLabWorkPanel({
  tab,
  work,
  loading,
  onRefresh,
  onGrantAccess,
}: GitLabWorkPanelProps) {
  if (!work) {
    return <p className="bento-muted-note">{loading ? "Mengambil MR dan pipeline GitLab..." : "Belum ada data GitLab."}</p>;
  }

  if (work.errorKind) {
    return (
      <div className="ufo-empty-box">
        <p>{work.warnings.join(" • ")}</p>
        {work.errorKind === "network" ? (
          <Button variant="filled" onClick={onGrantAccess}>
            Izinkan akses ke host GitLab
          </Button>
        ) : null}
        <Button disabled={loading} onClick={onRefresh}>
          Coba lagi
        </Button>
      </div>
    );
  }

  const review = work.mrs.filter((m) => m.roles.includes("review"));
  const mine = work.mrs.filter((m) => !m.roles.includes("review"));
  const dashboard = work.username
    ? `${work.baseUrl}/dashboard/merge_requests?reviewer_username=${encodeURIComponent(work.username)}`
    : null;

  return (
    <>
      {work.warnings.length > 0 ? <p className="bento-warning-line">{work.warnings.join(" • ")}</p> : null}

      {tab === "mr" ? (
        <>
          <MrSection title="Perlu review" items={review} empty="Tidak ada MR yang menunggu review kamu." />
          <MrSection title="MR kamu" items={mine} empty="Tidak ada MR terbuka atas namamu." />
          {dashboard ? (
            <a className="work-footer-link" href={dashboard} target="_blank" rel="noreferrer">
              Semua MR di GitLab ↗
            </a>
          ) : null}
        </>
      ) : work.pipelines.length === 0 ? (
        <p className="bento-muted-note">Tidak ada pipeline gagal atau berjalan dalam 3 hari terakhir.</p>
      ) : (
        <ul className="work-list">
          {work.pipelines.slice(0, 8).map((p) => (
            <PipelineRow key={p.id} pipeline={p} />
          ))}
        </ul>
      )}
    </>
  );
});
