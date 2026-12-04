import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  browserApiReady,
  browserSearchItems,
  displayUrl,
  ensureFaviconAccess,
  primeBrowserAccess,
  resetBrowserAccessCacheForTests,
  faviconSrc,
  highlightSegments,
  siteTile,
  hasAskedBrowserAccess,
  mergeSuggestions,
  searchBrowserSuggestions,
  suggestionItems,
  entryToPaletteItem,
  parseBrowserQuery,
  rankBrowserEntries,
  requestBrowserAccessOnce,
  requestBrowserPermission,
  stashPendingQuery,
  takePendingQuery,
  waitForBrowserApi,
  type BrowserEntry,
} from "../src/lib/browserSearch.ts";
import { resolvePalette, resolveTimeZone, type PaletteContext } from "../src/lib/palette.ts";

const NOW = Date.parse("2026-12-01T05:00:00Z");
const MIN = 60_000;

function entry(overrides: Partial<BrowserEntry> & Pick<BrowserEntry, "title" | "url">): BrowserEntry {
  return { kind: "bookmark", id: overrides.url, ...overrides };
}

describe("parseBrowserQuery", () => {
  it("reads long prefixes with and without a term", () => {
    assert.deepEqual(parseBrowserQuery("tab github"), { kind: "tab", term: "github", deliberate: true });
    assert.deepEqual(parseBrowserQuery("tabs"), { kind: "tab", term: "", deliberate: false });
    assert.deepEqual(parseBrowserQuery("  TAB  Foo Bar "), { kind: "tab", term: "Foo Bar", deliberate: true });
    assert.deepEqual(parseBrowserQuery("bookmark vite"), { kind: "bookmark", term: "vite", deliberate: true });
    assert.deepEqual(parseBrowserQuery("bm"), { kind: "bookmark", term: "", deliberate: false });
    assert.deepEqual(parseBrowserQuery("hist docker"), { kind: "history", term: "docker", deliberate: true });
    assert.deepEqual(parseBrowserQuery("history"), { kind: "history", term: "", deliberate: false });
  });

  it("needs a space after the one-letter prefixes", () => {
    assert.deepEqual(parseBrowserQuery("b react hooks"), { kind: "bookmark", term: "react hooks", deliberate: true });
    assert.deepEqual(parseBrowserQuery("h 264"), { kind: "history", term: "264", deliberate: true });
    assert.deepEqual(parseBrowserQuery("b "), { kind: "bookmark", term: "", deliberate: true });
    assert.equal(parseBrowserQuery("b"), null);
    assert.equal(parseBrowserQuery("h"), null);
  });

  it("leaves ordinary searches and other commands alone", () => {
    for (const text of [
      "",
      "   ",
      "table",
      "tab-key",
      "tabletop games",
      "habit",
      "hello world",
      "bm25 ranking",
      "b64 abc",
      "t beli susu",
      "jam tokyo",
      "constructor x",
      "toString",
      "__proto__ foo",
      "hasOwnProperty bar",
    ]) {
      assert.equal(parseBrowserQuery(text), null, text);
    }
  });
});

