import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatCalcResult, tryCalculate } from "../src/lib/calc.ts";
import {
  base64Decode,
  base64Encode,
  decodeJwt,
  describeExpiry,
  formatJson,
  generateUuids,
  looksPrintable,
  urlDecode,
  urlEncode,
} from "../src/lib/devTools.ts";
import {
  parseDateInput,
  parseEpochNumber,
  resolvePalette,
  resolveTimeZone,
  tzOffsetMinutes,
  type PaletteContext,
} from "../src/lib/palette.ts";
import { relativeTimeId } from "../src/lib/relativeTime.ts";

const NOW = new Date("2026-11-30T05:00:00Z");

function ctx(overrides: Partial<PaletteContext> = {}): PaletteContext {
  return {
    gitlabUrl: "https://gitlab.dev-app.online",
    shortcuts: [
      { id: "a", name: "GitHub", url: "https://github.com" },
      { id: "b", name: "GitLab", url: "https://gitlab.com" },
      { id: "c", name: "Gmail", url: "https://mail.google.com" },
    ],
    todos: [
      { id: "t1", text: "review MR", done: false, pinned: false },
      { id: "t2", text: "deploy", done: true, pinned: false },
    ],
    now: NOW,
    localTimeZone: "Asia/Jakarta",
    ...overrides,
  };
}

