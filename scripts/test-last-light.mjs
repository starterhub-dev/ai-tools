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

const juiceSource = fs.readFileSync("games/last-light/juicefx.js", "utf8");
const emberSource = fs.readFileSync("games/last-light/ember-system.js", "utf8");
const characterSource = fs.readFileSync("games/last-light/character-2p5d.js", "utf8");
const environmentSource = fs.readFileSync("games/last-light/environment-2p5d.js", "utf8");
const spriteSource = fs.readFileSync("games/last-light/sprite-atlas.js", "utf8");
const spriteManifest = JSON.parse(fs.readFileSync("games/last-light/assets/sprites.json", "utf8"));
const spriteSheets = Array.from({length:8}, (_,i) => fs.readFileSync(`games/last-light/assets/sprites-${i}.webp`));
const playerWalkSheet = fs.readFileSync("games/last-light/assets/walk-v3/player-sheet.webp");
const walkManifest = JSON.parse(fs.readFileSync("games/last-light/assets/walk-v2/manifest.json", "utf8"));
const zombieWalkTypes = ["walker","runner","suicide","crawler","acid","brute"];
const zombieWalkSheets = Object.fromEntries(zombieWalkTypes.map(type=>[type,fs.readFileSync(`games/last-light/assets/walk-v3/zombies/${type}.svg`, "utf8")]));
const buildingSource = fs.readFileSync("games/last-light/building-system.js", "utf8");
const groundTileAssets = ["asphalt","concrete","dirt","grass"].map(name => fs.readFileSync(`games/last-light/assets/tiles/ground-v3/${name}.webp`));
const isWebP = bytes => bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
assert(groundTileAssets.every(isWebP),"four high-detail ground textures are valid WebP assets");
new vm.Script(juiceSource, { filename: "juicefx.js" });
new vm.Script(emberSource, { filename: "ember-system.js" });
new vm.Script(characterSource, { filename: "character-2p5d.js" });
new vm.Script(environmentSource, { filename: "environment-2p5d.js" });
new vm.Script(spriteSource, { filename: "sprite-atlas.js" });
new vm.Script(buildingSource, { filename: "building-system.js" });
const buildingContext={window:{},Image:function(){this.complete=false;this.naturalWidth=0;}};
new vm.Script(buildingSource).runInNewContext(buildingContext);
const Buildings=buildingContext.window.LastLightBuildings;
const generatedBuildings=Buildings.generate({W:2400,H:1900,home:{x:1200,y:950},ruins:[],nodes:[],props:[],seed:90512});
assert.equal(generatedBuildings.length,8,"world generation places eight discoverable buildings");
for(const type of ["house","shop","warehouse","clinic"])assert.equal(generatedBuildings.filter(b=>b.type===type).length,2,"world contains two "+type+" buildings");
const testBuilding=generatedBuildings[0],insideState={p:{x:testBuilding.doorInside.x,y:testBuilding.doorInside.y},worldBuildings:generatedBuildings,zombies:[],insideBuildingId:null};
const entered=Buildings.enter(insideState,testBuilding.id);
assert.equal(entered.ok,true,"player can enter a building through its door");
assert(entered.spawn.length>0,"first entry spawns the building's configured indoor infected");
assert.equal(insideState.insideBuildingId,testBuilding.id,"interior scope is persisted in state");
const claimed=Buildings.takeLoot(insideState,testBuilding.id,0);
assert(claimed&&claimed.amount>0,"building-specific loot can be claimed once");
assert.equal(Buildings.takeLoot(insideState,testBuilding.id,0),null,"claimed interior loot cannot be duplicated");
assert.equal(Buildings.exit(insideState),true,"player can leave the building");
assert.equal(insideState.insideBuildingId,null,"exiting restores the outdoor world scope");

const clinic=generatedBuildings.find(b=>b.type==='clinic');
assert(clinic&&clinic.w===210&&clinic.h===158,"clinic interior is enlarged to a walkable 210×158 footprint");
const clinicState={p:{x:clinic.doorInside.x,y:clinic.doorInside.y},worldBuildings:[clinic],zombies:[],insideBuildingId:null};
const clinicEntry=Buildings.enter(clinicState,clinic.id);
assert.equal(clinicEntry.ok,true,"clinic entry succeeds with enlarged interior");
assert.equal(Buildings.blocks(clinicState,clinic.doorInside.x,clinic.doorInside.y,13,clinic.id),false,"clinic doorway spawn remains clear");
for(const infected of clinicEntry.spawn)assert.equal(Buildings.blocks(clinicState,infected.x,infected.y,12,clinic.id),false,"clinic infected spawn is not blocked by side furniture/obstacles");
assert(clinic.obstacles.every(o=>Math.abs(o.x-clinic.x)>clinic.w*.3),"clinic obstacles are moved to the side walls, leaving a central entry lane");

const emberContext = {};
new vm.Script(emberSource).runInNewContext(emberContext);
const Ember = emberContext.EmberSystem;
assert(Ember, "EmberSystem must be exported to the browser global");

let radialGradientCalls=0,patternCreateCalls=0,offscreenDrawCalls=0,lastDrawImageArgs=null;
const transformCalls=[];
const canvasContext = {
  globalAlpha:1,filter:"none",
  save() {}, restore() {}, clearRect() {}, fillRect() {}, beginPath() {}, rect() {}, clip() {},
  ellipse() {}, fill() {}, arc() {}, closePath() {}, moveTo() {}, lineTo() {}, stroke() {},
  drawImage(...args) { offscreenDrawCalls++; lastDrawImageArgs=args; }, translate() {}, scale() {},
  setTransform(...args) { transformCalls.push(args); },
  createPattern() { patternCreateCalls++; return {}; },
  strokeText() {}, fillText() {},
  createRadialGradient() { radialGradientCalls++; return { addColorStop() {} }; },
  createLinearGradient() { return { addColorStop() {} }; }
};
const juiceContext = {
  document: {
    createElement() {
      return { width: 0, height: 0, getContext() { return { ...canvasContext }; } };
    }
  },
  window: { innerWidth: 1280, innerHeight: 800 }
};
new vm.Script(juiceSource).runInNewContext(juiceContext);
const JuiceFX = juiceContext.window.JuiceFX;
assert(JuiceFX, "JuiceFX must be exported to the browser global");
const juice = new JuiceFX(2400, 1900);
juice.hitstop(35);
assert.equal(juice.update(0.02).isFrozen, true, "35ms hitstop freezes the first frame");
assert.equal(juice.update(0.02).isFrozen, false, "hitstop releases once its timer expires");
juice.spawnParticles(20, 30, 0, "#a33", 1, true);
juice.update(0.31);
assert.equal(juice.bloodCount, 1, "blood particles settle into the persistent decal canvas");
juice.spawnDamageNumber(10, 20, "-6");
assert.equal(juice.damageNumbers.length, 1);
juice.update(0.8);
assert.equal(juice.damageNumbers.length, 0, "damage numbers expire after 0.4 seconds");
juice.resizeViewport(640, 480, 2);
assert.equal(juice.nightCanvas.width, 1280, "night mask backing store scales with DPR");
assert.equal(juice.nightCanvas.height, 960, "night mask backing store scales with DPR");
assert(transformCalls.some(t=>t[0]===2&&t[3]===2),"night mask context receives the DPR transform");
const mainLightContext={...canvasContext};
juice.drawNightMask(mainLightContext,640,480,[{x:100,y:120,r:145},{x:300,y:220,r:190}],.85);
assert.equal(lastDrawImageArgs[0],juice.nightCanvas,"DPR-sized night mask is drawn back to the main canvas");
assert.deepEqual(lastDrawImageArgs.slice(1),[0,0,640,480],"night mask source pixels map to CSS viewport dimensions");
juice.drawCampfireLight(mainLightContext,200,220,1);
juice.drawLightBeam(mainLightContext,240,240,145,.24);
assert.equal(juice.lightBeamCanvas.width,580,"flashlight texture backing store follows DPR");
assert.equal(juice.lightBeamCanvas.height,580,"flashlight texture backing store follows DPR");
assert.equal(juice.lightBeamDpr,2,"flashlight texture cache is keyed by DPR");
juice.vignetteTimer=.25;
juice.drawVignette(mainLightContext,640,480);
juice.drawScreenVignette(mainLightContext,640,480);
const gradientsAfterWarmup=radialGradientCalls;
for(let frame=0;frame<12;frame++){
  juice.drawNightMask(mainLightContext,640,480,[{x:100+frame,y:120,r:145},{x:300,y:220,r:190}],.85);
  juice.drawCampfireLight(mainLightContext,200,220,frame/60);
  juice.drawLightBeam(mainLightContext,240,240,145,.24);
  juice.drawVignette(mainLightContext,640,480);
  juice.drawScreenVignette(mainLightContext,640,480);
}
assert.equal(radialGradientCalls,gradientsAfterWarmup,"radial gradients are cached and not recreated on subsequent frames");
let flashFilterSeen = "";
const flashCanvas = {
  filter:"none",
  save(){this.savedFilter=this.filter;},
  restore(){this.filter=this.savedFilter;}
};
juice.drawWithFlash(flashCanvas, c=>{flashFilterSeen=c.filter;}, 100);
assert.equal(flashFilterSeen,"brightness(0) invert(1)","JuiceFX flash filter stays active for the entire draw callback, including procedural fallback");
assert.equal(flashCanvas.filter,"none","JuiceFX restores the caller's canvas filter after flashing");

const ammoProbe = new Ember.AmmoSystem();
const sevenShotsFire = Array.from({ length: 7 }, () => ammoProbe.fire()).every(Boolean);
const eighthShotBlocked = !ammoProbe.fire();
const reloadStarted = ammoProbe.reload();
const reloadFinished = ammoProbe.update(1.2);
const cappedSpawn = Ember.pickSpawnType(5, { bomber: 2, crawler: 4, spitter: 2 }, () => 0);
const firstAvailableSpecial = Ember.pickSpawnType(5, { bomber: 0, crawler: 0, spitter: 0 }, () => 0);



// Execute the actual top-level effect-state declaration and resetTransient() in strict mode.
// This catches undeclared transient arrays that syntax-only parsing cannot detect.
const topLevelStateDeclaration = source.match(/^let [^\n]+;/m)?.[0];
const resetTransientFunction = source.match(/function resetTransient\(\)\{[^\n]*\}/)?.[0];
assert(topLevelStateDeclaration, "Top-level transient state declaration must exist");
assert(resetTransientFunction, "resetTransient() must exist");
assert.doesNotThrow(() => {
  const isolatedContext = {
    innerWidth: 1280,
    innerHeight: 800,
    W: 2400,
    H: 1900,
    juice: { reset() {} },
    document: { createElement: () => ({ getContext: () => ({ clearRect() {} }) }) },
    $: () => ({ style: {}, classList: { remove() {} }, textContent: "" })
  };
  const isolatedSource = "'use strict';\n" + topLevelStateDeclaration + "\n" +
    resetTransientFunction + "\nresetTransient();\nif (!Array.isArray(acidShots)) throw new Error('acidShots was not reset');";
  new vm.Script(isolatedSource).runInNewContext(isolatedContext, { timeout: 1000 });
}, "resetTransient() must run without ReferenceError in strict mode");

