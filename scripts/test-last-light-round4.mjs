import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const html=fs.readFileSync("games/last-light/index.html","utf8");
const open=html.indexOf("<script>"),close=html.indexOf("</script>",open);
assert(open>=0&&close>open,"inline game script exists");
const source=html.slice(open+8,close);
new vm.Script(source,{filename:"last-light-inline.js"});
const characterSource=fs.readFileSync("games/last-light/character-2p5d.js","utf8");
const environmentSource=fs.readFileSync("games/last-light/environment-2p5d.js","utf8");
new vm.Script(characterSource,{filename:"character-2p5d.js"});
new vm.Script(environmentSource,{filename:"environment-2p5d.js"});
const characterContext={window:{}};new vm.Script(characterSource).runInNewContext(characterContext);
const environmentContext={window:{}};new vm.Script(environmentSource).runInNewContext(environmentContext);
const C=characterContext.window.LastLightCharacter,E=environmentContext.window.LastLightEnvironment;
const checks=[
["2.5D character renderer exports draw",typeof C.draw==="function"],
["2.5D environment exports resource and set-piece renderers",["tree","rock","bush","crate","camp","tent","ruin","drop","barricade","ground"].every(k=>typeof E[k]==="function")],
["old long backward arm anatomy removed",!source.includes("line(-6,-7,-24,-11-armSwing*8")&&source.includes("LastLightCharacter.draw")],
["character uses short rear feet and forward arms",characterSource.includes("el(-8,-5-bob,4,2.7")&&characterSource.includes("ln(-1,-7,7,-10-bob")],
["character has distinct crawler, suicide, acid, runner and brute shapes",["crawler","suicide","acid","runner","brute"].every(k=>characterSource.includes("type==='"+k+"'"))],
["headlamp and hit squash preserved",characterSource.includes("rgba(74,145,255,.28)")&&characterSource.includes("1+.12*squash")],
["player walk and sprint values",source.includes("speed=(sprint?165:110)")],
["infected base speeds",source.includes("type==='runner'?112")&&source.includes(":78")&&source.includes("type==='crawler'?55")],
["daily speed escalation is one percent",source.includes("[1,1.01,1.02,1.03,1.04]")],
["day one and its overnight continuation use two waves with three total infected; day two retains two waves and later nights use three",source.includes("if(day()===1||firstNightActive())return{waves:2,cap:2,total:3}")&&source.includes("waveDay=firstNightActive()?1:day()")&&source.includes("waves:day()===2?2:3")],
["wave caps scale from five to nine",source.includes("cap:Math.min(9,4+day())")],
["wave queues have 25 second inter-wave timing",source.includes("w.nextAt=state.elapsed+25")],
["wave composition uses 60/25/15",source.includes("q<.60?'walker':q<.85?'runner':'crawler'")],
["elite finale begins after the first night",source.includes("elite:dayNumber>1&&w.wave===cfg.waves&&i===count-1")],
["day roamers use configurable interval and shared 100-population cap",source.includes("state.spawn<(ow?ow.CONFIG.spawnEvery:40)")&&source.includes("activeZombies().length>=(ow?ow.CONFIG.maxZombies:100)")&&source.includes("updateDayRoamers(dt)")],
["all seven rare item definitions exist",["barrel","mag","sight","grip","toxic","core","moon"].every(k=>source.includes(k+":{name:"))],
["rarity rates are white 65 blue 28 purple 7",source.includes("v<.65?0:v<.93?1:2")],
["elite loot is guaranteed blue or purple",source.includes("elite?(Math.random()<.15?2:1)")],
["crate rarity weighting is 70/25/5",source.includes("q<.05?2:q<.30?1:0")],
["normal kill rare drop chance is eight percent",source.includes("Math.random()<.08)dropRare")],
["Blood Moon rarity multiplier hook exists without implementing the event",source.includes("dropMultiplier=state.dropRarityMultiplier||1")&&source.includes("rarityRoll(dropMultiplier)")&&source.includes("state.dropRarityMultiplier=1")],
["crate rare drop chance is 35 percent",source.includes("Math.random()<.35)dropRare")],
["weapons support max three attachments",source.includes("w.parts.length>=3")],
["attachment effects cover barrel magazine sight grip poison core and moon",["barrel","mag","sight","grip","toxic","core"].every(k=>source.includes("k==='"+k+"'"))&&source.includes("key==='moon'")],
["same-name weapon merge consumes a duplicate and caps at +3",source.includes("function mergeSameWeapon()")&&source.includes("w.level>=3")&&source.includes("state.weapons.splice(i,1)")],
["melee merge grants two base damage",source.includes("w.name==='铁棍'||w.name==='石斧'?w.baseDamage+2")],
["v1 save key unchanged",source.includes("SAVE='last-light-survival-v1'")],
["legacy saves migrate weapons, drops, rare inventory and wave state",["state.weapons","state.drops","state.inventoryRare","state.waveState"].every(k=>source.includes("if(!")&&source.includes(k))],
["resource and set-piece environment renderers are integrated",["env.tree(ctx","env.rock(ctx","env.bush(ctx","env.crate(ctx","LastLightEnvironment.camp","LastLightEnvironment.tent","LastLightEnvironment.ruin","LastLightEnvironment.barricade","LastLightEnvironment.drop","LastLightEnvironment.ground"].every(k=>source.includes(k))],
["loot drops are rendered and collected",source.includes("LastLightEnvironment.drop(ctx")&&source.includes("function collectDrops(")],
["Blood Moon remains deferred with no active event system",!source.includes("function startBloodMoon")&&source.includes("function dropRare")]
];
for(const [name,ok] of checks)assert.equal(ok,true,name);
console.log("Last Light round-four checks passed:",checks.length,"assertions; inline and module syntax valid.");
