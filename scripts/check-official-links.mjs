#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const app = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
const match = app.match(/const tools=\\[(.*?)\\n\\];/s);
if (!match) throw new Error("Cannot parse tools array");
const tools = Function('"use strict";return [' + match[1] + ']')();

const timeoutMs = 10000;
const concurrency = 8;
const crawlerUA = "AI-Starter-Hub-Link-Health/1.0";
const browserUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const antiBotDomains = ["baidu.com", "wolframalpha.com", "kaggle.com", "google.com"];
const results = new Array(tools.length);

function isKnownAntiBotHost(url) {
  try {
    const host = new URL(url).hostname.toLowerCase();
    return antiBotDomains.some(domain => host === domain || host.endsWith("." + domain));
  } catch {
    return false;
  }
}

async function request(url, method, userAgent) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method,
      redirect: "manual",
      signal: controller.signal,
      headers: {
        "User-Agent": userAgent,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        ...(method === "GET" ? { "Range": "bytes=0-0" } : {})
      }
    });
    if (response.body) await response.body.cancel().catch(() => {});
    return { status: response.status };
  } finally {
    clearTimeout(timer);
  }
}

function classify(status, error, knownAntiBot) {
  if (status === 403) return "403";
  if (status === 429) return "rate-limited";
  if (knownAntiBot && (status === 404 || status === null || (status >= 500 && status <= 599) || error)) {
    return "suspected anti-bot / manual review";
  }
  if (status === 404) return "404";
  if (status >= 500 && status <= 599) return "5xx";
  if (status >= 300 && status <= 399) return "redirect";
  if (status >= 200 && status <= 299) return "normal";
  return "other";
}

async function inspect(tool, index) {
  const [name, , , , , url] = tool;
  const knownAntiBot = isKnownAntiBotHost(url);
  let method = "HEAD";
  let status = null;
  let error = "";
  let note = "";

  try {
    let response = await request(url, "HEAD", crawlerUA);
    status = response.status;
    if (status === 405 || status === 501 || status === 0) {
      method = "GET";
      response = await request(url, "GET", crawlerUA);
      status = response.status;
    }
  } catch (firstError) {
    method = "GET";
    try {
      const response = await request(url, "GET", crawlerUA);
      status = response.status;
    } catch (secondError) {
      error = secondError.name === "AbortError" ? "timeout" : String(secondError.message || secondError);
    }
  }

  if (status === 404) {
    try {
      const retry = await request(url, "GET", browserUA);
      const originalStatus = status;
      status = retry.status;
      method += " + browser-UA GET retry";
      if (status >= 200 && status <= 399) {
        note = "Browser-UA retry recovered the URL after initial HTTP 404";
        error = "";
      } else {
        note = "Browser-UA retry after HTTP 404 did not confirm availability (initial 404)";
      }
      if (status === 404) note += "; still HTTP 404";
      if (status === 429) note += "; browser retry was rate-limited";
      if (originalStatus === 404 && status === 0) error = "browser-UA retry returned HTTP 0";
    } catch (retryError) {
      method += " + browser-UA GET retry";
      note = "Browser-UA retry after HTTP 404 failed";
      error = retryError.name === "AbortError" ? "browser retry timeout" : String(retryError.message || retryError);
      status = null;
    }
  }

  const category = classify(status, error, knownAntiBot);
  if (!note && category === "suspected anti-bot / manual review") {
    note = "Known anti-bot / JavaScript-rendered domain; manual browser verification required";
  } else if (!note && category === "403") {
    note = "403 is not treated as a dead link; manual review required";
  } else if (!note && category === "rate-limited") {
    note = "HTTP 429 rate limit; retry later or verify manually";
  }

  results[index] = { name, url, method, status: status ?? "ERR", category, error, note };
}

let cursor = 0;
async function worker() {
  while (true) {
    const i = cursor++;
    if (i >= tools.length) return;
    await inspect(tools[i], i);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));

const categories = [
  "normal", "redirect", "403", "rate-limited",
  "suspected anti-bot / manual review", "404", "5xx", "other"
];
const counts = Object.fromEntries(categories.map(category => [
  category, results.filter(result => result.category === category).length
]));
const now = new Date().toISOString();
const lines = [
  "# 官方入口链接巡检报告",
  "",
  "- 检查时间：" + now,
  "- 目录记录：" + tools.length,
  "- 方法：HEAD 优先；405/501 或 HEAD 请求异常时 GET 兜底",
  "- 对初次 HTTP 404 使用真实桌面浏览器 UA 再执行一次 GET",
  "- 已知反爬/JS 渲染域名：baidu.com、wolframalpha.com、kaggle.com、google.com",
  "- 已知反爬域名的 404、网络失败或 5xx 归入疑似反爬·人工复核",
  "- HTTP 403 和 429 分别归入人工复核、限流，不直接判定失效",
  "- 单次请求超时：" + timeoutMs + "ms；并发：" + concurrency,
  "- 本报告只读，不修改工具目录数据",
  "",
  "## 分类汇总",
  "",
  ...Object.entries(counts).map(([category, count]) => "- " + category + "：" + count),
  "",
  "## 逐项结果",
  "",
  "| 工具 | 官方入口 | 方法 | HTTP | 分类 | 备注 |",
  "|---|---|---|---:|---|---|",
  ...results.map(result => "| " + result.name.replace(/\\|/g, "\\\\|") + " | " + result.url + " | " + result.method + " | " + result.status + " | " + result.category + " | " + (result.note || result.error || "") + " |"),
  "",
  "## 需要重点人工复核",
  "",
  ...results.filter(result => ["404", "5xx", "suspected anti-bot / manual review", "403", "rate-limited"].includes(result.category))
    .map(result => "- " + result.name + "：" + result.category + "（HTTP " + result.status + "）" + (result.note ? "，" + result.note : "")),
  ""
];

const report = lines.join("\\n");
const outDir = path.join(ROOT, "reports", "official-link-check");
fs.mkdirSync(outDir, { recursive: true });
const out = path.join(outDir, "latest.md");
fs.writeFileSync(out, report);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
console.log(JSON.stringify({ total: tools.length, counts, report: out }, null, 2));