const checks = [
  ["save key remains compatible", source.includes("SAVE='last-light-survival-v1'")],
["save schema remains version 1 with death-cause migration", source.includes("return {version:1,deathCause:null,tutorialStep:0") && source.includes("if(typeof state.deathCause!=='string')state.deathCause=null")],
  ["old saves migrate missing tutorial state", source.includes("if(!Number.isInteger(state.tutorialStep))state.tutorialStep=0")],
  ["60-second first-day safe period", source.includes("s.elapsed>=60")],
  ["day 2-5 active caps remain 6/7/8/9", source.includes("cap:Math.min(9,4+day())") && [2,3,4,5].every((d,i)=>Math.min(9,4+d)===[6,7,8,9][i])],
  ["first-day contact damage is explicitly 13", Ember.DIFFICULTY[1].dmgDay === 13 && Ember.DIFFICULTY[1].dmgNight === 13],
  ["first-night contact damage is 7 while daytime and later nights remain 13", source.includes("let hit=firstNightDamageActive()?7:13;") && source.includes("function firstNightDamageActive(s=state)") && Ember.DIFFICULTY[1].dmgDay===13 && Ember.DIFFICULTY[1].dmgNight===13 && Ember.DIFFICULTY[5].dmgDay===13 && Ember.DIFFICULTY[5].dmgNight===13],
  ["legacy 16-point tutorial override and crawler night bonus are removed", !source.includes("z.tutorial&&!z.tutorialHit?16") && Ember.SPECIAL_TYPES.crawler.nightBonusDmg===0 && source.includes("hurtTimer>0)return 0")],
  ["player hurt invulnerability exists and all damage routes through one iframe guard", source.includes("iframe=Ember.CONSTANTS.PLAYER_IFRAME") && source.includes("hurtTimer>0)return 0") && Ember.CONSTANTS.PLAYER_IFRAME === 1.05],
  ["camp repels enemies within revised safety radius", source.includes("CAMPFIRE_REPEL_RADIUS+(s.campLevel>=2?20:0)") && Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS === 150 && source.includes("let cx=home.x+27,cy=home.y+8")],
["camp regeneration uses 130px radius and exactly 2 HP per 5 seconds", source.includes("CAMPFIRE_HEAL_RADIUS") && Ember.CONSTANTS.CAMPFIRE_HEAL_RADIUS === 130 && Ember.CONSTANTS.CAMPFIRE_HEAL_RATE === .4 && Ember.CONSTANTS.CAMPFIRE_HEAL_AMOUNT===2 && Ember.CONSTANTS.CAMPFIRE_HEAL_INTERVAL===5],
  ["empty gun attack does not consume ammo", source.includes("hasGun&&!target")],
  ["ESC toggles pause and resume", source.includes("sessionStarted&&paused&&!dead")],
  ["full needs block consumable use", source.includes("p.hp>=99&&p.food>=99")],
  ["hold-to-sprint uses a pressed state and drains stamina", source.includes("sprintHeld&&p.en>8") && source.includes("sprintHeld=true") && source.includes("sprintHeld=false")],
  ["food drain is slowed to 0.10 per second so one full meter lasts beyond the first daylight", source.includes("Ember.CONSTANTS.HUNGER_RATE") && Ember.CONSTANTS.HUNGER_RATE === 0.10 && 100-Ember.CONSTANTS.HUNGER_RATE*270>70],
["handgun copy reflects the locked 4 scrap + 3 wood recipe", source.includes("固定配方：废铁 4、木材 3 · 伤害 48")],
["handgun recipe is fixed at scrap 4 + wood 3 and damage 48", source.includes("cost:{scrap:4,wood:3}") && source.includes("固定配方：废铁 4、木材 3 · 伤害 48")],
  ["stone axe recipe is 4 wood + 2 stone", source.includes("cost:{wood:4,stone:2}") && source.includes("石斧")],
  ["campfire recipe is 5 wood + 3 stone", source.includes("cost:{wood:5,stone:3}") && source.includes("范围内脱战每 5 秒恢复 2 生命")],
  ["wood fence recipe is 4 wood with 120 durability", source.includes("woodFence:{name:'木围栏',cost:{wood:4},hp:120}")],
  ["defense tower recipe is 12 wood + 6 scrap", source.includes("tower:{name:'防御塔',cost:{wood:12,scrap:6},hp:0}")],
  ["all five locked recipe values are displayed from the same recipe data", source.includes("Object.entries(r.cost).map") && source.includes("Object.entries(cfg.cost).map")],
  ["barricade recipe and durability are fixed at 90", source.includes("cost:{wood:5,stone:2}") && source.includes("固定配方：木材 5、石料 2 · 耐久 90") && source.includes("BARRICADE_HP") && Ember.CONSTANTS.BARRICADE_HP === 90],
  ["mobile sprint hold control and heal priority are visible", html.includes('id="sprint"') && source.includes("pointerdown',e=>{if(paused||dead)return;e.preventDefault();sprintHeld=true") && source.includes("['pointerup','pointercancel','lostpointercapture']") && html.includes("H 补给：生命低于 85 优先急救包，否则使用食物")],
  ["depleted resource states rendered", source.includes("n.stock<=0")],
  ["enemy approach warning names special infected", source.includes("names[enemyTarget.type]") && source.includes(" 接近")],
  ["tutorial steps present", source.includes("教学 1/9") && source.includes("教学 4/9") && source.includes("教学 9/9")],
["camp objective navigates toward missing wood or stone and reports exact deficits", source.includes("nearestResource('tree')") && source.includes("nearestResource('rock')") && source.includes("let missingWood=Math.max(0,4-(s.inv.wood||0))") && source.includes("营火材料：木材缺 '+missingWood+' 份")],
  ["day two active infected cap is six", source.includes("cap:Math.min(9,4+day())") && Math.min(9,4+2) === 6],
  ["daytime roamers use the 40-second timer and special-aware spawn path", source.includes("state.spawn<(ow?ow.CONFIG.spawnEvery:40)") && source.includes("updateDayRoamers(dt)")],
["food and camp recovery use exact delayed interval timers", source.includes("function updateRecovery(dt)") && source.includes("FOOD_REGEN_DELAY") && source.includes("FOOD_REGEN_INTERVAL") && source.includes("CAMPFIRE_HEAL_INTERVAL") && source.includes("营火恢复 +2")],
  ["healing blocks displayed full state", source.includes("p.hp>=99&&p.food>=99") && source.includes("function heal()")],
["food restores 5 HP, 28 food and 20 stamina", source.includes("p.hp=Math.min(100,p.hp+5)") && source.includes("p.food=Math.min(100,p.food+28)") && source.includes("p.en=Math.min(100,p.en+20)") && source.includes("食物：生命 +5、饱食 +28、体力 +20")],
  ["death report displays a concrete cause and all known damage sources are attributed", source.includes("死因：<b>'+cause+'</b>") && source.includes("state.deathCause='饿死'") && source.includes("applyPlayerDamage(hit,'被感染者击杀')") && source.includes("applyPlayerDamage(bomber.explodeDamage,'自爆')") && source.includes("applyPlayerDamage(shot.damage,'酸液'")],
  ["depleted trees use the dead-tree sprite with procedural fallback", source.includes("n.stock<=0") && environmentSource.includes("env-tree-dead")],
  ["living and depleted trees use distinct sprite variants", environmentSource.includes("env-tree-green") && environmentSource.includes("env-tree-dead")],
  ["berry bushes use the supplied environment sprite", environmentSource.includes("env-bush")],
  ["safe prep warning replaces enemy warning", source.includes("安全准备期")],
  ["tutorial enemy spawns nearby with speed fallback", source.includes("Math.cos(a)*82") && source.includes("zombieSpeed(z.type)*2.4") && source.includes("s.elapsed-(z.born||s.elapsed)>12")],
  ["hit flash and individual damage labels are visible", source.includes("target.flash=.18") && source.includes("单次 -")],
  ["normal floaters persist for 1.8 seconds and damage popups use JuiceFX", source.includes("life:1.8,maxLife:1.8") && juiceSource.includes("life: 0.75") && source.includes("juice.spawnDamageNumber")],
  ["camp ring matches revised 150px base radius plus level-two bonus", source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS+(state.campLevel>=2?20:0)")],
  ["barricade recipe disclosure matches 90 durability", source.includes("基础路障耐久 90")],

  ["construction cards are disabled when materials are missing and show exact deficits", source.includes("function buildMenu()") && source.includes("missing.length?'disabled':'')") && source.includes("缺少：'+missing.map")],
  ["field crafting sheet has a visible close button wired to resume", source.includes('id="craftClose"') && source.includes("$('craftClose').onclick=resume")],
  ["modal scrollbar uses a thin dark custom theme", html.includes("scrollbar-width:thin") && html.includes(".sheet::-webkit-scrollbar-thumb")],
  ["new-save button is visually secondary and clearly labeled", source.includes('<button id="newGame">重新开始（新存档）</button>') && !source.includes('<button class="primary" id="newGame">')],
  ["opening instructions include R reload and B construction", source.includes("R 换弹") && source.includes("B 建造")],


  ["day health curve is 48, 48, 58, 64, 70", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).hp === [48,48,58,64,70][i])],
  ["speed multiplier curve is 100, 102, 105, 108, 110 percent", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).speedMul === [1,1.02,1.05,1.08,1.10][i])],
  ["food kill drop probability is raised to twenty-five percent", emberSource.includes("r() < 0.25") && Ember.CONSTANTS.FOOD_DROP_CHANCE === 0.25],
  ["enemy and crate ammo drops are fixed at one round", Ember.rollDrops("normal",()=>0.99)[0].amount === 1 && Ember.rollDrops("bomber",()=>0)[0].amount === 1 && source.includes("let a=1+Math.floor(rand(0,3)),b=1;")],
  ["base magazine starts at seven and legacy eight-round saves migrate", source.includes("magazine:7,magCapacity:7") && source.includes("state.magCapacity===8") && Ember.CONSTANTS.MAG_SIZE === 7],
  ["reload duration is 1.2 seconds and consumes reserve through AmmoSystem", source.includes("Ember.CONSTANTS.RELOAD_TIME") && source.includes("state.magazine+=take;state.inv.ammo-=take")],
  ["ammo HUD shows magazine and reserve", html.includes('id="ammoHud"') && source.includes("弹匣 '+s.magazine")],
  ["reload can be triggered by keyboard and touch button", source.includes("if(k==='r')reload()") && html.includes('id="reloadBtn"')],
  ["camp level two upgrade cost and radius benefit", source.includes("lv===1?{wood:20,stone:10}") && source.includes("state.campLevel>=2?20:0")],
  ["camp level three upgrade cost remains and copy matches the locked flat campfire heal", source.includes("lv===2?{wood:40,stone:25,scrap:15}") && source.includes("营火脱战每 5 秒恢复 2 生命，并解锁 12 发扩容弹匣") && !source.includes("s.campLevel>=3?.8:0")],
  ["spike barricade and extended magazine blueprints unlock by camp level", source.includes("state.campLevel>=2&&state.walls.length<35") && source.includes("state.campLevel>=3&&state.magCapacity<12")],
  ["daily radio task can be accepted, abandoned and completed", source.includes("function interactRadio()") && source.includes("status==='abandoned'") && source.includes("function completeDailyTask()")],
  ["daily task rewards include scrap, ammo and medkit", source.includes("gain('scrap',scrap)") && source.includes("gain('ammo',3+Math.floor") && source.includes("gain('med',1)")],
  ["daily medical task has a directional ruin target", source.includes("type:'medical',x:site.x,y:site.y") && source.includes("arrowTo(q)")],
  ["suicide infected uses configured player and barricade blast damage", source.includes("自爆者预警") && source.includes("bomber.explodeDamage") && source.includes("bomber.explodeDamageBarricade") && Ember.SPECIAL_TYPES.bomber.explodeDamageBarricade === 60],
  ["crawler infected bypasses fences and towers do not block movement", source.includes("z.type==='crawler'?null:[...s.walls,...(s.buildings||[]).filter(b=>b.type!=='tower')]") && source.includes("b.type!=='tower'")],
  ["acid infected launches damaging projectiles", source.includes("喷酸者锁定") && source.includes("acidShots.push") && source.includes("酸液 -")],
  ["special infected have visual labels", source.includes("suicide:'自爆者',crawler:'爬行者',acid:'喷酸者'")],
  ["combat critical and kill trauma tiers are present", source.includes("addTrauma(critical?.8:.3,critical?12:4)") && source.includes("addTrauma(.8,12)")],
  ["expanded nine-step tutorial and ESC/C/H controls remain", source.includes("教学 1/9") && source.includes("教学 4/9") && source.includes("k==='escape'") && source.includes("k==='c')craft()") && source.includes("k==='h')heal()")],
  ["save key and schema remain unchanged with migration defaults", source.includes("SAVE='last-light-survival-v1'") && source.includes("if(!Number.isFinite(state.magazine))") && source.includes("if(!Number.isInteger(state.campLevel))")],
  ["attack button switches to reload when magazine is empty", source.includes("s.weapon===2?(s.magazine>0?' 射击':' 换弹')")],
  ["camp collision and healing use the exact visible ring center", source.includes("home.x+27,y:home.y+8") && source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS")],
  ["magazine HUD has visible positioned overlay styling", html.includes("#ammoHud{position:absolute") && html.includes("id=\"ammoHud\"")],
  ["35ms hitstop freezes simulation while drawing continues", source.includes("triggerHitstop(35)") && source.includes("juice.update(dt)") && source.includes("if(hitstop>0)return;") && source.includes("updateDayRoamers(dt)") && source.includes("if(hitstop>0){s.zombies=s.zombies.filter(z=>!z.dead);return}")],
  ["trauma shake uses squared trauma with 14px maximum offset", source.includes("function addTrauma(amount,maxOffset){juice.addTrauma(amount)}") && juiceSource.includes("this.trauma * this.trauma") && juiceSource.includes("this.maxOffset = 14")],
  ["250px/s knockback decays by 0.85 each frame", source.includes("speed=250") && source.includes("v.x*=.85;v.y*=.85")],
  ["impact particles emit at 100-300px/s for 0.3s", source.includes("juice.spawnParticles") && juiceSource.includes("100 + Math.random() * 200") && juiceSource.includes("life: 0.3")],
  ["offscreen blood buffer keeps at most 100 ground marks", juiceSource.includes("maxBloodDecals = 100") && juiceSource.includes("_drawBloodDecal") && source.includes("juice.drawBlood(ctx)")],
  ["white hit flash has one JuiceFX boundary around the complete sprite and fallback draw", source.includes("juice.drawWithFlash(ctx,()=>LastLightCharacter.draw") && juiceSource.includes("brightness(0) invert(1)") && juiceSource.includes("finally") && !characterSource.includes("oldFilter")],
  ["player red damage vignette fades from hurtTimer instead of being cleared every frame", source.includes("$('damage').style.opacity=String(Math.min(.3,hurtTimer*.28))") && !source.includes("$('damage').style.opacity='0'")],
  ["acid spitter has a visible charge outline before projectile release", source.includes("function drawSpitCharge(c,o)") && source.includes("drawSpitCharge(ctx,o)") && source.includes("c.ellipse(o.x,o.y-28")],
  ["damage numbers pop at 1.35x and rise 34px over 0.75s", juiceSource.includes("life: 0.75") && juiceSource.includes("d.y -= (34 / d.maxLife)") && juiceSource.includes("1.35 - 0.35 * progress")],
  ["player damage vignette is 0.35 red and fades in 0.25 seconds", source.includes("juice.triggerDamageVignette()") && juiceSource.includes("vignetteMaxDuration = 0.25") && juiceSource.includes("* .35") && juiceSource.includes("getViewportGradient('vignette'")],
  ["camp fire breathes with the specified 180px radial gradient", source.includes("juice.drawCampfireLight(ctx,cx,cy,state.elapsed)") && juiceSource.includes("180 + Math.sin(t * 8) * 8") && juiceSource.includes("#ffaa33")],
  ["night mask cuts camp and headlamp holes then restores source-over", source.includes("juice.drawNightMask(ctx,vw,vh,holes,dark)") && juiceSource.includes("destination-out") && juiceSource.includes("source-over")],
  ["2.5D actor renderer anchors an independent foot shadow and keeps squash response", characterSource.includes("ctx.ellipse(o.x,o.y+1,15*scale,6*scale") && characterSource.indexOf("ctx.ellipse(o.x,o.y+1") < characterSource.indexOf("ctx.translate(") && characterSource.includes("1+.12*squash") && source.includes("squash:Math.max(anim.squash||0,clamp(hitSquashValues.get(o)||0,0,1))")],
  ["grass dirt and stone use cached low-noise patterns", source.includes("materialPatterns={grass:makePattern") && source.includes("dirt:makePattern") && source.includes("stone:makePattern")],
  ["footstep particles vary by grass dirt and stone surface", source.includes("function stepParticle(p)") && source.includes("road?'#aab5b0':dirt?'#a58b69':'#9aa77c'")],
  ["player headlamp has a blue beam and blue night pool", characterSource.includes("rgba(74,145,255,.28)") && characterSource.includes("getHeadlampCanvas") && juiceSource.includes("rgba(120,185,255,.24)") && source.includes("juice.drawLightBeam(ctx,fx,fy,145,.24)")],
  ["suicide crawler and acid silhouettes are distinct in the new renderer", characterSource.includes("type==='suicide'") && characterSource.includes("type==='crawler'") && characterSource.includes("type==='acid'")],
  ["acid infected emits animated toxic gas particles", source.includes("z.type==='acid'&&Math.random()<dt*5") && source.includes("color:'#a8df73'")],
  ["explosions trigger their own impact sound", source.includes("sound(75,.22,'sawtooth')")],
  ["environment objects use the supplied tree, rock, bush, crate and ruin sprites", ["env-tree-green","env-rock","env-bush","env-crate","env-ruin-wall"].every(name=>environmentSource.includes(name))],
  ["2.5D walk animation alternates compact rear feet and forward arms", characterSource.includes("anim.bob||0") && characterSource.includes("el(-8,-5-bob,4,2.7") && characterSource.includes("ln(-1,-7,7,-10-bob")],
  ["hit squash uses a damped spring and bounded 1.12 by 0.88 scale", source.includes("w=55,zeta=.9") && characterSource.includes("1+.12*squash") && characterSource.includes("1-.12*squash")],
  ["2.5D weapon sprite receives recoil from the existing combat state", characterSource.includes("24-(anim.recoil||0)") && source.includes("recoil:player?(anim.recoil||-gunRecoil):0")],
  ["gather tool swings at 10Hz through the 2.5D renderer", characterSource.includes("Math.sin((.3-anim.gather)*Math.PI*20)*.61") && source.includes("gather:gatherAnim")],
  ["death animation uses one actor deathElapsed clock for fall, corpse fade and removal", source.includes("deathProgress:anim.deathProgress||0") && source.includes("deathAlpha:anim.deathAlpha??1") && source.includes("corpses=corpses.filter(c=>c.actor&&(c.actor.anim?.deathAlpha??1)>0)") && !source.includes("c.life-=dt") && characterSource.includes("death*Math.PI/2")],
  ["new visual effects stay outside the version-1 saved state", source.includes("hitSquashValues=new WeakMap()") && source.includes("playerFlashTimer=0") && !source.includes("p.flash") && !source.includes("p.hitSquash") && !source.includes("o.hitSquash")],
  ["sprite loader and gameplay modules load before the inline game", html.includes('<script src="./juicefx.js"></script>') && html.includes('<script src="./sprite-atlas.js"></script>') && html.includes('<script src="./ember-system.js"></script>')],
  ["Ember day five retains its health and speed curve while contact damage stays at thirteen", Ember.getDayConfig(5).maxOnScreen === 7 && Ember.getDayConfig(5).hp === 70 && Ember.getDayConfig(5).dmgDay === 13 && Ember.getDayConfig(5).dmgNight === 13 && Ember.getDayConfig(5).speedMul === 1.10 && JSON.stringify(Ember.getDayConfig(5).specialCaps) === JSON.stringify({bomber:2,crawler:4,spitter:2})],
  ["day six extrapolates beyond the fixed table", Ember.getDayConfig(6).maxOnScreen === 8 && Ember.getDayConfig(6).hp === 76],
  ["spitter uses 200px range, 6 damage, 2.8s interval and 0.4s acid resistance", Ember.SPECIAL_TYPES.spitter.range === 200 && Ember.SPECIAL_TYPES.spitter.acidDamage === 6 && Ember.SPECIAL_TYPES.spitter.fireInterval === 2.8 && Ember.SPECIAL_TYPES.spitter.acidResistTime === 0.4 && source.includes("acidResistTimer=Ember.SPECIAL_TYPES.spitter.acidResistTime")],
  ["crawler vault slows to 110 percent for half a second", Ember.SPECIAL_TYPES.crawler.vaultSpeedMul === 1.10 && Ember.SPECIAL_TYPES.crawler.vaultDuration === 0.5 && source.includes("z.vaultTimer=Ember.SPECIAL_TYPES.crawler.vaultDuration")],
  ["AmmoSystem default magazine is seven rounds", new Ember.AmmoSystem().magSize === 7],
  ["AmmoSystem fires exactly seven rounds and completes a 1.2s reload", sevenShotsFire && eighthShotBlocked && reloadStarted && reloadFinished && ammoProbe.ammo === 7],
  ["Ember special spawn selector respects per-type caps", cappedSpawn === "normal" && firstAvailableSpecial === "bomber"],
  ["damage labels render in screen space after camera and lighting transforms", juiceSource.includes("drawDamageNumbers(ctx, offsetX = 0, offsetY = 0)") && juiceSource.includes("ctx.translate(d.x - offsetX, d.y - offsetY)") && source.includes("juice.drawDamageNumbers(ctx,camera.x-juice.shakeX,camera.y-juice.shakeY)")],
  ["melee and firearm hits both spawn visible damage labels", source.includes("floating(target.x,target.y-24") && source.includes("if(!gun)consumeDurability(1)") && source.includes("juice.spawnDamageNumber")],
  ["enemy resource loot spawns on the ground before inventory credit", source.includes("function spawnGroundDrop(resource,amount,x,y)") && source.includes("spawnGroundDrop('scrap'") && source.includes("spawnGroundDrop(drop.type,amount") && source.includes("if(d.resource){gain(d.resource,d.amount")],
  ["ground drops have a visible pickup delay and finite lifetime", source.includes("pickupDelay:.45") && source.includes("d.pickupDelay=Math.max(0,(d.pickupDelay||0)-dt)") && source.includes("d.life-=dt")],
  ["rare drops retain rarity metadata and render light pillars", source.includes("type:'rare'") && source.includes("const rare=!!d.key") && source.includes("createLinearGradient(d.x,d.y-62,d.x,d.y)")],
  ["safe prep is a persisted one-shot state and pauses without resetting", source.includes("safePrepDone:false") && source.includes("function safePrepActive(s=state)") && source.includes("安全准备期已暂停") && source.includes("if(s.elapsed>=60)s.safePrepDone=true") && !source.includes("function updateSafePrepWarning()")],
  ["camera follows player beyond all four map edges", source.includes("camera.x=s.p.x-vw/2;camera.y=s.p.y-vh/2") && source.includes("camera.x=state.p.x-vw/2;camera.y=state.p.y-vh/2") && !source.includes("camera.x=clamp(s.p.x-vw/2")],
  ["camp safe zone repels enemies before special attacks and blocks acid projectiles", source.indexOf("let cx=home.x+27,cy=home.y+8,radius=") < source.indexOf("if(z.type==='acid'&&Math.random()<dt*5") && source.includes("protectPlayer=playerProtected&&d<attackRange") && source.includes("if(!campProtected&&acidResistTimer<=0&&hurtTimer<=0)")],
  ["weapon durability bases are 60, 80, 120 and 100", source.includes("DURABILITY_BASE={铁棍:60,石斧:80,手枪:120,霰弹枪:100}")],
  ["weapon durability consumes one point on hit, shot and gathering", source.includes("consumeDurability(1);let txt;") && source.includes("state.magazine=ammoSystem.ammo;gunRecoil=4;consumeDurability(1)") && source.includes("if(!gun)consumeDurability(1)")],
  ["weapon break removes the item and falls back safely", source.includes("state.weapons.splice(index,1)") && source.includes("state.activeWeapon=-1;state.weapon=0")],
  ["repair kit restores half maximum durability", source.includes("state.inv.repairKit--;const restore=Math.ceil(w.maxDurability*.5)")],
  ["same-level merge adds durability and caps to merged maximum", source.includes("let durabilitySum=w.durability+duplicate.durability") && source.includes("w.durability=Math.min(w.maxDurability,durabilitySum)")],
  ["old saves migrate buildings, repair kits and weapon durability", source.includes("if(!Array.isArray(state.buildings))state.buildings=[]") && source.includes("if(!Number.isFinite(state.inv.repairKit))state.inv.repairKit=0") && source.includes("for(let w of state.weapons)normalizeWeapon(w)")],
  ["durability HUD warns in red below twenty percent", source.includes("durability/equipped.maxDurability<=.2") && html.includes('id="durabilityHud"')],
  ["three independent weapon part slots are rendered", source.includes("Array.from({length:3}") && source.includes("class=\"part-slot\"")],
  ["base building placement snaps to a 40px grid", source.includes("Math.round((worldX)/40)*40") || source.includes("Math.round((e.clientX-r.left+camera.x)/40)*40")],
["wood fence is 4 wood / 120 HP and stone fence remains 300 HP", source.includes("woodFence:{name:'木围栏',cost:{wood:4},hp:120}") && source.includes("stoneFence:{name:'石围栏',cost:{stone:10},hp:300}")],
  ["defense tower deals twelve damage per second through an inclusive 160px radius", source.includes("let target=null,best=160") && source.includes("target.hp-=12*dt") && source.includes("if(d<=best)")],
  ["building mode supports continuous placement and Esc exit", source.includes("buildMode=true") && source.includes("placeBuildingAt(buildCursor.x,buildCursor.y)") && source.includes("if(buildMode){buildMode=false;paused=false")],
  ["new buildings participate in enemy targeting and bomber damage", source.includes("[...s.walls,...(s.buildings||[]).filter(b=>b.type!=='tower')]") && source.includes("bomber.explodeDamageBarricade")],
  ["player is included in foot-y actor sorting and nearby foreground objects fade", source.includes("actors.push({footY:p.y") && source.includes("actors.sort((a,b)=>a.footY-b.footY)") && source.includes("const overlapsPlayer=n.y>p.y&&dist(n,p)<66") && source.includes("ctx.globalAlpha*=.55")],
  ["sprite atlas manifest maps all 64 supplied sprites across eight 4x2 sheets", Object.keys(spriteManifest.sprites).length===64 && spriteManifest.cell===40 && spriteManifest.columns===4 && spriteManifest.rows===2 && spriteManifest.sheetCount===8 && Object.values(spriteManifest.sprites).every(s=>s.sheet>=0&&s.sheet<8)],
  ["sprite atlas preloads eight sheets asynchronously and exposes procedural fallback", spriteSource.includes("Array.from({length:8}") && spriteSource.includes("img.onerror") && spriteSource.includes("g.LastLightSprites") && characterSource.includes("if(!drawn&&g.LastLightSprites)") && characterSource.includes("procedural-fallback") && characterSource.includes("getLastDrawPath")],
  ["ground textures use grass, dirt, concrete and asphalt tiles", ["tile-grass","tile-dirt","tile-concrete","tile-asphalt"].every(name=>environmentSource.includes(name))],
  ["inventory and crafting panels render sprite icons", source.includes("function itemIcon(name,size=22)") && source.includes("renderItemIcons($('resources'))") && source.includes("item-part-barrel")],
  ["barrels, car wrecks and workbench use their supplied sprites", ["env-barrel","env-car-wreck","env-workbench"].every(name=>environmentSource.includes(name)) && source.includes("LastLightEnvironment.prop(ctx,prop)")],
  ["map props are saved and migrated for legacy saves", source.includes("nodes,ruins,props,worldBuildings:") && source.includes("insideBuildingId:null,zombies:[]") && source.includes("if(!Array.isArray(state.props))state.props=[]")],
  ["depleted rocks shrink and darken, bushes lose visible berries, crates fade", environmentSource.includes("let scale=n<=0?.55") && environmentSource.includes("if(n<=0){this.ellipse") && environmentSource.includes("this.spriteSquare(c,'env-crate',x,y,48,n>0?1:.38)")],
  ["repair kits can be crafted and restore half maximum weapon durability", source.includes("name:'修理工具 ×1'") && source.includes("state.inv.repairKit=(state.inv.repairKit||0)+1") && source.includes("const restore=Math.ceil(w.maxDurability*.5)")],
  ["all eight sprite atlases are present as valid WebP binaries", spriteSheets.length===8 && spriteSheets.every(bytes=>isWebP(bytes)&&bytes.length>1000)],
  ["six zombie classes have original 4x4 directional walk sprite sheets", zombieWalkTypes.length===6 && zombieWalkTypes.every(type=>zombieWalkSheets[type].includes('width="256" height="256"') && (zombieWalkSheets[type].match(/<g transform=/g)||[]).length===32)],
  ["walk-frame loader uses four-phase zombie sheets before legacy fallback", fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("zombieTypes=['walker','runner','suicide','crawler','acid','brute']") && fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("phase*64,row*64,64,64") && fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("zombieSheetStatus")],
  ["all six infected classes have a four-phase loader route", fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("if(zombieTypes.includes(type))return 4") && ["walker","runner","suicide","crawler","acid","brute"].every(type=>fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("'"+type+"'"))],
  ["first-day daylight lasts 4.5 real minutes and first night remains six minutes across midnight", source.includes("11*60/270") && source.includes("11*60/360") && source.includes("day()===1||firstNightActive()") && source.includes("wasNight&&!night()")],
  ["first night is two waves with three total infected and a two-enemy active cap", source.includes("if(day()===1||firstNightActive())return{waves:2,cap:2,total:3}") && source.includes("firstNightStarted=true;state.firstNightComplete=false;state.firstNightWarning=false;state.hordeEventActive=true") && source.includes("waveDay=firstNightActive()?1:day()") && source.includes("makeWaveQueue(count,w,cfg,firstNightActive()?1:day(),activeZombies())") && source.includes("elite:dayNumber>1&&w.wave===cfg.waves&&i===count-1")],
  ["legacy day-one saves still trigger the first night when they reach 19:00", source.includes("state.firstNightStarted=day()>1")],
["first-night melee damage is 7; daytime and later nights are 13 with iframe de-duplication", source.includes("let hit=firstNightDamageActive()?7:13;") && source.includes("function firstNightDamageActive(s=state)") && source.includes("applyPlayerDamage(hit,'被感染者击杀')") && source.includes("hurtTimer>0)return 0") && Ember.DIFFICULTY[1].dmgDay===13 && Ember.DIFFICULTY[1].dmgNight===13 && Ember.DIFFICULTY[5].dmgDay===13 && Ember.DIFFICULTY[5].dmgNight===13 && Ember.SPECIAL_TYPES.crawler.nightBonusDmg===0],
  ["visible gunfire sound-wave ring is drawn from AI noise events", source.includes("LastLightOpenWorld?.getNoises") && source.includes("n.kind==='gun'") && source.includes("ctx.arc(n.x,n.y,n.radius*progress")],
  ["building generator provides two of each of four types with interior loot", buildingSource.includes("const types=['house','shop','warehouse','clinic','house','shop','warehouse','clinic']") && buildingSource.includes("function drawInterior") && buildingSource.includes("function takeLoot")],
  ["building enter and exit keep indoor infected scoped to their building", buildingSource.includes("function enter(state,id)") && buildingSource.includes("function exit(state)") && buildingSource.includes("z.dormant=z.buildingId!==b.id")],
  ["roof fades while player is inside a building", buildingSource.includes("ctx.globalAlpha*=inside ? 0.16 : 1") && source.includes("drawExterior(ctx,activeInterior,true)")],
  ["backpack is reachable from HUD and keyboard", html.includes('id="bagBtn"') && source.includes("if(k==='i')inventoryMenu()") && source.includes("function inventoryMenu()")],
  ["five core recipes are shown with advanced blueprints folded", source.includes("五项基础配方") && source.includes("recipes.slice(0,5)") && source.includes("<details><summary>营地与高级蓝图")],
  ["bottom controls include collapsible help and opaque resource tiles", html.includes('id="keyhelpToggle"') && html.includes('id="keyhelpText" hidden') && html.includes("#resources .res{background:#0b1412f5")],
  ["minimap is scaled up for legibility", html.includes("width:112px;height:84px")],
  ["death report includes survival, kills, exploration and score", source.includes("SIGNAL LOST / FINAL REPORT") && source.includes("结算积分") && source.includes("探索建筑")],
  ["overhead infected health bars sit above the head silhouette", source.includes("o.y-47,44,7") && source.includes("o.y-46,42*Math.max")],
  ["AI load failures are visibly reported both by script error and missing module guard", html.includes('id="aiFallbackWarning" role="alert"') && html.includes("open-world-ai.js failed to load") && source.includes("AI 感知模块未初始化")],
  ["JuiceFX updates DPR-scaled viewport canvas independently from world blood canvas", juice.nightCanvas.width === 1280 && juice.nightCanvas.height === 960 && juice.bloodCanvas.width === 2400 && juice.bloodCanvas.height === 1900],
  ["open-world AI load failure is explicitly logged while fallback remains available", html.includes("open-world-ai.js failed to load") && source.includes("open-world-ai.js unavailable; fallback chase AI is active")],
  ["acid windup reads the exported ANIM object explicitly", source.includes("window.ANIM?.acid?.spitWindup??.18") && !source.includes("ANIM.acid.spitWindup")],
  ["save serializer excludes transient actor animation objects", source.includes("JSON.stringify(state,(key,value)=>key==='anim'?undefined:value")],
  ["begin migrates every inventory HUD key to a finite number", source.includes("for(const key of Object.keys(labels))if(!Number.isFinite(state.inv[key]))state.inv[key]=0")],
  ["reload restore synchronizes reloading flag, remaining time and progress", source.includes("ammoSystem.reloading=true") && source.includes("state.reloadTimer=ammoSystem.reloadTimer") && source.includes("ammoSystem.reloading=false")],
  ["begin retains only the legacy-aware weapons migration branch", (source.match(/if\(!Array\.isArray\(state\.weapons\)\)/g)||[]).length===1],
  ["crafting synchronizes active weapon after both weapon recipes", source.includes("state.activeWeapon=state.weapons.length-1;syncActiveWeapon()") && source.includes("name:'石斧'") && source.includes("name:'手枪'")],
  ["poison is applied only to surviving melee targets", source.includes("if(ws.poison&&state.weapon!==2&&target.hp>0)target.poisonTimer=3") && !source.includes("source==='player'&&ws.poison")],
  ["lethal poison uses killEnemy and skips later acid or bomber actions", source.includes("if(z.hp<=0){killEnemy(z,'poison');continue}")],
  ["spike barricade damage kills infected at zero health", source.includes("if(z.hp<=0)killEnemy(z,'spike')")],
  ["barricade destruction routes through one feedback helper", source.includes("function damageBarricade(") && source.includes("'路障被摧毁'") && source.includes("damageBarricade(w,bomber.explodeDamageBarricade") && source.includes("damageBarricade(wall,z.type==='brute'?24:12")],
  ["ground CanvasPatterns are cached per context and material", environmentSource.includes("groundPatternCache=new WeakMap()") && environmentSource.includes("groundStats.patternBuilds++")]
];

