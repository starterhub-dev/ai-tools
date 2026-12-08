import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const html=fs.readFileSync("games/last-light/index.html","utf8");
const inlineOpen=html.indexOf("<script>");
const inlineClose=html.indexOf("</script>",inlineOpen);
assert(inlineOpen>=0&&inlineClose>inlineOpen,"game inline script exists");
const source=html.slice(inlineOpen+8,inlineClose);
new vm.Script(source,{filename:"last-light-inline.js"});

const moduleSource=fs.readFileSync("games/last-light/building-system.js","utf8");
new vm.Script(moduleSource,{filename:"building-system.js"});
const svg=fs.readFileSync("games/last-light/assets/buildings-v1/buildings.svg","utf8");
const manifest=JSON.parse(fs.readFileSync("games/last-light/assets/buildings-v1/manifest.json","utf8"));
assert(svg.includes("<svg")&&svg.includes("</svg>"),"building sprite atlas is a valid SVG document");
assert.deepEqual(Object.keys(manifest.sprites).sort(),["clinic","house","shop","warehouse"],"atlas manifest defines all four building types");
assert.equal(manifest.cell,160,"atlas cell dimensions match the renderer");

class ImageMock{
 set src(value){this._src=value;this.complete=true;this.onload?.();}
 get src(){return this._src;}
}
const moduleContext={window:{},Image:ImageMock,Math,console};
new vm.Script(moduleSource,{filename:"building-system.js"}).runInNewContext(moduleContext);
const Buildings=moduleContext.window.LastLightBuildings;
assert(Buildings,"building system exports its public API");
assert.equal(Buildings.assetStatus().loaded,true,"SVG atlas loads before drawing");

function seeded(seed){let n=seed>>>0;return()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};}
const W=2400,H=1900,home={x:1200,y:950},r=seeded(90512),nodes=[],ruins=[],props=[];
for(let i=0;i<25;i++){let x=100+r()*(W-200),y=100+r()*(H-200);if(Math.hypot(x-home.x,y-home.y)>210)ruins.push({x,y,w:70+r()*110,h:45+r()*90});}
for(let i=0;i<155;i++){let x=55+r()*(W-110),y=55+r()*(H-110);if(Math.hypot(x-home.x,y-home.y)<125||ruins.some(b=>Math.abs(x-b.x)<b.w/2+24&&Math.abs(y-b.y)<b.h/2+24))continue;nodes.push({x,y,type:["tree","tree","rock","crate","bush"][Math.floor(r()*5)]});}
nodes.push({x:1280,y:950,type:"crate"},{x:1140,y:1040,type:"tree"},{x:1300,y:1040,type:"rock"});
for(let i=0;i<14;i++){let x=120+r()*(W-240),y=120+r()*(H-240);if(Math.hypot(x-home.x,y-home.y)>260&&!ruins.some(b=>Math.abs(x-b.x)<b.w/2+50&&Math.abs(y-b.y)<b.h/2+50)&&!nodes.some(n=>Math.hypot(x-n.x,y-n.y)<48))props.push({x,y,type:i%4===0?"car-wreck":"barrel"});}

const buildings=Buildings.generate({W,H,home,ruins,nodes,props,seed:90512});
assert.equal(buildings.length,8,"world generation places eight buildings without removing existing world props");
const typeCounts=Object.fromEntries(["house","shop","warehouse","clinic"].map(type=>[type,buildings.filter(b=>b.type===type).length]));
for(const [type,count] of Object.entries(typeCounts))assert.equal(count,2,type+" appears twice in the generated world");
for(const b of buildings){
 assert(Math.hypot(b.x-home.x,b.y-home.y)>=360,b.id+" stays outside the safe camp radius");
 assert(!ruins.some(r=>Math.abs(b.x-r.x)<b.w/2+r.w/2+44&&Math.abs(b.y-r.y)<b.h/2+r.h/2+44),b.id+" does not overlap an existing ruin");
 assert(!nodes.some(n=>Math.hypot(b.x-n.x,b.y-n.y)<72),b.id+" does not cover a resource node");
 assert(!props.some(p=>Math.hypot(b.x-p.x,b.y-p.y)<76),b.id+" does not cover an existing prop");
 assert(b.loot.length>=2&&b.loot.every(q=>q.item&&q.amount>0&&!q.claimed),b.id+" receives persistent type loot");
 assert(b.zombieTypes.length>=1,b.id+" has a type-specific indoor threat profile");
}
for(let i=0;i<buildings.length;i++)for(let j=i+1;j<buildings.length;j++){
 const a=buildings[i],b=buildings[j];
 assert(!(Math.abs(a.x-b.x)<(a.w+b.w)/2+94&&Math.abs(a.y-b.y)<(a.h+b.h)/2+94),a.id+" and "+b.id+" keep separate footprints");
}

