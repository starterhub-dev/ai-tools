import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const appSource = read("app.js");
const toolsMatch = appSource.match(/const tools\s*=\s*\[([\s\S]*?)\n\];/);
assert.ok(toolsMatch, "app.js must expose the canonical tool array");
const tools = toolsMatch[1].split("\n").map(line => {
  const value = line.trim().replace(/,$/, "");
  if (!value.startsWith("[")) return null;
  try { return JSON.parse(value); } catch { return null; }
}).filter(Boolean);
assert.equal(tools.length, 149, "search tests must use all 149 current tools");

const sandbox = { window: { ASHI18n: { toSimplified: value => value } } };
vm.createContext(sandbox);
vm.runInContext(read("categories.js"), sandbox);
vm.runInContext(read("search-config.js"), sandbox);
vm.runInContext(read("search-core.js"), sandbox);
const { ASHCategories, SearchCore } = sandbox.window;
assert.ok(SearchCore, "SearchCore should initialize from the production config");

const keyword = SearchCore.search("ChatGPT", { tools, limit: tools.length }).results.map(x => x.tool[0]);
assert.ok(keyword.includes("ChatGPT"), "keyword search should find ChatGPT");

const imageCategory = SearchCore.search("图片生成", { tools, category: "图片 / 设计", limit: tools.length }).results;
assert.ok(imageCategory.length > 0, "image category should return matching tools");
assert.ok(imageCategory.every(x => ASHCategories.main(x.tool) === "图片 / 设计"), "category filter must exclude other categories");
const videoCategory = SearchCore.search("图片生成", { tools, category: "视频 / 音频", limit: tools.length }).results;
assert.ok(videoCategory.length > 0, "video tools may match cross-modal image-generation language");
assert.ok(videoCategory.every(x => ASHCategories.main(x.tool) === "视频 / 音频"), "category filter must return only the selected category");

const noResults = SearchCore.search("zxqvnonexistenttool987654", { tools, limit: tools.length }).results;
assert.equal(noResults.length, 0, "unknown keywords should produce an empty result set");

class FakeButton {
  constructor(query) { this.dataset = { q: query }; this.onclick = null; }
}
class FakeElement {
  constructor() { this.value = ""; this.hidden = true; this.listeners = {}; this._html = ""; this.buttons = []; }
  set innerHTML(value) {
    this._html = String(value);
    this.buttons = [...this._html.matchAll(/<button\b[^>]*data-q="([^"]*)"[^>]*>/g)].map(match => new FakeButton(match[1]));
  }
  get innerHTML() { return this._html; }
  addEventListener(type, callback) { (this.listeners[type] ||= []).push(callback); }
  dispatchEvent(event) {
    for (const callback of this.listeners[event.type] || []) callback(event);
    return true;
  }
  querySelectorAll(selector) { return selector === "[data-q]" ? this.buttons : []; }
  focus() {}
}
class FakeEvent {
  constructor(type, options = {}) { this.type = type; this.bubbles = Boolean(options.bubbles); }
}

const input = new FakeElement();
const suggestions = new FakeElement();
const window = sandbox.window;
window.SearchCore = SearchCore;
window.ASHCategories = ASHCategories;
window.ASHI18n = {
  current: () => "zh",
  t: () => "",
  task: value => value,
  toolName: tool => tool[0],
  toolDescription: tool => tool[3],
  category: tool => tool[2]
};
window.ASHIcons = { brand: name => '<span class="brand-icon">' + name + '</span>' };
const document = {
  getElementById: id => id === "search" ? input : (id === "suggestions" ? suggestions : null),
  querySelectorAll: () => []
};

assert.ok(appSource.includes('["input","compositionend","search"].forEach(ev=>$("#search").addEventListener(ev,syncSearch));'),
  "homepage must listen for input events and run its real syncSearch handler");

let activeCategory = "全部";
let renderCount = 0;
let renderedNames = [];
input.addEventListener("input", () => {
  renderCount += 1;
  renderedNames = SearchCore.search(input.value, { tools, category: activeCategory, limit: tools.length }).results.map(x => x.tool[0]);
});

vm.runInNewContext(read("search-suggestions.js"), { document, window, tools, Event: FakeEvent, ASHIcons: window.ASHIcons, console });
function clickRecommendation(query, expectedIntent) {
  input.value = "";
  input.dispatchEvent(new FakeEvent("focus"));
  const chip = suggestions.querySelectorAll("[data-q]").find(item => item.dataset.q === query);
  assert.ok(chip, "recommendation chip should exist: " + query);
  const before = renderCount;
  chip.onclick();
  assert.equal(input.value, query, "chip should fill the search input");
  assert.equal(renderCount, before + 1, "chip click must dispatch input and refresh homepage results");
  assert.ok(renderedNames.length > 0, "homepage result grid should not remain stale after " + query);
  assert.equal(SearchCore.context(query).intent, expectedIntent, "chip should map to the expected search intent");
}
clickRecommendation("做图片", "image");
clickRecommendation("做视频", "video");
clickRecommendation("写文章", "write");

activeCategory = "图片 / 设计";
input.value = "图片生成";
input.dispatchEvent(new FakeEvent("input", { bubbles: true }));
assert.ok(renderedNames.length > 0 && renderedNames.every(name => {
  const row = tools.find(tool => tool[0] === name);
  return row && ASHCategories.main(row) === "图片 / 设计";
}), "homepage category filtering should update the visible result set");

activeCategory = "全部";
input.value = "zxqvnonexistenttool987654";
input.dispatchEvent(new FakeEvent("input", { bubbles: true }));
assert.equal(renderedNames.length, 0, "homepage should render zero results for an unknown query");
assert.match(suggestions.innerHTML, /suggest-empty/, "suggestion panel should show its explicit empty state");

console.log("Search checks passed: keyword, recommendation chips (images/video/writing), input-to-grid sync, category filter and no-results state.");
