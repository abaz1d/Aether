import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  describeMergeStatus,
  fetchGitLabWork,
  latestPerRef,
  mergeMrLists,
  parseMergeRequest,
  parsePipeline,
  pipelineForMr,
  selectAttentionPipelines,
} from "../src/lib/gitlabWork.ts";
import { detectFramework, extractHtmlTitle, inspectPortResponse } from "../src/lib/portProbe.ts";
import { DEFAULT_SETTINGS } from "../src/lib/storage.ts";
import type { DevSettings, GitLabPipelineItem } from "../src/types.ts";

const BASE = "https://gitlab.dev-app.online";

function mrRaw(over: Record<string, unknown> = {}) {
  return {
    id: 101,
    iid: 7,
    project_id: 5,
    source_project_id: 5,
    title: "Fix login",
    web_url: `${BASE}/rnd/app/-/merge_requests/7`,
    references: { full: "rnd/app!7" },
    draft: false,
    author: { username: "budi" },
    source_branch: "fix/login",
    target_branch: "main",
    has_conflicts: false,
    detailed_merge_status: "mergeable",
    updated_at: "2026-11-29T10:00:00Z",
    ...over,
  };
}

function pipelineItem(over: Partial<GitLabPipelineItem> = {}): GitLabPipelineItem {
  return {
    id: 1,
    projectId: 5,
    repo: "rnd/app",
    ref: "main",
    status: "failed",
    url: `${BASE}/rnd/app/-/pipelines/1`,
    sha: "abcd1234",
    updatedAt: new Date().toISOString(),
    isMergeRequestPipeline: false,
    ...over,
  };
}

describe("gitlab merge request parsing", () => {
  it("maps the fields the widget shows", () => {
    const mr = parseMergeRequest(mrRaw(), "review");
    assert.ok(mr);
    assert.equal(mr.repo, "rnd/app");
    assert.equal(mr.iid, 7);
    assert.equal(mr.author, "budi");
    assert.deepEqual(mr.roles, ["review"]);
    assert.equal(mr.mergeStatus, "mergeable");
    assert.equal(mr.draft, false);
  });

  it("falls back to the url for the repo, treats legacy WIP as draft, and rejects unsafe or broken entries", () => {
    const noRefs = parseMergeRequest(mrRaw({ references: undefined, work_in_progress: true }), "mine");
    assert.equal(noRefs?.repo, "rnd/app");
    assert.equal(noRefs?.draft, true);
    assert.equal(parseMergeRequest(mrRaw({ web_url: "javascript:alert(1)" }), "mine"), null);
    assert.equal(parseMergeRequest(mrRaw({ title: "" }), "mine"), null);
    assert.equal(parseMergeRequest("nope", "mine"), null);
    assert.equal(parseMergeRequest(null, "mine"), null);
  });

  it("merges the same MR across roles and sorts newest first", () => {
    const a = parseMergeRequest(mrRaw({ id: 1, updated_at: "2026-11-01T00:00:00Z" }), "assigned")!;
    const b = parseMergeRequest(mrRaw({ id: 1, updated_at: "2026-11-01T00:00:00Z" }), "mine")!;
    const c = parseMergeRequest(mrRaw({ id: 2, updated_at: "2026-11-20T00:00:00Z" }), "review")!;
    const merged = mergeMrLists([[a], [b, c]]);
    assert.deepEqual(merged.map((m) => m.id), [2, 1]);
    assert.deepEqual(merged[1].roles, ["assigned", "mine"]);
  });

  it("describes merge statuses in Indonesian and ignores unknown ones", () => {
    assert.equal(describeMergeStatus("mergeable"), "Siap merge");
    assert.equal(describeMergeStatus("not_approved"), "Butuh approval");
    assert.equal(describeMergeStatus("something_new"), null);
    assert.equal(describeMergeStatus(null), null);
  });
});

describe("gitlab pipelines", () => {
  it("keeps only the newest pipeline per branch, so a fixed branch is not reported", () => {
    const latest = latestPerRef([
      pipelineItem({ id: 10, ref: "fix/login", status: "failed" }),
      pipelineItem({ id: 12, ref: "fix/login", status: "success" }),
      pipelineItem({ id: 11, ref: "main", status: "failed" }),
    ]);
    assert.equal(latest.length, 2);
    const attention = selectAttentionPipelines(latest, Date.now());
    assert.deepEqual(attention.map((p) => p.ref), ["main"]);
  });

  it("surfaces failed first, drops stale pipelines, and ignores finished statuses", () => {
    const old = new Date(Date.now() - 10 * 24 * 3_600_000).toISOString();
    const out = selectAttentionPipelines(
      [
        pipelineItem({ id: 1, ref: "a", status: "running" }),
        pipelineItem({ id: 2, ref: "b", status: "failed" }),
        pipelineItem({ id: 3, ref: "c", status: "failed", updatedAt: old }),
        pipelineItem({ id: 4, ref: "d", status: "success" }),
        pipelineItem({ id: 5, ref: "e", status: "canceled" }),
      ],
      Date.now(),
    );
    assert.deepEqual(out.map((p) => p.ref), ["b", "a"]);
  });

  it("parses pipeline entries and flags merge request pipelines", () => {
    const p = parsePipeline(
      { id: 9, project_id: 5, ref: "refs/merge-requests/7/head", status: "failed", web_url: `${BASE}/p/9`, sha: "0123456789abcdef", updated_at: "2026-11-29T10:00:00Z" },
      "rnd/app",
    );
    assert.ok(p);
    assert.equal(p.isMergeRequestPipeline, true);
    assert.equal(p.sha, "01234567");
    assert.equal(parsePipeline({ id: 9, ref: "x", status: "failed", web_url: "javascript:1" }, "r"), null);
  });

  it("matches a pipeline to an MR by source branch or merge request ref", () => {
    const mr = parseMergeRequest(mrRaw(), "mine")!;
    const byBranch = pipelineItem({ id: 5, ref: "fix/login", status: "failed" });
    const byMrRef = pipelineItem({ id: 8, ref: "refs/merge-requests/7/head", status: "running" });
    const other = pipelineItem({ id: 99, ref: "main" });
    assert.equal(pipelineForMr(mr, [byBranch, other])?.id, 5);
    assert.equal(pipelineForMr(mr, [byBranch, byMrRef, other])?.id, 8);
    assert.equal(pipelineForMr(mr, [other]), null);
  });
});

