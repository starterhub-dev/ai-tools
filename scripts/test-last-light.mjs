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
  ["day 1-5 enemy caps are 3/4/5/6/7", source.includes("let cap=[3,4,5,6,7][Math.min(4,day()-1)]")],
  ["first-day contact damage is reduced", source.includes("curve=[{day:2,night:4},{day:2,night:4},{day:3,night:5},{day:3,night:6},{day:4,night:7}]")],
  ["player hurt invulnerability exists", source.includes("hurtTimer=1.05")],
  ["camp repels enemies within safety radius", source.includes("dist(z,{x:home.x+27,y:home.y+8})<(170+(s.campLevel>=2?20:0))") && source.includes("let cx=home.x+27,cy=home.y+8")],
  ["camp regeneration strengthened", source.includes("dist(p,{x:home.x+27,y:home.y+8})<150")],
  ["empty gun attack does not consume ammo", source.includes("hasGun&&!target")],
  ["ESC toggles pause and resume", source.includes("sessionStarted&&paused&&!dead")],
  ["full needs block consumable use", source.includes("p.hp>=99&&p.food>=99")],
  ["stamina sprint implemented", source.includes("keys.shift&&p.en>8")],
  ["food drain is reduced to 0.30 per second", source.includes("p.food-dt*.30")],
  ["fixed crafting recipe disclosure", source.includes("固定配方：废铁 7、木材 4 · 伤害 48")],
  ["handgun recipe is fixed at scrap 7 + wood 4 and damage 48", source.includes("cost:{scrap:7,wood:4}") && source.includes("固定配方：废铁 7、木材 4 · 伤害 48")],
  ["barricade recipe and durability are fixed at 120", source.includes("cost:{wood:5,stone:2}") && source.includes("固定配方：木材 5、石料 2 · 耐久 120") && source.includes("hp:120")],
  ["mobile sprint control and heal priority are visible", html.includes('id="sprint"') && source.includes("keys.shift=true") && html.includes("H 补给：生命低于 85 优先急救包，否则使用食物")],
  ["depleted resource states rendered", source.includes("n.stock<=0")],
  ["enemy approach warning names special infected", source.includes("names[enemyTarget.type]") && source.includes(" 接近")],
  ["tutorial steps present", source.includes("教学 1/4") && source.includes("教学 4/4")],
  ["camp objective navigates toward missing wood or stone", source.includes("nearestResource('tree')") && source.includes("nearestResource('rock')") && source.includes("营火还缺木材") && source.includes("营火还缺石料")],
  ["day two enemy cap is four", source.includes("let cap=[3,4,5,6,7][Math.min(4,day()-1)]")],
  ["day two daytime spawn interval is 28 seconds", source.includes("if(day()===2)return night()?16:28")],
  ["camp heals and shows visible feedback", source.includes("if(s.camp&&dist(p,{x:home.x+27,y:home.y+8})<150){let regen=2.2+(s.campLevel>=3?.8:0)") && source.includes("regen.toFixed(1)")],
  ["healing blocks displayed full state", source.includes("p.hp>=99&&p.food>=99") && source.includes("function heal()")],
  ["food fallback explicitly says it does not heal", source.includes("没有急救包：吃食物不回血")],
  ["depleted trees render as stumps", source.includes("n.stock<=0") && source.includes("c1a77a")],
  ["resource trees render as leafless deadwood", source.includes("66523d") && source.includes("line(-2,-1,-15,-19")],
  ["berry bushes render red berries", source.includes("#b91f32")],
  ["safe prep warning replaces enemy warning", source.includes("安全准备期")],
  ["tutorial enemy spawns nearby with speed fallback", source.includes("Math.cos(a)*82") && source.includes("zombieSpeed(z.type)*2.4") && source.includes("s.elapsed-(z.born||s.elapsed)>12")],
  ["hit flash and individual damage labels are visible", source.includes("target.flash=.5") && source.includes("单次 -")],
  ["floaters persist for 1.8 seconds and render larger", source.includes("life:1.8,maxLife:1.8") && source.includes("q.life/(q.maxLife||1.8)") && source.includes("bold 15px sans-serif")],
  ["camp ring matches 170 base radius plus level-two bonus", source.includes("ctx.arc(27,8,170+(state.campLevel>=2?20:0)")],
  ["barricade recipe disclosure matches 120 durability", source.includes("基础路障耐久 120")],

  ["day health curve is 48, 48, 58, 64, 70", source.includes("[48,48,58,64,70][Math.min(4,day()-1)]")],
  ["speed multiplier curve is 100, 102, 105, 108, 110 percent", source.includes("[1,1.02,1.05,1.08,1.10]")],
  ["food kill drop probability is ten percent", source.includes("if(Math.random()<.10)gain('food',1")],
  ["kill ammo drop is one or two rounds", source.includes("1+Math.floor(Math.random()*2)")],
  ["magazine starts at eight and has reserve ammo", source.includes("magazine:8,magCapacity:8")],
  ["reload duration is 1.2 seconds and consumes reserve", source.includes("state.reloadTimer=1.2") && source.includes("state.magazine+=take;state.inv.ammo-=take")],
  ["ammo HUD shows magazine and reserve", html.includes('id="ammoHud"') && source.includes("弹匣 '+s.magazine")],
  ["reload can be triggered by keyboard and touch button", source.includes("if(k==='r')reload()") && html.includes('id="reloadBtn"')],
  ["camp level two upgrade cost and radius benefit", source.includes("lv===1?{wood:20,stone:10}") && source.includes("state.campLevel>=2?20:0")],
  ["camp level three upgrade cost and regeneration benefit", source.includes("lv===2?{wood:40,stone:25,scrap:15}") && source.includes("s.campLevel>=3?.8:0")],
  ["spike barricade and extended magazine blueprints unlock by camp level", source.includes("state.campLevel>=2&&state.walls.length<35") && source.includes("state.campLevel>=3&&state.magCapacity<12")],
  ["daily radio task can be accepted, abandoned and completed", source.includes("function interactRadio()") && source.includes("status==='abandoned'") && source.includes("function completeDailyTask()")],
  ["daily task rewards include scrap, ammo and medkit", source.includes("gain('scrap',scrap)") && source.includes("gain('ammo',3+Math.floor") && source.includes("gain('med',1)")],
  ["daily medical task has a directional ruin target", source.includes("type:'medical',x:site.x,y:site.y") && source.includes("arrowTo(q)")],
  ["suicide infected has warning and blast", source.includes("自爆者预警") && source.includes("自爆 -30")],
  ["crawler infected bypasses barricades", source.includes("z.type==='crawler'?null:s.walls.find") && source.includes("z.type!=='crawler'")],
  ["acid infected launches damaging projectiles", source.includes("喷酸者锁定") && source.includes("acidShots.push") && source.includes("酸液 -")],
  ["special infected have visual labels", source.includes("suicide:'自爆者',crawler:'爬行者',acid:'喷酸者'")],
  ["combat critical and kill shakes are present", source.includes("critical)shake=9") && source.includes("shake=8;floating(target.x,target.y-30,'击杀 +1'")],
  ["existing four-step tutorial and ESC/C/H controls remain", source.includes("教学 1/4") && source.includes("教学 4/4") && source.includes("k==='escape'") && source.includes("k==='c')craft()") && source.includes("k==='h')heal()")],
  ["save key and schema remain unchanged with migration defaults", source.includes("SAVE='last-light-survival-v1'") && source.includes("if(!Number.isFinite(state.magazine))") && source.includes("if(!Number.isInteger(state.campLevel))")],
  ["attack button switches to reload when magazine is empty", source.includes("s.weapon===2?(s.magazine>0?' 射击':' 换弹')")],
  ["camp collision and healing use the exact visible ring center", source.includes("home.x+27,y:home.y+8") && source.includes("ctx.arc(27,8,170+")],
  ["magazine HUD has visible positioned overlay styling", html.includes("#ammoHud{position:absolute") && html.includes("id=\"ammoHud\"")]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
