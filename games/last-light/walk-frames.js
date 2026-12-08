(function(g){
'use strict';
let manifest=null,frames={},loading=false,failed=false,playerSheet=null,playerSheetReady=false,playerSheetFailed=false;
const zombieTypes=['walker','runner','suicide','crawler','acid','brute'],zombieSheets=Object.create(null),zombieSheetStatus=Object.create(null);
const directionRows={down:0,left:1,right:2,up:3};
const playerRows={down:0,left:1,right:2,up:3},opposite={left:'right',right:'left'};
function load(){
 if(loading||manifest)return;
 loading=true;
 for(const type of zombieTypes){
  const img=new Image();zombieSheets[type]=img;zombieSheetStatus[type]='loading';
  img.onload=()=>{zombieSheetStatus[type]='ready'};
  img.onerror=()=>{zombieSheetStatus[type]='failed';failed=true;try{console.error('[LastLight] '+type+' walk-v3 sheet failed; legacy walk-v2 fallback active')}catch(e){}};
  img.src='./assets/walk-v3/zombies/'+type+'.svg';
 }
 playerSheet=new Image();
 playerSheet.onload=()=>{playerSheetReady=true};
 playerSheet.onerror=()=>{playerSheetFailed=true;try{console.warn('[LastLight] player walk-v3 sheet failed; using walk-v2 fallback')}catch(e){}};
 playerSheet.src='./assets/walk-v3/player-sheet.webp';
 fetch('./assets/walk-v2/manifest.json').then(r=>{if(!r.ok)throw Error('walk manifest '+r.status);return r.json()}).then(m=>{
  manifest=m;const names=new Set();Object.values(m).forEach(d=>Object.values(d).forEach(list=>list.forEach(n=>names.add(n))));
  names.forEach(name=>{const img=new Image();img.onload=()=>{};img.onerror=()=>{failed=true};img.src='./assets/walk-v2/'+name;frames[name]=img});
 }).catch(e=>{failed=true;try{console.error('[LastLight] walk manifest failed',e)}catch(ignore){}});
}
function list(type,dir){return manifest?.[type]?.[dir]||[]}
function resolve(type,dir){
 const direct=list(type,dir),otherDir=opposite[dir],other=otherDir?list(type,otherDir):[];
 if(other.length>=4&&direct.length<4)return {names:other,mirrored:true};
 return {names:direct,mirrored:false};
}
function phaseIndices(length){
 if(length>=4)return [0,1,2,3].map(i=>Math.round(i*(length-1)/3));
 if(length===3)return [0,1,2,1];
 if(length===2)return [0,1,0,1];
 if(length===1)return [0,0,0,0];
 return [];
}
function count(type,dir){
 if(type==='player')return 4;
 if(zombieTypes.includes(type))return 4;
 const source=resolve(type,dir);
 return source.names.length?4:0;
}
function draw(ctx,type,dir,index,x,y,w,h){
 load();const phase=((index%4)+4)%4;
 if(zombieTypes.includes(type)){
  const sheet=zombieSheets[type],row=directionRows[dir];
  if(sheet&&sheet.complete&&sheet.naturalWidth&&row!==undefined){ctx.drawImage(sheet,phase*64,row*64,64,64,x,y,w,h);return true;}
 }
 if(type==='player'&&playerSheetReady&&playerRows[dir]!==undefined){
  ctx.drawImage(playerSheet,(phase)*64,playerRows[dir]*64,64,64,x,y,w,h);return true;
 }
 const source=resolve(type,dir),names=source.names;
 if(!names.length)return false;
 const indices=phaseIndices(names.length),name=names[indices[phase]],img=frames[name];
 if(!img||!img.complete||!img.naturalWidth)return false;
 ctx.save();
 const lean=names.length<4?[-.035,0,.035,0][phase]:0;
 const stretch=names.length<4?[-.018,.025,-.018,.025][phase]:0;
 ctx.translate(x+w/2,y+h);ctx.rotate(lean);ctx.scale(1-stretch,1+stretch);
 if(source.mirrored)ctx.scale(-1,1);
 ctx.drawImage(img,-w/2,-h,w,h);
 ctx.restore();return true;
}
g.LastLightWalkFrames={load,draw,count,phaseIndices,ready:()=>!!manifest&&!failed,failed:()=>failed||playerSheetFailed,manifest:()=>manifest,playerSheetReady:()=>playerSheetReady,zombieSheetStatus:()=>({...zombieSheetStatus}),zombieTypes:()=>zombieTypes.slice()};
load();
})(window);
