/**
 * GitLab "what needs me" feed for the UFO companion: merge requests waiting for my review, my own
 * open MRs, and the latest failed / running pipelines on branches I pushed recently.
 *
 * Parsing is kept separate from fetching so the response handling is unit-tested with fixtures.
 */
import type {
  DevSettings,
  GitLabMergeRequestItem,
  GitLabMrRole,
  GitLabPipelineItem,
  GitLabWorkErrorKind,
  GitLabWorkResult,
} from "../types";
import { hashToken, normalizeGitLabBase, resolveGitLabProjectName } from "./commits";
import { getRaw, setRaw } from "./storage";

const CACHE_TTL_MS = 4 * 60 * 1000;
const PIPELINE_MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const MAX_PIPELINE_PROJECTS = 8;
const REQUEST_TIMEOUT_MS = 8000;

/** Pipeline statuses worth surfacing; success / canceled / skipped / manual are not "needs attention". */
const ATTENTION_STATUSES = new Set([
  "failed",
  "running",
  "pending",
  "created",
  "preparing",
  "waiting_for_resource",
  "scheduled",
]);

// --- Parsing ----------------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function isHttpUrl(value: string): boolean {
  return /^https?:\/\//i.test(value);
}

function repoFromMrUrl(url: string): string {
  const m = /^https?:\/\/[^/]+\/(.+?)\/-\/merge_requests\/\d+/i.exec(url);
  return m ? m[1] : "";
}

export function parseMergeRequest(raw: unknown, role: GitLabMrRole): GitLabMergeRequestItem | null {
  if (!isRecord(raw)) return null;
  const id = num(raw.id);
  const iid = num(raw.iid);
  const projectId = num(raw.project_id);
  const title = str(raw.title);
  const url = str(raw.web_url);
  // links are rendered as hrefs, so anything that is not plain http(s) is dropped
  if (id === null || iid === null || projectId === null || !title || !url || !isHttpUrl(url)) return null;

  const fullRef = isRecord(raw.references) ? str(raw.references.full) : null;
  const repo = fullRef ? fullRef.replace(/!\d+$/, "") : repoFromMrUrl(url);

  return {
    id,
    iid,
    projectId,
    sourceProjectId: num(raw.source_project_id) ?? projectId,
    repo,
    title,
    url,
    draft: raw.draft === true || raw.work_in_progress === true,
    author: isRecord(raw.author) ? (str(raw.author.username) ?? "") : "",
    sourceBranch: str(raw.source_branch) ?? "",
    targetBranch: str(raw.target_branch) ?? "",
    hasConflicts: raw.has_conflicts === true,
    mergeStatus: str(raw.detailed_merge_status) ?? str(raw.merge_status),
    updatedAt: str(raw.updated_at) ?? "",
    roles: [role],
    pipelineStatus: null,
  };
}

/** One MR can be both "assigned to me" and "created by me": merge by id and union the roles. */
export function mergeMrLists(lists: GitLabMergeRequestItem[][]): GitLabMergeRequestItem[] {
  const byId = new Map<number, GitLabMergeRequestItem>();
  for (const list of lists) {
    for (const mr of list) {
      const existing = byId.get(mr.id);
      if (!existing) {
        byId.set(mr.id, { ...mr, roles: [...mr.roles] });
      } else {
        for (const role of mr.roles) if (!existing.roles.includes(role)) existing.roles.push(role);
      }
    }
  }
  return [...byId.values()].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt) || b.id - a.id);
}

export function parsePipeline(raw: unknown, repo: string): GitLabPipelineItem | null {
  if (!isRecord(raw)) return null;
  const id = num(raw.id);
  const projectId = num(raw.project_id);
  const ref = str(raw.ref);
  const status = str(raw.status);
  const url = str(raw.web_url);
  if (id === null || projectId === null || !ref || !status || !url || !isHttpUrl(url)) return null;
  return {
    id,
    projectId,
    repo,
    ref,
    status,
    url,
    sha: (str(raw.sha) ?? "").slice(0, 8),
    updatedAt: str(raw.updated_at) ?? str(raw.created_at) ?? "",
    isMergeRequestPipeline: ref.startsWith("refs/merge-requests/"),
  };
}