describe("rankBrowserEntries", () => {
  const entries: BrowserEntry[] = [
    entry({ title: "GitHub - facebook/react", url: "https://github.com/facebook/react", time: 5 }),
    entry({ title: "React docs", url: "https://react.dev/", time: 9 }),
    entry({ title: "Reactive streams intro", url: "https://example.com/rx", time: 3 }),
    entry({ title: "Unrelated", url: "https://react.example.org/path", time: 1 }),
    entry({ title: "Introduction to React", url: "https://example.com/intro", time: 4 }),
    entry({ title: "Postgres tuning", url: "https://example.com/pg", time: 7 }),
  ];

  it("puts title-prefix matches first, then word starts, then URL-only matches", () => {
    const titles = rankBrowserEntries(entries, "react").map((e) => e.title);
    assert.deepEqual(titles, [
      "React docs",
      "Reactive streams intro",
      "GitHub - facebook/react",
      "Introduction to React",
      "Unrelated",
    ]);
  });

  it("requires every word to match", () => {
    assert.deepEqual(
      rankBrowserEntries(entries, "react docs").map((e) => e.title),
      ["React docs"],
    );
    assert.deepEqual(rankBrowserEntries(entries, "react zzz"), []);
  });

  it("matches the host and the path, case-insensitively", () => {
    assert.deepEqual(rankBrowserEntries(entries, "REACT.DEV").map((e) => e.title), ["React docs"]);
    assert.deepEqual(rankBrowserEntries(entries, "/pg").map((e) => e.title), ["Postgres tuning"]);
  });

  it("lists newest first when there is no term", () => {
    assert.deepEqual(
      rankBrowserEntries(entries, "").map((e) => e.time),
      [9, 7, 5, 4, 3, 1],
    );
  });

  it("honours the limit", () => {
    assert.equal(rankBrowserEntries(entries, "", 2).length, 2);
  });

  it("dedupes bookmarks and history by URL but keeps duplicate tabs", () => {
    const dup = [
      entry({ title: "A", url: "https://a.com/x#top", time: 2 }),
      entry({ title: "A again", url: "https://a.com/x/", time: 1 }),
    ];
    assert.equal(rankBrowserEntries(dup, "").length, 1);
    const tabs = dup.map((e, i) => ({ ...e, kind: "tab" as const, id: `tab-${i}` }));
    assert.equal(rankBrowserEntries(tabs, "").length, 2);
  });

  it("does not choke on entries without a title or a valid URL", () => {
    const odd = [entry({ title: "", url: "not a url" }), entry({ title: "ok", url: "https://ok.dev" })];
    assert.deepEqual(rankBrowserEntries(odd, "ok").map((e) => e.title), ["ok"]);
  });
});

describe("palette rows", () => {
  it("shortens URLs for display", () => {
    assert.equal(displayUrl("https://www.example.com/"), "example.com");
    assert.equal(displayUrl("https://example.com/a/b?x=1"), "example.com/a/b?x=1");
    assert.equal(displayUrl("chrome://settings/"), "chrome://settings/");
    const long = displayUrl(`https://example.com/${"a".repeat(200)}`);
    assert.equal(long.length, 64);
    assert.ok(long.endsWith("…"));
  });

  it("turns a tab into a jump action", () => {
    const item = entryToPaletteItem(
      { kind: "tab", id: "tab-7", title: "Inbox", url: "https://mail.google.com/mail/u/0", time: NOW - 5 * MIN, tabId: 7, windowId: 2 },
      NOW,
    );
    assert.equal(item.icon, "tab");
    assert.deepEqual(item.action, { type: "tab-focus", tabId: 7, windowId: 2 });
    assert.equal(item.subtitle, "mail.google.com/mail/u/0 · diakses 5 mnt lalu");
    assert.equal(item.primary, undefined);
  });

  it("turns bookmarks and history into navigation", () => {
    const bm = entryToPaletteItem(entry({ title: "Vite", url: "https://vite.dev/", time: NOW - 2 * 86_400_000 }), NOW);
    assert.equal(bm.icon, "star");
    assert.deepEqual(bm.action, { type: "navigate", url: "https://vite.dev/" });
    assert.equal(bm.subtitle, "vite.dev · disimpan 2 hari lalu");

    const hist = entryToPaletteItem(
      { kind: "history", id: "h1", title: "Docker", url: "https://docs.docker.com/", time: NOW - 3 * 3_600_000, visits: 12 },
      NOW,
      true,
    );
    assert.equal(hist.icon, "history");
    assert.equal(hist.primary, true);
    assert.equal(hist.subtitle, "docs.docker.com · dikunjungi 3 jam lalu · 12×");
  });

  it("falls back to the URL when the title is empty", () => {
    assert.equal(entryToPaletteItem(entry({ title: "  ", url: "https://x.dev/a" }), NOW).title, "x.dev/a");
  });
});

