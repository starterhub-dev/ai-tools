// Last Light regression suite: syntax, first-night balance, controls and save compatibility.
import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync("games/last-light/index.html", "utf8");
const open = html.indexOf("<script>");
const close = html.indexOf("</script>", open);
assert(open >= 0 && close > open, "Game inline script must exist");
const source = html.slice(open + 8, close);
new vm.Script(source, { filename: "last-light-inline.js" });

const checks = [
  ["save key remains compatible", source.includes("SAVE='last-light-survival-v1'")],
  ["save schema remains version 1", source.includes("return {version:1,tutorialStep:0")],
  ["old saves migrate missing tutorial state", source.includes("if(!Number.isInteger(state.tutorialStep))state.tutorialStep=0")],
  ["60-second first-day safe period", source.includes("s.elapsed>=60")],
  ["first-day enemy cap is three", source.includes("s.zombies.length<(day()===1?3")],
  ["first-day contact damage is reduced", source.includes("day()===1?(night()?4:2)")],
  ["player hurt invulnerability exists", source.includes("hurtTimer=1.05")],
  ["camp repels enemies within safety radius", source.includes("dist(z,home)<178")],
  ["camp regeneration strengthened", source.includes("dist(p,home)<155")],
  ["empty gun attack does not consume ammo", source.includes("hasGun&&!target")],
  ["ESC toggles pause and resume", source.includes("sessionStarted&&paused&&!dead")],
  ["full needs block consumable use", source.includes("p.hp>=98&&p.food>=98")],
  ["stamina sprint implemented", source.includes("keys.shift&&p.en>8")],
  ["food drain increased", source.includes("p.food-dt*.48")],
  ["fixed crafting recipe disclosure", source.includes("固定配方，不随机变化")],
  ["handgun recipe is fixed at scrap 7 + wood 4 and damage 48", source.includes("cost:{scrap:7,wood:4}") && source.includes("固定配方：废铁 7、木材 4 · 伤害 48")],
  ["barricade recipe and durability are fixed at 100", source.includes("cost:{wood:5,stone:2}") && source.includes("固定配方：木材 5、石料 2 · 耐久 100") && source.includes("hp:100")],
  ["mobile sprint control and heal priority are visible", html.includes('id="sprint"') && source.includes("keys.shift=true") && html.includes("H 补给：生命低于 85 优先急救包，否则使用食物")],
  ["depleted resource states rendered", source.includes("n.stock<=0")],
  ["enemy approach warning present", source.includes("感染者 ')+' 接近") || source.includes("感染者 '+arrowTo(enemyTarget)+' 接近")],
  ["tutorial steps present", source.includes("教学 1/4") && source.includes("教学 4/4")],
  ["camp objective navigates toward missing wood or stone", source.includes("nearestResource('tree')") && source.includes("nearestResource('rock')") && source.includes("营火还缺木材") && source.includes("营火还缺石料")]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