/** Newest pipeline per (project, ref): an old failure on a branch that has since passed is not news. */
export function latestPerRef(pipelines: GitLabPipelineItem[]): GitLabPipelineItem[] {
  const latest = new Map<string, GitLabPipelineItem>();
  for (const p of pipelines) {
    const key = `${p.projectId}:${p.ref}`;
    const cur = latest.get(key);
    if (!cur || p.id > cur.id) latest.set(key, p);
  }
  return [...latest.values()];
}

export function selectAttentionPipelines(latest: GitLabPipelineItem[], nowMs: number): GitLabPipelineItem[] {
  return latest
    .filter((p) => {
      const updated = Date.parse(p.updatedAt);
      return ATTENTION_STATUSES.has(p.status) && (!Number.isFinite(updated) || nowMs - updated <= PIPELINE_MAX_AGE_MS);
    })
    .sort((a, b) => {
      const failedA = a.status === "failed" ? 0 : 1;
      const failedB = b.status === "failed" ? 0 : 1;
      return failedA - failedB || Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
    });
}

export function pipelineForMr(
  mr: GitLabMergeRequestItem,
  latest: GitLabPipelineItem[],
): GitLabPipelineItem | null {
  let best: GitLabPipelineItem | null = null;
  for (const p of latest) {
    const sameProject = p.projectId === mr.sourceProjectId || p.projectId === mr.projectId;
    const sameRef = p.ref === mr.sourceBranch || p.ref.startsWith(`refs/merge-requests/${mr.iid}/`);
    if (sameProject && sameRef && (!best || p.id > best.id)) best = p;
  }
  return best;
}

const MERGE_STATUS_LABELS: Record<string, string> = {
  mergeable: "Siap merge",
  not_approved: "Butuh approval",
  discussions_not_resolved: "Diskusi belum selesai",
  need_rebase: "Perlu rebase",
  ci_must_pass: "CI harus lulus",
  ci_still_running: "CI berjalan",
  conflict: "Konflik",
  draft_status: "Draft",
  blocked_status: "Terblokir",
};

export function describeMergeStatus(status: string | null): string | null {
  return status ? (MERGE_STATUS_LABELS[status] ?? null) : null;
}

// --- Fetching ---------------------------------------------------------------------------------

class GitLabHttpError extends Error {
  constructor(readonly status: number) {
    super(`GitLab HTTP ${status}`);
  }
}