describe("browserSearchItems", () => {
  const asked = { kind: "history" as const, term: "docker", deliberate: true };

  it("asks for permission, preselecting only a deliberate command", () => {
    const [grant] = browserSearchItems(asked, { status: "needs-permission" }, NOW);
    assert.deepEqual(grant.action, { type: "grant-permission", kind: "history" });
    assert.equal(grant.primary, true);

    const [soft] = browserSearchItems({ kind: "tab", term: "", deliberate: false }, { status: "needs-permission" }, NOW);
    assert.deepEqual(soft.action, { type: "grant-permission", kind: "tab" });
    assert.equal(soft.primary, undefined);
  });

  it("never preselects status rows, so Enter still searches", () => {
    const rows = [
      ...browserSearchItems(asked, { status: "unavailable", reason: "not-extension" }, NOW),
      ...browserSearchItems(asked, { status: "ok", entries: [] }, NOW),
    ];
    assert.equal(rows.length, 2);
    for (const row of rows) {
      assert.deepEqual(row.action, { type: "none" });
      assert.equal(row.primary, undefined);
    }
    assert.match(rows[1].title, /Tidak ada riwayat untuk "docker"/);
  });

  it("offers a one-key reload when a granted API has not appeared yet", () => {
    const [row] = browserSearchItems(asked, { status: "unavailable", reason: "reload" }, NOW);
    assert.deepEqual(row.action, { type: "reload" });
    assert.equal(row.primary, true);
    const [soft] = browserSearchItems({ ...asked, deliberate: false }, { status: "unavailable", reason: "reload" }, NOW);
    assert.equal(soft.primary, undefined);
  });

  it("preselects the first result only when there is a term", () => {
    const entries = [entry({ title: "A", url: "https://a.dev" }), entry({ title: "B", url: "https://b.dev" })];
    const withTerm = browserSearchItems(asked, { status: "ok", entries }, NOW);
    assert.deepEqual(withTerm.map((i) => i.primary), [true, undefined]);
    const noTerm = browserSearchItems({ ...asked, term: "" }, { status: "ok", entries }, NOW);
    assert.deepEqual(noTerm.map((i) => i.primary), [undefined, undefined]);
  });
});

describe("palette lookups ignore inherited object keys", () => {
  const ctx: PaletteContext = { gitlabUrl: "", shortcuts: [], todos: [], now: new Date(NOW), localTimeZone: "Asia/Jakarta" };

  it("does not treat Object.prototype names as search engines", () => {
    for (const text of ["constructor typescript", "toString method", "valueOf x", "hasOwnProperty y", "__proto__ z"]) {
      assert.doesNotThrow(() => resolvePalette(text, ctx), text);
      assert.deepEqual(resolvePalette(text, ctx), [], text);
    }
  });

  it("does not treat them as time zones", () => {
    assert.equal(resolveTimeZone("constructor"), null);
    assert.doesNotThrow(() => resolvePalette("tz toString", ctx));
  });

  it("lists the new prefixes in the help", () => {
    const fills = resolvePalette("?", ctx).map((i) => (i.action.type === "fill" ? i.action.text : ""));
    for (const prefix of ["tab ", "b ", "h "]) assert.ok(fills.includes(prefix), prefix);
  });
});

describe("permission helpers outside an extension", () => {
  it("fail softly instead of throwing", async () => {
    const result = await requestBrowserPermission("history");
    assert.equal(result.ok, false);
    assert.ok(result.message);
    assert.equal(browserApiReady("tab"), false);
    assert.equal(await waitForBrowserApi("bookmark", 150), false);
  });

  it("keeps a pending query only for one reload", () => {
    const store = new Map<string, string>();
    (globalThis as { sessionStorage?: unknown }).sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    try {
      assert.equal(takePendingQuery(), null);
      stashPendingQuery("b react");
      assert.equal(takePendingQuery(), "b react");
      assert.equal(takePendingQuery(), null);
    } finally {
      delete (globalThis as { sessionStorage?: unknown }).sessionStorage;
    }
    assert.doesNotThrow(() => stashPendingQuery("x"));
    assert.equal(takePendingQuery(), null);
  });
});

