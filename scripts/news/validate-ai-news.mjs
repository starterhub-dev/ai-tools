#!/usr/bin/env node
import { readFile } from "node:fs/promises";

const file = "data/ai-news.json";
const raw = await readFile(file, "utf8");
const feed = JSON.parse(raw);

if (!Array.isArray(feed.items)) throw new Error("data/ai-news.json: items must be an array");
if (feed.items.length === 0) throw new Error("data/ai-news.json: feed is empty");

const ids = new Set();
const urls = new Set();
for (const [index, item] of feed.items.entries()) {
  const n = index + 1;
  for (const key of ["id", "title", "source", "url", "publishedAt"]) {
    if (!item[key] || typeof item[key] !== "string") {
      throw new Error(`item ${n}: missing string field ${key}`);
    }
  }
  if (ids.has(item.id)) throw new Error(`duplicate id: ${item.id}`);
  if (urls.has(item.url)) throw new Error(`duplicate url: ${item.url}`);
  ids.add(item.id);
  urls.add(item.url);

  const url = new URL(item.url);
  if (!/^https?:$/.test(url.protocol)) throw new Error(`item ${n}: invalid protocol`);
  const published = Date.parse(item.publishedAt);
  if (!Number.isFinite(published)) throw new Error(`item ${n}: invalid publishedAt`);
  if (published > Date.now() + 86400000) throw new Error(`item ${n}: publishedAt is suspiciously far in the future`);
  const ageMs = Date.now() - published;
  if (ageMs > 14 * 86400000) throw new Error(`item ${n}: item is older than retention window`);
  if (ageMs >= 11 * 86400000) {
    const ageDays = (ageMs / 86400000).toFixed(1);
    console.warn(`item ${n} (${item.id}) is nearing the 14-day retention limit: ${ageDays} days old`);
  }
  if (!["major", "update", "abstract"].includes(item.type)) throw new Error(`item ${n}: invalid type`);
}

console.log(`AI NOW feed OK: ${feed.items.length} items`);
