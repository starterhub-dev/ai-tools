(function(g){
'use strict';
const CONFIG={maxZombies:100,spawnEvery:12,playerExclusion:300,campSafeRadius:260,bands:[{id:'near',min:260,max:520,weight:.2},{id:'mid',min:520,max:820,weight:.55},{id:'far',min:820,max:1180,weight:1},{id:'ruins',min:1180,max:1800,weight:1.3}],sightDay:270,sightNight:149,alertSeconds:.7,searchSeconds:3.5,noise:{walk:60,gather:140,melee:180,gun:520},campfireAttract:235};
let noises=[];
function emitNoise(x,y,kind){const radius=CONFIG.noise[kind]||0;if(radius>0)noises.push({x,y,radius,life:2.2,kind})}
function tickNoises(dt){for(const n of noises)n.life-=dt;noises=noises.filter(n=>n.life>0)}
function bandForDistance(d){return CONFIG.bands.find(b=>d>=b.min&&d<b.max)||null}
function randomSpawnPoint(ctx){
 const {W,H,player,home,blocked,zombies}=ctx;
 for(let i=0;i<140;i++){const x=25+Math.random()*(W-50),y=25+Math.random()*(H-50),pd=Math.hypot(x-player.x,y-player.y),hd=Math.hypot(x-home.x,y-home.y),band=bandForDistance(hd);
  if(!band||pd<CONFIG.playerExclusion||hd<CONFIG.campSafeRadius||blocked(x,y,18))continue;
  if(zombies.some(z=>Math.hypot(x-z.x,y-z.y)<52))continue;
  if(Math.random()>Math.min(.95,band.weight))continue;
  return{x,y,band:band.id,densityWeight:band.weight};
 }
 return null;
}
function chooseSpecial(ctx){
 const picked=ctx.pickSpawnType(ctx.day,ctx.counts)||'normal';
 if(ctx.day>=5&&ctx.band==='ruins'&&Math.random()<.12)return'brute';
 const bandWeight={near:.2,mid:.55,far:1,ruins:1.3}[ctx.band]||.2;
 if(picked!=='normal'&&Math.random()>bandWeight)return'walker';
 return picked==='bomber'?'suicide':picked==='spitter'?'acid':picked==='crawler'?'crawler':'walker';
}
function markAttacked(z,p){z.ai=z.ai||{state:'chase'};z.ai.state='chase';z.ai.alert=1;z.ai.lastKnown={x:p.x,y:p.y};z.ai.search=CONFIG.searchSeconds}
function updateZombie(z,p,dt,options={}){
 tickNoises(0);
 const ai=z.ai||(z.ai={state:'wander',alert:0,search:0,lastKnown:null,wander:null,wanderTimer:0,seenGrace:0});
 const dx=p.x-z.x,dy=p.y-z.y,d=Math.hypot(dx,dy),sight=options.night?CONFIG.sightNight:CONFIG.sightDay;
 const sees=d<=sight&&(!options.lineOfSight||options.lineOfSight(z,p));
 let heard=null;for(const n of noises){const nd=Math.hypot(n.x-z.x,n.y-z.y);if(nd<=n.radius){heard=n;break}}
 if(sees){ai.seenGrace=.35;ai.lastKnown={x:p.x,y:p.y};ai.alert=Math.min(1,ai.alert+dt/CONFIG.alertSeconds);if(ai.alert>=1)ai.state='chase';else if(ai.state!=='chase')ai.state='alert'}
 else if(heard){ai.seenGrace=Math.max(0,(ai.seenGrace||0)-dt);ai.lastKnown={x:heard.x,y:heard.y};ai.alert=Math.min(1,ai.alert+dt/CONFIG.alertSeconds);if(ai.alert>=1)ai.state='chase';else if(ai.state!=='chase')ai.state='alert'}
 else ai.seenGrace=Math.max(0,(ai.seenGrace||0)-dt);
 if(options.hordeActive){ai.state='chase';ai.alert=1;ai.lastKnown={x:p.x,y:p.y};ai.search=CONFIG.searchSeconds;ai.seenGrace=.35}
 if(ai.state==='chase'&&!sees&&!heard&&ai.seenGrace<=0&&!options.hordeActive){ai.search=Math.max(0,(ai.search||CONFIG.searchSeconds)-dt);if(ai.search<=0){ai.state='wander';ai.alert=0;ai.wander=null}}
 if(ai.state==='alert'&&!sees&&!heard){ai.alert=Math.max(0,ai.alert-dt*.6);if(ai.alert<=0)ai.state='wander'}
 if(ai.state==='chase'&&(sees||heard))ai.search=CONFIG.searchSeconds;
 let target=null;
 if(ai.state==='chase'||ai.state==='alert')target=ai.lastKnown||p;
 else if(ai.state==='wander'){
   const camp=options.night&&options.campfire&&Math.hypot(options.campfire.x-z.x,options.campfire.y-z.y)<=CONFIG.campfireAttract;
   if(camp&&Math.random()<dt*.16){ai.wander={x:options.campfire.x,y:options.campfire.y};ai.wanderTimer=4}
   if(!ai.wander||ai.wanderTimer<=0){const a=Math.random()*Math.PI*2,r=35+Math.random()*140;ai.wander={x:z.x+Math.cos(a)*r,y:z.y+Math.sin(a)*r};ai.wanderTimer=2+Math.random()*3}
   ai.wanderTimer-=dt;target=ai.wander;
 }
 if(ai.state==='alert'&&ai.lastKnown)target=ai.lastKnown;
 return{state:ai.state,target,playerDistance:d,alert:ai.alert,search:ai.search};
}
function updateFrame(dt){tickNoises(dt)}
function findPath(start,goal,options={}){
 const W=options.width||2400,H=options.height||1900,cell=Math.max(20,Math.min(80,options.cellSize||40)),cols=Math.ceil(W/cell),rows=Math.ceil(H/cell),size=cols*rows;
 const blocked=typeof options.blocked==='function'?options.blocked:()=>false,maxNodes=Math.max(200,options.maxNodes||1800),goalRadius=Math.max(options.goalRadius||0,cell*.8);
 const sx=Math.max(0,Math.min(cols-1,Math.floor(start.x/cell))),sy=Math.max(0,Math.min(rows-1,Math.floor(start.y/cell))),startId=sy*cols+sx;
 const center=id=>({x:(id%cols+.5)*cell,y:(Math.floor(id/cols)+.5)*cell});
 const walkable=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows&&!blocked((x+.5)*cell,(y+.5)*cell);
 const heuristic=(x,y)=>Math.max(0,Math.hypot((x+.5)*cell-goal.x,(y+.5)*cell-goal.y)-goalRadius)/cell;
 const gScore=new Float64Array(size);gScore.fill(Infinity);
 const parent=new Int32Array(size);parent.fill(-1);
 const closed=new Uint8Array(size);
 const heap=[];
 function push(id,f){let i=heap.length;heap.push({id,f});while(i>0){let p=(i-1)>>1;if(heap[p].f<=f)break;heap[i]=heap[p];i=p}heap[i]={id,f}}
 function pop(){const first=heap[0],last=heap.pop();if(heap.length){let i=0;while(true){let l=i*2+1,r=l+1;if(l>=heap.length)break;let m=r<heap.length&&heap[r].f<heap[l].f?r:l;if(heap[m].f>=last.f)break;heap[i]=heap[m];i=m}heap[i]=last}return first}
 gScore[startId]=0;push(startId,heuristic(sx,sy));let visited=0,found=-1;
 const dirs=[[-1,0,1], [1,0,1], [0,-1,1], [0,1,1],[-1,-1,1.41421356237],[1,-1,1.41421356237],[-1,1,1.41421356237],[1,1,1.41421356237]];
 while(heap.length&&visited<maxNodes){
  const current=pop(),id=current.id;if(closed[id])continue;closed[id]=1;visited++;
  const x=id%cols,y=Math.floor(id/cols),pos=center(id);
  if(id!==startId&&Math.hypot(pos.x-goal.x,pos.y-goal.y)<=goalRadius){found=id;break}
  for(const [dx,dy,cost] of dirs){
   const nx=x+dx,ny=y+dy;if(nx<0||ny<0||nx>=cols||ny>=rows)continue;
   const next=ny*cols+nx;if(closed[next]||!walkable(nx,ny))continue;
   if(dx&&dy&&(!walkable(x+dx,y)||!walkable(x,y+dy)))continue;
   const tentative=gScore[id]+cost;if(tentative>=gScore[next])continue;
   parent[next]=id;gScore[next]=tentative;push(next,tentative+heuristic(nx,ny));
  }
 }
 if(found<0)return [];
 const path=[];for(let id=found;id!==startId&&id>=0;id=parent[id])path.push(center(id));
 path.reverse();return path;
}
g.LastLightOpenWorld={CONFIG,emitNoise,randomSpawnPoint,chooseSpecial,updateZombie,updateFrame,findPath,markAttacked,bandForDistance,getNoises:()=>noises.map(n=>({...n}))};
})(window);
