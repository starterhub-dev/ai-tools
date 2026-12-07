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
  ["resource trees render as outlined deadwood", source.includes("'#6b4c32'") && source.includes("line(-4,1,-20,-25")],
  ["berry bushes render three red-purple berries", source.includes("#87304e") && source.includes("for(let i=0;i<3;i++)")],
  ["safe prep warning replaces enemy warning", source.includes("安全准备期")],
  ["tutorial enemy spawns nearby with speed fallback", source.includes("Math.cos(a)*82") && source.includes("zombieSpeed(z.type)*2.4") && source.includes("s.elapsed-(z.born||s.elapsed)>12")],
  ["hit flash and individual damage labels are visible", source.includes("target.flash=.06") && source.includes("单次 -")],
  ["normal floaters persist for 1.8 seconds and damage popups use the short animation", source.includes("life:damage?.4:1.8") && source.includes("q.life/(q.maxLife||1.8)") && source.includes("bold 15px sans-serif")],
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
  ["combat critical and kill trauma tiers are present", source.includes("addTrauma(critical?.8:.3,critical?12:4)") && source.includes("addTrauma(.8,12)")],
  ["existing four-step tutorial and ESC/C/H controls remain", source.includes("教学 1/4") && source.includes("教学 4/4") && source.includes("k==='escape'") && source.includes("k==='c')craft()") && source.includes("k==='h')heal()")],
  ["save key and schema remain unchanged with migration defaults", source.includes("SAVE='last-light-survival-v1'") && source.includes("if(!Number.isFinite(state.magazine))") && source.includes("if(!Number.isInteger(state.campLevel))")],
  ["attack button switches to reload when magazine is empty", source.includes("s.weapon===2?(s.magazine>0?' 射击':' 换弹')")],
  ["camp collision and healing use the exact visible ring center", source.includes("home.x+27,y:home.y+8") && source.includes("ctx.arc(27,8,170+")],
  ["magazine HUD has visible positioned overlay styling", html.includes("#ammoHud{position:absolute") && html.includes("id=\"ammoHud\"")],
  ["35ms hitstop freezes the active and following simulation frames while drawing continues", source.includes("hitstop=Math.max(hitstop,.035)") && source.includes("if(hitstop>0)hitstop=Math.max(0,hitstop-dt);else update(dt)") && source.includes("if(hitstop>0)return;let interval=spawnInterval()") && source.includes("if(hitstop>0){s.zombies=s.zombies.filter(z=>!z.dead);return}")],
  ["trauma shake uses squared trauma and tiered 4px/12px offsets", source.includes("function addTrauma(amount,maxOffset)") && source.includes("traumaOffset*trauma*trauma") && source.includes("addTrauma(critical?.8:.3,critical?12:4)")],
  ["250px/s knockback decays by 0.85 each frame", source.includes("speed=250") && source.includes("v.x*=.85;v.y*=.85")],
  ["impact particles reverse along trajectory at 100-300px/s for 0.3s", source.includes("angle+Math.PI+rand(-.85,.85)") && source.includes("rand(100,300)") && source.includes("life:.3,maxLife:.3")],
  ["offscreen blood buffer keeps at most 100 ground marks", source.includes("bloodCanvas") && source.includes("bloodMarks.length>100") && source.includes("ctx.drawImage(bloodCanvas,0,0)")],
  ["white hit flash uses source-atop for 60ms", source.includes("target.flash=.06") && source.includes("globalCompositeOperation='source-atop'") && source.includes("flash)/.06")],
  ["damage numbers pop at 1.4x and rise 30px over 0.4s", source.includes("life:damage?.4:1.8") && source.includes("q.kind==='damage'?75:22") && source.includes("1.4-.4*(1-q.life/q.maxLife)")],
  ["player damage vignette is 0.35 red and fades in 0.25 seconds", source.includes("hurtFlash=.25") && html.includes("rgba(255,0,0,.35)")],
  ["camp fire breathes with the specified 180px radial gradient", source.includes("180+Math.sin(state.elapsed*8)*8+rand(-2,2)") && source.includes("fire.addColorStop(0,'#ffaa33')") && source.includes("fire.addColorStop(.6,'#ff440044')")],
  ["night mask cuts camp and headlamp holes then restores source-over", source.includes("rgba(6,12,32,") && source.includes("globalCompositeOperation='destination-out'") && source.includes("globalCompositeOperation='source-over'")],
  ["dynamic actor shadows use the skew transform and 0.35 black", source.includes("ctx.transform(1,0,-.4,.5,0,0)") && source.includes("rgba(0,0,0,.35)")],
  ["grass dirt and stone use cached low-noise patterns", source.includes("materialPatterns={grass:makePattern") && source.includes("dirt:makePattern") && source.includes("stone:makePattern")],
  ["footstep particles vary by grass dirt and stone surface", source.includes("function stepParticle(p)") && source.includes("road?'#aab5b0':dirt?'#a58b69':'#9aa77c'")],
  ["player headlamp has a blue beam and blue night pool", source.includes("rgba(74,145,255,.28)") && source.includes("rgba(93,166,255,.24)")],
  ["suicide crawler and acid silhouettes are distinct", source.includes("pulse=1+.08*Math.sin(state.elapsed*12)") && source.includes("ellipse(-2,7,28,12") && source.includes("ctx.createLinearGradient(-12,-20,15,20)")],
  ["acid infected emits animated toxic gas particles", source.includes("z.type==='acid'&&Math.random()<dt*5") && source.includes("color:'#a8df73'")],
  ["explosions trigger their own impact sound", source.includes("sound(75,.22,'sawtooth')")],
  ["resource models distinguish outlined deadwood, five-sided rock, three berries and metal scrap", source.includes("ctx.strokeRect(-9,-4,10,25)") && source.includes("lineTo(17,10)") && source.includes("for(let i=0;i<3;i++)") && source.includes("let gear=[]")],
  ["walk bob uses absolute 14Hz sine and hand counter-swing", source.includes("state.elapsed*14") && source.includes("Math.abs(Math.sin(phase))*4") && source.includes("armSwing=moving?Math.sin(phase)*.18:0")],
  ["hit squash uses a damped spring and 1.3 by 0.7 scale", source.includes("w=55,zeta=.9") && source.includes("1+.3*squash") && source.includes("1-.3*squash")],
  ["gun barrel recoils eight pixels and springs back", source.includes("gunRecoil=8") && source.includes("gunRecoil=Math.max(0,gunRecoil-dt*110)") && source.includes("21-gunRecoil")],
  ["gather tool swings at 10Hz and shakes its resource node", source.includes("Math.sin((.3-gatherAnim)*Math.PI*2*10)*.61") && source.includes("gatherTarget===n&&gatherAnim>0")],
  ["death animation rotates 90 degrees, shrinks and fades over 0.3 seconds", source.includes("progress*Math.PI/2") && source.includes("life:.3,maxLife:.3") && source.includes("globalAlpha=(c.life/c.maxLife)*.48")],
  ["new visual effects stay outside the version-1 saved state", source.includes("hitSquashValues=new WeakMap()") && source.includes("playerFlashTimer=0") && !source.includes("p.flash") && !source.includes("p.hitSquash") && !source.includes("o.hitSquash")]
];
for (const [name, ok] of checks) assert.equal(ok, true, name);
console.log("Last Light checks passed:", checks.length, "assertions; inline JavaScript syntax valid; save key/schema preserved.");