describe("gitlab work fetch", () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  const dev: DevSettings = { ...DEFAULT_SETTINGS.dev, gitlabUrl: BASE, gitlabToken: "glpat-test" };
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("returns null without a token", async () => {
    assert.equal(await fetchGitLabWork({ ...dev, gitlabToken: "" }, true), null);
  });

  it("combines review, assigned, authored MRs and attaches failed pipelines", async () => {
    const recent = new Date().toISOString();
    const calls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push(url);
      assert.equal((init?.headers as Record<string, string>)["PRIVATE-TOKEN"], "glpat-test");
      if (url.includes("/api/v4/user")) return json({ id: 9, username: "abaz" });
      if (url.includes("reviewer_id=9")) return json([mrRaw({ id: 201, iid: 3, title: "Needs review" })]);
      if (url.includes("scope=assigned_to_me")) return json([mrRaw({ id: 202 })]);
      if (url.includes("scope=created_by_me")) return json([mrRaw({ id: 202 })]);
      if (url.includes("/events?")) return json([{ project_id: 5 }, { project_id: 6 }]);
      if (url.includes("/projects/5/pipelines")) {
        return json([
          { id: 900, ref: "fix/login", status: "failed", web_url: `${BASE}/rnd/app/-/pipelines/900`, sha: "deadbeefcafe", updated_at: recent },
          { id: 880, ref: "fix/login", status: "success", web_url: `${BASE}/rnd/app/-/pipelines/880`, sha: "00", updated_at: recent },
        ]);
      }
      if (url.includes("/projects/5?")) return json({ path_with_namespace: "rnd/app" });
      return json({ message: "403 Forbidden" }, 403);
    }) as typeof fetch;

    const result = await fetchGitLabWork(dev, true);
    assert.ok(result);
    assert.equal(result.errorKind, null);
    assert.equal(result.username, "abaz");
    assert.equal(result.mrs.length, 2);
    const mine = result.mrs.find((m) => m.id === 202)!;
    assert.deepEqual(mine.roles, ["assigned", "mine"]);
    assert.equal(mine.pipelineStatus, "failed");
    assert.equal(result.mrs.find((m) => m.id === 201)!.roles[0], "review");
    assert.equal(result.failedPipelines, 1);
    assert.equal(result.pipelines[0].repo, "rnd/app");
    assert.equal(result.pipelines[0].projectId, 5);
    // one unreadable project out of two must not raise a scary warning
    assert.deepEqual(result.warnings, []);
    assert.ok(calls.some((c) => c.includes("/events?") && c.includes("action=pushed")));
  });

  it("reports a rejected token as an auth error", async () => {
    globalThis.fetch = (async () => json({ message: "401 Unauthorized" }, 401)) as typeof fetch;
    const result = await fetchGitLabWork(dev, true);
    assert.equal(result?.errorKind, "auth");
    assert.ok(result?.warnings[0].includes("read_api"));
    assert.deepEqual(result?.mrs, []);
  });

  it("reports an unreachable host as a network error", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("Failed to fetch");
    }) as typeof fetch;
    const result = await fetchGitLabWork(dev, true);
    assert.equal(result?.errorKind, "network");
  });
});

describe("localhost port inspection", () => {
  it("extracts and cleans page titles", () => {
    assert.equal(extractHtmlTitle("<html><title> Vite &amp; React </title>"), "Vite & React");
    assert.equal(extractHtmlTitle("<title>\n  Dashboard\n</title>"), "Dashboard");
    assert.equal(extractHtmlTitle("<h1>no title</h1>"), null);
    assert.equal(extractHtmlTitle(`<title>${"x".repeat(200)}</title>`)?.length, 80);
  });

  it("recognises common dev servers from markup and headers", () => {
    assert.equal(detectFramework('<script type="module" src="/@vite/client"></script>'), "Vite");
    assert.equal(detectFramework('<body data-sveltekit-preload-data="hover"><script src="/@vite/client">'), "SvelteKit");
    assert.equal(detectFramework('<script src="/_next/static/chunks/main.js">'), "Next.js");
    assert.equal(detectFramework('<div id="__nuxt"></div>'), "Nuxt");
    assert.equal(detectFramework('<script src="flutter_bootstrap.js" async></script>'), "Flutter Web");
    assert.equal(detectFramework("<app-root></app-root>"), "Angular");
    assert.equal(detectFramework("", { server: "uvicorn" }), "Uvicorn");
    assert.equal(detectFramework("", { poweredBy: "Express" }), "Express");
    assert.equal(detectFramework("", { poweredBy: "PHP/8.3.1" }), "PHP");
    assert.equal(detectFramework("", { contentType: "application/json; charset=utf-8" }), "API (JSON)");
    assert.equal(detectFramework("<p>plain</p>"), null);
  });

  it("returns title and framework together", () => {
    const html = '<title>FastAPI - Swagger UI</title><div id="swagger-ui"></div>';
    assert.deepEqual(inspectPortResponse(html, { server: "uvicorn" }), {
      title: "FastAPI - Swagger UI",
      framework: "FastAPI",
    });
  });
});