/* P0 regression: every building type must support the complete E/button enter-loot-exit loop. */
const interactionNames=["interactionTarget","interactBuilding","interact"].map(name=>source.split("\n").find(line=>line.startsWith("function "+name+"(")));
assert(interactionNames.every(Boolean),"shared interaction selector and dispatcher are present");
function makeInteractionHarness(testState){
 const calls=[];
 const context={
  state:testState,home:{x:home.x,y:home.y},window:{LastLightBuildings:Buildings},
  dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),
  nearestBerryBush:()=>({x:testState.p.x,y:testState.p.y,type:"bush",stock:1}),
  nearestNode:()=>({x:testState.p.x,y:testState.p.y,type:"tree",stock:1}),
  paused:false,dead:false,
  labels:{food:"食物",wood:"木材",scrap:"废铁",ammo:"弹药",med:"急救包"},
  kinds:{tree:{name:"枯木"},rock:{name:"石料"},crate:{name:"物资箱"},bush:{name:"浆果"}},
  spawnBuildingZombies(specs){testState.zombies.push(...specs);calls.push("spawn")},
  toast(message){calls.push("toast:"+message)},sound(){},updateHud(){},save(){},
  gain(){},consumeDurability(){},floating(){},burst(){},
  completeDailyTask(){calls.push("medical")},gather(){calls.push("gather")},
  upgradeCamp(){calls.push("upgrade")},craft(){calls.push("craft")},interactRadio(){calls.push("radio")}
 };
 new vm.Script(interactionNames.join("\n")+"\nglobalThis.__interactionTarget=interactionTarget;globalThis.__interact=interact;").runInNewContext(context);
 return{context,calls};
}
assert(source.includes("$('gather').onclick=interact")&&source.includes("if(k==='e')interact()"),"keyboard E and the mobile interaction button share one dispatcher");
const cycleBuildings=Buildings.generate({W,H,home,ruins,nodes,props,seed:90512});
for(const building of cycleBuildings){
 const cycleState={
  p:{x:building.door.x+56,y:building.door.y},worldBuildings:[building],zombies:[],insideBuildingId:null,
  dailyTask:{status:"active",type:"medical",x:building.door.x,y:building.door.y},ruins:[],walls:[],buildings:[]
 };
 const harness=makeInteractionHarness(cycleState),run=harness.context;
 assert.equal(run.__interactionTarget()?.kind,"buildingEnter",building.type+" entrance wins over nearby medical task, berry and tree targets at 56px");
 run.__interact();
 assert.equal(cycleState.insideBuildingId,building.id,building.type+" enters through the shared interaction dispatcher");
 assert.equal(Buildings.blocks(cycleState,cycleState.p.x,cycleState.p.y,14,building.id),false,building.type+" interior doorway spawn has collision clearance");
 for(let y=building.y;y<=building.doorInside.y;y+=6)assert.equal(Buildings.blocks(cycleState,building.x,y,14,building.id),false,building.type+" center exit lane remains walkable");
 assert.equal(run.__interactionTarget()?.kind,"buildingExit",building.type+" exit wins over the nearby outdoor medical task");
 run.__interact();
 assert.equal(cycleState.insideBuildingId,null,building.type+" leaves through the same interaction dispatcher");
 assert.equal(Buildings.blocks(cycleState,cycleState.p.x,cycleState.p.y,14,null),false,building.type+" outside exit position is collision-free");

 cycleState.p={x:building.door.x+56,y:building.door.y};
 run.__interact();
 assert.equal(cycleState.insideBuildingId,building.id,building.type+" can be entered again after leaving");
 const loot=building.loot.find(item=>!item.claimed);
 assert(loot,building.type+" retains an unclaimed loot item for the second pass");
 cycleState.p={x:loot.x,y:loot.y};
 assert.equal(run.__interactionTarget()?.kind,"buildingLoot",building.type+" loot remains reachable and outranks the farther exit");
 run.__interact();
 assert.equal(loot.claimed,true,building.type+" loot interaction completes");
 cycleState.p={x:building.doorInside.x,y:building.doorInside.y};
 assert.equal(run.__interactionTarget()?.kind,"buildingExit",building.type+" exit remains available after looting");
 run.__interact();
 assert.equal(cycleState.insideBuildingId,null,building.type+" completes the second enter-to-exit cycle");
}
const blockedExitBuilding=cycleBuildings[0],blockedExitBase={x:blockedExitBuilding.door.x,y:blockedExitBuilding.door.y+8};
const blockedExitState={p:{x:blockedExitBuilding.doorInside.x,y:blockedExitBuilding.doorInside.y},worldBuildings:[blockedExitBuilding],zombies:[],insideBuildingId:blockedExitBuilding.id,ruins:[],walls:[{x:blockedExitBase.x,y:blockedExitBase.y}],buildings:[]};
assert.equal(Buildings.exit(blockedExitState),true,"exit finds a safe adjacent outdoor position when its default landing point is blocked");
assert(Math.hypot(blockedExitState.p.x-blockedExitBase.x,blockedExitState.p.y-blockedExitBase.y)>=40,"blocked default landing point is not reused");

