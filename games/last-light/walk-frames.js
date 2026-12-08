(function(g){
'use strict';
let manifest=null,frames={},loading=false,failed=false;
function load(){if(loading||manifest)return;loading=true;fetch('./assets/walk-v2/manifest.json').then(r=>{if(!r.ok)throw Error('walk manifest '+r.status);return r.json()}).then(m=>{manifest=m;const names=new Set();Object.values(m).forEach(d=>Object.values(d).forEach(list=>list.forEach(n=>names.add(n))));names.forEach(name=>{const img=new Image();img.onload=()=>{};img.onerror=()=>{failed=true};img.src='./assets/walk-v2/'+name;frames[name]=img})}).catch(()=>{failed=true})}
function list(type,dir){return manifest?.[type]?.[dir]||[]}
function count(type,dir){return list(type,dir).length}
function draw(ctx,type,dir,index,x,y,w,h){load();let names=list(type,dir);if(!names.length&&type==='acid'&&dir==='left')names=list(type,'right');if(!names.length)return false;let name=names[((index%names.length)+names.length)%names.length],img=frames[name];if(!img||!img.complete||!img.naturalWidth)return false;ctx.save();if(type==='acid'&&dir==='left'&&names===list(type,'right')){ctx.translate(x+w,y);ctx.scale(-1,1);ctx.drawImage(img,0,0,w,h)}else ctx.drawImage(img,x,y,w,h);ctx.restore();return true}
g.LastLightWalkFrames={load,draw,count,ready:()=>!!manifest&&!failed,failed:()=>failed,manifest:()=>manifest};load();
})(window);