assert(source.includes('id="confirmNewGame"') && !source.includes("confirm('开始新游戏"),
  "new-game overwrite must use a visible in-app confirmation instead of a native confirm dialog");
const floatingFunction = source.match(/function floating\([^\n]*\}/)?.[0];
const attackFunction = source.match(/function attack\(\)[^\n]*\}/)?.[0];
assert(floatingFunction && attackFunction, "combat functions must be extractable for runtime tests");
function runCombatProbe(weapon) {
  const damageNumbers = [];
  const deterministicMath = Object.create(Math);
  deterministicMath.random = () => 0.99;
  const context = {
    state: {
      p: { x: 0, y: 0, en: 100, angle: 0 },
      inv: { ammo: 10 }, weapon, magazine: 7, magCapacity: 7, reloadTimer: 0,
      zombies: [{ x: 24, y: 0, hp: 100, max: 100 }]
    },
    paused: false, dead: false, attackCd: 0, ammoSystem: null,
    floaters: [], particles: [],
    juice: { spawnDamageNumber(x, y, val) { damageNumbers.push({ x, y, val }); } },
    weaponStats: () => ({ damage: 25, crit: 0, rate: 1 }),
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    blocked: () => false, consumeDurability() {}, triggerHitSquash() {},
    triggerHitstop() {}, addImpulse() {}, impactBurst() {}, addTrauma() {},
    sound() {}, killEnemy() {}, burst() {},
    Math: deterministicMath,
    Ember: { CONSTANTS: { RELOAD_TIME: 1.2 }, AmmoSystem: class { constructor(o) { this.magSize=o.magSize; this.ammo=o.startAmmo; } fire() { if(this.ammo<=0)return false;this.ammo--;return true; } } }
  };
  new vm.Script(floatingFunction + "\n" + attackFunction + "\nglobalThis.__attack=attack;").runInNewContext(context);
  context.__attack();
  return { damageNumbers, hp: context.state.zombies[0].hp, magazine: context.state.magazine };
}
const meleeProbe = runCombatProbe(0);
const gunProbe = runCombatProbe(2);
assert.equal(meleeProbe.hp, 75, "melee probe must apply its 25 damage");
assert.equal(gunProbe.hp, 75, "firearm probe must apply its 25 damage");
assert.equal(meleeProbe.damageNumbers.length, 1, "actual melee attack must create a damage-number object");
assert.equal(gunProbe.damageNumbers.length, 1, "actual firearm attack must create a damage-number object");
assert.equal(meleeProbe.damageNumbers[0].val, "-25", "melee popup must contain the actual damage value");
assert.equal(gunProbe.damageNumbers[0].val, "-25", "firearm popup must contain the actual damage value");

