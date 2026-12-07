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
const characterSource = fs.readFileSync("games/last-light/character-renderer.js", "utf8");
const environmentSource = fs.readFileSync("games/last-light/environment-2p5d.js", "utf8");
const round4Source = fs.readFileSync("games/last-light/round4-system.js", "utf8");
new vm.Script(juiceSource, { filename: "juicefx.js" });
new vm.Script(emberSource, { filename: "ember-system.js" });
new vm.Script(characterSource, { filename: "character-renderer.js" });
new vm.Script(environmentSource, { filename: "environment-2p5d.js" });
new vm.Script(round4Source, { filename: "round4-system.js" });

const r4Context = { window: {} };
new vm.Script(round4Source).runInNewContext(r4Context);
const R4 = r4Context.window.LastLightR4;
assert(R4, "Round-four systems must be exported");
const characterContext = { window: {} };
new vm.Script(characterSource).runInNewContext(characterContext);
assert(characterContext.window.LastLightCharacter?.draw, "2.5D character renderer must be exported");
const environmentContext = { window: {} };
new vm.Script(environmentSource).runInNewContext(environmentContext);
const Environment2D = environmentContext.window.LastLightEnvironment;
assert(Environment2D?.drawTree && Environment2D?.drawRuin && Environment2D?.drawLoot, "2.5D environment renderer must be exported");

const emberContext = {};
new vm.Script(emberSource).runInNewContext(emberContext);
const Ember = emberContext.EmberSystem;
assert(Ember, "EmberSystem must be exported to the browser global");