const b=buildings[0];
const state={p:{x:b.door.x,y:b.door.y},worldBuildings:buildings,zombies:[],insideBuildingId:null};
assert.equal(Buildings.blocks(state,b.x,b.y,14,null),true,"building footprint blocks outdoor movement");
assert.equal(Buildings.blocks(state,b.door.x,b.door.y+8,14,null),false,"door approach remains reachable from outside");
const entered=Buildings.enter(state,b.id);
assert.equal(entered.ok,true,"player can enter a nearby building");
assert.equal(state.insideBuildingId,b.id,"inside-building state is persisted");
assert.equal(state.p.x,b.doorInside.x,"player is placed at the interior doorway");
assert(entered.spawn.length>=1,"first entry creates indoor infected");
assert(entered.spawn.every(z=>!Buildings.blocks(state,z.x,z.y,12,b.id)),"indoor infected spawn positions are walkable and not embedded in shelves");
for(const warehouse of buildings.filter(building=>building.type==="warehouse")){
 warehouse.zombiesSpawned=false;
 const warehouseState={p:{x:warehouse.doorInside.x,y:warehouse.doorInside.y},worldBuildings:buildings,zombies:[],insideBuildingId:null};
 const warehouseEntry=Buildings.enter(warehouseState,warehouse.id);
 assert(warehouseEntry.spawn.length>0,"warehouse entry spawns its indoor threat group");
 assert(warehouseEntry.spawn.every(z=>!Buildings.blocks(warehouseState,z.x,z.y,12,warehouse.id)),"warehouse infected spawn in the central clear lane rather than behind shelving");
}
state.zombies.push(...entered.spawn);
assert.equal(state.zombies.every(z=>z.buildingId===b.id),true,"indoor infected carry their building identity");
const loot=Buildings.takeLoot(state,b.id,0);
assert(loot&&loot.amount>0,"building loot can be claimed");
assert.equal(Buildings.takeLoot(state,b.id,0),null,"a loot container cannot be claimed twice");
assert.equal(Buildings.exit(state),true,"player can exit from the interior door");
assert.equal(state.insideBuildingId,null,"exit clears the active interior");
assert(state.zombies.every(z=>z.dormant),"indoor infected sleep after the player leaves");
const reentered=Buildings.enter(state,b.id);
assert.equal(reentered.spawn.length,0,"cleared building does not respawn its indoor infected");
assert(state.zombies.every(z=>!z.dormant),"remaining indoor infected wake on re-entry");
assert.equal(Buildings.blocks(state,b.x,b.y,14,b.id),false,"interior floor is walkable");