function runPoisonAttack(targetHp) {
  const target={x:24,y:0,hp:targetHp,max:100},kills=[];
  const deterministicMath=Object.create(Math);deterministicMath.random=()=>.99;
  const context={
    state:{p:{x:0,y:0,en:100,angle:0},inv:{ammo:10},weapon:1,magazine:7,magCapacity:7,reloadTimer:0,zombies:[target]},
    paused:false,dead:false,attackCd:0,ammoSystem:null,floaters:[],particles:[],
    juice:{spawnDamageNumber(){}},
    weaponStats:()=>({damage:25,crit:0,rate:1,poison:true}),
    dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),blocked:()=>false,
    consumeDurability(){},triggerHitSquash(){},triggerHitstop(){},addImpulse(){},impactBurst(){},addTrauma(){},sound(){},burst(){},
    killEnemy(t){kills.push(t);t.dead=true;},
    Math:deterministicMath,
    Ember:{CONSTANTS:{RELOAD_TIME:1.2},AmmoSystem:class{constructor(o){this.magSize=o.magSize;this.ammo=o.startAmmo;}fire(){if(this.ammo<=0)return false;this.ammo--;return true;}}}
  };
  new vm.Script(floatingFunction+"\n"+attackFunction+"\nglobalThis.__attack=attack;").runInNewContext(context);
  context.__attack();
  return {target,kills};
}
const poisonedSurvivor=runPoisonAttack(100);
assert.equal(poisonedSurvivor.target.hp,75,"poison melee strike damages the surviving infected");
assert.equal(poisonedSurvivor.target.poisonTimer,3,"poison is attached before the target is removed");
const poisonedLethal=runPoisonAttack(20);
assert.equal(poisonedLethal.kills.length,1,"lethal poison weapon strike uses the common kill path");
assert.equal(poisonedLethal.target.poisonTimer,undefined,"already lethal target is not assigned a useless poison timer");

const saveStart=source.indexOf("function save(){"),saveEnd=source.indexOf("\nfunction resetTransient",saveStart);
assert(saveStart>=0&&saveEnd>saveStart,"save() can be isolated for runtime serialization verification");
const saveFunction=source.slice(saveStart,saveEnd);
let savedJson="";
const saveContext={state:{p:{anim:{walkFrame:2}},zombies:[{hp:10,anim:{deathElapsed:1}}]},dead:false,sessionStarted:true,SAVE:"audit-save",localStorage:{setItem(key,value){savedJson=value;}}};
new vm.Script(saveFunction+"\nglobalThis.__save=save;").runInNewContext(saveContext);
assert.equal(saveContext.__save(),true,"save() succeeds for a valid active session");
const savedState=JSON.parse(savedJson);
assert.equal(savedState.zombies[0].anim,undefined,"saved infected omit runtime animation state");
assert.equal(savedState.p.anim,undefined,"saved player omits runtime animation state");

const beginStart=source.indexOf("function begin(s){"),beginEnd=source.indexOf("\nfunction modal",beginStart);
assert(beginStart>=0&&beginEnd>beginStart,"begin() can be isolated for save migration verification");
const beginFunction=source.slice(beginStart,beginEnd);
function runBeginProbe(probeState){
  const element={style:{},classList:{remove(){}},textContent:"",hidden:false};
  const buildingStub={generate:()=>[],ensure(save){if(!Array.isArray(save.worldBuildings))save.worldBuildings=[];if(typeof save.insideBuildingId!=="string")save.insideBuildingId=null;return save.worldBuildings;}};
  const context={
    window:{LastLightBuildings:buildingStub},
    W:2400,H:1900,home:{x:1200,y:950},
    state:null,ammoSystem:null,dead:false,sessionStarted:false,paused:true,
    Ember,labels:{wood:"木材",stone:"石料",scrap:"废铁",food:"食物",med:"急救包",ammo:"弹药",repairKit:"修理工具"},
    day:()=>1,newDailyTask:()=>({id:"probe"}),clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),
    normalizeWeapon(){},syncActiveWeapon(){},resetTransient(){},$(){return element;},
    camera:{x:0,y:0},vw:640,vh:480,updateHud(){},save(){},sound(){},startMusic(){}
  };
  new vm.Script(beginFunction+"\nglobalThis.__begin=begin;").runInNewContext(context);
  context.__begin(probeState);
  return context;
}
const legacySave={weapon:2,magazine:3,magCapacity:7,reloadTimer:.6,p:{x:100,y:200}};
const legacyContext=runBeginProbe(legacySave);
assert.equal(legacySave.weapons[0].name,"手枪","legacy weapon kind survives the single migration branch");
assert(Object.keys(legacyContext.labels).every(key=>Number.isFinite(legacySave.inv[key])),"every inventory HUD field is migrated to a finite number");
assert.equal(legacyContext.ammoSystem.reloading,true,"restored AmmoSystem is marked as reloading");
assert.equal(legacyContext.ammoSystem.reloadTimer,.6,"AmmoSystem remaining time matches the save");
assert.equal(legacySave.reloadTimer,.6,"saved reload timer is synchronized to AmmoSystem");
assert.equal(legacyContext.ammoSystem.reloadProgress,.5,"reload progress is restored from remaining time");
const fullMagazineSave={weapon:2,magazine:7,magCapacity:7,reloadTimer:8,p:{x:100,y:200},inv:{}};
const fullMagazineContext=runBeginProbe(fullMagazineSave);
assert.equal(fullMagazineSave.reloadTimer,0,"stale reload timer is cleared when the magazine is full");
assert.equal(fullMagazineContext.ammoSystem.reloading,false,"AmmoSystem does not remain stuck in a reload state with a full magazine");

const damageStart=source.indexOf("function damageBarricade("),damageEnd=source.indexOf("\nfunction resolveZombieBite",damageStart);
assert(damageStart>=0&&damageEnd>damageStart,"barricade damage helper can be isolated for feedback verification");
const damageFunction=source.slice(damageStart,damageEnd);
const barricadeEvents=[];
const damageContext={Math,impactBurst(){barricadeEvents.push("particles")},burst(){barricadeEvents.push("burst")},floating(){barricadeEvents.push("text")},sound(){barricadeEvents.push("sound")}};
new vm.Script(damageFunction+"\nglobalThis.__damage=damageBarricade;").runInNewContext(damageContext);
const testBarricade={x:10,y:10,hp:8};
damageContext.__damage(testBarricade,12,20,20);
damageContext.__damage(testBarricade,12,20,20);
assert.equal(testBarricade.hp,0,"barricade HP clamps at zero");
assert.deepEqual(barricadeEvents,["particles","burst","text","sound"],"barricade destruction feedback fires once and does not repeat");

const drawProbe = new JuiceFX(800, 600);
drawProbe.spawnDamageNumber(300, 200, "-25");
const drawCalls = [];
const drawContext = {
  save() {}, restore() {}, translate(x, y) { drawCalls.push({ x, y }); },
  scale() {}, strokeText(value) { drawCalls.push({ stroke: value }); },
  fillText(value) { drawCalls.push({ fill: value }); }
};
drawProbe.drawDamageNumbers(drawContext, 100, 50);
assert(drawCalls.some(call => call.fill === "-25"), "Canvas fillText must receive the actual damage label");
assert(drawCalls.some(call => Number.isFinite(call.x) && call.x >= 195 && call.x <= 205 && call.y === 150),
  "damage label must be translated from world to screen coordinates");
const towerFunction = source.match(/function updateTowers\(dt\)\{[^\n]*\}/)?.[0];
assert(towerFunction, "updateTowers() must exist for runtime range and DPS verification");
function runTowerProbe(distance) {
  const target = { x: distance, y: 0, hp: 100, flash: 0 };
  const context = {
    state: { buildings: [{ type: "tower", x: 0, y: 0, fireTimer: 0 }], zombies: [target] },
    dist: (a, b) => Math.hypot(a.x - b.x, a.y - b.y),
    particles: [], killEnemy() {}
  };
  new vm.Script(towerFunction + "\nglobalThis.__updateTowers=updateTowers;").runInNewContext(context);
  context.__updateTowers(1);
  return target.hp;
}
assert.equal(runTowerProbe(160), 88, "tower must deal 12 damage over one second at exactly 160px");
assert.equal(runTowerProbe(160.01), 100, "tower must not hit beyond 160px");
const specialCountsFunction = source.match(/function specialCounts\([^\n]*\}/)?.[0];
const waveEnemyTypeFunction = source.match(/function waveEnemyType\([^\n]*\}/)?.[0];
const makeWaveQueueFunction = source.match(/function makeWaveQueue\([^\n]*\}/)?.[0];
const dayRoamerFunction = source.match(/function updateDayRoamers\(dt\)\{[^\n]*\}/)?.[0];
const spawnFunction = source.match(/function spawn\(\)[^\n]*\}/)?.[0];
assert(specialCountsFunction && waveEnemyTypeFunction && makeWaveQueueFunction && dayRoamerFunction && spawnFunction,
  "special spawn and daytime scheduler functions must be extractable");
const deterministicMath = Object.create(Math);
deterministicMath.random = () => 0.99;
const spawnContext = { Ember, Math: deterministicMath };
new vm.Script(specialCountsFunction + "\n" + waveEnemyTypeFunction + "\n" + makeWaveQueueFunction +
  "\nglobalThis.__waveEnemyType=waveEnemyType;globalThis.__makeWaveQueue=makeWaveQueue;").runInNewContext(spawnContext);
assert.equal(spawnContext.__waveEnemyType(5, { bomber: 0, crawler: 4, spitter: 2 }, 0.2, () => 0), "suicide",
  "day-five spawn selector must map bomber to suicide");
assert.equal(spawnContext.__waveEnemyType(5, { bomber: 2, crawler: 4, spitter: 0 }, 0.2, () => 0), "acid",
  "day-five spawn selector must map spitter to acid");
assert.equal(spawnContext.__waveEnemyType(5, { bomber: 2, crawler: 0, spitter: 2 }, 0.2, () => 0), "crawler",
  "day-five spawn selector must preserve crawler mapping");
const waveQueue = spawnContext.__makeWaveQueue(5, { wave: 3 }, { waves: 3 }, 5, [], () => 0);
assert.equal(waveQueue.at(-1).type, "brute", "final wave's last queued enemy must be a brute");
assert.equal(waveQueue.at(-1).elite, true, "final wave brute must retain elite metadata");
let daySpawnCalls = 0;
const dayRoamerContext = {
  state: { spawn: 39.99, elapsed: 100, zombies: [], insideBuildingId: null },
  activeZombies: () => [],
  day: () => 2, night: () => false, spawn() { daySpawnCalls++; }
};
new vm.Script(dayRoamerFunction + "\nglobalThis.__updateDayRoamers=updateDayRoamers;").runInNewContext(dayRoamerContext);
dayRoamerContext.__updateDayRoamers(0.02);
assert.equal(daySpawnCalls, 1, "daytime spawn scheduler must fire at 40 seconds");
const specialSpawnContext = {
  vw: 800, vh: 600,
  activeZombies: () => [],
  state: { p: { x: 1000, y: 1000 }, zombies: [], insideBuildingId: null },
  findSpawnPoint: () => ({ x: 1400, y: 1000 }),
  specialCounts: () => ({ bomber: 2, crawler: 4, spitter: 0 }),
  day: () => 5,
  Ember: { pickSpawnType: () => "spitter", SPECIAL_TYPES: { spitter: { hp: 55 } }, getDayConfig: () => ({ hp: 70 }) },
  Math: deterministicMath
};
new vm.Script(spawnFunction + "\nglobalThis.__spawn=spawn;").runInNewContext(specialSpawnContext);
specialSpawnContext.__spawn();
assert.equal(specialSpawnContext.state.zombies[0].type, "acid", "actual spawn() must instantiate the acid type");
const safePrepFunction = source.match(/function safePrepActive\(s=state\)\{[^\n]*\}/)?.[0];
const dayFunction = source.match(/function day\(s=state\)\{[^\n]*\}/)?.[0];
assert(safePrepFunction && dayFunction, "safe-prep state predicate and day helper must exist");
const safePrepContext = { state: { minutes: 480, elapsed: 59, safePrepDone: false } };
new vm.Script(dayFunction + "\n" + safePrepFunction + "\nglobalThis.__safePrepActive=safePrepActive;").runInNewContext(safePrepContext);
assert.equal(safePrepContext.__safePrepActive(), true, "safe prep is active before 60 seconds");
safePrepContext.state.elapsed = 60;
assert.equal(safePrepContext.__safePrepActive(), false, "safe prep ends at 60 seconds");
safePrepContext.state = { minutes: 480, elapsed: 20, safePrepDone: true };
assert.equal(safePrepContext.__safePrepActive(), false, "completed safe prep must not reappear");
safePrepContext.state = { minutes: 1440, elapsed: 20, safePrepDone: false };
assert.equal(safePrepContext.__safePrepActive(), false, "safe prep must not reappear after day one");
const envSpriteCalls = [];
const envDrawRects = [];
const envProbeContext = { window: { LastLightSprites: { draw(_ctx, name, x, y, w, h) { envSpriteCalls.push(name); envDrawRects.push({name,x,y,w,h}); return true; } } } };
new vm.Script(environmentSource).runInNewContext(envProbeContext);
const envProbe = envProbeContext.window.LastLightEnvironment;
let envFallbackPolygons = 0;
envProbe.poly = () => { envFallbackPolygons++; };
const envCanvas = {
  save() {}, restore() {}, beginPath() {}, ellipse() {}, fill() {}, translate() {}, rotate() {},
  fillRect() {}, moveTo() {}, lineTo() {}, stroke() {}
};
envProbe.tree(envCanvas, 0, 0, 2);
envProbe.rock(envCanvas, 0, 0, 3);
envProbe.bush(envCanvas, 0, 0, 3);
envProbe.crate(envCanvas, 0, 0, 1);
envProbe.tent(envCanvas, 0, 0);
envProbe.camp(envCanvas, 0, 0, 1, 1);
envProbe.ruin(envCanvas, {x:120,y:80,w:140,h:100});
envProbe.structure(envCanvas, {x:0,y:0,type:"tower"});
envProbe.prop(envCanvas, {x:0,y:0,type:"car-wreck"});
envProbe.barricade(envCanvas, 0, 0, 90, 90);
assert(envSpriteCalls.includes("env-tent") && envSpriteCalls.includes("env-campfire"),
  "tent and campfire must request their supplied sprite atlas entries");
