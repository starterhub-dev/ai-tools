/* Apple ID 共享站数据逻辑测试（模拟数据，不含任何真实账号）。
   用法：node appleid/test-data-logic.mjs
   从 index.html 提取 TESTABLE 区块的纯函数，逐项断言。 */
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "index.html"), "utf8");
const begin = html.indexOf("/* TESTABLE-BEGIN");
const end = html.indexOf("/* TESTABLE-END */");
if (begin < 0 || end < 0) {
  console.error("FAIL: TESTABLE block not found in index.html");
  process.exit(1);
}
const code = html.slice(begin, end);
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(code + "\nthis.__f = { classifyStatus, normRegion, parseCheckedMs, sanitizeAccounts, computeStats };", sandbox);
const { classifyStatus, normRegion, parseCheckedMs, sanitizeAccounts, computeStats } = sandbox.__f;

let pass = 0, fail = 0;
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; }
  else { fail++; console.error(`FAIL ${label}: expected ${e}, got ${a}`); }
}

/* ---- classifyStatus: explicit categories, unknown by default ---- */
eq(classifyStatus({ status: "正常" }), "ok", "正常 -> ok");
eq(classifyStatus({ status: "可用" }), "ok", "可用 -> ok");
eq(classifyStatus({ status: "不正常" }), "bad", "不正常 -> bad (negative wins)");
eq(classifyStatus({ status: "不可用" }), "bad", "不可用 -> bad (negative wins)");
eq(classifyStatus({ status: "已锁定" }), "bad", "已锁定 -> bad");
eq(classifyStatus({ status: "异常" }), "bad", "异常 -> bad");
eq(classifyStatus({}), "unknown", "missing status -> unknown");
eq(classifyStatus({ status: "" }), "unknown", "empty status -> unknown");
eq(classifyStatus({ status: "检测中" }), "unknown", "unrecognized -> unknown");
eq(classifyStatus(null), "unknown", "null entry -> unknown");

/* ---- normRegion: aliases mapped, unknown bucketed, never defaulted to us ---- */
eq(normRegion("us"), "us", "us code");
eq(normRegion("美区"), "us", "legacy 美区");
eq(normRegion("日本"), "jp", "legacy 日本");
eq(normRegion("hk"), "hk", "hk code");
eq(normRegion("xx"), "other", "unknown code -> other");
eq(normRegion(""), "other", "empty -> other");
eq(normRegion(null), "other", "null -> other");

/* ---- parseCheckedMs ---- */
eq(Number.isNaN(parseCheckedMs("")), true, "empty time -> NaN");
eq(Number.isNaN(parseCheckedMs("not-a-time")), true, "garbage time -> NaN");
eq(Number.isNaN(parseCheckedMs("2026-12-04 10:00:00")), false, "valid time parses");

/* ---- sanitizeAccounts: malformed payloads ---- */
eq(sanitizeAccounts(null), null, "null payload -> null");
eq(sanitizeAccounts("oops"), null, "string payload -> null");
eq(sanitizeAccounts({}), null, "missing accounts -> null");
eq(sanitizeAccounts({ accounts: "nope" }), null, "accounts not array -> null");
const empty = sanitizeAccounts({ accounts: [], fetched_at: "2026-12-04T10:00:00+08:00" });
eq(empty.accounts.length, 0, "empty accounts stays empty (no fake availability)");
const mixed = sanitizeAccounts({
  fetched_at: "2026-12-04T10:00:00+08:00",
  accounts: [
    { region: "us", account: "mock1@example.com", password: "mock-pass-1", status: "正常", checked_at: "2026-12-04 09:55:00" },
    { region: "美区", account: "mock2@example.com", password: "mock-pass-2", status: "不正常" },
    { region: "zz", account: "mock3@example.com", password: "mock-pass-3" },
    { region: "jp", account: "", password: "mock-pass-4" },
    { region: "jp", password: "mock-pass-5" },
    { region: "jp", account: "mock6@example.com" },
    "garbage-entry",
    null
  ]
});
eq(mixed.accounts.length, 3, "entries missing account/password dropped");
eq(mixed.dropped, 5, "dropped count");
eq(mixed.accounts[1].region, "us", "legacy region normalized");
eq(mixed.accounts[2].region, "other", "unknown region bucketed");
const badTime = sanitizeAccounts({ fetched_at: "not-a-date", accounts: [] });
eq(badTime.fetched_at, "", "invalid fetched_at cleared");

/* ---- computeStats: 在线口径 = 状态明确正常 ---- */
const stats = computeStats(mixed.accounts);
eq(stats.total, 3, "stats total");
eq(stats.online, 1, "online counts only explicit ok");
eq(stats.regions, 2, "region count (us + other)");
eq(stats.perRegion.us, 2, "per-region us");
eq(stats.perRegion.other, 1, "per-region other");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