describe("asking once on the first focus", () => {
  type Globals = { chrome?: unknown; localStorage?: unknown };
  const g = globalThis as Globals;
  const original = Object.getOwnPropertyDescriptor(globalThis.navigator, "userActivation");

  function setup(opts: { active?: boolean; request: (p: { permissions?: string[] }) => Promise<boolean> }) {
    const store = new Map<string, string>();
    g.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    const calls: string[][] = [];
    g.chrome = {
      permissions: {
        request: async (p: { permissions?: string[] }) => {
          calls.push(p.permissions ?? []);
          return opts.request(p);
        },
      },
    };
    if (opts.active !== undefined) {
      Object.defineProperty(globalThis.navigator, "userActivation", { value: { isActive: opts.active }, configurable: true });
    }
    return calls;
  }

  function teardown() {
    delete g.chrome;
    delete g.localStorage;
    if (original) Object.defineProperty(globalThis.navigator, "userActivation", original);
    else delete (globalThis.navigator as { userActivation?: unknown }).userActivation;
  }

  it("does nothing outside an extension", async () => {
    assert.equal(await requestBrowserAccessOnce(), null);
  });

  it("asks for all three data permissions in one request, then never again", async () => {
    const calls = setup({ active: true, request: async () => true });
    try {
      assert.deepEqual(await requestBrowserAccessOnce(), { ok: true });
      assert.deepEqual(calls, [["tabs", "bookmarks", "history"]]);
      assert.equal(await requestBrowserAccessOnce(), null);
      assert.equal(calls.length, 1);
    } finally {
      teardown();
    }
  });

  it("counts a refusal as asked", async () => {
    const calls = setup({ active: true, request: async () => false });
    try {
      assert.equal((await requestBrowserAccessOnce())?.ok, false);
      assert.equal(await requestBrowserAccessOnce(), null);
      assert.equal(calls.length, 1);
    } finally {
      teardown();
    }
  });

  it("keeps the right to ask after an error, and skips focus without a user gesture", async () => {
    const calls = setup({
      active: true,
      request: async () => {
        throw new Error("This function must be called during a user gesture");
      },
    });
    try {
      const failed = await requestBrowserAccessOnce();
      assert.equal(failed?.ok, false);
      assert.match(failed?.message ?? "", /user gesture/);
      assert.equal(calls.length, 1);
      await requestBrowserAccessOnce();
      assert.equal(calls.length, 2, "a failed attempt is retried at the next focus");

      Object.defineProperty(globalThis.navigator, "userActivation", { value: { isActive: false }, configurable: true });
      assert.equal(await requestBrowserAccessOnce(), null);
      assert.equal(calls.length, 2, "autofocus without a click or key press never asks");
    } finally {
      teardown();
    }
  });
});

