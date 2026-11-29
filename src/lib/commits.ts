import type { CommitBullet, CommitFeedResult, DevSettings } from "../types";
import { getRaw, setRaw } from "./storage";

const CACHE_TTL_MS = 5 * 60 * 1000;
const gitlabProjectNameCache = new Map<string, string>();
let lastGitLabScopeKey = "";

export function hashToken(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "none";
  let h = 0x811c9dc5;
  for (let i = 0; i < trimmed.length; i++) {
    h ^= trimmed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

function isTodayLocal(isoDate: string): boolean {
  const d = new Date(isoDate);
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

function cleanCommitTitle(msg: string): string {
  return msg.split(/\r?\n/)[0].trim();
}

export function normalizeGitLabBase(raw: string): string {
  const trimmed = (raw || "").trim().replace(/\/+$/, "");
  if (!trimmed) return "https://gitlab.com";
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

interface GitHubEvent {
  type?: string;
  created_at?: string;
  repo?: { name?: string };
  payload?: {
    head?: string;
    commits?: Array<{ sha?: string; message?: string; url?: string }>;
  };
}

async function fetchGitHubCommits(dev: DevSettings): Promise<CommitBullet[]> {
  const token = dev.githubToken.trim();
  let username = dev.githubUsername.trim();
  const headers: HeadersInit = {
    Accept: "application/vnd.github+json",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
    if (!username) {
      const userRes = await fetch("https://api.github.com/user", { headers });
      if (!userRes.ok) throw new Error(`GitHub auth HTTP ${userRes.status}`);
      const userJson = (await userRes.json()) as { login?: string };
      username = userJson.login || "";
    }
  }

  if (!username) return [];

  const endpoint = token
    ? `https://api.github.com/users/${encodeURIComponent(username)}/events?per_page=100`
    : `https://api.github.com/users/${encodeURIComponent(username)}/events/public?per_page=60`;

  const res = await fetch(endpoint, { headers });
  if (!res.ok) throw new Error(`GitHub events HTTP ${res.status}`);
  const events = (await res.json()) as GitHubEvent[];

  const bullets: CommitBullet[] = [];
  const seen = new Set<string>();

  for (const ev of events) {
    if (ev.type !== "PushEvent" || !ev.created_at) continue;
    const repo = ev.repo?.name || "github-repo";
    const commits = ev.payload?.commits || [];
    for (const c of commits) {
      const sha = (c.sha || "").slice(0, 7);
      const message = cleanCommitTitle(c.message || "");
      if (!message) continue;
      const key = `${repo}:${sha || message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bullets.push({
        id: `gh-${key}`,
        source: "github",
        repo,
        message,
        sha: sha || "head",
        url: c.sha ? `https://github.com/${repo}/commit/${c.sha}` : `https://github.com/${repo}`,
        timestamp: ev.created_at,
      });
    }
  }

  return bullets;
}

interface GitLabEvent {
  id: number;
  project_id?: number;
  created_at?: string;
  push_data?: {
    commit_title?: string;
    commit_to?: string;
    ref?: string;
  };
}

export async function resolveGitLabProjectName(
  baseUrl: string,
  projectId: number,
  headers: HeadersInit,
): Promise<string> {
  const key = `${baseUrl}:${projectId}`;
  const cached = gitlabProjectNameCache.get(key);
  if (cached) return cached;

  try {
    const res = await fetch(`${baseUrl}/api/v4/projects/${projectId}?simple=true`, { headers });
    if (!res.ok) return `project#${projectId}`;
    const json = (await res.json()) as { path_with_namespace?: string; name?: string };
    const name = json.path_with_namespace || json.name || `project#${projectId}`;
    if (gitlabProjectNameCache.size > 100) gitlabProjectNameCache.clear();
    gitlabProjectNameCache.set(key, name);
    return name;
  } catch {
    return `project#${projectId}`;
  }
}

async function fetchGitLabCommits(dev: DevSettings): Promise<CommitBullet[]> {
  const token = dev.gitlabToken.trim();
  if (!token) return [];

  const baseUrl = normalizeGitLabBase(dev.gitlabUrl);
  const scopeKey = `${baseUrl}:${hashToken(token)}`;
  if (lastGitLabScopeKey !== scopeKey) {
    gitlabProjectNameCache.clear();
    lastGitLabScopeKey = scopeKey;
  }

  const headers: HeadersInit = {
    "PRIVATE-TOKEN": token,
  };

  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 2);
  const afterYmd = yesterday.toISOString().slice(0, 10);

  const res = await fetch(
    `${baseUrl}/api/v4/events?action=pushed&after=${encodeURIComponent(afterYmd)}&per_page=50`,
    { headers },
  );
  if (!res.ok) throw new Error(`GitLab events HTTP ${res.status}`);
  const events = (await res.json()) as GitLabEvent[];

  const uniqueProjectIds = [
    ...new Set(events.map((e) => e.project_id).filter((id): id is number => Boolean(id))),
  ].slice(0, 12);

  await Promise.all(
    uniqueProjectIds.map((pid) => resolveGitLabProjectName(baseUrl, pid, headers)),
  );

  const bullets: CommitBullet[] = [];
  const seen = new Set<string>();

  for (const ev of events) {
    const title = cleanCommitTitle(ev.push_data?.commit_title || "");
    if (!title || !ev.created_at) continue;
    const repo = ev.project_id
      ? gitlabProjectNameCache.get(`${baseUrl}:${ev.project_id}`) || `project#${ev.project_id}`
      : "gitlab";
    const sha = (ev.push_data?.commit_to || "").slice(0, 7);
    const key = `${repo}:${sha || ev.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    bullets.push({
      id: `gl-${key}`,
      source: "gitlab",
      repo,
      message: title,
      sha: sha || "push",
      url: ev.push_data?.commit_to
        ? `${baseUrl}/${repo}/-/commit/${ev.push_data.commit_to}`
        : `${baseUrl}/${repo}`,
      timestamp: ev.created_at,
    });
  }

  return bullets;
}

export function hasCommitSourceConfigured(dev: DevSettings): boolean {
  return Boolean(dev.githubToken.trim() || dev.githubUsername.trim() || dev.gitlabToken.trim());
}

export async function fetchDailyCommitSummary(
  dev: DevSettings,
  forceRefresh = false,
): Promise<CommitFeedResult> {
  const sig = `${dev.githubUsername.trim()}:${hashToken(dev.githubToken)}:${normalizeGitLabBase(dev.gitlabUrl)}:${hashToken(dev.gitlabToken)}`;
  const cache = await getRaw<{ signature: string; data: CommitFeedResult } | null>(
    "commitFeedCache",
    null,
  );

  if (
    !forceRefresh &&
    cache &&
    cache.signature === sig &&
    Date.now() - cache.data.fetchedAt < CACHE_TTL_MS
  ) {
    return cache.data;
  }

  const warnings: string[] = [];
  const allBullets: CommitBullet[] = [];

  const tasks: Array<Promise<void>> = [];
  if (dev.githubToken.trim() || dev.githubUsername.trim()) {
    tasks.push(
      fetchGitHubCommits(dev)
        .then((items) => {
          allBullets.push(...items);
        })
        .catch((err) => {
          warnings.push(`GitHub: ${err instanceof Error ? err.message : "gagal memuat"}`);
        }),
    );
  }
  if (dev.gitlabToken.trim()) {
    tasks.push(
      fetchGitLabCommits(dev)
        .then((items) => {
          allBullets.push(...items);
        })
        .catch((err) => {
          warnings.push(`GitLab: ${err instanceof Error ? err.message : "gagal memuat"}`);
        }),
    );
  }

  await Promise.all(tasks);
  allBullets.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const todayBullets = allBullets.filter((b) => isTodayLocal(b.timestamp));
  const bullets = todayBullets.length > 0 ? todayBullets : allBullets.slice(0, 12);
  const scopeLabel =
    todayBullets.length > 0 ? "Hari Ini" : bullets.length > 0 ? "Terbaru (48j)" : "Hari Ini";

  const result: CommitFeedResult = {
    bullets,
    scopeLabel,
    warnings,
    fetchedAt: Date.now(),
  };

  await setRaw("commitFeedCache", { signature: sig, data: result });
  return result;
}
