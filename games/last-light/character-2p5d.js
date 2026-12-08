(function(g){
'use strict';
let lastDrawPath='none',headlampCanvas=null,headlampDpr=0;
function getHeadlampCanvas(){
 const dpr=Math.max(1,Number(g.devicePixelRatio)||1);
 if(headlampCanvas&&headlampDpr===dpr)return headlampCanvas;
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=Math.ceil(300*dpr);canvas.height=Math.ceil(300*dpr);
 const c=canvas.getContext('2d');if(!c)return null;
 if(c.setTransform)c.setTransform(dpr,0,0,dpr,0,0);
 const grad=c.createRadialGradient(158,150,8,158,150,150);
 grad.addColorStop(0,'rgba(74,145,255,.28)');
 grad.addColorStop(1,'rgba(74,145,255,0)');
 c.fillStyle=grad;c.beginPath();c.moveTo(158,150);c.arc(158,150,150,-.55,.55);c.closePath();c.fill();
 headlampCanvas=canvas;headlampDpr=dpr;return headlampCanvas;
}
function draw(ctx,o,player,state,anim={}){
 const type=player?'player':o.type||'walker',angle=o.angle||0;
 const dir=anim.direction||((Math.abs(Math.cos(angle))>Math.abs(Math.sin(angle)))?(Math.cos(angle)>=0?'right':'left'):(Math.sin(angle)>=0?'down':'up'));
 const scale=type==='brute'?1.28:type==='crawler'?.9:type==='runner'?.88:1,bob=anim.dead?0:(anim.bob||0),toolSwing=(anim.gather||0)>0?Math.sin((.3-anim.gather)*Math.PI*20)*.61:0,lunge=anim.dead?0:(anim.lunge||0),dragX=anim.dead?0:(anim.dragX||0),death=anim.deathProgress||0;
 ctx.save();ctx.globalAlpha*=anim.dead?(anim.deathAlpha??1):1;
 ctx.fillStyle='#080d0d66';ctx.beginPath();ctx.ellipse(o.x,o.y+1,15*scale,6*scale,0,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.save();ctx.globalAlpha*=anim.dead?(anim.deathAlpha??1):1;
 ctx.translate(o.x+Math.cos(angle)*lunge+(anim.recoil||0)*Math.cos(angle)+dragX,o.y+Math.sin(angle)*lunge-bob+(anim.dead?death*8:0)+(anim.recoil||0)*Math.sin(angle));
 ctx.rotate((anim.tilt||0)+(anim.attackTilt||0)-(anim.forwardLean||0)+(anim.dead?death*Math.PI/2:0));
 const squash=anim.squash||0;ctx.scale(scale*(anim.scaleX||1)*(1+.12*squash),scale*(anim.scaleY||1)*(1-.12*squash)*(anim.dead?1-death*.22:1));
 let drawn=false;lastDrawPath='procedural-fallback';
 if((anim.moving||anim.dead)&&g.LastLightWalkFrames){
  try{drawn=g.LastLightWalkFrames.draw(ctx,type,dir,anim.walkFrame||0,-28,-56,56,56)}
  catch(e){drawn=false;lastDrawPath='walk-frames-error';try{console.warn('[LastLight] walk frame draw failed; trying static atlas',e)}catch(ignore){}}
  if(drawn)lastDrawPath='walk-frames';
 }
 if(!drawn&&g.LastLightSprites){
  try{drawn=g.LastLightSprites.draw(ctx,type+'-'+dir,-28,-56,56,56)}
  catch(e){drawn=false;lastDrawPath='sprite-atlas-error';try{console.warn('[LastLight] static atlas draw failed; using procedural fallback',e)}catch(ignore){}}
  if(drawn)lastDrawPath='sprite-atlas';
 }
 if(!drawn)lastDrawPath='procedural-fallback';
 // White flash is owned by JuiceFX around the entire character draw, including this procedural fallback.
 if(player){const beam=getHeadlampCanvas();if(beam){ctx.save();ctx.rotate(angle);ctx.globalAlpha*=.22;ctx.drawImage(beam,-150,-150,300,300);ctx.restore();}}
 if(!drawn){
  ctx.rotate(angle);
  const el=(x,y,rx,ry,c)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()},ln=(x,y,X,Y,c,w)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke()},circ=(x,y,r,c)=>{ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()};
  if(type==='crawler'){el(-1,0,17,9,'#475c4b');el(10,0,7,6,'#75947a');ln(-10,-5,-18,-10-bob,'#293b30',3);ln(-10,5,-18,10+bob,'#293b30',3);ln(3,-6,12,-10-bob,'#293b30',3);ln(3,6,12,10+bob,'#293b30',3);circ(14,-2,1.5,'#ff3333');circ(14,2,1.5,'#ff3333')}
  else{const body=type==='suicide'?'#c29b27':type==='acid'?'#536b48':type==='brute'?'#65472f':type==='runner'?'#344c37':player?'#2e4d36':'#435747';el(-1,0,type==='brute'?13:10,type==='brute'?13:10,body);el(7,0,type==='brute'?9:7,type==='brute'?10:8,type==='suicide'?'#dcad37':type==='acid'?'#718b57':player?'#d8c4a6':'#9eaa91');if(type==='acid'){circ(9,-3,2,'#a7f35d');circ(9,3,2,'#a7f35d')}else if(type==='suicide'){circ(1,0,5,'#df382b');circ(1,0,2,'#ffb34b')}else{circ(10,-3,1.3,player?'#263c4c':'#f04444');circ(10,3,1.3,player?'#263c4c':'#f04444')}el(-8,-5-bob,4,2.7,'#202a24');el(-8,5+bob,4,2.7,'#202a24');ln(-1,-7,7,-10-bob,'#354a39',3.5);ln(2,7,10,10+bob,'#354a39',3.5);if(player){circ(11,10+bob,2,'#d8c4a6');const weapon=state.weapon||0;ln(10,10,weapon===2?24-(anim.recoil||0):weapon===1?21:19,weapon===2?8:12+toolSwing*10+(anim.swing||0)*10,weapon===2?'#252b2b':'#9ca7a6',weapon===2?4:3)}else if(type==='runner'){ln(1,-8,11,-14-bob,'#344c37',3);ln(1,8,11,14+bob,'#344c37',3)}else if(type==='brute'){ln(0,-9,12,-14,'#65472f',6);ln(0,9,12,14,'#65472f',6)}}
 }
 if(player&&anim.actionType==='melee'&&anim.attackTime>0){ctx.save();ctx.globalAlpha*=Math.max(0,Math.sin(anim.attackProgress*Math.PI))*.8;ctx.strokeStyle='#f3dfad';ctx.lineWidth=3;ctx.beginPath();ctx.arc(24,0,27,-.95,.95);ctx.stroke();ctx.restore()}
 ctx.restore();
}
g.LastLightCharacter={draw,getLastDrawPath:()=>lastDrawPath,headlampCacheReady:()=>!!headlampCanvas};
})(window);