async function glGet(base: string, path: string, headers: HeadersInit): Promise<unknown> {
  const res = await fetch(`${base}/api/v4${path}`, {
    headers,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!res.ok) throw new GitLabHttpError(res.status);
  return res.json();
}

function classifyError(err: unknown): { kind: GitLabWorkErrorKind; message: string } {
  if (err instanceof GitLabHttpError) {
    if (err.status === 401 || err.status === 403) {
      return { kind: "auth", message: `Token GitLab ditolak (HTTP ${err.status}). Pastikan scope read_api aktif.` };
    }
    return { kind: "other", message: `GitLab membalas HTTP ${err.status}.` };
  }
  return {
    kind: "network",
    message: "GitLab tidak terjangkau. Cek URL, VPN, atau izin akses ke host GitLab.",
  };
}

function failure(base: string, err: unknown): GitLabWorkResult {
  const { kind, message } = classifyError(err);
  return {
    baseUrl: base,
    username: null,
    mrs: [],
    pipelines: [],
    failedPipelines: 0,
    warnings: [message],
    errorKind: kind,
    fetchedAt: Date.now(),
  };
}

function query(params: Record<string, string>): string {
  return new URLSearchParams(params).toString();
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export async function fetchGitLabWork(
  dev: DevSettings,
  forceRefresh = false,
): Promise<GitLabWorkResult | null> {
  const token = dev.gitlabToken.trim();
  if (!token) return null;

  const base = normalizeGitLabBase(dev.gitlabUrl);
  const signature = `${base}|${hashToken(token)}`;

  if (!forceRefresh) {
    const cached = await getRaw<{ signature: string; data: GitLabWorkResult } | null>("gitlabWorkCache", null);
    if (cached && cached.signature === signature && Date.now() - cached.data.fetchedAt < CACHE_TTL_MS) {
      return cached.data;
    }
  }

  const headers: HeadersInit = { "PRIVATE-TOKEN": token };
  const warnings: string[] = [];

  let userId: number;
  let username: string;
  try {
    const user = await glGet(base, "/user", headers);
    const id = isRecord(user) ? num(user.id) : null;
    const name = isRecord(user) ? str(user.username) : null;
    if (id === null || !name) throw new GitLabHttpError(500);
    userId = id;
    username = name;
  } catch (err) {
    return failure(base, err);
  }

  const mrQuery = (extra: Record<string, string>) =>
    `/merge_requests?${query({ state: "opened", per_page: "20", order_by: "updated_at", ...extra })}`;

  const [reviewRes, assignedRes, mineRes] = await Promise.allSettled([
    glGet(base, mrQuery({ scope: "all", reviewer_id: String(userId) }), headers),
    glGet(base, mrQuery({ scope: "assigned_to_me" }), headers),
    glGet(base, mrQuery({ scope: "created_by_me" }), headers),
  ]);

  const toMrs = (res: PromiseSettledResult<unknown>, role: GitLabMrRole): GitLabMergeRequestItem[] => {
    if (res.status === "rejected") {
      warnings.push(`Daftar MR (${role}) gagal dimuat: ${classifyError(res.reason).message}`);
      return [];
    }
    return asArray(res.value)
      .map((raw) => parseMergeRequest(raw, role))
      .filter((mr): mr is GitLabMergeRequestItem => mr !== null);
  };

  const reviewMrs = toMrs(reviewRes, "review");
  const assignedMrs = toMrs(assignedRes, "assigned");
  const mineMrs = toMrs(mineRes, "mine");
  let mrs = mergeMrLists([reviewMrs, assignedMrs, mineMrs]);

  // Projects worth checking for pipelines: my open MRs first, then where I pushed recently
  const projectIds: number[] = [];
  const addProject = (id: number | null) => {
    if (id !== null && !projectIds.includes(id) && projectIds.length < MAX_PIPELINE_PROJECTS) projectIds.push(id);
  };
  for (const mr of mrs) if (mr.roles.some((r) => r !== "review")) addProject(mr.sourceProjectId);

  try {
    const after = new Date(Date.now() - PIPELINE_MAX_AGE_MS).toISOString().slice(0, 10);
    const events = await glGet(base, `/events?${query({ action: "pushed", after, per_page: "30" })}`, headers);
    for (const ev of asArray(events)) if (isRecord(ev)) addProject(num(ev.project_id));
  } catch {
    // MR projects alone still give a useful pipeline list
  }

  const collected: GitLabPipelineItem[] = [];
  let failedProjects = 0;
  await Promise.all(
    projectIds.map(async (projectId) => {
      try {
        const [repo, raw] = await Promise.all([
          resolveGitLabProjectName(base, projectId, headers),
          glGet(
            base,
            `/projects/${projectId}/pipelines?${query({ username, per_page: "10", order_by: "updated_at", sort: "desc" })}`,
            headers,
          ),
        ]);
        for (const item of asArray(raw)) {
          // list entries can omit project_id on some versions; the request itself already scopes it
          const withProject = isRecord(item) ? { project_id: projectId, ...item } : item;
          const parsed = parsePipeline(withProject, repo);
          if (parsed) collected.push(parsed);
        }
      } catch {
        failedProjects++;
      }
    }),
  );
  if (projectIds.length > 0 && failedProjects === projectIds.length) {
    warnings.push("Pipeline tidak bisa dibaca. Token butuh scope read_api dan akses ke project.");
  }

  const latest = latestPerRef(collected);
  mrs = mrs.map((mr) => ({ ...mr, pipelineStatus: pipelineForMr(mr, latest)?.status ?? null }));
  const pipelines = selectAttentionPipelines(latest, Date.now());

  const result: GitLabWorkResult = {
    baseUrl: base,
    username,
    mrs,
    pipelines,
    failedPipelines: pipelines.filter((p) => p.status === "failed").length,
    warnings,
    errorKind: null,
    fetchedAt: Date.now(),
  };
  await setRaw("gitlabWorkCache", { signature, data: result });
  return result;
}
