#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const INPUT = "data/ai-news.json";
const OUTPUT = process.env.AI_NEWS_HEALTH_OUTPUT || "artifacts/ai-news-health-report.json";
const now = new Date();
const DAY = 86_400_000;
const round = value => Math.round(value * 100) / 100;
const pct = value => \`\${round(value * 100)}%\`;
const escape = value => String(value ?? "").replaceAll("|", "\\\\|").replaceAll("\\n", " ");

const feed = JSON.parse(await readFile(INPUT, "utf8"));
if (!Array.isArray(feed.items) || feed.items.length === 0) {
  throw new Error("Empty or invalid news feed. No health report will be presented as healthy.");
}
if (!Array.isArray(feed.sourceStatus?.checked) || feed.sourceStatus.checked.length === 0) {
  throw new Error("Missing sourceStatus.checked. Source failure rate cannot be calculated.");
}
const errors = Array.isArray(feed.sourceStatus.errors) ? feed.sourceStatus.errors : [];
const failedNames = errors.map(value => String(value).split(":")[0].trim()).filter(Boolean);
const checkedCount = feed.sourceStatus.checked.length;
const failedCount = Math.min(failedNames.length, checkedCount);
const failureRate = failedCount / checkedCount;

const dated = feed.items.map(item => {
  const publishedMs = Date.parse(item.publishedAt);
  if (!Number.isFinite(publishedMs)) throw new Error(\`Invalid publishedAt for \${item.id || item.title}\`);
  const ageDays = (now.getTime() - publishedMs) / DAY;
  return { ...item, publishedMs, ageDays };
});
const oldest = dated.reduce((a, b) => a.publishedMs <= b.publishedMs ? a : b);
const expiring = dated.filter(item => item.ageDays >= 11 && item.ageDays < 14)
  .sort((a, b) => b.ageDays - a.ageDays);
const expired = dated.filter(item => item.ageDays >= 14);
const future = dated.filter(item => item.ageDays < -1);

const warnings = [];
const critical = [];
if (failureRate >= 0.20 || failedCount >= 4) warnings.push(\`新闻源失败率偏高：\${failedCount}/\${checkedCount}（\${pct(failureRate)}）\`);
if (expiring.length >= 10 || expiring.length / dated.length >= 0.125) warnings.push(\`即将过期新闻偏多：\${expiring.length} 条进入 11–14 天区间\`);
if (oldest.ageDays >= 10.5) warnings.push(\`最老新闻已达 \${round(oldest.ageDays)} 天，接近 11 天采集淘汰窗口\`);
if (expired.length) critical.push(\`\${expired.length} 条新闻已达到或超过 14 天硬校验窗口\`);
if (future.length) critical.push(\`\${future.length} 条新闻发布时间异常（超过当前时间 24 小时）\`);

const status = critical.length ? "CRITICAL" : warnings.length ? "WARNING" : "HEALTHY";
const report = {
  schemaVersion: 1,
  generatedAt: now.toISOString(),
  status,
  metrics: {
    newsTotal: dated.length,
    oldestPublishedAt: new Date(oldest.publishedMs).toISOString(),
    oldestAgeDays: round(oldest.ageDays),
    sourceCount: checkedCount,
    failedSourceCount: failedCount,
    sourceFailureRate: round(failureRate),
    sourceFailureRatePercent: round(failureRate * 100),
    expiringSoonCount: expiring.length,
    expiredCount: expired.length
  },
  thresholds: {
    retentionDays: 14,
    collectionEvictionDays: 11,
    expiringWindow: "[11, 14) days",
    sourceFailureWarning: ">=20% or >=4 failed sources",
    expiringWarning: ">=10 items or >=12.5% of feed",
    oldestAgeWarning: ">=10.5 days"
  },
  sourceFailures: errors,
  expiringSoon: expiring.map(item => ({ title: item.title, source: item.source, publishedAt: item.publishedAt, ageDays: round(item.ageDays), url: item.url })),
  expiredItems: expired.map(item => ({ title: item.title, source: item.source, publishedAt: item.publishedAt, ageDays: round(item.ageDays), url: item.url })),
  warnings,
  critical
};

const fmt = ms => new Date(ms).toISOString().replace("T", " ").replace(".000Z", " UTC");
const summary = [
  "## AI News Center 每日健康报告", "",
  \`**状态：\${status}**  ·  生成时间：\${fmt(now)}\`, "",
  "| 指标 | 结果 |", "|---|---:|",
  \`| 新闻总数 | \${dated.length} |\`,
  \`| 最老新闻发布时间 | \${fmt(oldest.publishedMs)} |\`,
  \`| 最老新闻年龄 | \${round(oldest.ageDays)} 天 |\`,
  \`| 新闻源失败 | \${failedCount}/\${checkedCount}（\${pct(failureRate)}） |\`,
  \`| 即将过期（11–14 天） | \${expiring.length} 条 |\`,
  \`| 已超过 14 天 | \${expired.length} 条 |\`, "",
  "### 新闻源失败明细",
  ...(errors.length ? errors.map(error => \`- \${escape(error)}\`) : ["- 无，所有记录的新闻源均成功"]), "",
  "### 即将过期明细",
  ...(expiring.length ? expiring.slice(0, 20).map(item => \`- \${escape(item.title)} · \${escape(item.source)} · \${round(item.ageDays)} 天 · \${escape(item.publishedAt)}\`) : ["- 无"]), "",
  "### 告警",
  ...(critical.length ? critical.map(value => \`- **CRITICAL:** \${escape(value)}\`) : []),
  ...(warnings.length ? warnings.map(value => \`- **WARNING:** \${escape(value)}\`) : []),
  ...(!critical.length && !warnings.length ? ["- 无异常"] : []), "",
  "报告 JSON：Actions Artifact **ai-news-health-report**（文件 \`ai-news-health-report.json\`）。",
  "数据来源：仓库 \`data/ai-news.json\`；本报告只读，不修改新闻数据或保留策略。", ""
].join("\\n");

await mkdir(dirname(OUTPUT), { recursive: true });
await writeFile(OUTPUT, JSON.stringify(report, null, 2) + "\\n", "utf8");
if (process.env.GITHUB_STEP_SUMMARY) await writeFile(process.env.GITHUB_STEP_SUMMARY, summary, { flag: "a" });
for (const message of critical) console.log(\`::error title=AI News Health::\${message}\`);
for (const message of warnings) console.log(\`::warning title=AI News Health::\${message}\`);
console.log(\`AI_NEWS_HEALTH_STATUS=\${status}\`);
console.log(\`AI_NEWS_HEALTH_REPORT=\${OUTPUT}\`);
if (critical.length) process.exitCode = 1;