assert.equal(envFallbackPolygons, 0, "loaded environment sprites must not be covered by procedural base polygons");
assert(envDrawRects.length >= 12 && envDrawRects.every(r => r.w === r.h),
  "all environment sprite destinations must preserve the source aspect ratio");
const rubbleRects = envDrawRects.filter(r => r.name === "env-ruin-wall");
assert(rubbleRects.length >= 2 && rubbleRects.every(r => r.w === r.h),
  "rubble must render as multiple uniformly scaled pieces instead of one stretched rectangle");
assert(source.includes("LastLightEnvironment.tent(ctx,-30,-30)") && source.includes("LastLightEnvironment.camp(ctx,27,8"),
  "camp sprites must be drawn in local coordinates after the camp transform");
assert(!source.includes("ellipse(27,8,15,12") && !source.includes("poly([[-59,4]"),
  "old procedural tent and campfire icon overlays must be removed");
assert(source.includes("for(let i=0;i<2000;i++)ground.push") &&
  source.includes("for(let i=0;i<84;i++)") && source.includes("Math.hypot(x-home.x,y-home.y)>220"),
  "static ground decals are reduced and road debris is kept clear of the spawn area");
const envShadowCalls = [];
const envShadowCanvas = { beginPath() {}, ellipse(...args) { envShadowCalls.push(args); }, fill() {} };
envProbe.shadow(envShadowCanvas, 120, 240, 10, 5);
assert.deepEqual(envShadowCalls[0].slice(0,4), [120,240,10,5],
  "environment object shadows must be centered on the object's foot anchor");
assert(environmentSource.includes("shadow(c,x,y,rx,ry){this.ellipse(c,x,y,rx,ry") &&
  !environmentSource.includes("x+3,y+4"),
  "environment shadows must not be offset south of the foot anchor");

let groundPatternCalls=0,groundAtlasDrawCalls=0,groundOffscreenBuilds=0,groundOffscreenDraws=0;
const groundTileContext={drawImage(){groundOffscreenDraws++}};
class GroundImageMock{constructor(){this.complete=false;this.naturalWidth=0;this.onload=null;this.onerror=null}set src(value){this._src=value;this.complete=true;this.naturalWidth=128;if(this.onload)this.onload()}}
const groundEnvContext={
  window:{LastLightSprites:{manifest(){return {}},draw(){groundAtlasDrawCalls++;return true}}},
  Image:GroundImageMock,
  document:{createElement(){groundOffscreenBuilds++;return {width:0,height:0,getContext(){return groundTileContext}}}}
};
new vm.Script(environmentSource).runInNewContext(groundEnvContext);
const groundMainContext={save(){},restore(){},beginPath(){},rect(){},clip(){},fillRect(){},createPattern(){groundPatternCalls++;return {}}};
const GroundEnv=groundEnvContext.window.LastLightEnvironment;
GroundEnv.ground(groundMainContext,{x:0,y:0},640,480);
const groundFirstFrame=GroundEnv.getGroundRenderStats();
GroundEnv.ground(groundMainContext,{x:20,y:20},640,480);
const groundSecondFrame=GroundEnv.getGroundRenderStats();
assert(groundFirstFrame.patternFills>=9&&groundSecondFrame.patternFills>=9,
  "high-detail ground uses clipped CanvasPattern fills instead of per-tile blits");
assert.equal(groundAtlasDrawCalls,0,"loaded high-detail ground textures bypass the old sprite-atlas tile loop");
assert.equal(groundPatternCalls,4,"ground renderer creates only one CanvasPattern for each of four materials");
assert.equal(groundSecondFrame.patternBuilds,4,"ground patterns remain cached across subsequent frames");
assert.equal(groundOffscreenBuilds,4,"four ground textures are prepared once");
assert.equal(groundOffscreenDraws,4,"ground atlas crops are drawn only once, not every frame");
assert.equal(groundSecondFrame.tileBuilds,4,"ground tile canvases remain cached across frames");
assert(source.includes("dpr=Math.max(1,devicePixelRatio||1)")&&source.includes("juice.resizeViewport(vw,vh,dpr)"),
  "main canvas and night mask both receive the uncapped device DPR");
assert(source.includes("ctx.fillStyle='#a69e7228'")&&source.includes("line(x,853,x+18,851")&&source.includes("line(1113,y,1111,y+18"),
  "road center grid is softened and curb-edge wear details are drawn");
assert.equal((source.match(/createRadialGradient/g)||[]).length,0,
  "main draw loop no longer allocates radial gradients");

let atlasReadyEvents=0;
class AtlasImageMock{constructor(){this.complete=false;this.naturalWidth=0;this.onload=null;this.onerror=null}set src(value){this._src=value;this.complete=true;this.naturalWidth=160;if(this.onload)this.onload()}}
const atlasContext={window:{dispatchEvent(){atlasReadyEvents++}},Image:AtlasImageMock,Event:class{},fetch:()=>Promise.resolve({ok:true,json:()=>Promise.resolve({sprites:{}})})};
new vm.Script(spriteSource).runInNewContext(atlasContext);
await new Promise(resolve=>setImmediate(resolve));
assert.equal(atlasReadyEvents,1,"sprite atlas emits one ready event after all eight sheets settle");
assert.equal(atlasContext.window.LastLightSprites.loadState().settled,8,"sprite atlas waits for every sheet before notifying");

let headlampGradientCalls=0,headlampDrawCalls=0,headlampTransformCalls=[];
const headlampOffscreenContext={setTransform(...args){headlampTransformCalls.push(args)},createRadialGradient(){headlampGradientCalls++;return {addColorStop(){}}},beginPath(){},moveTo(){},arc(){},closePath(){},fill(){}};
const headlampCanvases=[];
const headlampContext={window:{devicePixelRatio:2,LastLightSprites:{draw(){return true}}},document:{createElement(){const canvas={width:0,height:0,getContext(){return headlampOffscreenContext}};headlampCanvases.push(canvas);return canvas}}};
new vm.Script(characterSource).runInNewContext(headlampContext);
const headlampMainCanvas={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(){},fill(){},translate(){},rotate(){},scale(){},drawImage(){headlampDrawCalls++},arc(){},moveTo(){},lineTo(){},stroke(){}};
for(let frame=0;frame<60;frame++){
  headlampContext.window.LastLightCharacter.draw(headlampMainCanvas,{x:400,y:400,angle:0,type:"player"},true,{});
  for(let zombie=0;zombie<100;zombie++)headlampContext.window.LastLightCharacter.draw(headlampMainCanvas,{x:300+zombie,y:500,type:"walker",angle:0},false,{});
}
assert.equal(headlampGradientCalls,1,"100-zombie render loop reuses one cached player headlamp gradient");
assert(headlampCanvases[0].width===600&&headlampCanvases[0].height===600&&headlampTransformCalls.some(t=>t[0]===2),
  "cached headlamp texture is rendered at full device DPR");
assert(headlampDrawCalls>=60&&headlampContext.window.LastLightCharacter.headlampCacheReady(),
  "player headlamp cache is reused throughout 60 frames with 100 infected actors");

const characterProbeContext = { window: { LastLightSprites: { draw() { return true; } } } };
new vm.Script(characterSource).runInNewContext(characterProbeContext);
const characterDrawEvents = [], characterShadowCalls = [];
const characterCanvas = {
  globalAlpha: 1, filter: "none",
  save() {}, restore() {}, beginPath() {},
  ellipse(...args) { characterShadowCalls.push(args); characterDrawEvents.push("shadow"); },
  fill() {}, translate() { characterDrawEvents.push("body-transform"); }, rotate() {}, scale() {}
};
characterProbeContext.window.LastLightCharacter.draw(
  characterCanvas, {x:123,y:456,type:"walker",angle:0}, false, {}
);
assert.deepEqual(characterShadowCalls[0].slice(0,4), [123,457,15,6],
  "actor shadow must remain at the world-space foot anchor while the body bobs");
assert(characterDrawEvents.indexOf("shadow") < characterDrawEvents.indexOf("body-transform"),
  "actor shadow must be drawn before bob, tilt and squash transforms");
assert.equal(characterProbeContext.window.LastLightCharacter.getLastDrawPath(),"sprite-atlas",
  "renderer exposes when the player or infected sprite atlas is the active draw path");
const fallbackProbeContext={window:{}};
new vm.Script(characterSource).runInNewContext(fallbackProbeContext);
let fallbackFills=0;
const fallbackCanvas={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(){},fill(){fallbackFills++},translate(){},rotate(){},scale(){},moveTo(){},lineTo(){},stroke(){},arc(){},fillRect(){},fillText(){}};
fallbackProbeContext.window.LastLightCharacter.draw(fallbackCanvas,{x:100,y:120,type:"walker",angle:0},false,{});
assert.equal(fallbackProbeContext.window.LastLightCharacter.getLastDrawPath(),"procedural-fallback",
  "missing sprite assets resolve to the procedural character fallback instead of a blank draw");
assert(fallbackFills>0,"procedural fallback emits visible body primitives when sprite loaders are unavailable");
const freshLine=source.split("\n").find(line=>line.startsWith("function fresh("));
assert(freshLine&&freshLine.includes("p:{x:home.x,y:home.y+120"),
  "new-game spawn is moved below the camp pad texture");
const spawnProbeContext={W:2400,H:1900,home:{x:1200,y:950},seeded:()=>()=>.5,window:{LastLightBuildings:{generate:()=>[]}}};
new vm.Script(freshLine+"\nglobalThis.__fresh=fresh;").runInNewContext(spawnProbeContext);
const freshState=spawnProbeContext.__fresh();
assert.equal(freshState.p.y,spawnProbeContext.home.y+120,"new game starts south of the camp pad");
assert(freshState.p.y-56>spawnProbeContext.home.y+54,"the full player sprite clears the camp pad's bottom edge");
assert(source.includes("actors.push({footY:n.y")&&source.includes("actors.push({footY:b.y")&&source.includes("actors.push({footY:prop.y")&&source.includes("actors.push({footY:c.y")&&source.includes("actors.push({footY:z.y")&&source.includes("actors.push({footY:p.y")&&source.includes("actors.sort((a,b)=>a.footY-b.footY)"),
  "resources, barriers, structures, props, corpses, infected and player sort by their ground-foot anchors");
assert(source.includes("ctx.ellipse(p.x,p.y+2,26,8") &&
  !source.includes("ctx.ellipse(p.x,p.y,18,25"),
  "player indicator must be a flattened ground ellipse rather than an upright body ring");


/* P0: execute the same interaction selector used by the HUD and both input routes. */
const p0Fns=["nearestBerryBush","interactionTarget","interactionHint","interact","interactRadio"].map(name=>source.split("\n").find(line=>line.startsWith("function "+name+"(")));
assert(p0Fns.every(Boolean),"P0 interaction functions are present");
const p0Calls=[],p0Buttons={},p0Home={x:1000,y:1000};
const p0Context={
  window:{LastLightBuildings:{getInteractionTarget:()=>null}},
  state:{p:{x:1108,y:1034},nodes:[],camp:true,campLevel:1,dailyTask:{day:1,status:"available",type:"scrap",goal:5,progress:0}},
  home:p0Home,paused:false,dead:false,
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  nearestNode:()=>({type:"tree"}),kinds:{tree:{name:"木材"}},
  upgradeCamp:()=>p0Calls.push("upgrade"),craft:()=>p0Calls.push("craft"),
  gather:()=>p0Calls.push("gather"),completeDailyTask:()=>p0Calls.push("medical"),
  day:()=>1,arrowTo:()=>"→",newDailyTask(){throw Error("unexpected new task")},
  modal:html=>p0Calls.push(html),save:()=>p0Calls.push("save"),resume:()=>p0Calls.push("resume"),toast:msg=>p0Calls.push(msg),
  $:id=>p0Buttons[id]||(p0Buttons[id]={})
};
new vm.Script(p0Fns.join("\n")+"\nglobalThis.p0Target=interactionTarget;globalThis.p0Hint=interactionHint;globalThis.p0Interact=interact;").runInNewContext(p0Context);
assert.equal(p0Context.p0Target().kind,"radio","radio at 54px must outrank resource gathering");
assert(p0Context.p0Hint(p0Context.p0Target()).includes("收音机"),"displayed radio prompt must match dispatch");
p0Context.p0Interact();
assert(p0Calls.some(x=>x.includes("营地收音机")&&x.includes("接取今日任务")),"E opens actual radio panel");
assert(!p0Calls.includes("gather"),"radio must not fall through to gathering");
assert.equal(p0Context.state.dailyTask.status,"available","opening radio does not automatically accept");
p0Buttons.radioAccept.onclick();
assert.equal(p0Context.state.dailyTask.status,"active","explicit accept updates task");
p0Context.p0Interact();
assert.equal(p0Context.state.dailyTask.status,"active","reopening radio must not auto abandon");
p0Buttons.radioAbandon.onclick();
assert.equal(p0Context.state.dailyTask.status,"abandoned","explicit abandon updates task");
p0Context.state.p={x:994,y:1034};
assert.equal(p0Context.p0Target().kind,"upgrade","upgrade prompt range and dispatch agree at 46px");
p0Context.p0Interact();
assert(p0Calls.includes("upgrade"),"upgrade wins over resource gathering");
p0Context.state.camp=false;
p0Context.p0Interact();
assert(p0Calls.includes("craft"),"unbuilt camp workbench opens crafting");
p0Context.state.p={x:1300,y:1300};
p0Context.p0Interact();
assert(p0Calls.includes("gather"),"normal gathering remains available outside facilities");
assert(source.includes("$('gather').onclick=interact")&&source.includes("if(k==='e')interact()"),"touch and E key use the same dispatch");
assert(source.includes("$('near').textContent=interactionHint(interactionTarget())"),"HUD uses same target selector");
assert(/<div id="bottomHud"><div id="nightAlert" role="alert" aria-live="assertive" hidden><\/div><div id="waveHud" role="status" aria-live="polite"><\/div><div id="near"><\/div><div id="healhelp">[^<]*<\/div><div id="resources"><\/div><\/div>/.test(html),"night warning, wave HUD, hints and resources share one flow container");
assert(html.includes("flex-direction:column;align-items:center;gap:8px")&&html.includes("#bottomHud #near,#bottomHud #healhelp,#bottomHud #resources{position:static"),"HUD flow reserves spacing even for wrapped resources");


/* P0 regression coverage: first-night warning and safety, food loop, berry gathering, wave HUD and score. */
const berryFns=["nearestBerryBush","nearestNode","gather"].map(name=>source.split("\n").find(line=>line.startsWith("function "+name+"(")));
assert(berryFns.every(Boolean),"berry targeting and gathering functions must exist");
const berryState={insideBuildingId:null,p:{x:195,y:100,en:100},nodes:[{x:110,y:100,type:"tree",stock:2},{x:105,y:100,type:"bush",stock:3}],inv:{food:0},gathers:0};
const berryContext={state:berryState,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),paused:false,dead:false,window:{},gatherAnim:0,gatherTarget:null,
  consumeDurability(){},gain(k,n){berryState.inv[k]=(berryState.inv[k]||0)+n},toast(){},burst(){},sound(){},updateHud(){},labels:{food:"食物",wood:"木材"},kinds:{bush:{name:"野生浆果",res:"food"},tree:{name:"枯木",res:"wood"}},Math};
