import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html = fs.readFileSync("games/last-light/index.html", "utf8");
const match = html.match(/<script>([\\s\\S]*?)<\\/script>/i);
assert(match, "Game inline script must exist");
new vm.Script(match[1], { filename: "last-light-inline.js" });

const checks = [
  ["save key remains compatible", /SAVE='last-light-survival-v1'/.test(match[1])],
  ["save schema remains version 1", /return \\{version:1,tutorialStep:0/.test(match[1])],
  ["old saves migrate missing tutorial state", /if\\(!Number\\.isInteger\\(state\\.tutorialStep\\)\\)state\\.tutorialStep=0/.test(match[1])],
  ["60-second first-day safe period", /s\\.elapsed>=60/.test(match[1])],
  ["first-day enemy cap is three", /s\\.zombies\\.length<\\(day\\(\\)===1\\?3/.test(match[1])],
  ["first-day contact damage is reduced", /day\\(\\)===1\\?\\(night\\(\\)\\?4:2\\)/.test(match[1])],
  ["player hurt invulnerability exists", /hurtTimer=1\\.05/.test(match[1])],
  ["camp repels enemies within safety radius", /dist\\(z,home\\)<178/.test(match[1])],
  ["camp regeneration strengthened", /dist\\(p,home\\)<155/.test(match[1])],
  ["empty gun attack does not consume ammo", /hasGun&&!target/.test(match[1])],
  ["ESC toggles pause and resume", /sessionStarted&&paused&&!dead/.test(match[1])],
  ["full needs block consumable use", /p\\.hp>=98&&p\\.food>=98/.test(match[1])],
  ["stamina sprint implemented", /keys\\.shift&&p\\.en>8/.test(match[1])],
  ["food drain increased", /p\\.food-dt\\*\\.48/.test(match[1])],
  ["fixed crafting recipe disclosure", /固定配方，不随机变化/.test(match[1])],
  ["depleted resource states rendered", /枯木|stock<=0/.test(match[1])],
  ["enemy approach warning present", /感染者 .*接近/.test(match[1])],
  ["tutorial steps present", /教学 1\\/4/.test(match[1]) && /教学 4\\/4/.test(match[1])]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
