import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const html = read("index.html");
const appSource = read("app.js");
const i18nSource = read("i18n.js");
const starterSource = read("starter-tasks.js");

const sectionStart = html.indexOf('<section class="starter"');
const sectionEnd = html.indexOf('<section id="tools"', sectionStart);
assert.ok(sectionStart >= 0 && sectionEnd > sectionStart, "START HERE section should exist");
const section = html.slice(sectionStart, sectionEnd);
const cards = [...section.matchAll(/<button class="starter-card[^"]*" data-task="([^"]+)">([\s\S]*?)<\/button>/g)]
  .map(match => ({ task: match[1], markup: match[2] }));
const cardTasks = cards.map(card => card.task);
assert.equal(cards.length, 7, "START HERE should contain exactly seven task cards");
assert.equal(new Set(cardTasks).size, cards.length, "START HERE task IDs must be unique");
assert.deepEqual(cardTasks, ["聊天", "学习", "写作", "工作总结润色", "图片", "视频", "编程"],
  "START HERE cards must remain in the approved order");

const sandbox = { window: { ASHI18n: { toSimplified: value => value } }, console: { log() {}, warn() {}, error() {} } };
vm.createContext(sandbox);
vm.runInContext(read("categories.js"), sandbox);
vm.runInContext(read("search-config.js"), sandbox);
vm.runInContext(read("search-core.js"), sandbox);
vm.runInContext(starterSource, sandbox);
const starterTasks = sandbox.window.ASHStarterTasks;
assert.ok(starterTasks, "shared START HERE task config should initialize");
for (const task of cardTasks) assert.ok(starterTasks.get(task), "missing task config for " + task);
assert.equal(starterTasks.get("图片").category, "图片 / 设计");
assert.equal(starterTasks.get("视频").category, "视频 / 音频");
assert.equal(starterTasks.get("写作").category, "写作 / 办公");
assert.equal(starterTasks.get("工作总结润色").query, "润色工作总结");
assert.match(i18nSource, /window\.ASHStarterTasks\?\.applyCardCopy\(t,cards\)/,
  "i18n must apply card labels by data-task through the shared config");
assert.doesNotMatch(i18nSource, /copy\[i\]/, "positional translation mapping must be removed");
assert.equal((i18nSource.match(/summaryTitle:/g) || []).length, 3, "summary title translation must exist in all three languages");
assert.equal((i18nSource.match(/summaryDesc:/g) || []).length, 3, "summary description translation must exist in all three languages");

function makeCard(task, markup) {
  const title = { textContent: markup.match(/<strong>([\s\S]*?)<\/strong>/)?.[1] || "" };
  const description = { innerHTML: markup.match(/<small>([\s\S]*?)<\/small>/)?.[1] || "" };
  return {
    dataset: { task },
    querySelector(selector) {
      if (selector === "strong") return title;
      if (selector === "small") return description;
      return null;
    },
    title,
    description
  };
}
const localizedCards = cards.map(card => makeCard(card.task, card.markup));
for (const locale of ["zh", "zh-TW", "en"]) {
  starterTasks.applyCardCopy(key => locale + ":" + key, localizedCards);
  for (const card of localizedCards) {
    const config = starterTasks.get(card.dataset.task);
    assert.equal(card.title.textContent, locale + ":" + config.titleKey,
      locale + " title should follow data-task for " + card.dataset.task);
    assert.equal(card.description.innerHTML, locale + ":" + config.descriptionKey,
      locale + " description should follow data-task for " + card.dataset.task);
  }
}

const toolsMatch = appSource.match(/const tools\s*=\s*\[([\s\S]*?)\n\];/);
assert.ok(toolsMatch, "app.js should expose the canonical tool list");
const tools = toolsMatch[1].split("\n").map(line => {
  const value = line.trim().replace(/,$/, "");
  if (!value.startsWith("[")) return null;
  try { return JSON.parse(value); } catch { return null; }
}).filter(Boolean);
assert.equal(tools.length, 149, "task result checks should use all 149 tools");

const lifecycleStart = appSource.indexOf("const lifecycleDefaults=");
const lifecycleEnd = appSource.indexOf("const cats=", lifecycleStart);
assert.ok(lifecycleStart >= 0 && lifecycleEnd > lifecycleStart, "app lifecycle defaults should be extractable");
const lifecycleSource = appSource.slice(lifecycleStart, lifecycleEnd);
const pickStart = appSource.indexOf("function pickTask(task){");
const pickEnd = appSource.indexOf("\n}\n\nconst sitebar", pickStart);
assert.ok(pickStart >= 0 && pickEnd > pickStart, "app pickTask handler should exist");
const pickTaskSource = appSource.slice(pickStart, pickEnd + 2);
assert.ok(appSource.includes("const taskMap=window.ASHStarterTasks;"), "app must use the shared task config");
const clickBinding = 'document.querySelectorAll(".starter-card").forEach(b=>b.onclick=()=>pickTask(b.dataset.task));';
assert.ok(appSource.includes(clickBinding), "START HERE buttons must bind their data-task to pickTask");

sandbox.tools = tools;
const input = { value: "" };
sandbox.renderCount = 0;
sandbox.renderCatsCount = 0;
sandbox.flushCount = 0;
sandbox.refreshCount = 0;
sandbox.scrollCount = 0;
sandbox.lastRenderedCount = -1;
sandbox.lastSelectedTask = null;
const cardsForClick = cards.map(card => ({ dataset: { task: card.task }, onclick: null }));
const toolsSection = { scrollIntoView() { sandbox.scrollCount += 1; } };
sandbox.$ = selector => selector === "#search" ? input : toolsSection;
sandbox.ashFlushSearch = () => { sandbox.flushCount += 1; };
sandbox.renderCats = () => { sandbox.renderCatsCount += 1; };
sandbox.ashTaskSelected = (task, count) => { sandbox.lastSelectedTask = { task, count }; };
sandbox.window.SearchSuggestions = { refresh() { sandbox.refreshCount += 1; } };
sandbox.window.__lastSearchValue = "润色工作总结";
sandbox.document = { querySelectorAll: selector => selector === ".starter-card" ? cardsForClick : [] };
vm.runInContext(lifecycleSource, sandbox);

const harness = [
  'let active = "图片 / 设计";',
  'let ashLastSearchValue = "润色工作总结";',
  'const taskMap = window.ASHStarterTasks;',
  'function mainCategory(tool) { return window.ASHCategories.main(tool); }',
  'function render() {',
  '  renderCount += 1;',
  '  const query = String($("#search").value || "").toLowerCase().replace(/[\\s_-]+/g, "").trim();',
  '  let results;',
  '  if (query && window.SearchCore) results = window.SearchCore.search($("#search").value, { tools, category: active, limit: tools.length }).results.map(item => item.tool);',
  '  else results = tools.filter(tool => (active === "全部" || mainCategory(tool) === active) && lifecycleFor(tool[0]).defaultRecommended !== false);',
  '  lastRenderedCount = results.length;',
  '  return results.length;',
  '}',
  pickTaskSource,
  'function __setActive(value) { active = value; }',
  'function __getState() { return { active, ashLastSearchValue, query: $("#search").value }; }',
  clickBinding
].join("\n");
vm.runInContext(harness, sandbox);

// B3: the confirmed unavailable Remove.bg and Phind entries leave the default image/code lists.
const expectedCounts = {
  "聊天": 20,
  "学习": 13,
  "写作": 19,
  "工作总结润色": 27,
  "图片": 23,
  "视频": 26,
  "编程": 18
};
const observedCounts = {};
for (const card of cardsForClick) {
  const config = starterTasks.get(card.dataset.task);
  input.value = "润色工作总结";
  sandbox.window.__lastSearchValue = "润色工作总结";
  sandbox.__setActive("写作 / 办公");
  const before = sandbox.renderCount;
  const errors = [];
  try { card.onclick(); } catch (error) { errors.push(error); }
  assert.deepEqual(errors, [], "clicking " + card.dataset.task + " must not throw a JavaScript error");
  assert.equal(input.value, config.query, "search input copy should reset for " + card.dataset.task);
  assert.equal(sandbox.__getState().query, config.query);
  assert.equal(sandbox.__getState().active, config.category, "category should match " + card.dataset.task);
  assert.equal(sandbox.window.__lastSearchValue, config.query, "search dedupe state should match " + card.dataset.task);
  assert.equal(sandbox.__getState().ashLastSearchValue, null, "pending search state should reset for " + card.dataset.task);
  assert.equal(sandbox.renderCount, before + 1, "each task click should render exactly once");
  observedCounts[card.dataset.task] = sandbox.lastRenderedCount;
  if (expectedCounts[card.dataset.task] !== null) {
    assert.equal(sandbox.lastRenderedCount, expectedCounts[card.dataset.task],
      "result count should remain stable for " + card.dataset.task);
  }
  assert.deepEqual(sandbox.lastSelectedTask, { task: card.dataset.task, count: sandbox.lastRenderedCount });
}
const imageCard = cardsForClick.find(card => card.dataset.task === "图片");
const videoCard = cardsForClick.find(card => card.dataset.task === "视频");
input.value = "润色工作总结";
sandbox.window.__lastSearchValue = "润色工作总结";
sandbox.__setActive("写作 / 办公");
imageCard.onclick();
assert.equal(input.value, "", "clicking Images after a writing search must clear the old query");
assert.equal(sandbox.__getState().active, "图片 / 设计");
assert.equal(sandbox.lastRenderedCount, 23);
videoCard.onclick();
assert.equal(input.value, "", "clicking Video immediately after Images must keep the query cleared");
assert.equal(sandbox.__getState().active, "视频 / 音频");
assert.equal(sandbox.lastRenderedCount, 26, "repeated Images -> Video clicks must show the full video/audio category");

assert.equal(sandbox.flushCount, cards.length + 2, "each click should flush any pending search before switching tasks");
assert.equal(sandbox.renderCatsCount, cards.length + 2, "each click should refresh selected category chips");
assert.equal(sandbox.refreshCount, cards.length + 2, "each click should refresh search suggestions");
assert.equal(sandbox.scrollCount, cards.length + 2, "each click should scroll to the tool list");
console.log("START HERE observed result counts:", JSON.stringify(observedCounts));
console.log("START HERE checks passed: 7 unique cards, locale mapping, search reset, category reset, exact result counts, repeated Images -> Video clicks and zero click exceptions.");
