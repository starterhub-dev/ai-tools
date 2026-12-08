(function(g){
'use strict';
const CELL=160,SPRITES={house:0,shop:1,warehouse:2,clinic:3};
const TYPE_NAMES={house:'民居',shop:'商店',warehouse:'仓库',clinic:'诊所'};
const INTERACTION_RADIUS=Object.freeze({enter:64,exit:56,loot:39});
const CONFIG={
 house:{w:144,h:104,loot:[['food',.38],['wood',.30],['scrap',.20],['med',.12]],zombies:['walker']},
 shop:{w:152,h:104,loot:[['food',.42],['scrap',.28],['ammo',.22],['med',.08]],zombies:['walker']},
 warehouse:{w:176,h:118,loot:[['wood',.34],['scrap',.38],['ammo',.24],['food',.04]],zombies:['walker','runner']},
 clinic:{w:210,h:158,loot:[['med',.56],['food',.18],['ammo',.18],['scrap',.08]],zombies:['walker','acid']}
};
const FLOOR={house:'#51483b',shop:'#4b4840',warehouse:'#4c514c',clinic:'#66675d'};
let atlas=null,atlasReady=false,atlasFailed=false;
function loadAtlas(){
 if(typeof Image==='undefined')return;
 const img=new Image();
 img.onload=function(){atlas=img;atlasReady=true;};
 img.onerror=function(){atlasFailed=true;};
 img.src='./assets/buildings-v1/buildings.svg';
}
loadAtlas();
function random(seed){
 let n=(seed>>>0)||90512;
 return function(){n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
}
function dist(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function overlapsRect(x,y,w,h,b,pad=0){
 return Math.abs(x-b.x)<w/2+(b.w||0)/2+pad&&Math.abs(y-b.y)<h/2+(b.h||0)/2+pad;
}
function makeObstacles(b){
 const x=b.x,y=b.y,w=b.w,h=b.h;
 if(b.type==='house')return[{x:x-w*.31,y:y-h*.18,r:13},{x:x+w*.31,y:y-h*.18,r:13}];
 if(b.type==='shop')return[{x:x-w*.31,y:y-h*.18,r:14},{x:x+w*.31,y:y-h*.18,r:16}];
 if(b.type==='warehouse')return[{x:x-w*.32,y:y-h*.18,r:16},{x:x+w*.32,y:y-h*.18,r:16}];
 if(b.type==='clinic')return[{x:x-w*.38,y:y-h*.23,r:12},{x:x+w*.38,y:y-h*.23,r:12}];
 return[{x:x-w*.31,y:y-h*.18,r:14},{x:x+w*.31,y:y-h*.18,r:14}];
}
function makeLoot(b,rng){
 const cfg=CONFIG[b.type],slots=b.type==='house'?2:3;
 const positions=[
  {x:b.x-b.w*.22,y:b.y+b.h*.05},
  {x:b.x+b.w*.22,y:b.y+b.h*.05},
  {x:b.x,y:b.y-b.h*.28}
 ];
 const loot=[];
 for(let i=0;i<slots;i++){
  let roll=rng(),sum=0,item=cfg.loot[cfg.loot.length-1][0];
  for(const row of cfg.loot){sum+=row[1];if(roll<=sum){item=row[0];break;}}
  const amount=item==='med'?1:item==='food'?1+Math.floor(rng()*2):item==='wood'?2+Math.floor(rng()*2):1+Math.floor(rng()*3);
  loot.push({item,amount,x:positions[i].x,y:positions[i].y,claimed:false});
 }
 return loot;
}
function makeBuilding(id,type,x,y,rng){
 const cfg=CONFIG[type],b={id,type,x,y,w:cfg.w,h:cfg.h,door:{x,y:y+cfg.h/2+20},doorInside:{x,y:y+cfg.h/2-32},discovered:false,zombiesSpawned:false,looted:false,loot:[],zombieTypes:cfg.zombies.slice()};
 b.obstacles=makeObstacles(b);
 b.loot=makeLoot(b,rng);
 return b;
}
function generate(options){
 const o=options||{},W=o.W||2400,H=o.H||1900,home=o.home||{x:1200,y:950};
 const ruins=o.ruins||[],nodes=o.nodes||[],props=o.props||[],rng=random(o.seed||90512);
 const types=['house','shop','warehouse','clinic','house','shop','warehouse','clinic'];
 for(let i=types.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[types[i],types[j]]=[types[j],types[i]];}
 const out=[];
 for(const type of types){
  const cfg=CONFIG[type];let chosen=null;
  for(let attempt=0;attempt<900;attempt++){
   const x=190+rng()*(W-380),y=170+rng()*(H-340);
   if(Math.hypot(x-home.x,y-home.y)<360)continue;
   if(ruins.some(b=>overlapsRect(x,y,cfg.w,cfg.h,b,44)))continue;
   if(nodes.some(n=>Math.hypot(x-n.x,y-n.y)<72))continue;
   if(props.some(p=>Math.hypot(x-p.x,y-p.y)<76))continue;
   if(out.some(b=>overlapsRect(x,y,cfg.w,cfg.h,b,94)))continue;
   chosen={x,y};break;
  }
  if(!chosen)continue;
  out.push(makeBuilding('bld-'+String(out.length+1).padStart(2,'0'),type,chosen.x,chosen.y,rng));
 }
 return out;
}
function ensure(state,options){
 if(!Array.isArray(state.worldBuildings))state.worldBuildings=generate(options);
 if(typeof state.insideBuildingId!=='string'||!state.worldBuildings.some(b=>b.id===state.insideBuildingId))state.insideBuildingId=null;
 for(const z of state.zombies||[])if(z.buildingId)z.dormant=z.buildingId!==state.insideBuildingId;
 return state.worldBuildings;
}
function get(state,id){return(state.worldBuildings||[]).find(b=>b.id===id)||null;}
function getInteractionTarget(state){
 if(!state||!state.p)return null;
 const p=state.p,inside=get(state,state.insideBuildingId);
 if(inside){
  let best=null,bestD=Infinity;
  const exitDistance=dist(p,inside.doorInside);
  if(exitDistance<INTERACTION_RADIUS.exit){bestD=exitDistance;best={kind:'buildingExit',buildingId:inside.id};}
  inside.loot.forEach((item,index)=>{
   if(item.claimed)return;
   const d=dist(p,item);
   if(d<INTERACTION_RADIUS.loot&&d<bestD){bestD=d;best={kind:'buildingLoot',buildingId:inside.id,lootIndex:index,item:item.item,amount:item.amount};}
  });
  return best;
 }
 let best=null,bestD=INTERACTION_RADIUS.enter;
 for(const b of state.worldBuildings||[]){const d=dist(p,b.door);if(d<bestD){bestD=d;best={kind:'buildingEnter',buildingId:b.id,buildingType:b.type};}}
 return best;
}
function enter(state,id){
 const b=get(state,id);if(!b||state.insideBuildingId)return{ok:false,spawn:[]};
 state.insideBuildingId=b.id;state.p.x=b.doorInside.x;state.p.y=b.doorInside.y;b.discovered=true;
 for(const z of state.zombies||[])if(z.buildingId)z.dormant=z.buildingId!==b.id;
 let spawn=[];
 if(!b.zombiesSpawned){
  const offsets=b.zombieTypes.length===1?[[0,.08*b.h],[0,-.08*b.h],[0,.18*b.h]]:[[-.1*b.w,.08*b.h],[.1*b.w,.08*b.h],[-.18*b.w,-.02*b.h],[.18*b.w,-.02*b.h],[0,-.12*b.h]];
  const chosen=[];
  spawn=b.zombieTypes.map((type,i)=>{
   let point=null;
   for(const [dx,dy] of offsets){const candidate={x:b.x+dx,y:b.y+dy};if(!blocks(state,candidate.x,candidate.y,12,b.id)&&chosen.every(p=>Math.hypot(p.x-candidate.x,p.y-candidate.y)>=26)){point=candidate;break}}
   if(!point){for(let radius=18;radius<Math.min(b.w,b.h)*.42&&!point;radius+=12)for(let angle=0;angle<Math.PI*2;angle+=Math.PI/4){const candidate={x:b.x+Math.cos(angle)*radius,y:b.y+Math.sin(angle)*radius};if(!blocks(state,candidate.x,candidate.y,12,b.id)&&chosen.every(p=>Math.hypot(p.x-candidate.x,p.y-candidate.y)>=26)){point=candidate;break}}}
   if(!point)point={x:b.doorInside.x,y:b.doorInside.y-28-i*28};
   chosen.push(point);return{type,x:point.x,y:point.y,buildingId:b.id,indoor:true};
  });
  b.zombiesSpawned=true;
 }
 return{ok:true,building:b,spawn};
}
function outsideExitBlocked(state,x,y,r=14){
 if(blocks(state,x,y,r,null))return true;
 if((state.ruins||[]).some(b=>Math.abs(x-b.x)<b.w/2+r&&Math.abs(y-b.y)<b.h/2+r))return true;
 if((state.walls||[]).some(b=>Math.hypot(x-b.x,y-b.y)<r+19))return true;
 if((state.buildings||[]).some(b=>b.type!=='tower'&&Math.hypot(x-b.x,y-b.y)<r+22))return true;
 return false;
}
function exit(state){
 const b=get(state,state.insideBuildingId);if(!b)return false;
 const base={x:b.door.x,y:b.door.y+8},candidates=[base];
 for(let radius=40;radius<=160;radius+=40)for(let i=0;i<8;i++){
  const angle=i*Math.PI/4;
  candidates.push({x:base.x+Math.cos(angle)*radius,y:base.y+Math.sin(angle)*radius});
 }
 const destination=candidates.find(point=>!outsideExitBlocked(state,point.x,point.y));
 if(!destination)return false;
 state.p.x=destination.x;state.p.y=destination.y;state.insideBuildingId=null;
 for(const z of state.zombies||[])if(z.buildingId)z.dormant=true;
 return true;
}
function takeLoot(state,id,index){
 const b=get(state,id),item=b&&b.loot[index];
 if(!item||item.claimed)return null;
 item.claimed=true;b.looted=b.loot.every(q=>q.claimed);
 return{item:item.item,amount:item.amount,x:item.x,y:item.y,buildingType:b.type,allLooted:b.looted};
}
function blocks(state,x,y,r=13,insideId=null){
 for(const b of state.worldBuildings||[]){
  if(insideId===b.id){
   const left=b.x-b.w/2+12,right=b.x+b.w/2-12,top=b.y-b.h/2+12,bottom=b.y+b.h/2-10;
   if(x-r<left||x+r>right||y-r<top||y+r>bottom)return true;
   if((b.obstacles||[]).some(o=>Math.hypot(x-o.x,y-o.y)<r+o.r))return true;
  }else if(Math.abs(x-b.x)<b.w/2+r&&Math.abs(y-b.y)<b.h/2+r)return true;
 }
 return false;
}
function drawInterior(ctx,b,state,sprites){
 const x=b.x,y=b.y,left=x-b.w/2+10,top=y-b.h/2+10,w=b.w-20,h=b.h-20;
 ctx.save();
 ctx.fillStyle=FLOOR[b.type]||'#51483b';ctx.fillRect(left,top,w,h);
 ctx.globalAlpha=.16;ctx.strokeStyle='#d6c7a4';ctx.lineWidth=1;
 for(let gx=left+24;gx<left+w;gx+=24){ctx.beginPath();ctx.moveTo(gx,top);ctx.lineTo(gx,top+h);ctx.stroke();}
 for(let gy=top+24;gy<top+h;gy+=24){ctx.beginPath();ctx.moveTo(left,gy);ctx.lineTo(left+w,gy);ctx.stroke();}
 ctx.globalAlpha=1;
 ctx.fillStyle='#302f29';ctx.fillRect(left,top,w,8);ctx.fillRect(left,top,8,h);ctx.fillRect(left+w-8,top,8,h);const doorwayWidth=44,doorwayLeft=x-doorwayWidth/2;ctx.fillRect(left,top+h-8,Math.max(0,doorwayLeft-left),8);ctx.fillRect(doorwayLeft+doorwayWidth,top+h-8,Math.max(0,left+w-doorwayLeft-doorwayWidth),8);ctx.fillStyle='#c8ad7b';ctx.fillRect(doorwayLeft,top+h-8,doorwayWidth,8);
 ctx.strokeStyle='#9c9279';ctx.lineWidth=2;ctx.strokeRect(left+8,top+8,w-16,h-16);
 const furniture=(fx,fy,fw,fh,color,edge)=>{ctx.fillStyle='#090d0c66';ctx.fillRect(fx+3,fy+4,fw,fh);ctx.fillStyle=color;ctx.fillRect(fx,fy,fw,fh);ctx.strokeStyle=edge||'#b3a58a';ctx.lineWidth=2;ctx.strokeRect(fx,fy,fw,fh);};
 if(b.type==='house'){
  furniture(x-b.w*.34,y-b.h*.24,34,24,'#6b5b4b');furniture(x+b.w*.18,y-b.h*.22,30,22,'#71664e');
 }else if(b.type==='shop'){
  furniture(x-b.w*.36,y-b.h*.24,30,24,'#6a5842');furniture(x+b.w*.1,y-b.h*.28,42,18,'#8a6848');
 }else if(b.type==='warehouse'){
  furniture(x-b.w*.35,y-b.h*.23,34,30,'#705b3e');furniture(x+b.w*.17,y-b.h*.23,34,30,'#705b3e');
 }else{
  furniture(x-b.w*.36,y-b.h*.32,34,24,'#9c9b86');furniture(x+b.w*.26,y-b.h*.32,34,24,'#9c9b86');
 }
 for(const item of b.loot){
  if(item.claimed)continue;
  ctx.fillStyle='#d2b67a';ctx.globalAlpha=.18;ctx.beginPath();ctx.arc(item.x,item.y,15,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  if(sprites&&typeof sprites.draw==='function'){
   const name=item.item==='med'?'item-medkit':item.item==='ammo'?'item-ammo':item.item==='food'?'item-food':'env-crate';
   if(sprites.draw(ctx,name,item.x-10,item.y-12,20,20))continue;
  }
  ctx.fillStyle='#c5a66e';ctx.fillRect(item.x-7,item.y-7,14,14);ctx.strokeStyle='#30291f';ctx.strokeRect(item.x-7,item.y-7,14,14);
 }
 ctx.restore();
}
function drawFallback(ctx,b){
 const x=b.x,y=b.y;
 ctx.fillStyle='#0c100f77';ctx.fillRect(x-b.w/2,y-b.h/2+10,b.w,b.h);
 ctx.fillStyle=b.type==='warehouse'?'#5c5b50':'#716b5b';ctx.fillRect(x-b.w/2,y-b.h/2,b.w,b.h);
 ctx.fillStyle='#373b37';ctx.fillRect(x-b.w/2+8,y-b.h/2+8,b.w-16,b.h*.48);
 ctx.fillStyle='#7b694d';ctx.fillRect(x-14,y+b.h/2-28,28,28);
 ctx.fillStyle='#b9a982';ctx.fillRect(x-b.w/2+16,y-b.h/2+24,24,18);ctx.fillRect(x+b.w/2-40,y-b.h/2+24,24,18);
}
function drawExterior(ctx,b,inside=false){
 ctx.save();ctx.globalAlpha*=inside ? 0.16 : 1;
 if(atlasReady&&atlas){
  const index=SPRITES[b.type]||0,sx=(index%2)*CELL,sy=Math.floor(index/2)*CELL;
  const width=b.type==='warehouse'?204:192,height=192;
  ctx.drawImage(atlas,sx,sy,CELL,CELL,b.x-width/2,b.y-145,width,height);
 }else drawFallback(ctx,b);
 ctx.restore();
}
function drawMini(ctx,buildings,sx,sy,insideId,offsetX=0,offsetY=0){
 const colors={house:'#c7b08a',shop:'#d5a36d',warehouse:'#9ea9a2',clinic:'#c97872'};
 for(const b of buildings||[]){
  ctx.fillStyle=colors[b.type]||'#aaa';ctx.fillRect((b.x-offsetX)*sx-2,(b.y-offsetY)*sy-2,4,4);
  if(b.id===insideId){ctx.strokeStyle='#fff1b8';ctx.strokeRect((b.x-offsetX)*sx-4,(b.y-offsetY)*sy-4,8,8);}
 }
}
function assetStatus(){return{loaded:atlasReady,failed:atlasFailed,url:'./assets/buildings-v1/buildings.svg',cellSize:CELL};}
g.LastLightBuildings={CONFIG,TYPE_NAMES,generate,ensure,get,getInteractionTarget,enter,exit,takeLoot,blocks,drawInterior,drawExterior,drawMini,assetStatus};
})(window);
