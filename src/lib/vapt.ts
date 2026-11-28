import type { VaptWatchResult, VulnerabilityItem } from "../types";
import { getRaw, setRaw } from "./storage";

const CACHE_TTL_MS = 30 * 60 * 1000;

export interface ParsedTarget {
  raw: string;
  kind: "node" | "osv";
  label: string;
  major?: string;
  ecosystem?: string;
  pkg?: string;
  version?: string;
}

const ALIASES: Record<string, { ecosystem: string; pkg: string; label: string }> = {
  sveltekit: { ecosystem: "npm", pkg: "@sveltejs/kit", label: "SvelteKit" },
  "@sveltejs/kit": { ecosystem: "npm", pkg: "@sveltejs/kit", label: "SvelteKit" },
  svelte: { ecosystem: "npm", pkg: "svelte", label: "Svelte" },
  next: { ecosystem: "npm", pkg: "next", label: "Next.js" },
  "next.js": { ecosystem: "npm", pkg: "next", label: "Next.js" },
  nextjs: { ecosystem: "npm", pkg: "next", label: "Next.js" },
  react: { ecosystem: "npm", pkg: "react", label: "React" },
  vite: { ecosystem: "npm", pkg: "vite", label: "Vite" },
  express: { ecosystem: "npm", pkg: "express", label: "Express" },
  fastapi: { ecosystem: "PyPI", pkg: "fastapi", label: "FastAPI" },
  django: { ecosystem: "PyPI", pkg: "django", label: "Django" },
  laravel: { ecosystem: "Packagist", pkg: "laravel/framework", label: "Laravel" },
  go: { ecosystem: "Go", pkg: "stdlib", label: "Go" },
  golang: { ecosystem: "Go", pkg: "stdlib", label: "Go" },
  fiber: { ecosystem: "Go", pkg: "github.com/gofiber/fiber/v2", label: "Go Fiber" },
  gofiber: { ecosystem: "Go", pkg: "github.com/gofiber/fiber/v2", label: "Go Fiber" },
  "go fiber": { ecosystem: "Go", pkg: "github.com/gofiber/fiber/v2", label: "Go Fiber" },
  gorm: { ecosystem: "Go", pkg: "gorm.io/gorm", label: "GORM" },
  lumen: { ecosystem: "Packagist", pkg: "laravel/lumen-framework", label: "Lumen" },
  nuxt: { ecosystem: "npm", pkg: "nuxt", label: "Nuxt" },
  vue: { ecosystem: "npm", pkg: "vue", label: "Vue" },
  vuetify: { ecosystem: "npm", pkg: "vuetify", label: "Vuetify" },
};