function b64url(text: string): string {
  return base64Encode(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function makeJwt(payload: Record<string, unknown>): string {
  return `${b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64url(JSON.stringify(payload))}.c2ln`;
}

describe("calculator", () => {
  it("evaluates precedence, parentheses, powers and functions", () => {
    assert.equal(tryCalculate("2+2"), 4);
    assert.equal(tryCalculate("2*(3+4)"), 14);
    assert.equal(tryCalculate("-2^2"), -4);
    assert.equal(tryCalculate("2^3^2"), 512);
    assert.equal(tryCalculate("10 mod 3"), 1);
    assert.equal(tryCalculate("sqrt(16)+min(3,2)"), 6);
    assert.equal(tryCalculate("abs(-5)"), 5);
    assert.equal(tryCalculate("2 x 3"), 6);
    assert.equal(tryCalculate("2×3÷6"), 1);
  });

  it("treats percent like a phone calculator", () => {
    assert.equal(tryCalculate("200*15%"), 30);
    assert.equal(tryCalculate("50+10%"), 55);
    assert.equal(tryCalculate("50-10%"), 45);
  });

  it("does not hijack ordinary searches or run code", () => {
    assert.equal(tryCalculate("42"), null);
    assert.equal(tryCalculate("pi"), null);
    assert.equal(tryCalculate("2026-11-30"), null);
    assert.equal(tryCalculate("0812-3456-7890"), null);
    assert.equal(tryCalculate("1/0"), null);
    assert.equal(tryCalculate("process.exit(1)"), null);
    assert.equal(tryCalculate("alert(1)"), null);
    assert.equal(tryCalculate("(((("), null);
    assert.equal(tryCalculate("sin"), null);
    assert.equal(tryCalculate(`${"(".repeat(200)}1${")".repeat(200)}`), null);
  });

  it("formats floating point noise away", () => {
    assert.equal(formatCalcResult(0.1 + 0.2).raw, "0.3");
    assert.equal(formatCalcResult(1234567.89).raw, "1234567.89");
  });
});

describe("dev tools", () => {
  it("round-trips UTF-8 base64 and accepts url-safe, unpadded input", () => {
    const text = "héllo ✓ 世界";
    assert.equal(base64Decode(base64Encode(text)), text);
    assert.equal(base64Decode(b64url(text)), text);
    assert.equal(base64Decode("not base64!"), null);
    assert.equal(base64Decode("a"), null);
    assert.equal(looksPrintable("hello"), true);
    assert.equal(looksPrintable("a\u0001b"), false);
  });

  it("decodes JWT claims without verifying and reports expiry", () => {
    const jwt = decodeJwt(`Bearer ${makeJwt({ sub: "42", exp: 1767225600, iat: 1767139200 })}`);
    assert.ok(jwt);
    assert.equal(jwt.alg, "HS256");
    assert.equal(jwt.payload.sub, "42");
    assert.equal(jwt.expiresAtMs, 1767225600000);
    assert.equal(jwt.hasSignature, true);
    assert.equal(describeExpiry(1767225600000, NOW.getTime()).expired, true);
    assert.equal(describeExpiry(NOW.getTime() + 2 * 3_600_000, NOW.getTime()).text, "Berlaku, habis 2 jam lagi");
    assert.equal(decodeJwt("abc.def"), null);
    assert.equal(decodeJwt("a.b.c"), null);
  });

  it("formats JSON and reports errors", () => {
    const pretty = formatJson('{"a":1,"b":[1,2]}', "pretty");
    assert.ok(pretty.ok && pretty.text.includes("\n  \"a\": 1"));
    const mini = formatJson('{ "a": 1 }', "minify");
    assert.deepEqual(mini, { ok: true, text: '{"a":1}' });
    assert.equal(formatJson("{bad", "pretty").ok, false);
    assert.equal(formatJson("   ", "pretty").ok, false);
  });

  it("generates v4 UUIDs within bounds, and url-encodes safely", () => {
    const ids = generateUuids(3);
    assert.equal(ids.length, 3);
    for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.equal(generateUuids(999).length, 10);
    assert.equal(generateUuids(0).length, 1);
    assert.equal(urlEncode("a b&c"), "a%20b%26c");
    assert.equal(urlDecode("a%20b"), "a b");
    assert.equal(urlDecode("%E0%A4%A"), null);
  });

  it("formats relative time in Indonesian", () => {
    const now = 1_000_000_000_000;
    assert.equal(relativeTimeId(now - 10_000, now), "baru saja");
    assert.equal(relativeTimeId(now - 5 * 60_000, now), "5 mnt lalu");
    assert.equal(relativeTimeId(now - 3 * 3_600_000, now), "3 jam lalu");
    assert.equal(relativeTimeId(now + 2 * 86_400_000, now), "2 hari lagi");
  });
});

describe("time zones and epoch", () => {
  it("resolves names, aliases, UTC offsets and IANA ids", () => {
    assert.equal(resolveTimeZone("Tokyo")?.tz, "Asia/Tokyo");
    assert.equal(resolveTimeZone("wib")?.tz, "Asia/Jakarta");
    assert.equal(resolveTimeZone("new  york")?.tz, "America/New_York");
    assert.equal(resolveTimeZone("utc+7")?.tz, "Etc/GMT-7");
    assert.equal(resolveTimeZone("utc-5")?.tz, "Etc/GMT+5");
    assert.equal(resolveTimeZone("utc+99"), null);
    assert.equal(resolveTimeZone("Asia/Tokyo")?.tz, "Asia/Tokyo");
    assert.equal(resolveTimeZone("tangan"), null);
    assert.equal(tzOffsetMinutes("Asia/Tokyo", NOW), 540);
    assert.equal(tzOffsetMinutes("Asia/Jakarta", NOW), 420);
  });

  it("parses epoch numbers only inside a sane range", () => {
    assert.equal(parseEpochNumber("1767225600"), 1767225600000);
    assert.equal(parseEpochNumber("1767225600000"), 1767225600000);
    assert.equal(parseEpochNumber("0812345678"), null);
    assert.equal(parseEpochNumber("6281234567890"), null);
    assert.equal(parseEpochNumber("12345"), null);
  });

  it("parses strict date input, honoring explicit offsets", () => {
    assert.equal(parseDateInput("2026-01-01T00:00:00Z"), 1767225600000);
    assert.equal(parseDateInput("2026-01-01 07:00:00+07:00"), 1767225600000);
    assert.equal(parseDateInput("2026-01-01 07:00+0700"), 1767225600000);
    assert.equal(parseDateInput("2026-01-01"), new Date(2026, 0, 1).getTime());
    assert.equal(parseDateInput("config 1"), null);
  });
});

describe("palette resolver", () => {
  it("returns nothing for ordinary searches", () => {
    for (const q of ["", "   ", "hello world", "jam tangan", "ts config", "todolist", "gh", "081234567890", "how to center a div"]) {
      assert.deepEqual(resolvePalette(q, ctx()), [], `expected no items for "${q}"`);
    }
  });

  it("uses engine prefixes as a one-off engine, with repo shortcuts", () => {
    const gh = resolvePalette("gh react hooks", ctx());
    assert.equal(gh[0].primary, true);
    assert.deepEqual(gh[0].action, { type: "navigate", url: "https://github.com/search?q=react%20hooks" });

    const repo = resolvePalette("gh facebook/react", ctx());
    assert.deepEqual(repo[0].action, { type: "navigate", url: "https://github.com/facebook/react" });
    assert.equal(repo[0].primary, true);
    assert.equal(repo[1].primary, false);

    const gl = resolvePalette("gl group/sub/proj", ctx());
    assert.deepEqual(gl[0].action, { type: "navigate", url: "https://gitlab.dev-app.online/group/sub/proj" });

    const mdn = resolvePalette("mdn fetch", ctx());
    assert.ok(mdn[0].action.type === "navigate" && mdn[0].action.url.startsWith("https://developer.mozilla.org/"));

    const hint = resolvePalette("gh ", ctx());
    assert.equal(hint[0].action.type, "none");
    assert.equal(hint[0].primary, undefined);
  });

  it("adds and lists todos", () => {
    const add = resolvePalette("t beli susu", ctx());
    assert.deepEqual(add[0].action, { type: "todo-add", text: "beli susu" });
    assert.equal(add[0].primary, true);

    const list = resolvePalette("t", ctx());
    assert.deepEqual(list[0].action, { type: "todo-toggle", id: "t1" });
    assert.equal(list[1].done, true);
    assert.equal(list.some((i) => i.primary), false);
    assert.equal(resolvePalette("todo ", ctx({ todos: [] }))[0].title, "Belum ada todo");
  });

  it("jumps to shortcuts with ranking", () => {
    const hit = resolvePalette("> gith", ctx());
    assert.equal(hit[0].title, "GitHub");
    assert.equal(hit[0].primary, true);
    const all = resolvePalette(">", ctx());
    assert.equal(all.length, 3);
    assert.equal(all[0].primary, false);
    assert.equal(resolvePalette("> zzz", ctx())[0].action.type, "none");
  });

  it("shows the time in another zone relative to the local zone", () => {
    const tokyo = resolvePalette("jam tokyo", ctx());
    assert.equal(tokyo[0].title, "Tokyo · 14:00");
    assert.ok(tokyo[0].subtitle?.includes("+2 jam dari zona lokal"));
    assert.equal(resolvePalette("tz utc+7", ctx())[0].title, "UTC+7 · 12:00");
    assert.equal(resolvePalette("jam", ctx()).length, 5);
  });

  it("converts epoch both ways", () => {
    const fromSeconds = resolvePalette("epoch 1767225600", ctx());
    assert.equal(fromSeconds.find((i) => i.id === "epoch-utc")?.title, "2026-01-01T00:00:00.000Z");
    assert.equal(fromSeconds.find((i) => i.id === "epoch-unit")?.title, "1767225600000");

    const bare = resolvePalette("1767225600000", ctx());
    assert.equal(bare.find((i) => i.id === "epoch-unit")?.title, "1767225600");

    const iso = resolvePalette("epoch 2026-01-01T00:00:00Z", ctx());
    assert.equal(iso[0].title, "1767225600");

    const now = resolvePalette("epoch", ctx());
    assert.equal(now[0].title, String(Math.floor(NOW.getTime() / 1000)));
  });

  it("decodes JWTs, base64, json, url and uuid in the palette", () => {
    const jwt = resolvePalette(`jwt ${makeJwt({ sub: "42", exp: 1767225600 })}`, ctx());
    assert.ok(jwt[0].title.startsWith("Kedaluwarsa"));
    assert.ok(jwt.find((i) => i.id === "jwt-payload")?.subtitle?.includes("sub: 42"));
    assert.equal(resolvePalette("jwt nope", ctx())[0].id, "jwt-bad");

    const decoded = resolvePalette("b64 aGVsbG8=", ctx());
    assert.equal(decoded[0].title, "hello");
    assert.deepEqual(decoded[0].action, { type: "copy", text: "hello" });
    const encodeOnly = resolvePalette("b64 hello", ctx());
    assert.deepEqual(encodeOnly[0].action, { type: "copy", text: "aGVsbG8=" });
    assert.equal(resolvePalette("b64d !!!", ctx())[0].id, "b64-bad");

    const json = resolvePalette('json {"a": 1}', ctx());
    assert.equal(json[0].id, "json-pretty");
    assert.equal(json[1].id, "json-mini");
    assert.equal(resolvePalette("json {bad", ctx())[0].id, "json-bad");

    const url = resolvePalette("url a%20b", ctx());
    assert.equal(url[0].title, "a b");

    const ids = resolvePalette("uuid 3", ctx());
    assert.equal(ids.length, 4);
    assert.equal(ids[3].id, "uuid-all");
    assert.equal(resolvePalette("uuid", ctx()).length, 1);
  });

  it("calculates and offers help", () => {
    const calc = resolvePalette("2*(3+4)", ctx());
    assert.deepEqual(calc[0].action, { type: "copy", text: "14" });
    assert.equal(calc[0].primary, undefined);
    assert.ok(resolvePalette("?", ctx()).length >= 8);
  });
});