const canvasContext = {
  save() {}, restore() {}, clearRect() {}, fillRect() {}, beginPath() {},
  ellipse() {}, fill() {}, arc() {}, drawImage() {}, translate() {}, scale() {},
  strokeText() {}, fillText() {}, createRadialGradient() { return { addColorStop() {} }; }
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
juice.update(0.4);
assert.equal(juice.damageNumbers.length, 0, "damage numbers expire after 0.4 seconds");
juice.resizeViewport(640, 480);
assert.equal(juice.nightCanvas.width, 640);
assert.equal(juice.nightCanvas.height, 480);

const ammoProbe = new Ember.AmmoSystem();
const sevenShotsFire = Array.from({ length: 7 }, () => ammoProbe.fire()).every(Boolean);
const eighthShotBlocked = !ammoProbe.fire();
const reloadStarted = ammoProbe.reload();
const reloadFinished = ammoProbe.update(1.2);
const cappedSpawn = Ember.pickSpawnType(5, { bomber: 2, crawler: 4, spitter: 2 }, () => 0);
const firstAvailableSpecial = Ember.pickSpawnType(5, { bomber: 0, crawler: 0, spitter: 0 }, () => 0);

const dayOneWaveSizes = [R4.buildWave(1,0).length,R4.buildWave(1,1).length];
const dayThreeWaveSizes = [R4.buildWave(3,0).length,R4.buildWave(3,1).length,R4.buildWave(3,2).length];
const dayThreeWave = R4.buildWave(3,2);
const dayFiveThirdWave = R4.buildWave(5,2);
const waveState = { minutes:1140, zombies:[], p:{x:1200,y:950}, weapon:0, inv:{scrap:0} };
const spawnEvents = [];
const firstWaveState = R4.updateSpawnSchedule(waveState,0.05,true,1,e=>spawnEvents.push(e));
const secondWaveState = R4.updateSpawnSchedule(waveState,25,true,1,e=>spawnEvents.push(e));
const oldRoundThreeSave = {version:1,weapon:2,campLevel:0,magazine:7,magCapacity:7,inv:{ammo:12,scrap:0},p:{x:1200,y:950},nodes:[],ruins:[],zombies:[],walls:[]};
R4.ensureState(oldRoundThreeSave);
const pistolMergeState = {weapon:2,campLevel:0,inv:{scrap:0}};
R4.ensureState(pistolMergeState);
R4.addWeapon(pistolMergeState,'pistol');
const pistolMergeOne = R4.mergeWeapon(pistolMergeState,'pistol');
const pistolPlusOneStats = R4.weaponStats(pistolMergeState);
const partState = {weapon:2,campLevel:0,inv:{scrap:0}};
R4.ensureState(partState);
partState.round4.parts={barrel:1,magazine:1,sight:1,grip:1};
const partOne=R4.installPart(partState,'barrel');
const partTwo=R4.installPart(partState,'magazine');
const partThree=R4.installPart(partState,'sight');
const partFour=R4.installPart(partState,'grip');
const partStats=R4.weaponStats(partState);
const shotgunState={weapon:3,campLevel:0,inv:{scrap:0}};
R4.ensureState(shotgunState);
shotgunState.round4.weaponStock.shotgun=[0,0];
const shotgunMerge=R4.mergeWeapon(shotgunState,'shotgun');
const shotgunStats=R4.weaponStats(shotgunState);
const noDowngradeState={weapon:2,campLevel:0,inv:{scrap:0}};
R4.ensureState(noDowngradeState);
noDowngradeState.round4.weaponStock.pistol=[2,0,0];
noDowngradeState.round4.weaponLevels.pistol=2;
const noDowngradeMerge=R4.mergeWeapon(noDowngradeState,'pistol');
const lootState={weapon:0,inv:{scrap:0}};
R4.ensureState(lootState);
const rareDrop=R4.addDrop(lootState,{kind:'rare',itemId:'ember-core',rarity:2},100,120);
const rarePickup=R4.pickupDrop(lootState,rareDrop);
const duplicateDrop=R4.addDrop(lootState,{kind:'rare',itemId:'ember-core',rarity:2},100,120);
const duplicatePickup=R4.pickupDrop(lootState,duplicateDrop);
const deterministicSpawnState={p:{x:1200,y:950},weapon:0};
R4.ensureState(deterministicSpawnState);
const deterministicSpawnPoint=R4.nextSpawnPoint(deterministicSpawnState,2400,1900,()=>false);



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
  ["save schema remains version 1", source.includes("return {version:1,tutorialStep:0")],
  ["old saves migrate missing tutorial state", source.includes("if(!Number.isInteger(state.tutorialStep))state.tutorialStep=0")],
  ["60-second first-day safe period", source.includes("s.elapsed>=60")],
  ["day 1-5 enemy caps are 5/6/7/8/9", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).maxOnScreen === [5,6,7,8,9][i])],
  ["first-day contact damage is reduced", Ember.DIFFICULTY[1].dmgDay === 2 && Ember.DIFFICULTY[1].dmgNight === 4],
  ["player hurt invulnerability exists", source.includes("hurtTimer=Ember.CONSTANTS.PLAYER_IFRAME") && Ember.CONSTANTS.PLAYER_IFRAME === 1.05],
  ["camp repels enemies within revised safety radius", source.includes("CAMPFIRE_REPEL_RADIUS+(s.campLevel>=2?20:0)") && Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS === 150 && source.includes("let cx=home.x+27,cy=home.y+8")],
  ["camp regeneration uses 130px radius and 1.4hp/s", source.includes("CAMPFIRE_HEAL_RADIUS") && Ember.CONSTANTS.CAMPFIRE_HEAL_RADIUS === 130 && Ember.CONSTANTS.CAMPFIRE_HEAL_RATE === 1.4],
  ["empty gun attack does not consume ammo", source.includes("hasGun&&!target")],
  ["ESC toggles pause and resume", source.includes("sessionStarted&&paused&&!dead")],
  ["full needs block consumable use", source.includes("p.hp>=99&&p.food>=99")],
  ["stamina sprint implemented", source.includes("keys.shift&&p.en>8")],
  ["food drain is configured at 0.30 per second", source.includes("Ember.CONSTANTS.HUNGER_RATE") && Ember.CONSTANTS.HUNGER_RATE === 0.30],
  ["fixed crafting recipe disclosure", source.includes("固定配方：废铁 7、木材 4 · 伤害 48")],
  ["handgun recipe is fixed at scrap 7 + wood 4 and damage 48", source.includes("cost:{scrap:7,wood:4}") && source.includes("固定配方：废铁 7、木材 4 · 伤害 48")],
  ["barricade recipe and durability are fixed at 90", source.includes("cost:{wood:5,stone:2}") && source.includes("固定配方：木材 5、石料 2 · 耐久 90") && source.includes("BARRICADE_HP") && Ember.CONSTANTS.BARRICADE_HP === 90],
  ["mobile sprint control and heal priority are visible", html.includes('id="sprint"') && source.includes("keys.shift=true") && html.includes("H 补给：生命低于 85 优先急救包，否则使用食物")],
  ["depleted resource states rendered", source.includes("n.stock<=0")],
  ["enemy approach warning names special infected", source.includes("names[enemyTarget.type]") && source.includes(" 接近")],
  ["tutorial steps present", source.includes("教学 1/4") && source.includes("教学 4/4")],
  ["camp objective navigates toward missing wood or stone", source.includes("nearestResource('tree')") && source.includes("nearestResource('rock')") && source.includes("营火还缺木材") && source.includes("营火还缺石料")],
  ["day two enemy cap is six", Ember.getDayConfig(2).maxOnScreen === 6],
  ["daytime wander uses a two-enemy cap and 40-second interval", source.includes("R4.updateSpawnSchedule") && round4Source.includes("DAY_WANDER_CAP:2") && round4Source.includes("DAY_WANDER_INTERVAL:40")],
  ["camp heals at revised rate and shows visible feedback", source.includes("CAMPFIRE_HEAL_RADIUS") && source.includes("CAMPFIRE_HEAL_RATE") && source.includes("regen.toFixed(1)")],
  ["healing blocks displayed full state", source.includes("p.hp>=99&&p.food>=99") && source.includes("function heal()")],
  ["food fallback explicitly says it does not heal", source.includes("没有急救包：吃食物不回血")],
  ["depleted trees render as cut stumps with growth rings", environmentSource.includes("if (stock <= 0)") && environmentSource.includes("年轮细线")],
  ["trees use layered trunk sides, branches and canopy highlights", environmentSource.includes("树干侧面") && environmentSource.includes("枯干分支") && environmentSource.includes("顶部高光小簇")],
  ["berry bushes render crisp red berries with highlights", environmentSource.includes("berryCount") && environmentSource.includes("#d92323") && environmentSource.includes("#ffffff")],
  ["safe prep warning replaces enemy warning", source.includes("安全准备期")],
  ["tutorial enemy spawns nearby with speed fallback", source.includes("Math.cos(a)*82") && source.includes("zombieSpeed(z.type)*.65") && source.includes("s.elapsed-(z.born||s.elapsed)>12")],
  ["hit flash and individual damage labels are visible", source.includes("target.flash=.06") && source.includes("单次 -")],
  ["normal floaters persist for 1.8 seconds and damage popups use JuiceFX", source.includes("life:1.8,maxLife:1.8") && juiceSource.includes("life: 0.4") && source.includes("juice.spawnDamageNumber")],
  ["camp ring matches revised 150px base radius plus level-two bonus", source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS+(state.campLevel>=2?20:0)")],
  ["barricade recipe disclosure matches 90 durability", source.includes("基础路障耐久 90")],

  ["day health curve is 48, 48, 58, 64, 70", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).hp === [48,48,58,64,70][i])],
  ["speed multiplier curve is 100, 101, 102, 103, 104 percent", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).speedMul === [1,1.01,1.02,1.03,1.04][i])],
  ["food kill drop probability is ten percent", emberSource.includes("r() < 0.10") && Ember.CONSTANTS.FOOD_DROP_CHANCE === 0.10],
  ["enemy and crate ammo drops are fixed at one round", Ember.rollDrops("normal",()=>0.99)[0].amount === 1 && Ember.rollDrops("bomber",()=>0)[0].amount === 1 && source.includes("let a=1+Math.floor(rand(0,3)),b=1;")],
  ["base magazine starts at seven and legacy eight-round saves migrate", source.includes("magazine:7,magCapacity:7") && source.includes("state.magCapacity===8") && Ember.CONSTANTS.MAG_SIZE === 7],
  ["reload duration is 1.2 seconds and consumes reserve through AmmoSystem", source.includes("Ember.CONSTANTS.RELOAD_TIME") && source.includes("state.magazine+=take;state.inv.ammo-=take")],
  ["ammo HUD shows magazine and reserve", html.includes('id="ammoHud"') && source.includes("弹匣 '+s.magazine")],
  ["reload can be triggered by keyboard and touch button", source.includes("if(k==='r')reload()") && html.includes('id="reloadBtn"')],
  ["camp level two upgrade cost and radius benefit", source.includes("lv===1?{wood:20,stone:10}") && source.includes("state.campLevel>=2?20:0")],
  ["camp level three upgrade cost and regeneration benefit", source.includes("lv===2?{wood:40,stone:25,scrap:15}") && source.includes("s.campLevel>=3?.8:0")],
  ["spike barricade and extended magazine blueprints unlock by camp level", source.includes("state.campLevel>=2&&state.walls.length<35") && source.includes("state.campLevel>=3&&state.magCapacity<12")],
  ["daily radio task can be accepted, abandoned and completed", source.includes("function interactRadio()") && source.includes("status==='abandoned'") && source.includes("function completeDailyTask()")],
  ["daily task rewards include scrap, ammo and medkit", source.includes("gain('scrap',scrap)") && source.includes("gain('ammo',3+Math.floor") && source.includes("gain('med',1)")],
  ["daily medical task has a directional ruin target", source.includes("type:'medical',x:site.x,y:site.y") && source.includes("arrowTo(q)")],
  ["suicide infected uses configured player and barricade blast damage", source.includes("自爆者预警") && source.includes("bomber.explodeDamage") && source.includes("bomber.explodeDamageBarricade") && Ember.SPECIAL_TYPES.bomber.explodeDamageBarricade === 60],
  ["crawler infected bypasses barricades", source.includes("z.type==='crawler'?null:s.walls.find") && source.includes("z.type!=='crawler'")],
  ["acid infected launches damaging projectiles", source.includes("喷酸者锁定") && source.includes("acidShots.push") && source.includes("酸液 -")],
  ["special infected have visual labels", source.includes("suicide:'自爆者',crawler:'爬行者',acid:'喷酸者'")],
  ["combat critical and kill trauma tiers are present", source.includes("addTrauma(critical?.8:.3,critical?12:4)") && source.includes("addTrauma(.8,12)")],
  ["existing four-step tutorial and ESC/C/H controls remain", source.includes("教学 1/4") && source.includes("教学 4/4") && source.includes("k==='escape'") && source.includes("k==='c')craft()") && source.includes("k==='h')heal()")],
  ["save key and schema remain unchanged with migration defaults", source.includes("SAVE='last-light-survival-v1'") && source.includes("if(!Number.isFinite(state.magazine))") && source.includes("if(!Number.isInteger(state.campLevel))")],
  ["attack button switches to reload for either firearm", source.includes("isFirearm()?(s.magazine>0?' 射击':' 换弹')")],
  ["camp collision and healing use the exact visible ring center", source.includes("home.x+27,y:home.y+8") && source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS")],
  ["magazine HUD has visible positioned overlay styling", html.includes("#ammoHud{position:absolute") && html.includes("id=\"ammoHud\"")],
  ["35ms hitstop freezes simulation while deterministic wave scheduling replaces random spawns", source.includes("triggerHitstop(35)") && source.includes("juice.update(dt)") && source.includes("if(hitstop>0)return;") && source.includes("R4.updateSpawnSchedule")],
  ["trauma shake uses squared trauma with 14px maximum offset", source.includes("function addTrauma(amount,maxOffset){juice.addTrauma(amount)}") && juiceSource.includes("this.trauma * this.trauma") && juiceSource.includes("this.maxOffset = 14")],
  ["250px/s knockback decays by 0.85 each frame", source.includes("speed=250") && source.includes("v.x*=.85;v.y*=.85")],
  ["impact particles emit at 100-300px/s for 0.3s", source.includes("juice.spawnParticles") && juiceSource.includes("100 + Math.random() * 200") && juiceSource.includes("life: 0.3")],
  ["offscreen blood buffer keeps at most 100 ground marks", juiceSource.includes("maxBloodDecals = 100") && juiceSource.includes("_drawBloodDecal") && source.includes("juice.drawBlood(ctx)")],
  ["white hit flash routes actor rendering through JuiceFX", source.includes("target.flash=.06") && source.includes("juice.drawWithFlash") && juiceSource.includes("brightness(0) invert(1)")],
  ["damage numbers pop at 1.4x and rise 30px over 0.4s", juiceSource.includes("life: 0.4") && juiceSource.includes("d.y -= (30 / d.maxLife)") && juiceSource.includes("1.4 - 0.4 * progress")],
  ["player damage vignette is 0.35 red and fades in 0.25 seconds", source.includes("juice.triggerDamageVignette()") && juiceSource.includes("vignetteMaxDuration = 0.25") && juiceSource.includes("* 0.35")],
  ["camp fire breathes with the specified 180px radial gradient", source.includes("juice.drawCampfireLight(ctx,cx,cy,state.elapsed)") && juiceSource.includes("180 + Math.sin(t * 8) * 8") && juiceSource.includes("#ffaa33")],
  ["night mask cuts camp and headlamp holes then restores source-over", source.includes("juice.drawNightMask(ctx,vw,vh,holes,dark)") && juiceSource.includes("destination-out") && juiceSource.includes("source-over")],
  ["2.5D environment shadows use offset soft ellipses", environmentSource.includes("function drawShadow(ctx") && environmentSource.includes("envEllipse(ctx, x + rx * 0.15")],
  ["grass dirt and stone use cached low-noise patterns", source.includes("materialPatterns={grass:makePattern") && source.includes("dirt:makePattern") && source.includes("stone:makePattern")],
  ["footstep particles vary by grass dirt and stone surface", source.includes("function stepParticle(p)") && source.includes("road?'#aab5b0':dirt?'#a58b69':'#9aa77c'")],
  ["player headlamp is oriented along the character forward axis", characterSource.includes("ctx.arc(8, 0, 160") && characterSource.includes("rgba(255, 245, 200, 0.35)")],
  ["Gemini renderer includes distinct crawler, suicide and acid silhouettes", characterSource.includes("type === 'suicide'") && characterSource.includes("type === 'crawler'") && characterSource.includes("type === 'acid'")],
  ["acid infected emits animated toxic gas particles", source.includes("z.type==='acid'&&Math.random()<dt*5") && source.includes("color:'#a8df73'")],
  ["explosions trigger their own impact sound", source.includes("sound(75,.22,'sawtooth')")],
  ["environment module exports distinct 2.5D tree rock bush and crate models", ["drawTree","drawRock","drawBush","drawCrate"].every(k=>typeof Environment2D[k]==="function")],
  ["character renderer separates feet arms torso and head in a local forward-facing layer", characterSource.includes("双脚") && characterSource.includes("左臂") && characterSource.includes("头部") && characterSource.includes("ellipse(-4 + walkStep")],
  ["hit squash spring remains active with layered character scaling", source.includes("w=55,zeta=.9") && characterSource.includes("ctx.scale(1 + squash, 1 - squash)")],
  ["gun barrel recoils and springs back in the 2.5D hand layer", source.includes("gunRecoil=8") && source.includes("gunRecoil=Math.max(0,gunRecoil-dt*110)") && characterSource.includes("const rx = -recoil * 6") && characterSource.includes("rwx = 10 + rx")],
  ["gather tool swings at 10Hz and shakes its 2.5D resource model", characterSource.includes("Math.sin((0.3 - gAnim) * Math.PI * 2 * 10)") && source.includes("gatherTarget===n&&gatherAnim>0") && source.includes("Math.sin((.3-gatherAnim)*Math.PI*2*10)*.61")],
  ["death animation rotates 90 degrees, shrinks and fades over 0.3 seconds", source.includes("progress*Math.PI/2") && source.includes("life:.3,maxLife:.3") && source.includes("globalAlpha=(c.life/c.maxLife)*.48")],
  ["new visual effects stay outside the version-1 saved state", source.includes("hitSquashValues=new WeakMap()") && source.includes("playerFlashTimer=0") && !source.includes("p.flash") && !source.includes("p.hitSquash") && !source.includes("o.hitSquash")],
  ["all external modules load before the inline game", ["juicefx.js","ember-system.js","round4-system.js","character-renderer.js","environment-2p5d.js"].every(name=>html.includes('<script src="./'+name+'"></script>'))],
  ["day five is the intended cap and speed peak", Ember.getDayConfig(5).maxOnScreen === 9 && Ember.getDayConfig(5).hp === 70 && Ember.getDayConfig(5).dmgNight === 7 && Ember.getDayConfig(5).speedMul === 1.04],
  ["day six extrapolates beyond the fixed table", Ember.getDayConfig(6).maxOnScreen === 10 && Ember.getDayConfig(6).hp === 76 && R4.screenCap(6)===10],
  ["spitter uses 200px range, 6 damage, 2.8s interval and 0.4s acid resistance", Ember.SPECIAL_TYPES.spitter.range === 200 && Ember.SPECIAL_TYPES.spitter.acidDamage === 6 && Ember.SPECIAL_TYPES.spitter.fireInterval === 2.8 && Ember.SPECIAL_TYPES.spitter.acidResistTime === 0.4 && source.includes("acidResistTimer=Ember.SPECIAL_TYPES.spitter.acidResistTime")],
  ["crawler vault slows to 110 percent for half a second", Ember.SPECIAL_TYPES.crawler.vaultSpeedMul === 1.10 && Ember.SPECIAL_TYPES.crawler.vaultDuration === 0.5 && source.includes("z.vaultTimer=Ember.SPECIAL_TYPES.crawler.vaultDuration")],
  ["AmmoSystem default magazine is seven rounds", new Ember.AmmoSystem().magSize === 7],
  ["AmmoSystem fires exactly seven rounds and completes a 1.2s reload", sevenShotsFire && eighthShotBlocked && reloadStarted && reloadFinished && ammoProbe.ammo === 7],
  ["Ember special spawn selector respects per-type caps", cappedSpawn === "normal" && firstAvailableSpecial === "bomber"],
  ["JuiceFX updates viewport canvas independently from world blood canvas", juice.nightCanvas.width === 640 && juice.nightCanvas.height === 480 && juice.bloodCanvas.width === 2400 && juice.bloodCanvas.height === 1900],
  ["round-four movement speeds are 78/112/55px per second", R4.infectedSpeed('walker',1)===78 && R4.infectedSpeed('runner',1)===112 && R4.infectedSpeed('crawler',1)===55],
  ["round-four day caps are 5/6/7/8/9", [1,2,3,4,5].every((d,i)=>R4.CONFIG.SCREEN_CAPS[i]===[5,6,7,8,9][i])],
  ["nightly target counts and wave counts match the approved curve", [1,2,3,4,5].every((d,i)=>R4.nightTarget(d)===[18,24,32,40,50][i]) && [1,2,3,4,5].every((d,i)=>R4.waveCount(d)===[2,2,3,3,3][i])],
  ["first two nights contain two waves of nine and twelve enemies", JSON.stringify(dayOneWaveSizes)==='[9,9]' && R4.buildWave(2,0).length===12 && R4.buildWave(2,1).length===12],
  ["day three waves total 32 and wave three includes one elite", JSON.stringify(dayThreeWaveSizes)==='[10,11,11]' && dayThreeWave.filter(z=>z.elite&&z.type==='brute').length===1],
  ["day five wave three has one elite and 17 queued enemies", dayFiveThirdWave.length===17 && dayFiveThirdWave.filter(z=>z.elite).length===1 && characterSource.includes("o.elite") && characterSource.includes("rgba(192, 132, 252, 0.9)")],
  ["night scheduler starts wave one immediately and schedules wave two at 25 seconds", firstWaveState.waveIndex===1 && spawnEvents.length===2 && secondWaveState.waveIndex===2],
  ["spawn points follow deterministic eight-direction sectors", deterministicSpawnPoint.sector===0 && deterministicSpawnPoint.x===1560 && deterministicSpawnPoint.y===950],
  ["ordinary kill rarity weights are white 65 blue 28 purple 7", R4.rollRarity('kill',()=>0.64)===0 && R4.rollRarity('kill',()=>0.65)===1 && R4.rollRarity('kill',()=>0.93)===2],
  ["chest rarity weights are white 70 blue 25 purple 5", R4.rollRarity('chest',()=>0.69)===0 && R4.rollRarity('chest',()=>0.70)===1 && R4.rollRarity('chest',()=>0.95)===2],
  ["elite drops are guaranteed blue with 15 percent purple", R4.rollRarity('elite',()=>0.149)===2 && R4.rollRarity('elite',()=>0.15)===1],
  ["blood-moon hook raises purple rarity to 20 percent without adding the event", R4.rollRarity('kill',()=>0.80,true)===2 && R4.CONFIG.BLOOD_MOON_RARITY_WEIGHTS[2]===0.20 && !source.includes("bloodMoonEvent")],
  ["seven rare item definitions are present", Object.keys(R4.RARE_ITEMS).length===7],
  ["normal kill and chest weapon-part chances are configurable", R4.CONFIG.PART_KILL_CHANCE===0.08 && R4.CONFIG.PART_CHEST_CHANCE===0.35],
  ["pistol merge +1 applies damage, fire-rate and magazine bonuses", pistolMergeOne.ok && pistolMergeOne.to===1 && pistolPlusOneStats.damage===55 && pistolPlusOneStats.fireRate===1.08 && pistolPlusOneStats.magSize===8],
  ["shotgun merge +1 applies 1.3 damage and +1 magazine without an unrequested fire-rate bonus", shotgunMerge.ok && shotgunStats.damage===39 && shotgunStats.magSize===5 && shotgunStats.fireRate===1],
  ["merging lower-grade copies never downgrades an equipped higher-grade weapon", noDowngradeMerge.ok && noDowngradeState.round4.weaponLevels.pistol===2],
  ["three firearm part slots install and a fourth is rejected", partOne.ok && partTwo.ok && partThree.ok && !partFour.ok && partStats.damage===56 && partStats.magSize===10 && partStats.critChance===0.2],
  ["rare-item pickup activates the item and duplicate pickup salvages scrap", rarePickup.ok && R4.hasRare(lootState,'ember-core') && duplicatePickup.duplicate && lootState.inv.scrap===2],
  ["old version-one saves gain round-four defaults without a schema bump", oldRoundThreeSave.version===1 && oldRoundThreeSave.round4.version===1 && oldRoundThreeSave.round4.weaponStock.pistol.includes(0)],
  ["workbench includes part assembly, merge buttons and rare item inventory", source.includes("data-part=") && source.includes("data-merge=") && source.includes("R4.rareItemCount(state)")],
  ["2.5D actors and scenery are y-sorted and use the Gemini modules", source.includes("Character2D.draw") && source.includes("Environment2D.drawRuin") && source.includes("actors.sort((a,b)=>a.y-b.y)")],
  ["environment objects include ruin tent campfire barricade and rare drop renderers", ["drawRuin","drawTent","drawCampfire","drawBarricade","drawLoot"].every(k=>typeof Environment2D[k]==="function")],
  ["round-four bloodmoon movement bonus is a hook on the rare emblem", source.includes("R4.hasRare(state,'bloodmoon-emblem')&&night()")],
  ["poison blade and ember core passive effects are wired into combat", source.includes("target.poisonTimer=3;target.poisonDps=6") && source.includes("R4.hasRare(state,'ember-core')")],
  ["all new modules are syntax checked and exported", !!R4 && !!characterContext.window.LastLightCharacter && !!Environment2D]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