describe("suggestions while typing", () => {
  const tab = (id: number, title: string, url: string): BrowserEntry => ({
    kind: "tab", id: `tab-${id}`, title, url, tabId: id, windowId: 1,
  });
  const bm = (title: string, url: string): BrowserEntry => ({ kind: "bookmark", id: `bm-${url}`, title, url });
  const hist = (title: string, url: string): BrowserEntry => ({ kind: "history", id: `h-${url}`, title, url });

  it("orders tabs, bookmarks, history and skips pages already listed", () => {
    const merged = mergeSuggestions({
      tab: [tab(1, "Shopee", "https://shopee.co.id/")],
      bookmark: [bm("Shopee", "https://shopee.co.id"), bm("Shopee Seller", "https://seller.shopee.co.id/")],
      history: [hist("Shopee", "https://shopee.co.id/#top"), hist("Shopee Mall", "https://shopee.co.id/mall")],
    });
    assert.deepEqual(merged.map((e) => e.title), ["Shopee", "Shopee Seller", "Shopee Mall"]);
    assert.deepEqual(merged.map((e) => e.kind), ["tab", "bookmark", "history"]);
  });

  it("caps tabs and bookmarks at three each and the whole list at six", () => {
    const many = (kind: "tab" | "bookmark" | "history", n: number): BrowserEntry[] =>
      Array.from({ length: n }, (_, i) => ({ kind, id: `${kind}${i}`, title: `${kind} ${i}`, url: `https://${kind}${i}.dev` }));
    const merged = mergeSuggestions({ tab: many("tab", 5), bookmark: many("bookmark", 5), history: many("history", 5) });
    assert.equal(merged.length, 6);
    assert.deepEqual(
      ["tab", "bookmark", "history"].map((k) => merged.filter((e) => e.kind === k).length),
      [3, 3, 0],
    );
  });

  it("badges each row with its source and never preselects", () => {
    const rows = suggestionItems({ entries: [tab(1, "Inbox", "https://mail.google.com/"), hist("Docs", "https://docs.dev/")], needsPermission: false }, true, NOW);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows.map((r) => r.badge), ["Tab", "Riwayat"]);
    assert.deepEqual(rows.map((r) => r.pageUrl), ["https://mail.google.com/", "https://docs.dev/"]);
    assert.match(rows[0].subtitle ?? "", /^mail\.google\.com/);
    assert.ok(rows.every((row) => row.primary === undefined));
  });

  it("nudges for access only until the one-time dialog was answered", () => {
    const none = { entries: [], needsPermission: true };
    const [nudge] = suggestionItems(none, false, NOW);
    assert.deepEqual(nudge.action, { type: "grant-permission", kind: "all" });
    assert.equal(nudge.primary, undefined);
    assert.deepEqual(suggestionItems(none, true, NOW), []);
    assert.deepEqual(suggestionItems({ entries: [], needsPermission: false }, false, NOW), []);
  });

  it("collects the three sources through the browser APIs", async () => {
    const g = globalThis as { chrome?: unknown; localStorage?: unknown };
    g.localStorage = { getItem: () => null, setItem: () => undefined };
    g.chrome = {
      permissions: { contains: async () => true, request: async () => true },
      tabs: {
        getCurrent: async () => ({ id: 99, windowId: 1 }),
        query: async () => [
          { id: 99, windowId: 1, title: "Aether new tab", url: "chrome-extension://abc/index.html" },
          { id: 5, windowId: 2, title: "Shopee - Belanja", url: "https://shopee.co.id/", lastAccessed: NOW - MIN },
          { id: 6, windowId: 2, title: "Other", url: "https://other.dev/" },
        ],
      },
      bookmarks: { search: async () => [{ id: "1", title: "Shopee Seller", url: "https://seller.shopee.co.id/" }, { id: "2", title: "Folder" }], getRecent: async () => [] },
      history: { search: async () => [{ id: "9", title: "Shopee", url: "https://shopee.co.id/", visitCount: 4 }, { id: "10", title: "Shopee Mall", url: "https://shopee.co.id/mall" }] },
    };
    try {
      const result = await searchBrowserSuggestions("shopee");
      assert.equal(result.needsPermission, false);
      assert.deepEqual(result.entries.map((e) => `${e.kind}:${e.title}`), [
        "tab:Shopee - Belanja",
        "bookmark:Shopee Seller",
        "history:Shopee Mall",
      ]);
      assert.equal(hasAskedBrowserAccess(), false);
    } finally {
      delete g.chrome;
      delete g.localStorage;
    }
  });

  it("reports missing permission when none of the APIs is allowed", async () => {
    const g = globalThis as { chrome?: unknown };
    g.chrome = { permissions: { contains: async () => false, request: async () => false } };
    try {
      const result = await searchBrowserSuggestions("shopee");
      assert.deepEqual(result, { entries: [], needsPermission: true });
    } finally {
      delete g.chrome;
    }
  });
});

