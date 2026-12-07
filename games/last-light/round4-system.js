(function(global){
'use strict';
const CONFIG = Object.freeze({
  PLAYER_WALK_SPEED:110, PLAYER_SPRINT_SPEED:165,
  INFECTED_BASE_SPEED:78, RUNNER_SPEED:112, CRAWLER_SPEED:55,
  DAY_SPEED_MULTIPLIERS:[1,1.01,1.02,1.03,1.04],
  SCREEN_CAPS:[5,6,7,8,9],
  NIGHT_KILL_TARGETS:[18,24,32,40,50],
  NIGHT_WAVES:[2,2,3,3,3],
  WAVE_INTERVAL:25, WAVE_SPAWN_INTERVAL:1.15,
  DAY_WANDER_CAP:2, DAY_WANDER_INTERVAL:40,
  RARE_KILL_CHANCE:0.08, PART_KILL_CHANCE:0.08, PART_CHEST_CHANCE:0.35,
  RARITY_WEIGHTS:[0.65,0.28,0.07],
  CHEST_RARITY_WEIGHTS:[0.70,0.25,0.05],
  BLOOD_MOON_RARITY_WEIGHTS:[0.55,0.25,0.20],
  ELITE_PURPLE_CHANCE:0.15, MAX_PARTS:3
});
const RARE_ITEMS = Object.freeze({
  'tactical-grip':{id:'tactical-grip',name:'战术握把',rarity:0,description:'射速 +12%'},
  'extended-magazine':{id:'extended-magazine',name:'扩容弹匣',rarity:0,description:'弹匣容量 +3'},
  'refined-barrel':{id:'refined-barrel',name:'精制枪管',rarity:1,description:'手枪伤害 +8'},
  'red-dot-sight':{id:'red-dot-sight',name:'红点瞄具',rarity:1,description:'暴击率 +10%'},
  'poison-blade':{id:'poison-blade',name:'淬毒刃',rarity:2,description:'近战附加 6 毒伤/秒，持续 3 秒'},
  'ember-core':{id:'ember-core',name:'余烬核心',rarity:2,description:'击杀恢复 2 HP'},
  'bloodmoon-emblem':{id:'bloodmoon-emblem',name:'血月徽记',rarity:2,description:'夜晚移动速度 +8%'}
});
const RARE_POOLS = Object.freeze({
  0:['tactical-grip','extended-magazine'],
  1:['refined-barrel','red-dot-sight'],
  2:['poison-blade','ember-core','bloodmoon-emblem']
});
const PARTS = Object.freeze({
  barrel:{id:'barrel',name:'枪管',description:'手枪伤害 +8；霰弹枪 +10'},
  magazine:{id:'magazine',name:'弹匣',description:'弹匣容量 +3'},
  sight:{id:'sight',name:'瞄具',description:'暴击率 +10%'},
  grip:{id:'grip',name:'握把',description:'射速 +12%'}
});
const WEAPONS = Object.freeze({
  club:{id:'club',index:0,name:'铁棍',baseDamage:20,baseMagazine:0,baseCooldown:0.65},
  axe:{id:'axe',index:1,name:'石斧',baseDamage:32,baseMagazine:0,baseCooldown:0.52},
  pistol:{id:'pistol',index:2,name:'手枪',baseDamage:48,baseMagazine:7,baseCooldown:0.34},
  shotgun:{id:'shotgun',index:3,name:'霰弹枪',baseDamage:30,baseMagazine:4,baseCooldown:0.78}
});
const MERGE_DAMAGE=[1,1.15,1.30,1.50];
const MERGE_RATE=[1,1.08,1.15,1.22];
const MERGE_MAG=[0,1,2,3];
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function rngFn(rng){return typeof rng==='function'?rng:Math.random}
function ensureState(state){
  if(!state||typeof state!=='object')throw new Error('Round4 requires a game state');
  let r=state.round4;
  if(!r||typeof r!=='object')r={};
  r.version=1;
  if(!Number.isFinite(r.nightKey))r.nightKey=-1;
  if(!Number.isFinite(r.nightDay))r.nightDay=1;
  if(!Number.isFinite(r.lastWaveToast))r.lastWaveToast=0;
  if(!Number.isFinite(r.nightElapsed))r.nightElapsed=0;
  if(!Number.isFinite(r.waveIndex))r.waveIndex=0;
  if(!Array.isArray(r.waveQueue))r.waveQueue=[];
  if(!Number.isFinite(r.spawnTimer))r.spawnTimer=0;
  if(!Number.isFinite(r.dayTimer))r.dayTimer=0;
  if(!Number.isFinite(r.spawnIndex))r.spawnIndex=0;
  if(!Number.isFinite(r.dropSerial))r.dropSerial=0;
  if(!Array.isArray(r.spawnHints))r.spawnHints=[];
  if(!Array.isArray(r.drops))r.drops=[];
  if(!r.rareItems||typeof r.rareItems!=='object')r.rareItems={};
  if(!r.parts||typeof r.parts!=='object')r.parts={barrel:0,magazine:0,sight:0,grip:0};
  for(const id of Object.keys(PARTS))if(!Number.isFinite(r.parts[id]))r.parts[id]=0;
  if(!Array.isArray(r.installedParts))r.installedParts=[];
  if(!r.weaponLevels||typeof r.weaponLevels!=='object')r.weaponLevels={club:0,axe:0,pistol:0,shotgun:0};
  for(const id of Object.keys(WEAPONS))if(!Number.isFinite(r.weaponLevels[id]))r.weaponLevels[id]=0;
  if(!r.weaponStock||typeof r.weaponStock!=='object')r.weaponStock={club:[0],axe:[],pistol:[],shotgun:[]};
  for(const id of Object.keys(WEAPONS))if(!Array.isArray(r.weaponStock[id]))r.weaponStock[id]=[];
  const active=weaponId(state.weapon);
  if(active&&!r.weaponStock[active].includes(r.weaponLevels[active]))r.weaponStock[active].push(r.weaponLevels[active]);
  r.installedParts=r.installedParts.filter(id=>PARTS[id]).slice(0,CONFIG.MAX_PARTS);
  r.drops=r.drops.filter(d=>d&&Number.isFinite(d.x)&&Number.isFinite(d.y)&&(d.kind==='rare'||d.kind==='part'));
  state.round4=r;
  return r;
}
function weaponId(index){return ['club','axe','pistol','shotgun'][Number(index)]||'club'}
function daySpeedMultiplier(day){return CONFIG.DAY_SPEED_MULTIPLIERS[Math.min(4,Math.max(0,Math.floor(day)-1))]}
function infectedSpeed(type,day){
  const base=type==='runner'?CONFIG.RUNNER_SPEED:type==='crawler'?CONFIG.CRAWLER_SPEED:type==='brute'?CONFIG.INFECTED_BASE_SPEED*0.78:type==='acid'?CONFIG.INFECTED_BASE_SPEED*0.68:type==='suicide'?CONFIG.INFECTED_BASE_SPEED*0.72:CONFIG.INFECTED_BASE_SPEED;
  return base*daySpeedMultiplier(day);
}
function screenCap(day){const d=Math.max(1,Math.floor(day));return d<=5?CONFIG.SCREEN_CAPS[d-1]:9+(d-5)}
function nightKey(minutes){return Math.floor((minutes+300)/1440)}
function waveCount(day){return CONFIG.NIGHT_WAVES[Math.min(4,Math.max(0,Math.floor(day)-1))]}
function nightTarget(day){return CONFIG.NIGHT_KILL_TARGETS[Math.min(4,Math.max(0,Math.floor(day)-1))]}
function buildWave(day,waveIndex){
  const waves=waveCount(day),target=nightTarget(day),base=Math.floor(target/waves),remainder=target%waves;
  const count=base+(waveIndex>=waves-remainder?1:0);
  const normal=Math.floor(count*0.60),runner=Math.floor(count*0.25),crawler=count-normal-runner;
  const entries=[];
  const add=(type,n)=>{for(let i=0;i<n;i++)entries.push({type,at:(i+0.5)/Math.max(1,n),order:type==='walker'?0:type==='runner'?1:2})};
  add('walker',normal);add('runner',runner);add('crawler',crawler);
  entries.sort((a,b)=>a.at-b.at||a.order-b.order);
  const result=entries.map(x=>({type:x.type,elite:false,wave:waveIndex+1}));
  if(waveIndex===2){
    const idx=result.findIndex(x=>x.type==='walker');
    if(idx>=0)result[idx]={type:'brute',elite:true,wave:waveIndex+1};
    else result[0]={type:'brute',elite:true,wave:waveIndex+1};
  }
  return result;
}
function aliveCount(state){return (state.zombies||[]).filter(z=>!z.tutorial&&!z.dead).length}
function updateSpawnSchedule(state,dt,isNight,day,spawnFn){
  const r=ensureState(state);
  r.spawnHints=r.spawnHints.map(h=>({...h,life:h.life-dt})).filter(h=>h.life>0);
  if(isNight){
    const key=nightKey(state.minutes||0);
    if(r.nightKey!==key){
      r.nightKey=key;r.nightDay=day;r.nightElapsed=0;r.waveIndex=0;r.waveQueue=[];r.spawnTimer=0;r.nightKills=0;r.lastWaveToast=0;
    }
    r.nightElapsed+=dt;
    const waves=waveCount(r.nightDay);
    while(r.waveIndex<waves&&r.nightElapsed>=r.waveIndex*CONFIG.WAVE_INTERVAL){
      r.waveQueue.push(...buildWave(r.nightDay,r.waveIndex));
      r.waveIndex++;
    }
    r.spawnTimer-=dt;
    if(r.waveQueue.length&&r.spawnTimer<=0){
      if(aliveCount(state)<screenCap(r.nightDay)){
        const entry=r.waveQueue.shift();
        spawnFn({...entry,spawnIndex:r.spawnIndex++});
        r.spawnTimer=CONFIG.WAVE_SPAWN_INTERVAL;
      }else r.spawnTimer=0.25;
    }
    r.dayTimer=0;
  }else{
    r.nightKey=-1;r.nightElapsed=0;r.waveIndex=0;r.waveQueue=[];
    r.dayTimer+=dt;
    if(r.dayTimer>=CONFIG.DAY_WANDER_INTERVAL&&aliveCount(state)<CONFIG.DAY_WANDER_CAP){
      r.dayTimer=0;
      const type=(r.spawnIndex%3===2)?'crawler':'walker';
      spawnFn({type,elite:false,wave:0,dayWander:true,spawnIndex:r.spawnIndex++});
    }
  }
  return {alive:aliveCount(state),queued:r.waveQueue.length,waveIndex:r.waveIndex,waveCount:isNight?waveCount(r.nightDay):0,nightDay:r.nightDay};
}
function nextSpawnPoint(state,W,H,blocked){
  const r=ensureState(state),idx=Math.max(0,r.spawnIndex-1);
  const base=(idx*3+Math.max(0,(r.nightDay||1)-1)*2)%8;
  for(const d of [360+(idx%3)*24,420,480]){
    for(let k=0;k<8;k++){
      const sector=(base+k)%8,angle=sector*Math.PI/4;
      const x=clamp(state.p.x+Math.cos(angle)*d,28,W-28),y=clamp(state.p.y+Math.sin(angle)*d,28,H-28);
      if(Math.hypot(x-state.p.x,y-state.p.y)<300)continue;
      if(!blocked||!blocked(x,y,15))return {x,y,angle,sector};
    }
  }
  return null;
}
function rollRarity(source,rng,bloodMoonActive){
  const r=rngFn(rng)();
  if(source==='elite')return r<CONFIG.ELITE_PURPLE_CHANCE?2:1;
  const weights=bloodMoonActive?CONFIG.BLOOD_MOON_RARITY_WEIGHTS:(source==='chest'?CONFIG.CHEST_RARITY_WEIGHTS:CONFIG.RARITY_WEIGHTS);
  return r<weights[0]?0:r<weights[0]+weights[1]?1:2;
}
function pickRareItem(rarity,rng){
  const pool=RARE_POOLS[clamp(Math.floor(rarity),0,2)],r=rngFn(rng);
  return pool[Math.floor(r()*pool.length)];
}
function rollRareDrop(source,rng,bloodMoonActive){
  const rarity=rollRarity(source,rng,bloodMoonActive);
  return {kind:'rare',itemId:pickRareItem(rarity,rng),rarity};
}
function pickPart(rng){
  const ids=Object.keys(PARTS),r=rngFn(rng);
  return ids[Math.floor(r()*ids.length)];
}
function rollKillLoot(enemy,rng,bloodMoonActive){
  const r=rngFn(rng),out=[];
  if(enemy&&enemy.elite)out.push(rollRareDrop('elite',r,bloodMoonActive));
  else if(r()<CONFIG.RARE_KILL_CHANCE)out.push(rollRareDrop('kill',r,bloodMoonActive));
  if(r()<CONFIG.PART_KILL_CHANCE)out.push({kind:'part',partId:pickPart(r),rarity:1});
  return out;
}
function rollChestLoot(rng,bloodMoonActive){
  const r=rngFn(rng),out=[rollRareDrop('chest',r,bloodMoonActive)];
  if(r()<CONFIG.PART_CHEST_CHANCE)out.push({kind:'part',partId:pickPart(r),rarity:1});
  return out;
}
function hasRare(state,id){const r=ensureState(state);return !!r.rareItems[id]}
function weaponLevel(state,id){const r=ensureState(state);return clamp(Math.floor(r.weaponLevels[id]||0),0,3)}
function weaponStats(state){
  const r=ensureState(state),id=weaponId(state.weapon),w=WEAPONS[id],level=weaponLevel(state,id);
  const isShotgun=id==='shotgun',damageMultiplier=isShotgun?Math.pow(1.30,level):MERGE_DAMAGE[level];
  let damage=w.baseDamage*damageMultiplier,fireRate=isShotgun?1:MERGE_RATE[level],magSize=w.baseMagazine? w.baseMagazine+MERGE_MAG[level]:0,critChance=0.10;
  if(id==='pistol'&&state.campLevel>=3)magSize=12+MERGE_MAG[level];
  if(id==='pistol'||id==='shotgun'){
    for(const part of r.installedParts){
      if(part==='barrel')damage+=isShotgun?10:8;
      if(part==='magazine')magSize+=3;
      if(part==='sight')critChance+=0.10;
      if(part==='grip')fireRate*=1.12;
    }
    if(hasRare(state,'refined-barrel')&&id==='pistol')damage+=8;
    if(hasRare(state,'extended-magazine'))magSize+=3;
    if(hasRare(state,'red-dot-sight'))critChance+=0.10;
    if(hasRare(state,'tactical-grip'))fireRate*=1.12;
  }
  return {id,name:w.name,level,damage:Math.round(damage),damageMultiplier,fireRate,attackCooldown:w.baseCooldown/fireRate,magSize,critChance:Math.min(0.65,critChance),ranged:id==='pistol'||id==='shotgun',range:id==='shotgun'?165:id==='pistol'?245:id==='axe'?72:56,installedParts:r.installedParts.slice(),mergeDamage:isShotgun?damageMultiplier:MERGE_DAMAGE[level],mergeRate:MERGE_RATE[level]};
}
function addWeapon(state,id){
  const r=ensureState(state);if(!WEAPONS[id])return false;
  r.weaponStock[id].push(0);state.weapon=WEAPONS[id].index;r.weaponLevels[id]=0;return true;
}
function mergeCandidate(state,id){
  const r=ensureState(state),stock=r.weaponStock[id]||[];
  for(let level=0;level<3;level++)if(stock.filter(x=>x===level).length>=2)return level;
  return null;
}
function canMerge(state,id){return mergeCandidate(state,id)!==null}
function mergeWeapon(state,id){
  const r=ensureState(state);if(!WEAPONS[id])return {ok:false,reason:'unknown weapon'};
  const level=mergeCandidate(state,id);if(level===null)return {ok:false,reason:'need two same-grade weapons'};
  let removed=0;r.weaponStock[id]=r.weaponStock[id].filter(x=>{if(x===level&&removed<2){removed++;return false}return true});
  r.weaponStock[id].push(level+1);
  if(Number(state.weapon)===WEAPONS[id].index)r.weaponLevels[id]=Math.max(r.weaponLevels[id]||0,level+1);
  return {ok:true,from:level,to:level+1};
}
function installPart(state,id){
  const r=ensureState(state),wid=weaponId(state.weapon);
  if(wid!=='pistol'&&wid!=='shotgun')return {ok:false,reason:'firearm required'};
  if(!PARTS[id])return {ok:false,reason:'unknown part'};
  if(r.installedParts.length>=CONFIG.MAX_PARTS)return {ok:false,reason:'slots full'};
  if((r.parts[id]||0)<1)return {ok:false,reason:'part missing'};
  r.parts[id]--;r.installedParts.push(id);
  return {ok:true,installed:r.installedParts.length};
}
function rarityName(rarity){return ['白','蓝','紫'][clamp(Math.floor(rarity),0,2)]}
function dropLabel(drop){return drop.kind==='part'?(PARTS[drop.partId]?.name||'武器部件'):(RARE_ITEMS[drop.itemId]?.name||'稀有物品')}
function addDrop(state,drop,x,y){
  const r=ensureState(state);if(r.drops.length>=40)r.drops.shift();
  const id='r4-'+(++r.dropSerial)+'-'+Math.floor((state.elapsed||0)*1000);
  r.drops.push({id,kind:drop.kind,itemId:drop.itemId||null,partId:drop.partId||null,rarity:drop.rarity||0,x,y});
  return r.drops[r.drops.length-1];
}
function pickupDrop(state,drop){
  const r=ensureState(state);
  const i=r.drops.findIndex(d=>d===drop||d.id===drop.id);if(i<0)return {ok:false};
  r.drops.splice(i,1);
  if(drop.kind==='part'){
    if(!PARTS[drop.partId])return {ok:false};
    r.parts[drop.partId]=(r.parts[drop.partId]||0)+1;
    return {ok:true,message:'获得'+PARTS[drop.partId].name+' ×1'};
  }
  if(!RARE_ITEMS[drop.itemId])return {ok:false};
  if(r.rareItems[drop.itemId]){state.inv.scrap=(state.inv.scrap||0)+2;return {ok:true,message:'重复的'+RARE_ITEMS[drop.itemId].name+'已拆解为废铁 +2',duplicate:true}}
  r.rareItems[drop.itemId]=true;
  return {ok:true,message:'获得'+RARE_ITEMS[drop.itemId].name+'（'+rarityName(drop.rarity)+'）',item:drop.itemId};
}
function rareItemCount(state){const r=ensureState(state);return Object.keys(r.rareItems).filter(id=>r.rareItems[id]).length}
function installedPartSummary(state){const r=ensureState(state);return r.installedParts.map(id=>PARTS[id].name)}
function weaponStockSummary(state,id){
  const r=ensureState(state),stock=r.weaponStock[id]||[];
  return [0,1,2,3].map(level=>({level,count:stock.filter(x=>x===level).length}));
}
global.LastLightR4={CONFIG,RARE_ITEMS,PARTS,WEAPONS,ensureState,weaponId,daySpeedMultiplier,infectedSpeed,screenCap,nightKey,waveCount,nightTarget,buildWave,updateSpawnSchedule,nextSpawnPoint,rollRarity,rollRareDrop,rollKillLoot,rollChestLoot,weaponStats,addWeapon,mergeCandidate,canMerge,mergeWeapon,installPart,hasRare,rarityName,dropLabel,addDrop,pickupDrop,rareItemCount,installedPartSummary,weaponStockSummary};
})(window);