function padSemver(ver: string): string {
  return [...ver.split("."), "0", "0"].slice(0, 3).join(".");
}

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, "").split(".").map((n) => Number.parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function parseVaptTarget(rawInput: string): ParsedTarget {
  const raw = rawInput.trim();
  const nodeMatch = raw.match(/^(?:node(?:\.js)?)\s*(?:v)?(\d+(?:\.\d+){0,2})$/i);
  if (nodeMatch) {
    const verStr = nodeMatch[1];
    const major = verStr.split(".")[0];
    const hasMinorOrPatch = verStr.includes(".");
    return {
      raw,
      kind: "node",
      major,
      version: hasMinorOrPatch ? padSemver(verStr) : undefined,
      label: `Node.js ${verStr}`,
    };
  }

  // Support explicit ecosystem:package@version syntax (e.g. npm:axios@1.6.0, PyPI:requests@2.31.0)
  const ecoMatch = raw.match(/^(npm|go|pypi|crates\.io|packagist|maven|rubygems):([^@\s]+)(?:@([^\s]+))?$/i);
  if (ecoMatch) {
    const ecoRaw = ecoMatch[1].toLowerCase();
    const ecosystem =
      ecoRaw === "pypi"
        ? "PyPI"
        : ecoRaw === "go"
          ? "Go"
          : ecoRaw === "packagist"
            ? "Packagist"
            : ecoRaw === "maven"
              ? "Maven"
              : ecoRaw === "rubygems"
                ? "RubyGems"
                : ecoRaw;
    return {
      raw,
      kind: "osv",
      ecosystem,
      pkg: ecoMatch[2],
      version: ecoMatch[3],
      label: ecoMatch[3] ? `${ecoMatch[2]} ${ecoMatch[3]}` : ecoMatch[2],
    };
  }

  // Split optional version at the end: e.g. "Go 1.22" or "Next.js 14.2.0"
  const parts = raw.match(/^(.+?)\s+v?(\d+(?:\.\d+){0,2})$/i);
  const baseKey = (parts ? parts[1] : raw).toLowerCase();
  const ver = parts ? parts[2] : undefined;
  const normalizedVer = ver ? padSemver(ver) : undefined;
  const alias = ALIASES[baseKey];

  if (alias) {
    return {
      raw,
      kind: "osv",
      ecosystem: alias.ecosystem,
      pkg: alias.pkg,
      version: normalizedVer,
      label: ver ? `${alias.label} ${ver}` : alias.label,
    };
  }

  return {
    raw,
    kind: "osv",
    ecosystem: "npm",
    pkg: parts ? parts[1] : raw,
    version: normalizedVer,
    label: raw,
  };
}

interface NodeDistEntry {
  version: string;
  date: string;
  security?: boolean;
  lts?: string | false;
}

async function queryNodeSecurity(
  target: ParsedTarget,
  getEntries: () => Promise<NodeDistEntry[]>,
): Promise<VaptWatchResult> {
  const entries = await getEntries();
  const prefix = `v${target.major}.`;
  const matching = entries.filter((e) => e.version.startsWith(prefix));
  const latest = matching[0];
  const allSecReleases = matching.filter((e) => e.security);

  const relevantSec = target.version
    ? allSecReleases.filter((e) => compareSemver(e.version, target.version!) > 0).slice(0, 5)
    : allSecReleases.slice(0, 3);

  const vulns: VulnerabilityItem[] = relevantSec.map((rel) => ({
    id: `Node ${rel.version}`,
    summary: `Security release ${rel.version} (${rel.date})${rel.lts ? ` • LTS ${rel.lts}` : ""}`,
    severity: target.version ? "HIGH" : "INFO",
    url: `https://nodejs.org/en/blog/vulnerability`,
    published: rel.date,
  }));

  let statusText = latest ? `Terbaru ${latest.version}` : "Rilis tidak ditemukan";
  if (target.version) {
    statusText =
      relevantSec.length === 0
        ? `Aman (v${target.version}${latest ? `, terbaru ${latest.version}` : ""})`
        : `${relevantSec.length} rilis keamanan lebih baru`;
  }

  return {
    target: target.raw,
    label: target.label,
    statusText,
    vulns,
  };
}

interface OsvVuln {
  id: string;
  summary?: string;
  details?: string;
  published?: string;
  modified?: string;
  aliases?: string[];
  database_specific?: { severity?: string };
  severity?: Array<{ type?: string; score?: string }>;
}

function resolveSeverity(v: OsvVuln): VulnerabilityItem["severity"] {
  const dbSev = v.database_specific?.severity?.toUpperCase();
  if (dbSev === "CRITICAL" || dbSev === "HIGH" || dbSev === "MEDIUM" || dbSev === "LOW") {
    return dbSev;
  }
  const cvss = v.severity?.[0]?.score || "";
  const match = cvss.match(/CVSS:3\.\d\/AV:[NALP]/);
  if (match) return "HIGH";
  return "MEDIUM";
}

async function queryOsvPackage(target: ParsedTarget): Promise<VaptWatchResult> {
  const body: { package: { name: string; ecosystem: string }; version?: string } = {
    package: { name: target.pkg || target.raw, ecosystem: target.ecosystem || "npm" },
  };
  if (target.version) body.version = target.version;

  const res = await fetch("https://api.osv.dev/v1/query", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`OSV HTTP ${res.status}`);
  const json = (await res.json()) as { vulns?: OsvVuln[] };
  const rawVulns = json.vulns || [];

  const sorted = [...rawVulns].sort((a, b) =>
    (b.modified || b.published || "").localeCompare(a.modified || a.published || ""),
  );

  const vulns: VulnerabilityItem[] = sorted.slice(0, 6).map((v) => {
    const cve = v.aliases?.find((a) => a.startsWith("CVE-"));
    return {
      id: cve ? `${cve} (${v.id})` : v.id,
      summary: v.summary || v.details?.slice(0, 120) || "Advisory keamanan tersedia di OSV",
      severity: resolveSeverity(v),
      url: `https://osv.dev/vulnerability/${encodeURIComponent(v.id)}`,
      published: (v.published || v.modified || "").slice(0, 10),
    };
  });

  return {
    target: target.raw,
    label: target.label,
    statusText:
      rawVulns.length === 0
        ? "Bersih (0 temuan)"
        : `${rawVulns.length} advisory`,
    vulns,
  };
}

export async function fetchVaptWatch(
  targets: string[],
  forceRefresh = false,
): Promise<VaptWatchResult[]> {
  const cleanTargets = targets.map((t) => t.trim()).filter(Boolean);
  if (cleanTargets.length === 0) return [];

  const sig = cleanTargets.join("|");
  const cache = await getRaw<{
    signature: string;
    results: VaptWatchResult[];
    fetchedAt: number;
  } | null>("vaptWatchCache", null);

  if (!forceRefresh && cache && cache.signature === sig && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.results;
  }

  let nodeIndexPromise: Promise<NodeDistEntry[]> | null = null;
  const getNodeIndex = () => {
    if (!nodeIndexPromise) {
      nodeIndexPromise = fetch("https://nodejs.org/dist/index.json").then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<NodeDistEntry[]>;
      });
    }
    return nodeIndexPromise;
  };

  const parsed = cleanTargets.map(parseVaptTarget);
  const results = await Promise.all(
    parsed.map(async (target) => {
      try {
        return target.kind === "node"
          ? await queryNodeSecurity(target, getNodeIndex)
          : await queryOsvPackage(target);
      } catch (err) {
        return {
          target: target.raw,
          label: target.label,
          statusText: "Gagal memeriksa",
          vulns: [],
          error: err instanceof Error ? err.message : "Network error",
        };
      }
    }),
  );

  await setRaw("vaptWatchCache", {
    signature: sig,
    results,
    fetchedAt: Date.now(),
  });

  return results;
}

