(function(g){
'use strict';
const ANIM={
  multiplier:1.5,
  player:{stepHz:2.0,bob:4.4,tilt:4.5,idleHz:.65,idleScale:.01,attackLunge:10,meleeOut:.08,meleeReturn:.12,gunRecoil:4},
  walker:{stepHz:1.05,bob:3.8,tilt:6,lurchChance:.12},
  runner:{stepHz:3.0,bob:2.7,tilt:9,lean:8},
  crawler:{stepHz:2.8,bob:1.3,tilt:5,crawl:5},
  suicide:{stepHz:1.35,bob:3.5,tilt:7},
  acid:{stepHz:1.25,bob:3.2,tilt:6,spitWindup:.15},
  brute:{stepHz:.72,bob:5.2,tilt:4,stepTrauma:.035},
  hurt:{squash:.92,duration:.14},death:{fall:.4,corpse:1.0}
};
function profile(type,player){return player?ANIM.player:(ANIM[type]||ANIM.walker)}
function update(actor,dt,type,player){
  if(!actor.anim)actor.anim={phase:0,tilt:0,bob:0,scaleY:1,attack:0,hurt:0,death:0,prevX:actor.x,prevY:actor.y,step:0};
  const a=actor.anim,p=profile(type,player),dx=actor.x-a.prevX,dy=actor.y-a.prevY,speed=Math.hypot(dx,dy)/Math.max(dt,.001);
  a.prevX=actor.x;a.prevY=actor.y;
  const moving=speed>(player?4:2.5),speedScale=Math.max(.55,Math.min(1.8,speed/(player?105:type==='runner'?130:type==='brute'?42:62)));
  const targetHz=p.stepHz*speedScale;
  a.phase+=dt*targetHz*Math.PI*2;
  a.moving=moving;a.speed=speed;
  const amp=ANIM.multiplier;
  const bob=moving?Math.sin(a.phase)*p.bob*amp:Math.sin((actor.animClock=(actor.animClock||0)+dt)*p.idleHz*Math.PI*2)*(player?.65:1.2);
  a.bob=bob;
  const moveAngle=moving?Math.atan2(dy,dx):(actor.angle||0);
  a.direction=moving?(Math.abs(dx)>Math.abs(dy)?(dx>=0?'right':'left'):(dy>=0?'down':'up')):(Math.abs(Math.cos(moveAngle))>Math.abs(Math.sin(moveAngle))?(Math.cos(moveAngle)>=0?'right':'left'):(Math.sin(moveAngle)>=0?'down':'up'));
  const sway=player?p.tilt:type==='crawler'?Math.sin(a.phase*.5)*p.tilt:p.tilt;
  a.tilt=(moving?Math.sin(a.phase)*sway:Math.sin((actor.animClock||0)*2.1)*(player?1.2:sway))*(Math.PI/180);
  a.scaleY=1+(moving?Math.cos(a.phase*2)*.025:Math.sin((actor.animClock||0)*1.4)*(player?.01:.018));
  a.walkFrame=moving?Math.floor((a.phase/(Math.PI*2))*Math.max(2,(g.LastLightWalkFrames?.count(actorType,a.direction)||2)))%Math.max(2,(g.LastLightWalkFrames?.count(type,a.direction)||2)):0;
  for(const key of ['attack','hurt','death'])a[key]=Math.max(0,(a[key]||0)-dt);
  if(a.attack>0){const total=a.attackMax||.2,progress=1-a.attack/total;a.lunge=progress<.4?Math.sin(progress/.4*Math.PI/2)*(player?ANIM.player.attackLunge:8):Math.cos((progress-.4)/.6*Math.PI/2)*(player?ANIM.player.attackLunge:8)}
  else a.lunge=0;
  if(type==='brute'&&moving&&Math.sin(a.phase)<-.96&&!a.stepHit){a.stepHit=true;a.stepTrauma=ANIM.brute.stepTrauma}else if(Math.sin(a.phase)>-.4){a.stepHit=false;a.stepTrauma=0}
  return a;
}
function trigger(actor,name,variant){
  if(!actor.anim)actor.anim={};
  if(name==='attack'){actor.anim.attack=variant==='gun'?.12:.2;actor.anim.attackMax=actor.anim.attack;actor.anim.attackType=variant}
  if(name==='hurt')actor.anim.hurt=ANIM.hurt.duration;
  if(name==='death')actor.anim.death=ANIM.death.fall+ANIM.death.corpse;
  if(name==='spit'){actor.anim.attack=ANIM.acid.spitWindup+.18;actor.anim.attackMax=actor.anim.attack;actor.anim.attackType='spit'}
}
g.ANIM=ANIM;g.LastLightAnimation={update,trigger,config:ANIM};
})(window);