describe("site icons and highlighting", () => {
  it("builds the browser favicon URL only where the API exists", () => {
    assert.equal(faviconSrc("https://example.com/"), null);
    const g = globalThis as { chrome?: unknown };
    g.chrome = { runtime: { getURL: (path: string) => `chrome-extension://abc${path}` } };
    try {
      assert.equal(
        faviconSrc("https://example.com/a?b=1"),
        "chrome-extension://abc/_favicon/?pageUrl=https%3A%2F%2Fexample.com%2Fa%3Fb%3D1&size=32",
      );
      assert.match(faviconSrc("https://example.com/", 16) ?? "", /size=16$/);
    } finally {
      delete g.chrome;
    }
  });

  it("derives a stable letter and colour from the host", () => {
    const a = siteTile("https://www.shopee.co.id/mall");
    assert.equal(a.letter, "S");
    assert.deepEqual(siteTile("https://shopee.co.id/other"), a, "www and path do not change the tile");
    assert.ok(a.hue >= 0 && a.hue < 360);
    assert.notEqual(siteTile("https://github.com").hue, siteTile("https://gitlab.com").hue);
    assert.equal(siteTile("chrome://settings/").letter, "S");
    assert.equal(siteTile("").letter, "•");
  });

  it("splits text into matching runs, case-insensitively and merged", () => {
    assert.deepEqual(highlightSegments("Shopee Seller Centre", "seller shop"), [
      { text: "Shop", match: true },
      { text: "ee ", match: false },
      { text: "Seller", match: true },
      { text: " Centre", match: false },
    ]);
    assert.deepEqual(highlightSegments("aaa", "aa"), [{ text: "aa", match: true }, { text: "a", match: false }]);
    assert.deepEqual(highlightSegments("Docs", ""), [{ text: "Docs", match: false }]);
    assert.deepEqual(highlightSegments("Docs", "zzz"), [{ text: "Docs", match: false }]);
    assert.deepEqual(highlightSegments("", "a"), [{ text: "", match: false }]);
  });

  it("puts a favicon source on shortcut rows too", () => {
    const rows = resolvePalette("> git", {
      gitlabUrl: "",
      shortcuts: [{ id: "a", name: "GitHub", url: "https://github.com" }],
      todos: [],
      now: new Date(NOW),
      localTimeZone: "Asia/Jakarta",
    });
    assert.equal(rows[0].pageUrl, "https://github.com");
  });
});

describe("asking for favicons on their own", () => {
  const g = globalThis as { chrome?: unknown };

  function fake(opts: { contains: boolean; request: () => Promise<boolean> }) {
    const calls: string[][] = [];
    g.chrome = {
      permissions: {
        contains: async () => opts.contains,
        request: async (p: { permissions?: string[] }) => {
          calls.push(p.permissions ?? []);
          return opts.request();
        },
      },
    };
    return calls;
  }

  it("waits until some browser data access is known", async () => {
    resetBrowserAccessCacheForTests();
    const calls = fake({ contains: false, request: async () => true });
    try {
      await primeBrowserAccess();
      assert.equal(await ensureFaviconAccess(), "skipped");
      assert.equal(calls.length, 0, "nobody who refused the main request is asked again");
    } finally {
      delete g.chrome;
    }
  });

  it("asks once per page load for just the favicon permission", async () => {
    resetBrowserAccessCacheForTests();
    const calls = fake({ contains: true, request: async () => true });
    try {
      await primeBrowserAccess();
      assert.equal(await ensureFaviconAccess(), "granted");
      assert.deepEqual(calls, [["favicon"]]);
      assert.equal(await ensureFaviconAccess(), "skipped");
      assert.equal(calls.length, 1);
    } finally {
      delete g.chrome;
    }
  });

  it("reports a refusal and a manifest that was not reloaded", async () => {
    resetBrowserAccessCacheForTests();
    fake({ contains: true, request: async () => false });
    try {
      await primeBrowserAccess();
      assert.equal(await ensureFaviconAccess(), "denied");
    } finally {
      delete g.chrome;
    }

    resetBrowserAccessCacheForTests();
    fake({
      contains: true,
      request: async () => {
        throw new Error("Only permissions specified in the manifest may be requested.");
      },
    });
    try {
      await primeBrowserAccess();
      assert.equal(await ensureFaviconAccess(), "stale-manifest");
    } finally {
      delete g.chrome;
    }
  });

  it("retries at the next gesture when the failure was not about the manifest", async () => {
    resetBrowserAccessCacheForTests();
    let attempts = 0;
    fake({
      contains: true,
      request: async () => {
        attempts++;
        if (attempts === 1) throw new Error("This function must be called during a user gesture");
        return true;
      },
    });
    try {
      await primeBrowserAccess();
      assert.equal(await ensureFaviconAccess(), "skipped");
      assert.equal(await ensureFaviconAccess(), "granted");
    } finally {
      delete g.chrome;
    }
  });
});