const drawCalls=[],alphaStack=[];
const drawContext={
 globalAlpha:1,fillStyle:"",strokeStyle:"",lineWidth:1,
 save(){alphaStack.push(this.globalAlpha);},restore(){this.globalAlpha=alphaStack.pop()??1;},
 fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},closePath(){},
 drawImage(...args){drawCalls.push({alpha:this.globalAlpha,args});}
};
Buildings.drawInterior(drawContext,b,state,{draw(){return false;}});
Buildings.drawExterior(drawContext,b,false);
Buildings.drawExterior(drawContext,b,true);
assert(drawCalls.some(x=>x.alpha===1),"opaque exterior uses the generated atlas");
assert(drawCalls.some(x=>Math.abs(x.alpha-.16)<.001),"roof fade reveals the interior while the player is inside");
const mapContext={fillRect(){},strokeRect(){}};
Buildings.drawMini(mapContext,buildings,168/W,128/H,b.id);

const beginStart=source.indexOf("function begin(s){");
const beginEnd=source.indexOf("\nfunction modal",beginStart);
assert(beginStart>=0&&beginEnd>beginStart,"begin() is available for legacy save migration");
const beginFunction=source.slice(beginStart,beginEnd);
const element={hidden:false,style:{},classList:{remove(){}}};
class AmmoMock{
 constructor(o){this.magSize=o.magSize;this.ammo=o.startAmmo;this.reloadTime=o.reloadTime;this.reloadTimer=0;this.reloadProgress=1;this.reloading=false;}
 reload(){this.reloading=true;this.reloadTimer=this.reloadTime;return true;}
}
const legacyState={version:1,p:{x:home.x,y:home.y+120,hp:100,food:100,en:100,angle:0},inv:{wood:4,stone:2,scrap:1,food:3,med:1,ammo:12},weapon:0,magazine:7,magCapacity:7,reloadTimer:0,camp:false,campLevel:0,minutes:480,elapsed:0,kills:0,gathers:0,spawn:0,nodes,ruins,props,zombies:[],walls:[],bestDay:1};
const beginContext={
 state:null,paused:true,dead:false,sessionStarted:false,ammoSystem:null,
 window:{LastLightBuildings:Buildings},LastLightBuildings:Buildings,
 Ember:{CONSTANTS:{MAG_SIZE:7,RELOAD_TIME:1.2},AmmoSystem:AmmoMock},
 labels:{wood:"木材",stone:"石料",scrap:"废铁",food:"食物",med:"急救包",ammo:"弹药",repairKit:"修理工具"},
 W,H,home,vw:800,vh:600,camera:{x:0,y:0},
 day:()=>1,newDailyTask:()=>({day:1,type:"scrap",goal:4,progress:0,status:"active"}),
 clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),normalizeWeapon(){},syncActiveWeapon(){},resetTransient(){},
 $(){return element;},updateHud(){},save(){},sound(){},startMusic(){}
};
new vm.Script(beginFunction+"\nglobalThis.__begin=begin;").runInNewContext(beginContext);
beginContext.__begin(legacyState);
assert.equal(legacyState.worldBuildings.length,8,"legacy save receives a generated building layer without a wipe");
assert.equal(legacyState.insideBuildingId,null,"legacy save starts outside any building");

assert(html.includes('id="aiFallbackWarning"'),"AI fallback warning has a visible alert element");
assert(html.includes("window.__lastLightAiFailed=true")&&html.includes("warning.hidden=false"),"script load failure makes the fallback warning visible");
assert(html.includes("open-world-ai.js unavailable; fallback chase AI is active"),"AI initialization fallback is logged");
assert(html.includes('src="./building-system.js"'),"building module is loaded before the game script");
assert(html.includes("LastLightBuildings.generate"),"new worlds generate buildings");
assert(html.includes("LastLightBuildings.ensure"),"old saves migrate to the building layer");
assert(html.includes("drawExterior(ctx,activeInterior,true)"),"active building roof fades above the interior");
assert(html.includes("buildingLoot")&&html.includes("takeLoot"),"interior loot is interactive and one-time");
assert(html.includes("buildingId||null)!==(state.insideBuildingId||null)"),"drops remain in their world/interior layer");

console.log("Last Light building system: all deterministic generation, entry, loot, indoor infected, collision, roof fade, save migration and F1 visibility checks passed.");