new vm.Script(berryFns.join("\n")+"\nglobalThis.__berryTarget=nearestNode;globalThis.__berryGather=gather;").runInNewContext(berryContext);
assert.equal(berryContext.__berryTarget().type,"bush","nearby edible berry bushes outrank generic nodes and remain reachable within 100px");
berryContext.__berryGather();
assert.equal(berryState.inv.food,2,"one berry harvest grants two food");
assert.equal(berryState.nodes[1].stock,2,"berry stock decreases after a successful harvest");
assert.equal(berryState.gathers,1,"berry harvest counts as a gather action");
assert(source.includes("红色浆果丛 · 可采摘 +2 食物 · 按 E 采摘")&&source.includes("可采摘 +2食物"),"berry bushes are explicitly labeled as harvestable in interaction HUD and on-map labels");
assert(source.includes("type:'bush',stock:3,max:3"),"new saves place guaranteed berry bushes near the spawn camp");
assert(environmentSource.includes("#e35d65"),"ripe berry markers remain visible over loaded bush sprites");
assert(source.includes("食物来源：红色浆果丛（每次 +2）、物资箱、感染者掉落与每日任务空投"),"inventory explains where food comes from");
assert(source.includes("cost:{food:1,wood:1}"),"medkit recipe uses one food and one wood instead of two food");

const warningFns=["formatCountdown","secondsUntilFirstNight","updateNightWarning"].map(name=>source.split("\n").find(line=>line.startsWith("function "+name+"(")));
assert(source.includes("const overlapsPlayer=n.y>p.y&&dist(n,p)<66")&&source.includes("ctx.globalAlpha*=.55"),"foreground resource canopies fade near the player instead of fully occluding the sprite");
const healLine=source.split("\n").find(line=>line.startsWith("function heal("));
assert(healLine,"food and medkit recovery action exists");
const healState={p:{x:10,y:20,hp:50,food:100,en:20},inv:{food:1,med:0},tutorialStep:3};
const healContext={paused:false,dead:false,state:healState,toast(){},floating(){},sound(){},updateHud(){}};
new vm.Script(healLine+"\nglobalThis.__heal=heal;").runInNewContext(healContext);
healContext.__heal();
assert.equal(healState.p.hp,55,"food restores five health");
assert.equal(healState.p.food,100,"food still heals when the hunger meter is already full");
assert.equal(healState.p.en,40,"food restores twenty stamina");
assert.equal(healState.inv.food,0,"food is consumed exactly once");
const medState={p:{x:10,y:20,hp:40,food:10,en:20},inv:{food:1,med:1},tutorialStep:3};
healContext.state=medState;healContext.__heal();
assert.equal(medState.p.hp,80,"emergency kit remains the large forty-health heal");
assert.equal(medState.inv.med,0,"emergency kit is consumed when available");
assert.equal(medState.inv.food,1,"food is not consumed when the emergency kit is selected");
const recoveryStart=source.indexOf("function updateRecovery(dt){"),recoveryEnd=source.indexOf("\nfunction resolveZombieBite",recoveryStart);
assert(recoveryStart>=0&&recoveryEnd>recoveryStart,"recovery helper is independently testable");
const recoveryFn=source.slice(recoveryStart,recoveryEnd);
function makeRecoveryContext({food=80,camp=false,zombies=[]}={}) {
 const p={x:1200,y:950,hp:50,food},ctx={state:{p,camp,zombies,insideBuildingId:null},home:{x:1173,y:942},hurtTimer:0,combatQuiet:0,foodRegenTimer:0,campRegenTimer:0,Ember:{CONSTANTS:{FOOD_REGEN_DELAY:5,FOOD_REGEN_THRESHOLD:70,FOOD_REGEN_INTERVAL:3,FOOD_REGEN_AMOUNT:1,CAMPFIRE_HEAL_RADIUS:130,CAMPFIRE_HEAL_INTERVAL:5,CAMPFIRE_HEAL_AMOUNT:2}},dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),floating(){}};
 new vm.Script(recoveryFn+"\nglobalThis.__recover=updateRecovery;").runInNewContext(ctx);return ctx;
}
const foodRecovery=makeRecoveryContext();
for(let i=0;i<79;i++)foodRecovery.__recover(.1);
assert.equal(foodRecovery.state.p.hp,50,"food regeneration waits the full five-second combat delay plus three-second interval");
foodRecovery.__recover(.1);
assert.equal(foodRecovery.state.p.hp,51,"food at 70 or above restores one HP every three seconds after five seconds out of combat");
const campRecovery=makeRecoveryContext({camp:true});
for(let i=0;i<99;i++)campRecovery.__recover(.1);
assert.equal(campRecovery.state.p.hp,51,"campfire healing does not trigger before its five-second interval after the combat delay");
campRecovery.__recover(.1);
assert.equal(campRecovery.state.p.hp,53,"campfire restores two HP every five seconds while nearby and out of combat");
const hungryRecovery=makeRecoveryContext({food:69});
for(let i=0;i<80;i++)hungryRecovery.__recover(.1);
assert.equal(hungryRecovery.state.p.hp,50,"food regeneration is disabled below 70 hunger");
const threatenedRecovery=makeRecoveryContext({zombies:[{x:1230,y:950,buildingId:null}]});
for(let i=0;i<120;i++)threatenedRecovery.__recover(.1);
assert.equal(threatenedRecovery.state.p.hp,50,"nearby infected keep the survivor in combat and suppress passive recovery");
assert(warningFns.every(Boolean),"first-night warning helpers must exist");
const warningElement={hidden:true,textContent:""},warningToasts=[];
const warningContext={state:{minutes:1020,firstNightStarted:false,firstNightWarning:false},day:()=>1,night:()=>false,
  $:id=>id==="nightAlert"?warningElement:{},toast:msg=>warningToasts.push(msg),sound(){},Math};
new vm.Script(warningFns.join("\n")+"\nglobalThis.__updateNightWarning=updateNightWarning;globalThis.__untilNight=secondsUntilFirstNight;").runInNewContext(warningContext);
assert(warningContext.__untilNight()>0&&warningContext.__untilNight()<=60,"night warning begins within the final sixty seconds before 19:00");
warningContext.__updateNightWarning();
assert.equal(warningElement.hidden,false,"the night warning becomes visible before the first night");
assert(warningElement.textContent.includes("回营地")&&warningElement.textContent.includes("免费营火"),"night warning tells new players to return to the free campfire");
warningContext.__updateNightWarning();
assert.equal(warningToasts.length,1,"the warning toast is not spammed every frame");
warningContext.night=()=>true;
warningContext.__updateNightWarning();
assert.equal(warningElement.hidden,true,"the pre-night warning closes when night begins");

const waveFns=["firstNightActive","formatCountdown","secondsUntilDawn","waveConfig","remainingWaveEnemies","waveHudText"].map(name=>source.split("\n").find(line=>line.startsWith("function "+name+"(")));
assert(waveFns.every(Boolean),"wave state and HUD helpers must exist");
const waveState={minutes:1140,firstNightStarted:true,firstNightComplete:false,hordeEventActive:true,elapsed:20,
  waveState:{wave:1,queue:[{type:"normal"}],spawnedTotal:2,nextAt:45},zombies:[{type:"walker"}]};
const waveContext={state:waveState,day:()=>1,night:()=>true,activeZombies:()=>waveState.zombies,Math};
new vm.Script(waveFns.join("\n")+"\nglobalThis.__waveConfig=waveConfig;globalThis.__remaining=remainingWaveEnemies;globalThis.__waveHud=waveHudText;globalThis.__dawn=secondsUntilDawn;").runInNewContext(waveContext);
assert.deepEqual(JSON.parse(JSON.stringify(waveContext.__waveConfig())),{waves:2,cap:2,total:3},"first night has two waves, three total enemies and at most two active at once");
assert.equal(waveContext.__remaining(),3,"remaining enemy count includes active, queued and not-yet-queued wave enemies");
assert.equal(waveContext.__dawn(),360,"first night lasts six real minutes from 19:00 to dawn");
let waveHud=waveContext.__waveHud();
assert(waveHud.includes("第 1/2 波")&&waveHud.includes("剩余感染者 3")&&waveHud.includes("撑到黎明"),"wave HUD exposes wave number, remaining enemy count and dawn countdown");
waveState.minutes=1440;
waveContext.day=()=>2;
assert.equal(waveContext.__waveConfig().total,3,"first-night wave config stays pinned after midnight");
assert(waveContext.__waveHud().includes("首夜"),"first-night HUD identity remains stable after midnight");
waveState.waveState={wave:2,queue:[],spawnedTotal:3,nextAt:45};
waveState.zombies=[];
waveHud=waveContext.__waveHud();
assert(waveHud.includes("感染者已清除")&&waveHud.includes("撑到黎明"),"HUD reports when all waves are cleared but the player must still survive until dawn");
waveState.firstNightComplete=true;
assert.equal(waveContext.__waveConfig().total,24,"later nights return to their normal wave configuration after the first dawn");

const scoreFn=source.split("\n").find(line=>line.startsWith("function scoreBreakdown("));
assert(scoreFn,"score breakdown function must exist");
const scoreContext={day:s=>Math.floor(s.minutes/1440)+1};
new vm.Script(scoreFn+"\nglobalThis.__scoreBreakdown=scoreBreakdown;").runInNewContext(scoreContext);
const score=scoreContext.__scoreBreakdown({minutes:1440,kills:2,gathers:3,builds:4,crafts:5,worldBuildings:[{looted:true},{looted:false},{looted:true}]});
assert.deepEqual(JSON.parse(JSON.stringify(score)),{survival:200,kills:30,gathers:24,builds:80,crafts:50,exploration:40,total:424},"score formula separately awards survival, kills, gathering, building, crafting and looted buildings");
assert(source.includes("state.builds=(state.builds||0)+1")&&source.includes("state.crafts=(state.crafts||0)+1"),"successful building and crafting actions increment their own score counters");
assert(source.includes("积分构成")&&source.includes("15/只")&&source.includes("8/次")&&source.includes("20/件")&&source.includes("10/次"),"death report explains the exact score rates for kills, gathering, building and crafting");

const dayOneRoamerContext={state:{spawn:39.99,elapsed:100,zombies:[],insideBuildingId:null},activeZombies:()=>[],day:()=>1,night:()=>false,spawn(){daySpawnCalls++}};
new vm.Script(dayRoamerFunction+"\nglobalThis.__updateDayRoamers=updateDayRoamers;").runInNewContext(dayOneRoamerContext);
const beforeDayOneSpawn=daySpawnCalls;
dayOneRoamerContext.__updateDayRoamers(1);
assert.equal(daySpawnCalls,beforeDayOneSpawn,"day-one daytime roamers do not stack on top of the reduced first-night horde");
const nightRoamerContext={state:{spawn:39.99,elapsed:100,zombies:[],insideBuildingId:null},activeZombies:()=>[],day:()=>2,night:()=>true,spawn(){daySpawnCalls++}};
new vm.Script(dayRoamerFunction+"\nglobalThis.__updateDayRoamers=updateDayRoamers;").runInNewContext(nightRoamerContext);
const beforeNightSpawn=daySpawnCalls;
nightRoamerContext.__updateDayRoamers(1);
assert.equal(daySpawnCalls,beforeNightSpawn,"random daytime roamer scheduler never adds enemies during a night wave");

/* Round 6 action-state regression coverage. */
const animationSource = fs.readFileSync("games/last-light/animation-system.js", "utf8");
const walkFrameSource = fs.readFileSync("games/last-light/walk-frames.js", "utf8");
assert(html.includes('./animation-system.js') && html.includes('./walk-frames.js'), "animation modules load before game inline script");
assert(source.includes("function resolveZombieBite(z,p,dt)") && source.includes("LastLightAnimation.trigger(z,'attack','bite')"), "zombie melee starts a readable windup before damage");
assert(source.includes("z.spitWindup=window.ANIM?.acid?.spitWindup??.18") && source.includes("LastLightAnimation.trigger(z,'spit')") && source.includes("acidShots.push"), "acid projectile is emitted only after visible spit windup");
assert(source.includes("function addCorpse(target)") && source.includes("LastLightAnimation.trigger(target,'death')") && !source.includes("life:1.4,maxLife:1.4"), "death starts one actor-owned timer without a second corpse lifetime clock");
assert(source.includes("function drawCorpse(c){if(!c.actor)return") && source.includes("deathProgress:anim.deathProgress||0") && source.includes("deathAlpha:anim.deathAlpha??1") && source.includes("LastLightCharacter.draw"), "corpse renderer consumes the same actor death timer");
assert(source.includes("corpses=corpses.filter(c=>c.actor&&(c.actor.anim?.deathAlpha??1)>0)") && !source.includes("c.life-=dt"), "corpse removal follows the actor's single death fade timer");
assert(source.includes("LastLightAnimation.trigger(target,'hurt')") && source.includes("LastLightAnimation.trigger(p,'hurt')") && source.includes("triggerHitSquash"), "enemy and player hits trigger flash and spring squash");
assert(source.includes("recoil:player?(anim.recoil||-gunRecoil):0") && source.includes("gunRecoil=4"), "firearm action applies four-pixel recoil");
assert(characterSource.includes("anim.attackTilt") && characterSource.includes("anim.deathProgress") && !characterSource.includes("ctx.filter"), "character renderer leaves hit flash to the single JuiceFX boundary");
assert(source.includes("function drawSpitCharge(c,o)") && source.includes("drawSpitCharge(ctx,o)"), "acid spitter renders a charge outline during spit windup");
const chargeStart=source.indexOf("function drawSpitCharge(c,o){");
const chargeEnd=source.indexOf("\nfunction character",chargeStart);
const spitChargeFunction=chargeStart>=0&&chargeEnd>chargeStart?source.slice(chargeStart,chargeEnd):"";
assert(spitChargeFunction,"acid charge outline function can be isolated for visual timing test");
const chargeCalls=[];
const chargeContext={window:{LastLightAnimation:{config:{acid:{spitWindup:.18}}}},clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),Math};
new vm.Script(spitChargeFunction+"\nglobalThis.__drawSpitCharge=drawSpitCharge;").runInNewContext(chargeContext);
const chargeCanvas={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(...args){chargeCalls.push(["ellipse",...args]);},arc(...args){chargeCalls.push(["arc",...args]);},stroke(){}};
assert.equal(chargeContext.__drawSpitCharge(chargeCanvas,{type:"acid",x:10,y:20,spitWindup:.09}),true,"acid windup draws its outline while charging");
assert(chargeCalls.some(c=>c[0]==="ellipse")&&chargeCalls.some(c=>c[0]==="arc"),"acid charge draws both a body ring and a filling progress arc");
assert.equal(chargeContext.__drawSpitCharge(chargeCanvas,{type:"acid",x:10,y:20,spitWindup:0}),false,"acid charge outline disappears after projectile release");
assert(walkFrameSource.includes("assets/walk-v2/manifest.json") && walkFrameSource.includes("player-sheet.webp") && walkFrameSource.includes("ctx.scale(-1,1)"),
  "walk-v3 player sheet, legacy manifest and mirrored side fallback remain wired");
