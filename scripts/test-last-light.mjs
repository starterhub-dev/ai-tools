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
const spriteSheets = Array.from({length:16}, (_,i) => fs.readFileSync(`games/last-light/assets/sprites-${i}.webp`));
const isWebP = bytes => bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
new vm.Script(juiceSource, { filename: "juicefx.js" });
new vm.Script(emberSource, { filename: "ember-system.js" });
new vm.Script(characterSource, { filename: "character-2p5d.js" });
new vm.Script(environmentSource, { filename: "environment-2p5d.js" });
new vm.Script(spriteSource, { filename: "sprite-atlas.js" });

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
  ["round-four day 1-5 active caps are 5/6/7/8/9", source.includes("cap:Math.min(9,4+day())") && [1,2,3,4,5].every((d,i)=>Math.min(9,4+d)===[5,6,7,8,9][i])],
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
  ["day two active infected cap is six", source.includes("cap:Math.min(9,4+day())") && Math.min(9,4+2) === 6],
  ["daytime roamers use the round-four 40-second interval", source.includes("s.spawn>=40&&s.zombies.length<2")],
  ["camp heals at revised rate and shows visible feedback", source.includes("CAMPFIRE_HEAL_RADIUS") && source.includes("CAMPFIRE_HEAL_RATE") && source.includes("regen.toFixed(1)")],
  ["healing blocks displayed full state", source.includes("p.hp>=99&&p.food>=99") && source.includes("function heal()")],
  ["food fallback explicitly says it does not heal", source.includes("没有急救包：吃食物不回血")],
  ["depleted trees use the dead-tree sprite with procedural fallback", source.includes("n.stock<=0") && environmentSource.includes("env-tree-dead")],
  ["living and depleted trees use distinct sprite variants", environmentSource.includes("env-tree-green") && environmentSource.includes("env-tree-dead")],
  ["berry bushes use the supplied environment sprite", environmentSource.includes("env-bush")],
  ["safe prep warning replaces enemy warning", source.includes("安全准备期")],
  ["tutorial enemy spawns nearby with speed fallback", source.includes("Math.cos(a)*82") && source.includes("zombieSpeed(z.type)*2.4") && source.includes("s.elapsed-(z.born||s.elapsed)>12")],
  ["hit flash and individual damage labels are visible", source.includes("target.flash=.06") && source.includes("单次 -")],
  ["normal floaters persist for 1.8 seconds and damage popups use JuiceFX", source.includes("life:1.8,maxLife:1.8") && juiceSource.includes("life: 0.4") && source.includes("juice.spawnDamageNumber")],
  ["camp ring matches revised 150px base radius plus level-two bonus", source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS+(state.campLevel>=2?20:0)")],
  ["barricade recipe disclosure matches 90 durability", source.includes("基础路障耐久 90")],

  ["day health curve is 48, 48, 58, 64, 70", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).hp === [48,48,58,64,70][i])],
  ["speed multiplier curve is 100, 102, 105, 108, 110 percent", [1,2,3,4,5].every((d,i)=>Ember.getDayConfig(d).speedMul === [1,1.02,1.05,1.08,1.10][i])],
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
  ["crawler infected bypasses fences and towers do not block movement", source.includes("z.type==='crawler'?null:[...s.walls,...(s.buildings||[]).filter(b=>b.type!=='tower')]") && source.includes("b.type!=='tower'")],
  ["acid infected launches damaging projectiles", source.includes("喷酸者锁定") && source.includes("acidShots.push") && source.includes("酸液 -")],
  ["special infected have visual labels", source.includes("suicide:'自爆者',crawler:'爬行者',acid:'喷酸者'")],
  ["combat critical and kill trauma tiers are present", source.includes("addTrauma(critical?.8:.3,critical?12:4)") && source.includes("addTrauma(.8,12)")],
  ["existing four-step tutorial and ESC/C/H controls remain", source.includes("教学 1/4") && source.includes("教学 4/4") && source.includes("k==='escape'") && source.includes("k==='c')craft()") && source.includes("k==='h')heal()")],
  ["save key and schema remain unchanged with migration defaults", source.includes("SAVE='last-light-survival-v1'") && source.includes("if(!Number.isFinite(state.magazine))") && source.includes("if(!Number.isInteger(state.campLevel))")],
  ["attack button switches to reload when magazine is empty", source.includes("s.weapon===2?(s.magazine>0?' 射击':' 换弹')")],
  ["camp collision and healing use the exact visible ring center", source.includes("home.x+27,y:home.y+8") && source.includes("ctx.arc(27,8,Ember.CONSTANTS.CAMPFIRE_REPEL_RADIUS")],
  ["magazine HUD has visible positioned overlay styling", html.includes("#ammoHud{position:absolute") && html.includes("id=\"ammoHud\"")],
  ["35ms hitstop freezes simulation while drawing continues", source.includes("triggerHitstop(35)") && source.includes("juice.update(dt)") && source.includes("if(hitstop>0)return;let interval=spawnInterval()") && source.includes("if(hitstop>0){s.zombies=s.zombies.filter(z=>!z.dead);return}")],
  ["trauma shake uses squared trauma with 14px maximum offset", source.includes("function addTrauma(amount,maxOffset){juice.addTrauma(amount)}") && juiceSource.includes("this.trauma * this.trauma") && juiceSource.includes("this.maxOffset = 14")],
  ["250px/s knockback decays by 0.85 each frame", source.includes("speed=250") && source.includes("v.x*=.85;v.y*=.85")],
  ["impact particles emit at 100-300px/s for 0.3s", source.includes("juice.spawnParticles") && juiceSource.includes("100 + Math.random() * 200") && juiceSource.includes("life: 0.3")],
  ["offscreen blood buffer keeps at most 100 ground marks", juiceSource.includes("maxBloodDecals = 100") && juiceSource.includes("_drawBloodDecal") && source.includes("juice.drawBlood(ctx)")],
  ["white hit flash routes actor rendering through JuiceFX", source.includes("target.flash=.06") && source.includes("juice.drawWithFlash") && juiceSource.includes("brightness(0) invert(1)")],
  ["damage numbers pop at 1.4x and rise 30px over 0.4s", juiceSource.includes("life: 0.4") && juiceSource.includes("d.y -= (30 / d.maxLife)") && juiceSource.includes("1.4 - 0.4 * progress")],
  ["player damage vignette is 0.35 red and fades in 0.25 seconds", source.includes("juice.triggerDamageVignette()") && juiceSource.includes("vignetteMaxDuration = 0.25") && juiceSource.includes("* 0.35")],
  ["camp fire breathes with the specified 180px radial gradient", source.includes("juice.drawCampfireLight(ctx,cx,cy,state.elapsed)") && juiceSource.includes("180 + Math.sin(t * 8) * 8") && juiceSource.includes("#ffaa33")],
  ["night mask cuts camp and headlamp holes then restores source-over", source.includes("juice.drawNightMask(ctx,vw,vh,holes,dark)") && juiceSource.includes("destination-out") && juiceSource.includes("source-over")],
  ["2.5D actor renderer uses projected shadow and squash response", characterSource.includes("ctx.ellipse(-2,6,15,7") && characterSource.includes("1+.12*squash") && source.includes("squash:clamp(hitSquashValues.get(o)||0,0,1)")],
  ["grass dirt and stone use cached low-noise patterns", source.includes("materialPatterns={grass:makePattern") && source.includes("dirt:makePattern") && source.includes("stone:makePattern")],
  ["footstep particles vary by grass dirt and stone surface", source.includes("function stepParticle(p)") && source.includes("road?'#aab5b0':dirt?'#a58b69':'#9aa77c'")],
  ["player headlamp has a blue beam and blue night pool", characterSource.includes("rgba(74,145,255,.28)") && source.includes("rgba(93,166,255,.24)")],
  ["suicide crawler and acid silhouettes are distinct in the new renderer", characterSource.includes("type==='suicide'") && characterSource.includes("type==='crawler'") && characterSource.includes("type==='acid'")],
  ["acid infected emits animated toxic gas particles", source.includes("z.type==='acid'&&Math.random()<dt*5") && source.includes("color:'#a8df73'")],
  ["explosions trigger their own impact sound", source.includes("sound(75,.22,'sawtooth')")],
  ["environment objects use the supplied tree, rock, bush, crate and ruin sprites", ["env-tree-green","env-rock","env-bush","env-crate","env-ruin-wall"].every(name=>environmentSource.includes(name))],
  ["2.5D walk animation alternates compact rear feet and forward arms", characterSource.includes("Math.sin(phase)*2.4") && characterSource.includes("el(-8,-5-step,4,2.7") && characterSource.includes("ln(-1,-7,7,-10-step")],
  ["hit squash uses a damped spring and bounded 1.12 by 0.88 scale", source.includes("w=55,zeta=.9") && characterSource.includes("1+.12*squash") && characterSource.includes("1-.12*squash")],
  ["2.5D weapon sprite receives recoil from the existing combat state", characterSource.includes("24-(anim.recoil||0)") && source.includes("recoil:gunRecoil")],
  ["gather tool swings at 10Hz through the 2.5D renderer", characterSource.includes("Math.sin((.3-anim.gather)*Math.PI*20)*.61") && source.includes("gather:gatherAnim")],
  ["death animation rotates 90 degrees, shrinks and fades over 0.3 seconds", source.includes("progress*Math.PI/2") && source.includes("life:.3,maxLife:.3") && source.includes("globalAlpha=(c.life/c.maxLife)*.48")],
  ["new visual effects stay outside the version-1 saved state", source.includes("hitSquashValues=new WeakMap()") && source.includes("playerFlashTimer=0") && !source.includes("p.flash") && !source.includes("p.hitSquash") && !source.includes("o.hitSquash")],
  ["sprite loader and gameplay modules load before the inline game", html.includes('<script src="./juicefx.js"></script>') && html.includes('<script src="./sprite-atlas.js"></script>') && html.includes('<script src="./ember-system.js"></script>')],
  ["Ember day five is the intended peak", Ember.getDayConfig(5).maxOnScreen === 7 && Ember.getDayConfig(5).hp === 70 && Ember.getDayConfig(5).dmgNight === 7 && Ember.getDayConfig(5).speedMul === 1.10 && JSON.stringify(Ember.getDayConfig(5).specialCaps) === JSON.stringify({bomber:2,crawler:4,spitter:2})],
  ["day six extrapolates beyond the fixed table", Ember.getDayConfig(6).maxOnScreen === 8 && Ember.getDayConfig(6).hp === 76],
  ["spitter uses 200px range, 6 damage, 2.8s interval and 0.4s acid resistance", Ember.SPECIAL_TYPES.spitter.range === 200 && Ember.SPECIAL_TYPES.spitter.acidDamage === 6 && Ember.SPECIAL_TYPES.spitter.fireInterval === 2.8 && Ember.SPECIAL_TYPES.spitter.acidResistTime === 0.4 && source.includes("acidResistTimer=Ember.SPECIAL_TYPES.spitter.acidResistTime")],
  ["crawler vault slows to 110 percent for half a second", Ember.SPECIAL_TYPES.crawler.vaultSpeedMul === 1.10 && Ember.SPECIAL_TYPES.crawler.vaultDuration === 0.5 && source.includes("z.vaultTimer=Ember.SPECIAL_TYPES.crawler.vaultDuration")],
  ["AmmoSystem default magazine is seven rounds", new Ember.AmmoSystem().magSize === 7],
  ["AmmoSystem fires exactly seven rounds and completes a 1.2s reload", sevenShotsFire && eighthShotBlocked && reloadStarted && reloadFinished && ammoProbe.ammo === 7],
  ["Ember special spawn selector respects per-type caps", cappedSpawn === "normal" && firstAvailableSpecial === "bomber"],
  ["damage labels stay in world coordinates under the camera transform", juiceSource.includes("drawDamageNumbers(ctx)") && juiceSource.includes("ctx.translate(d.x, d.y)") && source.includes("juice.drawDamageNumbers(ctx)") && !source.includes("juice.drawDamageNumbers(ctx,camera.x,camera.y)")],
  ["melee and firearm hits both spawn visible damage labels", source.includes("floating(target.x,target.y-24") && source.includes("if(!gun)consumeDurability(1)") && source.includes("juice.spawnDamageNumber")],
  ["enemy resource loot spawns on the ground before inventory credit", source.includes("function spawnGroundDrop(resource,amount,x,y)") && source.includes("spawnGroundDrop('scrap'") && source.includes("spawnGroundDrop(drop.type,amount") && source.includes("if(d.resource){gain(d.resource,d.amount")],
  ["ground drops have a visible pickup delay and finite lifetime", source.includes("pickupDelay:.45") && source.includes("d.pickupDelay=Math.max(0,(d.pickupDelay||0)-dt)") && source.includes("d.life-=dt")],
  ["rare drops retain rarity metadata and render light pillars", source.includes("type:'rare'") && source.includes("const rare=!!d.key") && source.includes("createLinearGradient(d.x,d.y-62,d.x,d.y)")],
  ["safe-prep countdown clamps at zero, clears paused UI and ends at 60 seconds", source.includes("function updateSafePrepWarning()") && source.includes("remaining>0") && source.includes("Math.ceil(remaining)") && source.includes("updateSafePrepWarning();draw();") && source.includes("s.spawn>=40&&s.zombies.length<2&&s.elapsed>=60")],
  ["camera follows player beyond all four map edges", source.includes("camera.x=s.p.x-vw/2;camera.y=s.p.y-vh/2") && source.includes("camera.x=state.p.x-vw/2;camera.y=state.p.y-vh/2") && !source.includes("camera.x=clamp(s.p.x-vw/2")],
  ["camp safe zone repels enemies before special attacks and blocks acid projectiles", source.indexOf("let cx=home.x+27,cy=home.y+8,radius=") < source.indexOf("if(z.type==='acid'&&Math.random()<dt*5") && source.includes("protectPlayer=playerProtected&&d<attackRange") && source.includes("if(!campProtected&&acidResistTimer<=0&&hurtTimer<=0)")],
  ["weapon durability bases are 60, 80, 120 and 100", source.includes("DURABILITY_BASE={铁棍:60,石斧:80,手枪:120,霰弹枪:100}")],
  ["weapon durability consumes one point on hit, shot and gathering", source.includes("consumeDurability(1);let v=state.inv") && source.includes("state.magazine=ammoSystem.ammo;gunRecoil=8;consumeDurability(1)") && source.includes("if(!gun)consumeDurability(1)")],
  ["weapon break removes the item and falls back safely", source.includes("state.weapons.splice(index,1)") && source.includes("state.activeWeapon=-1;state.weapon=0")],
  ["repair kit restores half maximum durability", source.includes("state.inv.repairKit--;const restore=Math.ceil(w.maxDurability*.5)")],
  ["same-level merge adds durability and caps to merged maximum", source.includes("let durabilitySum=w.durability+duplicate.durability") && source.includes("w.durability=Math.min(w.maxDurability,durabilitySum)")],
  ["old saves migrate buildings, repair kits and weapon durability", source.includes("if(!Array.isArray(state.buildings))state.buildings=[]") && source.includes("if(!Number.isFinite(state.inv.repairKit))state.inv.repairKit=0") && source.includes("for(let w of state.weapons)normalizeWeapon(w)")],
  ["durability HUD warns in red below twenty percent", source.includes("durability/equipped.maxDurability<=.2") && html.includes('id="durabilityHud"')],
  ["three independent weapon part slots are rendered", source.includes("Array.from({length:3}") && source.includes("class=\"part-slot\"")],
  ["base building placement snaps to a 40px grid", source.includes("Math.round((worldX)/40)*40") || source.includes("Math.round((e.clientX-r.left+camera.x)/40)*40")],
  ["wood and stone fences use 150 and 300 durability", source.includes("woodFence:{name:'木围栏',cost:{wood:8},hp:150}") && source.includes("stoneFence:{name:'石围栏',cost:{stone:10},hp:300}")],
  ["defense tower deals twelve damage per second within 160px", source.includes("let target=null,best=160") && source.includes("target.hp-=12*dt")],
  ["building mode supports continuous placement and Esc exit", source.includes("buildMode=true") && source.includes("placeBuildingAt(buildCursor.x,buildCursor.y)") && source.includes("if(buildMode){buildMode=false;paused=false")],
  ["new buildings participate in enemy targeting and bomber damage", source.includes("[...s.walls,...(s.buildings||[]).filter(b=>b.type!=='tower')]") && source.includes("bomber.explodeDamageBarricade")],
  ["player is included in foot-y actor sorting", source.includes("actors.push({y:p.y") && source.includes("actors.sort((a,b)=>a.y-b.y)")],
  ["sprite atlas manifest maps all 64 supplied sprites across sixteen 4x1 sheets", Object.keys(spriteManifest.sprites).length===64 && spriteManifest.cell===40 && spriteManifest.columns===4 && spriteManifest.rows===1 && spriteManifest.sheetCount===16 && Object.values(spriteManifest.sprites).every(s=>s.sheet>=0&&s.sheet<16)],
  ["sprite atlas preloads sixteen sheets asynchronously and exposes procedural fallback", spriteSource.includes("Array.from({length:16}") && spriteSource.includes("img.onerror") && spriteSource.includes("g.LastLightSprites") && characterSource.includes("g.LastLightSprites&&g.LastLightSprites.draw")],
  ["ground textures use grass, dirt, concrete and asphalt tiles", ["tile-grass","tile-dirt","tile-concrete","tile-asphalt"].every(name=>environmentSource.includes(name))],
  ["inventory and crafting panels render sprite icons", source.includes("function itemIcon(name,size=22)") && source.includes("renderItemIcons($('resources'))") && source.includes("item-part-barrel")],
  ["barrels, car wrecks and workbench use their supplied sprites", ["env-barrel","env-car-wreck","env-workbench"].every(name=>environmentSource.includes(name)) && source.includes("LastLightEnvironment.prop(ctx,prop)")],
  ["map props are saved and migrated for legacy saves", /nodes,ruins,props,zombies:\[\]/.test(source) && source.includes("if(!Array.isArray(state.props))state.props=[]")],
  ["depleted rocks shrink and darken, bushes lose visible berries, crates fade", environmentSource.includes("scale=n<=0?.55") && environmentSource.includes("n<=0){this.ellipse") && environmentSource.includes("globalAlpha=n>0?1:.38")],
  ["repair kits can be crafted and restore half maximum weapon durability", source.includes("name:'修理工具 ×1'") && source.includes("state.inv.repairKit=(state.inv.repairKit||0)+1") && source.includes("const restore=Math.ceil(w.maxDurability*.5)")],
  ["all sixteen sprite atlases are present as valid WebP binaries", spriteSheets.length===16 && spriteSheets.every(bytes=>isWebP(bytes)&&bytes.length>1000)],
  ["JuiceFX updates viewport canvas independently from world blood canvas", juice.nightCanvas.width === 640 && juice.nightCanvas.height === 480 && juice.bloodCanvas.width === 2400 && juice.bloodCanvas.height === 1900]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