interface GitHubAdvisoryEntry {
  ghsa_id: string;
  cve_id?: string | null;
  html_url: string;
  summary?: string;
  severity?: string;
  published_at?: string;
}

interface CisaKevEntry {
  cveID: string;
  vendorProject?: string;
  product?: string;
  vulnerabilityName?: string;
  dateAdded?: string;
}

function normalizeGitHubSeverity(sev?: string): VulnerabilityItem["severity"] {
  const up = sev?.toUpperCase();
  if (up === "CRITICAL" || up === "HIGH" || up === "MEDIUM" || up === "LOW") return up;
  return "INFO";
}

export async function fetchGlobalSecurityFeed(
  forceRefresh = false,
  githubToken = "",
): Promise<VulnerabilityItem[]> {
  const cache = await getRaw<{
    items: VulnerabilityItem[];
    fetchedAt: number;
  } | null>("globalSecurityFeedCache", null);

  if (!forceRefresh && cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) {
    return cache.items;
  }

  try {
    const isExt = typeof window !== "undefined" && window.location?.protocol === "chrome-extension:";
    const ghHeaders: HeadersInit = { Accept: "application/vnd.github+json" };
    if (githubToken.trim()) {
      ghHeaders.Authorization = `Bearer ${githubToken.trim()}`;
    }

    const [ghRes, cisaRes] = await Promise.allSettled([
      fetch("https://api.github.com/advisories?per_page=8", {
        headers: ghHeaders,
        signal: AbortSignal.timeout(5000),
      }),
      isExt
        ? fetch("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", {
            signal: AbortSignal.timeout(9000),
          })
        : Promise.resolve(null),
    ]);

    const items: VulnerabilityItem[] = [];

    if (cisaRes.status === "fulfilled" && cisaRes.value && cisaRes.value.ok) {
      const json = (await cisaRes.value.json()) as { vulnerabilities?: CisaKevEntry[] };
      const newest = [...(json.vulnerabilities || [])]
        .sort((a, b) => (b.dateAdded || "").localeCompare(a.dateAdded || ""))
        .slice(0, 4);
      for (const entry of newest) {
        items.push({
          id: entry.cveID,
          summary: `${entry.vendorProject ? `${entry.vendorProject} ${entry.product ?? ""}: ` : ""}${entry.vulnerabilityName ?? "Known Exploited Vulnerability"}`,
          severity: "CRITICAL",
          url: `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(entry.cveID)}`,
          published: entry.dateAdded,
        });
      }
    }

    if (ghRes.status === "fulfilled" && ghRes.value.ok) {
      const ghList = (await ghRes.value.json()) as GitHubAdvisoryEntry[];
      for (const adv of ghList.slice(0, 8)) {
        items.push({
          id: adv.cve_id || adv.ghsa_id,
          summary: adv.summary || "GitHub Security Advisory",
          severity: normalizeGitHubSeverity(adv.severity),
          url: adv.html_url,
          published: adv.published_at?.slice(0, 10),
        });
      }
    }

    if (items.length > 0) {
      await setRaw("globalSecurityFeedCache", { items, fetchedAt: Date.now() });
    }
    return items.length > 0 ? items : cache?.items ?? [];
  } catch {
    return cache?.items ?? [];
  }
}
