(function(g){
'use strict';
let manifest=null,frames={},loading=false,failed=false,v3Manifest=null,v3Failed=false;
const roleSheets=Object.create(null),roleReady=Object.create(null),roleFailed=Object.create(null);
const playerRows={down:0,left:1,right:2,up:3},opposite={left:'right',right:'left'};
const roleNames=['player','walker','runner','crawler','suicide','acid','brute'];
function loadV3(){
 fetch('./assets/walk-v3/manifest.json').then(r=>{if(!r.ok)throw Error('walk-v3 manifest '+r.status);return r.json()}).then(m=>{
  v3Manifest=m;
  Object.entries(m.roles||{}).forEach(([type,meta])=>{
   roleReady[type]=false;roleFailed[type]=false;
   const img=new Image();roleSheets[type]=img;
   img.onload=()=>{roleReady[type]=true};
   img.onerror=()=>{roleFailed[type]=true;v3Failed=true;try{console.warn('[LastLight] walk-v3 sheet failed: '+type)}catch(e){}};
   img.src='./assets/walk-v3/'+meta.sheet;
  });
 }).catch(e=>{v3Failed=true;try{console.warn('[LastLight] walk-v3 manifest failed; using walk-v2 fallback',e)}catch(ignore){}});
}
function loadV2(){
 fetch('./assets/walk-v2/manifest.json').then(r=>{if(!r.ok)throw Error('walk manifest '+r.status);return r.json()}).then(m=>{
  manifest=m;const names=new Set();Object.values(m).forEach(d=>Object.values(d).forEach(list=>list.forEach(n=>names.add(n))));
  names.forEach(name=>{const img=new Image();img.onerror=()=>{failed=true};img.src='./assets/walk-v2/'+name;frames[name]=img});
 }).catch(e=>{failed=true;try{console.error('[LastLight] walk-v2 fallback manifest failed',e)}catch(ignore){}});
}
function load(){if(loading)return;loading=true;loadV3();loadV2()}
function roleKey(type){return type==='normal'||type==='infected'?'walker':type||'walker'}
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
 const key=roleKey(type);
 if(v3Manifest?.roles?.[key])return v3Manifest.phases||4;
 const source=resolve(type,dir);
 return source.names.length?4:0;
}
function draw(ctx,type,dir,index,x,y,w,h){
 load();const phase=((index%4)+4)%4,key=roleKey(type),meta=v3Manifest?.roles?.[key],img=roleSheets[key];
 const directions=v3Manifest?.directions||Object.keys(playerRows),row=directions.indexOf(dir),cell=v3Manifest?.cellSize||64;
 if(meta&&img&&img.complete&&img.naturalWidth&&row>=0){
  ctx.drawImage(img,phase*cell,row*cell,cell,cell,x,y,w,h);return true;
 }
 const source=resolve(type,dir),names=source.names;
 if(!names.length)return false;
 const indices=phaseIndices(names.length),name=names[indices[phase]],fallback=frames[name];
 if(!fallback||!fallback.complete||!fallback.naturalWidth)return false;
 ctx.save();
 const lean=names.length<4?[-.035,0,.035,0][phase]:0;
 const stretch=names.length<4?[-.018,.025,-.018,.025][phase]:0;
 ctx.translate(x+w/2,y+h);ctx.rotate(lean);ctx.scale(1-stretch,1+stretch);
 if(source.mirrored)ctx.scale(-1,1);
 ctx.drawImage(fallback,-w/2,-h,w,h);
 ctx.restore();return true;
}
function allV3Ready(){return !!v3Manifest&&roleNames.every(name=>roleReady[name]===true)}
g.LastLightWalkFrames={
 load,draw,count,phaseIndices,
 ready:allV3Ready,
 failed:()=>failed||v3Failed||Object.values(roleFailed).some(Boolean),
 manifest:()=>manifest,
 v3Manifest:()=>v3Manifest,
 playerSheetReady:()=>roleReady.player===true,
 roleSheetReady:type=>roleReady[roleKey(type)]===true,
 loadState:()=>({v3Ready:allV3Ready(),v3Failed,roles:Object.keys(roleSheets).length,loaded:Object.values(roleReady).filter(Boolean).length,failed:Object.values(roleFailed).filter(Boolean).length,v2Ready:!!manifest,v2Failed:failed})
};
load();
})(window);
