(function(g){
'use strict';
const groundAssets=Object.create(null),groundTileCanvases=Object.create(null),groundPatternCache=new WeakMap();
let groundStats={patternFills:0,patternBuilds:0,atlasDraws:0,tileBuilds:0};
function loadGroundAssets(){
 if(typeof Image==='undefined')return;
 for(const name of ['asphalt','concrete','dirt','grass']){
  const img=new Image();
  img.onload=()=>{groundAssets[name]=img};
  img.onerror=()=>{groundAssets[name]=null};
  img.src='./assets/tiles/ground-v3/'+name+'.webp';
 }
}
function groundTile(name){
 const img=groundAssets[name];
 if(!img||!img.complete||!img.naturalWidth||typeof document==='undefined')return null;
 if(groundTileCanvases[name])return groundTileCanvases[name];
 const tile=document.createElement('canvas');tile.width=128;tile.height=128;
 const tc=tile.getContext('2d');if(!tc)return null;
 tc.drawImage(img,0,0,128,128);groundTileCanvases[name]=tile;groundStats.tileBuilds++;
 return tile;
}
function drawGroundPattern(c,name,x1,y1,x2,y2){
 const tile=groundTile(name);if(!tile||typeof c.createPattern!=='function')return false;
 let cache=groundPatternCache.get(c);if(!cache){cache=new Map();groundPatternCache.set(c,cache)}
 let pattern=cache.get(name);if(!pattern){pattern=c.createPattern(tile,'repeat');if(!pattern)return false;cache.set(name,pattern);groundStats.patternBuilds++}
 c.save();c.beginPath();c.rect(x1,y1,x2-x1,y2-y1);c.clip();c.fillStyle=pattern;c.fillRect(x1,y1,x2-x1,y2-y1);c.restore();
 groundStats.patternFills++;return true;
}
loadGroundAssets();
const E={ellipse(c,x,y,rx,ry,col){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=col;c.fill()},poly(c,p,col){c.beginPath();c.moveTo(...p[0]);p.slice(1).forEach(q=>c.lineTo(...q));c.closePath();c.fillStyle=col;c.fill()},line(c,x,y,X,Y,col,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.strokeStyle=col;c.lineWidth=w;c.stroke()},shadow(c,x,y,rx,ry){this.ellipse(c,x,y,rx,ry,'#080d0b66')},spriteSquare(c,name,x,bottom,size,alpha=1){if(!g.LastLightSprites)return false;c.save();if(alpha!==1)c.globalAlpha*=alpha;const drawn=g.LastLightSprites.draw(c,name,x-size/2,bottom-size,size,size);c.restore();return drawn},tree(c,x,y,n){this.shadow(c,x,y,23,10);if(this.spriteSquare(c,n>0?'env-tree-green':'env-tree-dead',x,y,62))return;this.poly(c,[[x-7,y],[x+7,y],[x+5,y-34],[x-5,y-34]],'#38291d');if(n>0)for(let i=0;i<5;i++)this.ellipse(c,x+(i-2)*8,y-47-Math.abs(i-2)*2,13,12,['#26382b','#314831','#405b3c'][i%3]);else this.ellipse(c,x,y-9,7,3,'#b18a61')},rock(c,x,y,n){this.shadow(c,x,y,23,10);let scale=n<=0?.55:n===1?.72:n===2?.86:1;if(this.spriteSquare(c,'env-rock',x,y,48*scale,n<=0?.62:1))return;this.poly(c,[[x-21,y-2],[x-12,y-25],[x+5,y-32],[x+22,y-12],[x+18,y+1]],n?'#4f5a63':'#3b4148');this.poly(c,[[x-12,y-25],[x+5,y-32],[x+22,y-12],[x+1,y-14]],'#89929a');this.line(c,x-8,y-17,x-2,y-9,'#b2bac0',2)},bush(c,x,y,n){this.shadow(c,x,y,20,8);if(this.spriteSquare(c,'env-bush',x,y,48,n>0?1:.48)){if(n<=0){this.ellipse(c,x-9,y-17,4,4,'#354c36');this.ellipse(c,x+1,y-12,4,4,'#354c36');this.ellipse(c,x+10,y-17,4,4,'#354c36')}else for(let i=0;i<Math.min(4,n);i++){this.ellipse(c,x-9+i*6,y-17+(i%2)*5,3.2,3.2,'#8e2934');this.ellipse(c,x-9+i*6,y-18+(i%2)*5,2.1,2.1,'#e35d65')}return}for(let i=0;i<5;i++)this.ellipse(c,x+(i-2)*8,y-10-(i%2)*7,12,11,['#2d4a2d','#466b3b','#5a7d47'][i%3]);if(n>0)for(let i=0;i<Math.min(4,n);i++){this.ellipse(c,x-9+i*6,y-17+(i%2)*5,3.2,3.2,'#8e2934');this.ellipse(c,x-9+i*6,y-18+(i%2)*5,2.1,2.1,'#e35d65')}},crate(c,x,y,n=1){this.shadow(c,x,y,18,8);if(this.spriteSquare(c,'env-crate',x,y,48,n>0?1:.38))return;this.poly(c,[[x-15,y],[x+15,y],[x+15,y-17],[x-15,y-17]],'#4b3525');this.poly(c,[[x-15,y-17],[x+15,y-17],[x+9,y-26],[x-21,y-26]],'#99704a');this.line(c,x-15,y-8,x+15,y-8,'#34251d',2);this.line(c,x-12,y-17,x+12,y-2,'#302a25',2)},camp(c,x,y,lv,t){this.shadow(c,x,y,25,11);const spriteReady=this.spriteSquare(c,'env-campfire',x,y,56);if(!spriteReady){this.ellipse(c,x,y-5,18+lv*3,8+lv,'#545b60');this.line(c,x-10,y-7,x+10,y-1,'#67472e',4);this.line(c,x-8,y-2,x+8,y-8,'#8b6742',3)}c.save();c.globalCompositeOperation='lighter';for(let i=0;i<7;i++){let phase=t*8+i*1.31,drift=(t*18+i*6)%22,px=x+Math.sin(phase)*((i%3)+1.5),py=y-17-drift,r=1.1+(i%3)*.55;this.ellipse(c,px,py,r,r*1.6,i%2?'#ffb34a99':'#ffe08a99')}c.restore()},tent(c,x,y){this.shadow(c,x,y,30,12);const spriteReady=this.spriteSquare(c,'env-tent',x,y,60);if(spriteReady)return;this.poly(c,[[x-26,y],[x-7,y-33],[x+25,y]],'#304632');this.poly(c,[[x-7,y-33],[x+25,y],[x+13,y+4]],'#607657');this.poly(c,[[x-6,y-21],[x-12,y],[x+5,y]],'#111b16')},ruin(c,b){const w=Math.max(36,b.w),h=Math.max(36,b.h);this.shadow(c,b.x,b.y,w/2,h/2);if(g.LastLightSprites){let seed=(Math.floor(b.x*17+b.y*31)>>>0),rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},count=Math.max(2,Math.min(7,Math.round(w*h/2600))),size=Math.max(30,Math.min(42,Math.min(w,h)*.58)),drawn=0;for(let i=0;i<count;i++){const px=b.x+(rand()-.5)*Math.max(0,w-size),py=b.y+(rand()-.5)*Math.max(0,h-size),rot=(rand()-.5)*.55;c.save();c.translate(px,py);c.rotate(rot);if(g.LastLightSprites.draw(c,'env-ruin-wall',-size/2,-size/2,size,size))drawn++;c.restore()}if(drawn)return}c.fillStyle='#353b40';c.fillRect(b.x-w/2,b.y-h/2,w,h);c.fillStyle='#68717a';for(let i=0;i<5;i++){let px=b.x-w/2+((i*37)%Math.max(1,w-12)),py=b.y-h/2+((i*23)%Math.max(1,h-8));c.fillRect(px,py,10,6)}c.fillStyle='#8c4336';c.fillRect(b.x-10,b.y-10,8,4)},ground(c,camera,w,h){
 groundStats.patternFills=0;groundStats.atlasDraws=0;
 const sprites=g.LastLightSprites,tile=80;let drew=false;
 const tiled=(name,x1,y1,x2,y2)=>{
  const key=name.replace('tile-','');
  if(drawGroundPattern(c,key,x1,y1,x2,y2)){drew=true;return}
  if(sprites&&sprites.manifest()){
   c.save();c.beginPath();c.rect(x1,y1,x2-x1,y2-y1);c.clip();
   const sx=Math.floor(Math.max(x1,camera.x)/tile)*tile,ex=Math.min(x2,camera.x+w+tile),sy=Math.floor(Math.max(y1,camera.y)/tile)*tile,ey=Math.min(y2,camera.y+h+tile);
   for(let x=sx;x<ex;x+=tile)for(let y=sy;y<ey;y+=tile)if(sprites.draw(c,name,x,y,tile,tile)){drew=true;groundStats.atlasDraws++}
   c.restore();
  }
 };
 tiled('tile-grass',0,0,2400,1900);
 tiled('tile-dirt',0,853,2400,1027);tiled('tile-dirt',1113,0,1287,1900);
 tiled('tile-concrete',0,847,2400,862);tiled('tile-concrete',0,1018,2400,1033);tiled('tile-concrete',1107,0,1122,1900);tiled('tile-concrete',1278,0,1293,1900);
 tiled('tile-asphalt',0,862,2400,1018);tiled('tile-asphalt',1122,0,1278,1900);
 if(drew)return;
 const sx=Math.floor(camera.x/120)*120,ex=camera.x+w+120,sy=Math.floor(camera.y/120)*120,ey=camera.y+h+120;
 for(let x=sx;x<ex;x+=120)for(let y=sy;y<ey;y+=120){
  const n=Math.abs(Math.sin(x*12.9898+y*78.233)*43758.5453)%1,px=x+n*100,py=y+((n*13.1)%1)*100;
  if(n<.33){this.line(c,px,py,px-3,py-8,'#58704a',1.5);this.line(c,px,py,px+4,py-7,'#3f5738',1.5)}
  else if(n<.66){this.ellipse(c,px,py,3,2,'#252e2a');this.ellipse(c,px-1,py-1,2,1,'#737b75')}
  else{this.line(c,px,py,px+8,py+5,'#1c2722',1);this.line(c,px+8,py+5,px+14,py+2,'#1c2722',1)}
 }
},drop(c,x,y,r,t){const col=['#e5e7eb','#60a5fa','#c084fc'][r||0];c.save();c.globalAlpha=.25+.12*Math.sin(t*4);c.fillStyle=col;c.fillRect(x-5,y-45,10,45);c.globalAlpha=1;this.ellipse(c,x,y,12,5,col+'88');this.ellipse(c,x,y-8,7,7,'#202631');this.ellipse(c,x,y-8,4,4,col);c.restore()},structure(c,b){const {x,y,type}=b;if(type==='tower'){this.shadow(c,x,y,22,10);if(this.spriteSquare(c,'env-workbench',x,y,56)){this.line(c,x,y-34,x+20,y-46,'#343d37',4);this.ellipse(c,x+20,y-46,3,3,'#e5c27b');return}this.poly(c,[[x-17,y],[x+17,y],[x+13,y-13],[x-13,y-13]],'#51483b');this.poly(c,[[x-12,y-13],[x-9,y-35],[x+9,y-35],[x+12,y-13]],'#59665d');this.line(c,x-10,y-30,x+10,y-30,'#c1ad7c',3);this.poly(c,[[x-8,y-35],[x,y-46],[x+8,y-35]],'#9a8057');this.line(c,x,y-42,x+18,y-50,'#343d37',4);this.ellipse(c,x+18,y-50,3,3,'#e5c27b');return}this.shadow(c,x,y,type==='stoneFence'?25:24,9);if(type==='stoneFence'&&g.LastLightSprites&&g.LastLightSprites.draw(c,'env-ruin-wall',x-32,y-48,64,48)){const r=Math.max(0,Math.min(1,(b.hp||0)/(b.maxHp||1)));c.fillStyle='#101712';c.fillRect(x-20,y-34,40,4);c.fillStyle=r<.3?'#e16c5e':'#91bd82';c.fillRect(x-20,y-34,40*r,4);return}if(type==='woodFence'&&g.LastLightSprites&&g.LastLightSprites.draw(c,'env-barricade',x-32,y-50,64,50)){const r=Math.max(0,Math.min(1,(b.hp||0)/(b.maxHp||1)));c.fillStyle='#101712';c.fillRect(x-20,y-34,40,4);c.fillStyle=r<.3?'#e16c5e':'#91bd82';c.fillRect(x-20,y-34,40*r,4);return}if(type==='stoneFence'){for(let i=0;i<3;i++){let yy=y-20+i*8;c.fillStyle=i%2?'#626e68':'#7b857d';c.fillRect(x-24,yy,48,8);this.line(c,x-24,yy,x+24,yy,'#b7b9a5',1);this.line(c,x-12,yy,x-12,yy+8,'#39443d',1);this.line(c,x+12,yy,x+12,yy+8,'#39443d',1)}}else{for(let i=0;i<2;i++){let yy=y-18+i*10;c.fillStyle='#76543a';c.fillRect(x-24,yy,48,7);this.line(c,x-24,yy,x+24,yy,'#c39b68',2);this.line(c,x-20,yy+7,x-14,yy-2,'#3a2b20',2);this.line(c,x+12,yy+7,x+18,yy-2,'#3a2b20',2)}}const ratio=Math.max(0,Math.min(1,(b.hp||0)/(b.maxHp||1)));c.fillStyle='#101712';c.fillRect(x-20,y-34,40,4);c.fillStyle=ratio<.3?'#e16c5e':'#91bd82';c.fillRect(x-20,y-34,40*ratio,4)},prop(c,b){const {x,y}=b;this.shadow(c,x,y,b.type==='car-wreck'?32:14,b.type==='car-wreck'?13:7);const name=b.type==='car-wreck'?'env-car-wreck':'env-barrel';if(this.spriteSquare(c,name,x,y,b.type==='car-wreck'?56:34))return;if(b.type==='car-wreck'){this.poly(c,[[x-34,y],[x-26,y-19],[x+24,y-19],[x+36,y-3],[x+30,y+2],[x-30,y+2]],'#59615c');this.ellipse(c,x-20,y+2,8,8,'#202522');this.ellipse(c,x+22,y+2,8,8,'#202522')}else{this.ellipse(c,x,y-14,10,5,'#9b805a');c.fillStyle='#6e553d';c.fillRect(x-10,y-14,20,14);this.ellipse(c,x,y,10,4,'#45372b')}},barricade(c,x,y,hp,max){this.shadow(c,x,y,22,8);if(this.spriteSquare(c,'env-barricade',x,y,44)){if(hp<max*.5)this.line(c,x-5,y-15,x+4,y-4,'#201810',2);return}for(let k=0;k<2;k++){c.fillStyle='#725338';c.fillRect(x-20,y-15+k*9,40,6);c.fillStyle='#ad875b';c.fillRect(x-20,y-17+k*9,40,3)}if(hp<max*.5)this.line(c,x-5,y-15,x+4,y-4,'#201810',2)}};E.getGroundRenderStats=()=>({...groundStats});g.LastLightEnvironment=E})(window);