assert(isWebP(playerWalkSheet), "player walk-v3 sheet is a valid WebP asset");
function readWebpDimensions(bytes){
 let offset=12;
 while(offset+8<=bytes.length){
  const type=bytes.toString("ascii",offset,offset+4),size=bytes.readUInt32LE(offset+4),data=offset+8;
  if(type==="VP8L"&&bytes[data]===0x2f){
   const bits=bytes.readUInt32LE(data+1);
   return {width:(bits&0x3fff)+1,height:((bits>>>14)&0x3fff)+1,alpha:!!((bits>>>28)&1)};
  }
  if(type==="VP8X"){
   return {width:1+bytes[data+4]+(bytes[data+5]<<8)+(bytes[data+6]<<16),height:1+bytes[data+7]+(bytes[data+8]<<8)+(bytes[data+9]<<16),alpha:!!(bytes[data]&16)};
  }
  offset=data+size+(size%2);
 }
 return null;
}
assert.deepEqual(readWebpDimensions(playerWalkSheet),{width:256,height:256,alpha:true},"player walk-v3 sheet is a transparent 4x4 grid of 64px cells");
const walkContext = { window: {}, Image:function(){this.complete=false;this.naturalWidth=0;}, fetch:()=>new Promise(()=>{}), console:{warn(){},error(){}} };
new vm.Script(walkFrameSource).runInNewContext(walkContext);
const WalkFrames = walkContext.window.LastLightWalkFrames;
const partialPlayerPixels=new Uint8ClampedArray(256*256*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++)partialPlayerPixels[(y*256+x)*4+3]=255;
const partialPlayerCoverage=WalkFrames.inspectPlayerFrames(256,256,partialPlayerPixels);
assert.equal(partialPlayerCoverage.valid,false,"a sheet with transparent player phases is rejected");
assert.equal(partialPlayerCoverage.missing.length,15,"all fifteen empty cells are reported instead of treated as successful draws");
assert.equal(partialPlayerCoverage.missing[0].direction,"down");
assert.equal(partialPlayerCoverage.missing[0].phase,1);
const completePlayerPixels=new Uint8ClampedArray(256*256*4);
for(let row=0;row<4;row++)for(let col=0;col<4;col++)for(let y=8;y<36;y++)for(let x=18;x<38;x++)completePlayerPixels[((row*64+y)*256+col*64+x)*4+3]=255;
const completePlayerCoverage=WalkFrames.inspectPlayerFrames(256,256,completePlayerPixels);
assert.equal(completePlayerCoverage.valid,true,"all sixteen non-empty player cells pass coverage validation");
assert.equal(completePlayerCoverage.missing.length,0);
const sparsePlayerPixels=new Uint8ClampedArray(256*256*4);
for(let row=0;row<4;row++)for(let col=0;col<4;col++)for(let y=4;y<8;y++)for(let x=4;x<10;x++)sparsePlayerPixels[((row*64+y)*256+col*64+x)*4+3]=255;
const sparsePlayerCoverage=WalkFrames.inspectPlayerFrames(256,256,sparsePlayerPixels);
assert.equal(sparsePlayerCoverage.valid,false,"24 stray alpha pixels cannot make an otherwise blank animation frame drawable");
assert.equal(sparsePlayerCoverage.missing.length,16,"all sparse player cells are rejected");
assert(walkFrameSource.includes("PLAYER_FRAME_MIN_ALPHA=250")&&walkFrameSource.includes("PLAYER_FRAME_MIN_WIDTH=14")&&walkFrameSource.includes("frameValidity[name]!==true"),"both player-sheet and legacy walk frames require meaningful visible coverage");
assert.equal(WalkFrames.count("player","down"),4,"player walkFrame uses exactly four phases per direction");
assert(fs.readFileSync("games/last-light/walk-frames.js","utf8").includes("Number.isFinite(index)?Math.floor(index):0"),"invalid animation frame indices fall back to phase zero instead of suppressing the player sprite");
const atlasFallbackCalls=[];
const characterFallbackContext={
 window:{
  devicePixelRatio:1,
  LastLightWalkFrames:{draw(){return false}},
  LastLightSprites:{draw(_ctx,name){atlasFallbackCalls.push(name);return true}}
 },
 document:{createElement(){return {width:0,height:0,getContext(){return {
  setTransform(){},createRadialGradient(){return {addColorStop(){}}},beginPath(){},moveTo(){},arc(){},closePath(){},fill(){}
 }}}}}
};
new vm.Script(characterSource).runInNewContext(characterFallbackContext);
const spriteFallbackCanvas={globalAlpha:1,save(){},restore(){},beginPath(){},ellipse(){},fill(){},translate(){},rotate(){},scale(){},drawImage(){},moveTo(){},lineTo(){},stroke(){},arc(){}};
const fallbackCharacter=characterFallbackContext.window.LastLightCharacter;
fallbackCharacter.draw(spriteFallbackCanvas,{x:0,y:0,angle:0},true,{weapon:0},{moving:true,walkFrame:3,direction:"down"});
assert.deepEqual(atlasFallbackCalls,["player-down"],"a failed walk frame falls back to the static player atlas");
assert.equal(fallbackCharacter.getLastDrawPath(),"sprite-atlas","static atlas fallback is recorded as the active draw path");
characterFallbackContext.window.LastLightWalkFrames.draw=()=>{throw new Error("invalid walk frame")};
fallbackCharacter.draw(spriteFallbackCanvas,{x:0,y:0,angle:0},true,{weapon:0},{moving:true,walkFrame:2,direction:"down"});
assert.deepEqual(atlasFallbackCalls,["player-down","player-down"],"a thrown walk-frame draw also falls back to the static atlas");
assert.equal(fallbackCharacter.getLastDrawPath(),"sprite-atlas");
characterFallbackContext.window.LastLightSprites.draw=()=>false;
fallbackCharacter.draw(spriteFallbackCanvas,{x:0,y:0,angle:0},true,{weapon:0},{moving:true,walkFrame:1,direction:"down"});
assert.equal(fallbackCharacter.getLastDrawPath(),"procedural-fallback","procedural player rendering remains the final non-empty fallback");
assert.deepEqual(Array.from(WalkFrames.zombieTypes()),["walker","runner","suicide","crawler","acid","brute"],"all six infected classes load dedicated sprite sheets");
for(const type of WalkFrames.zombieTypes())for(const dir of ["down","left","right","up"])assert.equal(WalkFrames.count(type,dir),4, type+"/"+dir+" has four real sprite phases");
const gaitRoles = ["player","walker","runner","crawler","suicide","acid","brute"];
const gaitDirections = ["down","left","right","up"];
for (const role of gaitRoles) {
  assert(walkManifest[role], `walk manifest includes ${role}`);
  for (const dir of gaitDirections) {
    const frames = walkManifest[role][dir] || [];
    assert(frames.length > 0, `${role} has a ${dir} directional source`);
    assert.equal(Array.from(WalkFrames.phaseIndices(frames.length)).length, 4,
      `${role}/${dir} normalizes to four gait phases`);
  }
}
assert.deepEqual(Array.from(WalkFrames.phaseIndices(2)), [0,1,0,1], "two-frame sources use a stable four-phase stride map");
assert.deepEqual(Array.from(WalkFrames.phaseIndices(3)), [0,1,2,1], "three-frame sources use a stable four-phase stride map");
const animContext = { window: {}, Math };
new vm.Script(animationSource).runInNewContext(animContext);
const Anim = animContext.window.LastLightAnimation;
assert.equal(Anim.actorType("normal"), "walker", "normal infected use walker gait profile");
const actor = { x: 0, y: 0, angle: 0 };
Anim.update(actor, .016, "walker", false);
actor.x = 6;
const gait = Anim.update(actor, .016, "walker", false);
assert.equal(gait.direction, "right", "gait follows actual movement direction");
actor.angle=Math.PI/2;
actor.x=6.02;
const slowStopped=Anim.update(actor,.016,"walker",false);
assert.equal(slowStopped.direction,"right","slow or blocked movement preserves the last actual facing instead of using stale angle");
assert.equal(slowStopped.directionChanged,false,"idle facing preservation does not create a false direction switch");
actor.y=6.02;
const turnedDown=Anim.update(actor,.016,"walker",false);
assert.equal(turnedDown.direction,"down","pure downward movement selects the front-facing direction");
assert.equal(turnedDown.walkFrame,0,"direction change resets to phase zero instead of showing a backwards stride frame");
assert.equal(turnedDown.directionChanged,true,"direction change is explicitly detected");
actor.x=12.2;actor.y=12.12;
const diagonalJitter=Anim.update(actor,.016,"walker",false);
assert.equal(diagonalJitter.direction,"down","near-diagonal input keeps the current facing to prevent direction flicker");
actor.x=20.2;
const decisiveTurn=Anim.update(actor,.016,"walker",false);
assert.equal(decisiveTurn.direction,"right","dominant horizontal movement switches facing after the hysteresis threshold");
assert(Number.isFinite(gait.bob) && Number.isFinite(gait.tilt), "walker gait values remain finite");
assert(walkFrameSource.includes("playerRows={down:0,left:1,right:2,up:3}"),
  "pure down maps to the player's front-facing sprite row");
const gaitCycleActor = {x:0,y:0};
Anim.update(gaitCycleActor,.016,"walker",false);
const observedPhases = new Set();
for(let i=0;i<100;i++){gaitCycleActor.x+=6;const step=Anim.update(gaitCycleActor,.016,"walker",false);observedPhases.add(step.walkFrame)}
assert.deepEqual([...observedPhases].sort(),[0,1,2,3],"all four gait phases are exercised during movement");
assert(gaitCycleActor.anim.walkStretch!==0 && Number.isFinite(gaitCycleActor.anim.dragTilt),
  "walking adds squash-stretch and asymmetric infected torso drag");
const sprintActor={x:0,y:0};
Anim.update(sprintActor,.016,"player",true);
sprintActor.x=3;
const sprintGait=Anim.update(sprintActor,.016,"player",true);
assert(sprintGait.forwardLean>0.1,"player sprint applies a visible forward lean");
const idleActor={x:0,y:0},idleScales=[];
for(let i=0;i<60;i++)idleScales.push(Anim.update(idleActor,.016,"walker",false).scaleY);
assert(Math.max(...idleScales)-Math.min(...idleScales)>.01,"idle animation includes visible breathing scale");
Anim.trigger(actor, "attack", "bite");
Anim.update(actor, .08, "walker", false);
assert(actor.anim.attackTime > 0 && actor.anim.attackTilt < 0, "bite begins with a backward windup");
Anim.update(actor, .12, "walker", false);
assert(actor.anim.attackTilt > 0, "bite transitions into a forward lunge");
Anim.trigger(actor, "spit");
Anim.update(actor, .06, "acid", false);
assert(actor.anim.attackTilt < 0, "acid spit begins with a backward charge");
Anim.trigger(actor, "hurt");
assert.equal(actor.anim.hitFlash, 1, "hurt event starts white flash");
assert.equal(actor.anim.squash, 1, "hurt event starts squash-and-rebound");
Anim.trigger(actor, "death");
Anim.update(actor, .2, "walker", false);
assert(actor.anim.deathProgress > 0 && actor.anim.deathProgress < 1, "death pose progresses through a 400ms fall");
Anim.update(actor, 1.2, "walker", false);
assert.equal(actor.anim.deathProgress, 1, "death pose reaches prone state");
const biteStart = source.indexOf("function resolveZombieBite(");
const biteEnd = source.indexOf("\nfunction attack(", biteStart);
const biteFn = biteStart >= 0 && biteEnd > biteStart ? source.slice(biteStart, biteEnd) : "";
assert(biteFn, "bite resolver can be isolated for timing test");
const biteContext = {
 Ember:{getDayConfig:()=>({dmgDay:13,dmgNight:13}),SPECIAL_TYPES:{crawler:{nightBonusDmg:0}},CONSTANTS:{PLAYER_IFRAME:1.05}},
 state:{minutes:600,firstNightStarted:false,firstNightComplete:false},
 hurtTimer:0,playerFlashTimer:0,night:()=>false,day:()=>1,dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
 LastLightAnimation:{trigger:(a,n,v)=>{a.events=(a.events||[]).concat([[n,v]])}},window:{LastLightAnimation:{trigger:(a,n,v)=>{a.events=(a.events||[]).concat([[n,v]])}}},
 juice:{triggerDamageVignette(){}},showDamageDirection(){},triggerHitSquash(){},addImpulse(){},triggerHitstop(){},addTrauma(){},floating(){},impactBurst(){},burst(){},sound(){}
};
const firstNightDamageFn=source.split("\n").find(line=>line.startsWith("function firstNightDamageActive("));
assert(firstNightDamageFn,"first-night damage window is independently testable");
new vm.Script(firstNightDamageFn+"\n"+biteFn+"\nglobalThis.__bite=resolveZombieBite;globalThis.__firstNightDamage=firstNightDamageActive;").runInNewContext(biteContext);
assert.equal(biteContext.__firstNightDamage({minutes:600,firstNightStarted:false,firstNightComplete:false}),false,"daytime on game day one remains thirteen damage");
assert.equal(biteContext.__firstNightDamage({minutes:1140,firstNightStarted:false,firstNightComplete:false}),true,"first-night clock window remains seven even before the started flag is latched");
assert.equal(biteContext.__firstNightDamage({minutes:1500,firstNightStarted:true,firstNightComplete:false}),true,"first night remains seven after crossing midnight");
assert.equal(biteContext.__firstNightDamage({minutes:2580,firstNightStarted:true,firstNightComplete:true}),false,"later nights return to thirteen after first-night completion");
const biter={x:0,y:0,type:"walker",cd:0}, victim={x:40,y:0,hp:100};
biteContext.testVictim=victim;
biteContext.applyPlayerDamage=(amount,cause)=>{if(biteContext.hurtTimer>0)return 0;const applied=Math.min(biteContext.testVictim.hp,amount);biteContext.testVictim.hp-=applied;biteContext.hurtTimer=1.05;biteContext.deathCause=cause;return applied};
biteContext.__bite(biter,victim,.016);
assert.equal(victim.hp,100,"melee does not damage on windup frame");
biteContext.__bite(biter,victim,.17);
assert.equal(victim.hp,87,"a zombie at 40px resolves the delayed contact hit for exactly thirteen");
assert.equal(biteContext.deathCause,"被感染者击杀","melee damage records the infected kill cause");
const secondBiter={x:1,y:0,type:"walker",cd:0};biteContext.__bite(secondBiter,victim,.016);biteContext.__bite(secondBiter,victim,.17);
assert.equal(victim.hp,87,"a second zombie cannot stack another melee hit inside the same invulnerability window");
const nightVictim={x:40,y:0,hp:100};biteContext.testVictim=nightVictim;biteContext.hurtTimer=0;biteContext.state={minutes:1140,firstNightStarted:false,firstNightComplete:false};
const nightBiter={x:0,y:0,type:"walker",cd:0};biteContext.__bite(nightBiter,nightVictim,.016);biteContext.__bite(nightBiter,nightVictim,.17);
assert.equal(nightVictim.hp,93,"first-night standard infected melee damage is exactly seven");
const secondFirstNightBiter={x:1,y:0,type:"walker",cd:0};biteContext.__bite(secondFirstNightBiter,nightVictim,.016);biteContext.__bite(secondFirstNightBiter,nightVictim,.17);
assert.equal(nightVictim.hp,93,"a second first-night infected cannot stack damage inside the same iframe");
const laterNightVictim={x:40,y:0,hp:100};biteContext.testVictim=laterNightVictim;biteContext.hurtTimer=0;biteContext.state={minutes:2580,firstNightStarted:true,firstNightComplete:true};biteContext.night=()=>true;
const laterNightBiter={x:0,y:0,type:"walker",cd:0};biteContext.__bite(laterNightBiter,laterNightVictim,.016);biteContext.__bite(laterNightBiter,laterNightVictim,.17);
assert.equal(laterNightVictim.hp,87,"second-night and later infected melee damage stays thirteen");
const tutorialVictim={x:40,y:0,hp:100};biteContext.testVictim=tutorialVictim;biteContext.hurtTimer=0;biteContext.state={minutes:600,firstNightStarted:false,firstNightComplete:false};biteContext.night=()=>false;
const tutorialBiter={x:0,y:0,type:"walker",cd:0,tutorial:true};biteContext.__bite(tutorialBiter,tutorialVictim,.016);biteContext.__bite(tutorialBiter,tutorialVictim,.17);
assert.equal(tutorialVictim.hp,87,"tutorial infected first hit is thirteen; no special sixteen-point override remains");
assert(biter.events.some(e=>e[0]==="attack"),"bite action event is emitted");

