(function(g){
'use strict';
let manifest=null,frames={},frameValidity=Object.create(null),loading=false,failed=false,playerSheet=null,playerSheetReady=false,playerSheetFailed=false,playerSheetValid=false,playerSheetInspection={valid:false,missing:[],reason:'not-loaded'};
const PLAYER_SHEET_WIDTH=256,PLAYER_SHEET_HEIGHT=256,PLAYER_FRAME_SIZE=64,PLAYER_FRAME_MIN_ALPHA=250,PLAYER_FRAME_MIN_WIDTH=14,PLAYER_FRAME_MIN_HEIGHT=18;
const playerDirections=['down','left','right','up'];
const zombieTypes=['walker','runner','suicide','crawler','acid','brute'],zombieSheets=Object.create(null),zombieSheetStatus=Object.create(null);
const directionRows={down:0,left:1,right:2,up:3};
const playerRows={down:0,left:1,right:2,up:3},opposite={left:'right',right:'left'};
function emptyPlayerFrameList(){
 const missing=[];
 for(const direction of playerDirections)for(let phase=0;phase<4;phase++)missing.push({direction,phase,opaquePixels:0,bounds:{width:0,height:0}});
 return missing;
}
function inspectPlayerFrames(width,height,pixels){
 if(width!==PLAYER_SHEET_WIDTH||height!==PLAYER_SHEET_HEIGHT||!pixels||pixels.length!==width*height*4){
  return {valid:false,missing:emptyPlayerFrameList(),reason:'expected-256x256-rgba'};
 }
 const missing=[];
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){
  let opaquePixels=0,minX=PLAYER_FRAME_SIZE,minY=PLAYER_FRAME_SIZE,maxX=-1,maxY=-1;
  const y0=row*PLAYER_FRAME_SIZE,x0=col*PLAYER_FRAME_SIZE;
  for(let y=y0;y<y0+PLAYER_FRAME_SIZE;y++)for(let x=x0;x<x0+PLAYER_FRAME_SIZE;x++){
   if(pixels[(y*width+x)*4+3]>24){opaquePixels++;minX=Math.min(minX,x-x0);minY=Math.min(minY,y-y0);maxX=Math.max(maxX,x-x0);maxY=Math.max(maxY,y-y0)}
  }
  const bounds={width:maxX<0?0:maxX-minX+1,height:maxY<0?0:maxY-minY+1};
  if(opaquePixels<PLAYER_FRAME_MIN_ALPHA||bounds.width<PLAYER_FRAME_MIN_WIDTH||bounds.height<PLAYER_FRAME_MIN_HEIGHT)missing.push({direction:playerDirections[row],phase:col,opaquePixels,bounds});
 }
 return {valid:missing.length===0,missing,reason:missing.length?'empty-or-transparent-frames':null};
}
function validateFrameImage(img){
 if(!img||!img.naturalWidth||!img.naturalHeight||typeof document==='undefined')return false;
 try{
  const w=img.naturalWidth,h=img.naturalHeight,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{willReadFrequently:true});if(!c||typeof c.getImageData!=='function')return false;
  c.clearRect(0,0,w,h);c.drawImage(img,0,0);const pixels=c.getImageData(0,0,w,h).data;
  let count=0,minX=w,minY=h,maxX=-1,maxY=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>24){count++;minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
  return count>=Math.max(120,Math.ceil(w*h*.025))&&maxX-minX+1>=Math.max(10,w*.18)&&maxY-minY+1>=Math.max(16,h*.22);
 }catch(e){return false}
}
function validatePlayerSheet(img){
 if(!img||img.naturalWidth!==PLAYER_SHEET_WIDTH||img.naturalHeight!==PLAYER_SHEET_HEIGHT){
  return {valid:false,missing:emptyPlayerFrameList(),reason:'invalid-sheet-dimensions'};
 }
 try{
  if(typeof document==='undefined')return {valid:false,missing:emptyPlayerFrameList(),reason:'canvas-unavailable'};
  const canvas=document.createElement('canvas');
  canvas.width=PLAYER_SHEET_WIDTH;canvas.height=PLAYER_SHEET_HEIGHT;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  if(!c||typeof c.getImageData!=='function')return {valid:false,missing:emptyPlayerFrameList(),reason:'pixel-readback-unavailable'};
  c.clearRect(0,0,PLAYER_SHEET_WIDTH,PLAYER_SHEET_HEIGHT);
  c.drawImage(img,0,0);
  const pixels=c.getImageData(0,0,PLAYER_SHEET_WIDTH,PLAYER_SHEET_HEIGHT).data;
  return inspectPlayerFrames(PLAYER_SHEET_WIDTH,PLAYER_SHEET_HEIGHT,pixels);
 }catch(e){
  return {valid:false,missing:emptyPlayerFrameList(),reason:'pixel-readback-failed'};
 }
}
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
 playerSheet.onload=()=>{
  playerSheetReady=true;
  playerSheetInspection=validatePlayerSheet(playerSheet);
  playerSheetValid=playerSheetInspection.valid;
  if(!playerSheetValid){
   playerSheetFailed=true;
   const missing=playerSheetInspection.missing.map(frame=>frame.direction+':'+frame.phase).join(', ');
   try{console.error('[LastLight] player walk-v3 sheet rejected ('+playerSheetInspection.reason+'); invalid cells: '+missing+'; using legacy walk-v2 fallback')}catch(e){}
  }
 };
 playerSheet.onerror=()=>{playerSheetFailed=true;try{console.warn('[LastLight] player walk-v3 sheet failed; using walk-v2 fallback')}catch(e){}};
 playerSheet.src='./assets/walk-v3/player-sheet.webp';
 fetch('./assets/walk-v2/manifest.json').then(r=>{if(!r.ok)throw Error('walk manifest '+r.status);return r.json()}).then(m=>{
  manifest=m;const names=new Set();Object.values(m).forEach(d=>Object.values(d).forEach(list=>list.forEach(n=>names.add(n))));
  names.forEach(name=>{const img=new Image();img.onload=()=>{frameValidity[name]=validateFrameImage(img);if(!frameValidity[name])try{console.warn('[LastLight] rejected sparse legacy walk frame '+name+'; static/procedural fallback active')}catch(e){}};img.onerror=()=>{frameValidity[name]=false;failed=true};img.src='./assets/walk-v2/'+name;frames[name]=img});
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
 load();const safeIndex=Number.isFinite(index)?Math.floor(index):0,phase=((safeIndex%4)+4)%4;
 if(type==='player'&&playerSheetReady&&playerSheetValid&&playerRows[dir]!==undefined){
  try{ctx.drawImage(playerSheet,phase*PLAYER_FRAME_SIZE,playerRows[dir]*PLAYER_FRAME_SIZE,PLAYER_FRAME_SIZE,PLAYER_FRAME_SIZE,x,y,w,h);return true}
  catch(e){playerSheetValid=false;playerSheetFailed=true;try{console.warn('[LastLight] player walk-v3 frame draw failed; using walk-v2 fallback',e)}catch(ignore){}}
 }
 if(zombieTypes.includes(type)){
  const sheet=zombieSheets[type],row=directionRows[dir];
  if(sheet&&sheet.complete&&sheet.naturalWidth&&row!==undefined){
   try{ctx.drawImage(sheet,phase*64,row*64,64,64,x,y,w,h);return true}
   catch(e){try{console.warn('[LastLight] '+type+' walk-v3 frame draw failed; using legacy fallback',e)}catch(ignore){}}
  }
 }
 const source=resolve(type,dir),names=source.names;
 if(!names.length)return false;
 const indices=phaseIndices(names.length),name=names[indices[phase]],img=frames[name];
 if(!img||!img.complete||!img.naturalWidth||frameValidity[name]!==true)return false;
 let saved=false;
 try{
  ctx.save();saved=true;
  const lean=names.length<4?[-.035,0,.035,0][phase]:0;
  const stretch=names.length<4?[-.018,.025,-.018,.025][phase]:0;
  ctx.translate(x+w/2,y+h);ctx.rotate(lean);ctx.scale(1-stretch,1+stretch);
  if(source.mirrored)ctx.scale(-1,1);
  ctx.drawImage(img,-w/2,-h,w,h);
  return true;
 }catch(e){
  try{console.warn('[LastLight] legacy walk frame draw failed; static atlas fallback active',e)}catch(ignore){}
  return false;
 }finally{
  if(saved)ctx.restore();
 }
}
g.LastLightWalkFrames={load,draw,count,phaseIndices,inspectPlayerFrames,ready:()=>!!manifest&&!failed&&!playerSheetFailed,failed:()=>failed||playerSheetFailed,manifest:()=>manifest,playerSheetReady:()=>playerSheetReady&&playerSheetValid,playerSheetStatus:()=>({loaded:playerSheetReady,valid:playerSheetValid,failed:playerSheetFailed,reason:playerSheetInspection.reason,minimumOpaquePixels:PLAYER_FRAME_MIN_ALPHA,minimumBounds:{width:PLAYER_FRAME_MIN_WIDTH,height:PLAYER_FRAME_MIN_HEIGHT},missing:playerSheetInspection.missing.map(frame=>({...frame}))}),zombieSheetStatus:()=>({...zombieSheetStatus}),zombieTypes:()=>zombieTypes.slice()};
load();
})(window);
