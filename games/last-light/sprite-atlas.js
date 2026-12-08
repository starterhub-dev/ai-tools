(function(g){
'use strict';
let manifest=null,loaded=0,settled=0,failed=false,notified=false;
const sheets=Array.from({length:8},()=>new Image());
function notify(){if(notified||settled<sheets.length)return;notified=true;try{g.dispatchEvent(new Event('lastlightassetsready'))}catch(e){}}
function ready(){return loaded===sheets.length&&!failed}
function draw(ctx,name,x,y,w,h){
 if(!manifest)return false;
 const s=manifest.sprites&&manifest.sprites[name],img=s&&sheets[s.sheet];
 if(!s||!img||!img.complete||!img.naturalWidth)return false;
 ctx.drawImage(img,s.x,s.y,s.w,s.h,x,y,w,h);return true;
}
function renderCanvas(canvas,name){
 const c=canvas.getContext('2d');if(!c)return false;
 c.clearRect(0,0,canvas.width,canvas.height);return draw(c,name,0,0,canvas.width,canvas.height);
}
function load(){
 fetch('./assets/sprites.json',{cache:'force-cache'})
  .then(r=>{if(!r.ok)throw new Error('manifest '+r.status);return r.json()})
  .then(m=>{
   manifest=m;
   sheets.forEach((img,i)=>{
    img.onload=()=>{loaded++;settled++;notify()};
    img.onerror=()=>{failed=true;settled++;notify()};
    img.src='./assets/sprites-'+i+'.webp';
   });
  })
  .catch(()=>{failed=true;settled=sheets.length;notify()});
}
g.LastLightSprites={draw,renderCanvas,ready,failed:()=>failed,manifest:()=>manifest,loadState:()=>({loaded,settled,total:sheets.length,notified,failed})};
load();
})(window);