const openWorldSource = fs.readFileSync(new URL("../games/last-light/open-world-ai.js", import.meta.url), "utf8");
const aiContext = { window: {}, Math };
new vm.Script(openWorldSource).runInNewContext(aiContext);
const AI = aiContext.window.LastLightOpenWorld;
const hordeZombie={x:80,y:80,ai:{state:"wander",alert:0,search:0,lastKnown:null,wander:null,wanderTimer:0,seenGrace:0}};
const hordePlayer={x:260,y:120};
const hordeAwareness=AI.updateZombie(hordeZombie,hordePlayer,.1,{night:true,hordeActive:true,lineOfSight:()=>false});
assert.equal(hordeAwareness.state,"chase","active night horde keeps pursuing even when a warehouse blocks line of sight");
assert.equal(hordeAwareness.target.x,260,"horde pursuit tracks survivor X through occlusion");
assert.equal(hordeAwareness.target.y,120,"horde pursuit tracks survivor Y through occlusion");
assert(source.includes("hordeActive:firstNightActive()||s.hordeEventActive"),"first-night and active-wave updates enable persistent horde pursuit");
const wallPath=AI.findPath({x:40,y:120},{x:280,y:120},{width:320,height:240,cellSize:20,goalRadius:20,maxNodes:1200,blocked:(x,y)=>x>=120&&x<=180&&y<180});
assert(wallPath.length>0,"A* finds a route around a warehouse-like blocking wall");
assert(wallPath.some(point=>point.y>=180)&&wallPath.every(point=>!(point.x>=120&&point.x<=180&&point.y<180)),"path routes around the wall through the clear southern lane without cutting corners");
const shelfPath=AI.findPath({x:40,y:100},{x:220,y:100},{width:280,height:200,cellSize:20,goalRadius:20,maxNodes:1200,blocked:(x,y)=>Math.hypot(x-140,y-100)<30});
assert(shelfPath.length>0&&shelfPath.every(point=>Math.hypot(point.x-140,point.y-100)>=30),"indoor path routes around a central shelf obstacle");
assert(source.includes("function zombieWaypoint")&&source.includes("ai.findPath(z,target")&&source.includes("awareness.state==='chase'&&d<=44"),"zombie movement uses cached obstacle paths and can attack at the 40px stalemate distance");
assert.equal(AI.CONFIG.maxZombies, 100, "world population cap must be 100");
assert.equal(AI.CONFIG.sightNight, Math.round(AI.CONFIG.sightDay * .55), "night sight must be about 55 percent of daytime sight");
assert.deepEqual(JSON.parse(JSON.stringify(AI.CONFIG.noise)), {walk:60,gather:140,melee:180,gun:520}, "noise radii must match synthesis pack");
let probe = {x:0,y:0}, target = {x:250,y:0};
let p = AI.updateZombie(probe,target,.4,{night:false});
assert.equal(p.state,"alert","visible player first creates alert state");
p = AI.updateZombie(probe,target,.4,{night:false});
assert.equal(p.state,"chase","alert accumulation transitions to chase");
target = {x:1000,y:0};
p = AI.updateZombie(probe,target,3.6,{night:false});
assert.equal(p.state,"wander","lost target returns to wandering after 3.5 seconds");
AI.emitNoise(0,0,"walk");
AI.emitNoise(10,10,"gun");
assert(AI.getNoises().some(n=>n.kind==="gun"&&n.radius===520),"AI exposes live gunfire noise events for the expanding sound-wave renderer");
assert(AI.CONFIG.noise.gun>AI.CONFIG.noise.melee && AI.CONFIG.noise.melee>AI.CONFIG.noise.gather && AI.CONFIG.noise.gather>AI.CONFIG.noise.walk,"gunfire is the loudest noise source");
assert(source.includes("ow?ow.randomSpawnPoint") && source.includes("ow?ow.chooseSpecial"),"random world spawn and weighted special selection are integrated");
assert(source.includes("activeZombies().length>=(ow?ow.CONFIG.maxZombies:100)") && source.includes("Math.min(cfg.cap,typeof LastLightOpenWorld"),"ordinary and event spawns respect shared population cap");
assert(source.includes("LastLightOpenWorld.updateZombie") && source.includes("LastLightOpenWorld.emitNoise(p.x,p.y,gun?'gun':'melee')"),"perception AI and gun/melee noise are wired into gameplay");
assert(source.includes("camera.x=clamp(camera.x+") && source.includes("camera.y=clamp(camera.y+"),"camera is clamped to map boundaries");
assert(source.includes("state.hordeWarningTimer=8") && source.includes("state.hordeEventActive=true"),"horde event has an advance warning");



/* P1 regressions: atomic crafting, controls, help, and pause/save invariants. */
const recipeHelperStart=source.indexOf("function recipeReason("),recipeHelperEnd=source.indexOf("\nfunction canWall(",recipeHelperStart);
assert(recipeHelperStart>=0&&recipeHelperEnd>recipeHelperStart,"recipe validation and transaction helpers exist");
const recipeHelperSource=source.slice(recipeHelperStart,recipeHelperEnd);
const recipeState={inv:{food:0,wood:6,med:2},builds:0,crafts:0};
const recipeMessages=[];let recipeRefreshes=0,recipeSaves=0;
const recipeContext={dead:false,state:recipeState,recipes:[{name:"急救包 ×1",cost:{food:1,wood:1},ok:()=>true,apply(){recipeState.inv.med++},scoreType:"craft"}],
 labels:{food:"食物",wood:"木材"},RESOURCE_SPRITES:{food:"food",wood:"wood"},itemIcon:()=>"",toast:m=>recipeMessages.push(m),craft:()=>{recipeRefreshes++},sound(){},save(){recipeSaves++},updateHud(){},ammoSystem:null};
new vm.Script(recipeHelperSource+"\nglobalThis.__recipeReason=recipeReason;globalThis.__recipeButton=recipeButton;globalThis.__craftRecipe=craftRecipe;").runInNewContext(recipeContext);
assert(recipeContext.__recipeReason(recipeContext.recipes[0],0).includes("食物 缺 1"),"recipe panel reports the exact missing food amount");
assert(recipeContext.__recipeButton(recipeContext.recipes[0],0).includes("disabled"),"recipe button is disabled when any required material is missing");
assert.equal(recipeContext.__craftRecipe(0),false,"server-side-equivalent click guard rejects insufficient recipe materials");
assert.deepEqual(recipeState.inv,{food:0,wood:6,med:2},"failed medkit craft leaves every ingredient and output unchanged");
assert(recipeMessages.some(m=>m.includes("食物 缺 1")),"failed craft gives a clear second-check message");
recipeState.inv.food=1;
assert.equal(recipeContext.__craftRecipe(0),true,"medkit craft succeeds when all required materials exist");
assert.deepEqual(recipeState.inv,{food:0,wood:5,med:3},"successful medkit craft deducts exactly one food and one wood and grants exactly one medkit");
assert.equal(recipeState.crafts,1,"successful recipe increments crafting count exactly once");

const reloadStart=source.indexOf("function reload("),reloadEnd=source.indexOf("\nfunction finishReload(",reloadStart);
assert(reloadStart>=0&&reloadEnd>reloadStart,"reload handler exists");
const reloadContext={paused:false,dead:false,state:{weapon:1,magazine:7,inv:{ammo:12}},toast:m=>recipeMessages.push(m)};
new vm.Script(source.slice(reloadStart,reloadEnd)+"\nglobalThis.__reload=reload;").runInNewContext(reloadContext);
reloadContext.__reload();
assert.equal(reloadContext.state.magazine,7,"melee reload attempt never changes ammunition");
assert.equal(reloadContext.state.inv.ammo,12,"melee reload attempt never consumes reserve ammunition");
assert(recipeMessages.some(m=>m.includes("近战武器，无需换弹")),"melee reload attempt explains that melee weapons do not reload");

assert(source.includes("function modal(content){paused=true;sprintHeld=false;resetTransient();"),"all modal panels explicitly pause the simulation before resetting controls");
assert(source.includes("function inventoryMenu(){if(!state)return;paused=true;sprintHeld=false;"),"opening inventory explicitly pauses game time");
assert(source.includes("if(!paused&&!dead){if(hitstop>0)")&&source.includes("updateWarning();draw();requestAnimationFrame(loop)"),"simulation update is gated while any modal is open");
assert(source.includes('id="saveStatus"')&&source.includes("已保存 · '+stamp")&&source.includes("保存失败"),"manual save reports success or failure in a persistent pause-menu status line");
assert(html.includes("#keyhelp{")&&html.includes("pointer-events:auto;z-index:4")&&source.includes("$('keyhelpToggle').onclick"),"operation help control is clickable above the HUD and exposes an expanded state");
assert(source.includes("sprintHeld=false;updateSprintButton()")&&source.includes("sprintHeld=true;updateSprintButton()"),"sprint state resets on pause and is activated only while a hold is active");
assert(source.includes("if(k==='shift'&&!paused&&!dead){sprintHeld=true")&&source.includes("if(k==='shift'&&sprintHeld){sprintHeld=false"),"keyboard Shift starts sprint on keydown and stops on keyup");
assert(source.includes("pointerdown',e=>{if(paused||dead)return;e.preventDefault();sprintHeld=true")&&source.includes("['pointerup','pointercancel','lostpointercapture']"),"mobile sprint button uses press-and-hold pointer lifecycle");
assert(source.includes("let sprint=!!sprintHeld&&p.en>8,speed=(sprint?165:110)")&&source.includes("p.en=sprint?Math.max(0,p.en-dt*17)"),"held sprint increases movement speed and drains stamina");
assert(source.includes("function resetTransient(){")&&source.includes("sprintHeld=false;updateSprintButton()"),"death and return-to-title transient reset clears sprint state");


/* P2 regressions: HUD layout, continuous controls, night readability, sound and tutorial. */
assert(html.includes('id="minimap" width="224" height="168"')&&html.includes('id="mapZoom"'),"minimap backing resolution is increased and a zoom control is present");
assert(source.includes("miniZoom=miniZoom===1?1.5:miniZoom===1.5?2:1")&&source.includes("worldW=W/zoom,worldH=H/zoom"),"minimap zoom cycles through full-map, 1.5x and 2x player-centered views");
assert(buildingSource.includes("offsetX=0,offsetY=0")&&buildingSource.includes("(b.x-offsetX)*sx"),"building pins are offset correctly when the minimap is zoomed");
assert(html.includes("#minimap{width:clamp(124px,28vw,190px)")&&html.includes("@media(min-width:750px)")&&html.includes("#objective{top:calc(236px"),"desktop HUD uses fixed reserved layout and responsive minimap sizing");
assert(html.includes("@media(max-width:749px)")&&html.includes("width:clamp(116px,34vw,150px)")&&html.includes("#bottomHud{bottom:calc(220px"),"narrow screens enlarge the minimap within available width and keep prompts above action buttons");

assert(source.includes("window.addEventListener('pointermove',e=>{if(e.pointerId===joy)stickMove(e)}")&&source.includes("window.addEventListener('pointerup',releaseStick)")&&source.includes("window.addEventListener('pointercancel',releaseStick)"),"joystick follows pointer movement globally and releases cleanly when touch ends");
assert(html.includes("#stick{z-index:3;touch-action:none;overscroll-behavior:contain")&&html.includes("#knob{pointer-events:none}"),"mobile joystick owns its touch gesture without knob hit-testing interference");
assert(source.includes("keys.w||keys.arrowup")&&source.includes("keys.s||keys.arrowdown")&&source.includes("keys.a||keys.arrowleft")&&source.includes("keys.d||keys.arrowright")&&source.includes("shift(p,mx*speed*dt,my*speed*dt"),"holding WASD continuously moves the player using frame delta");
assert(source.includes("[' ','arrowup','arrowdown','arrowleft','arrowright','w','a','s','d'].includes(k)")&&source.includes("window.addEventListener('keyup',e=>{let k=e.key.toLowerCase();keys[k]=false"),"WASD keydown prevents browser defaults and keyup stops movement");

assert(source.includes("营火材料：木材缺 '+missingWood+' 份 · 石料缺 '+missingStone+' 份"),"camp construction objective shows exact missing wood and stone quantities");
assert(source.includes("配方固定；开局物资、每日任务与废墟掉落可能随机变化"),"main-menu copy distinguishes fixed recipes from randomized run content");
source.includes("补足 4 份木材，按 B 建造一堵木围栏")
assert(source.includes("营火已免费点燃，升级需木材 20 + 石料 10")&&source.includes("state.tutorialLeftCamp"),"tutorial explains the free campfire and its upgrade costs and requires a return-to-camp step");
assert(source.includes("完成后空投补给自动到账")&&source.includes("任务奖励自动到账"),"radio and tutorial explicitly explain automatic task reward delivery");

assert(source.includes("function drawNightThreats()")&&source.includes("dist(z,light)>145")&&source.includes("dist(z,camp)>190")&&source.includes("drawNightThreats()}"),"night outlines and health bars are restricted to the existing 145px player light or 190px camp light");
assert(source.includes("ctx.arc(cx,cy,190,0,Math.PI*2)")&&source.includes("ctx.arc(cx,cy,132,0,Math.PI*2)")&&source.includes("juice.drawCampfireLight(ctx,cx,cy,state.elapsed)"),"campfire gets a stronger cached-cost glow without increasing its existing light radius");
assert(source.includes("ctx.fillRect(o.x-22,o.y-47,44,7)")&&source.includes("42*Math.max(0,o.hp/o.max)"),"infected health bars are larger and higher contrast");
assert(html.includes('id="damageDirection"')&&source.includes("function showDamageDirection")&&source.includes("showDamageDirection(z.x,z.y)")&&source.includes("showDamageDirection(shot.x,shot.y)"),"melee, acid and explosion hits show the incoming damage direction");
assert(source.includes("damageDirectionTimer=1.15")&&source.includes("damageDirectionTimer===0)$('damageDirection').classList.remove('show')"),"damage direction indicator expires cleanly");

assert(source.includes("function startMusic()")&&source.includes("setInterval(tick,720)")&&source.includes("function stopMusic()")&&source.includes("function toggleAudio()"),"procedural ambient music can start, loop and stop without audio assets");
assert(source.includes("id=\"audioToggle\"")&&source.includes("id=\"audioPause\"")&&source.includes("updateAudioButtons()"),"audio toggle is available on the main menu and pause menu");
assert(source.includes("sound(k==='food'?740:560,.055,'sine')")&&source.includes("sound(185,.24,'sawtooth')")&&source.includes("sound(gun?110:170"),"pickup, night warning and attack events have sound effects");
assert(source.includes("soundEnabled=true")&&source.includes("if(!soundEnabled)return"),"one audio toggle mutes both music and sound effects");

assert(source.includes("function update(dt){if(paused||dead||!state)return;let s=state,p=s.p;"),"game simulation cannot advance through a direct update call while a modal is open");
assert(html.includes("#controls{z-index:3}")&&html.includes("#keyhelp{z-index:4;bottom:calc(148px")&&html.includes("min-height:32px;min-width:104px"),"operation help toggle is raised above touch controls with a usable hit target");
assert(source.includes("document.body.classList.toggle('south-edge'")&&html.includes(".south-edge #bottomHud{bottom:calc(270px") ,"resource HUD shifts upward only when the camera is clamped at the southern world edge");

for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
