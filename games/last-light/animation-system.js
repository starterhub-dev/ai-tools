(function(g){
'use strict';
const ANIM={
 multiplier:1.68,
 player:{stepHz:2.2,bob:5.2,tilt:6.5,idleHz:.65,idleScale:.018,sprintLean:.13,attackLunge:10,meleeOut:.08,meleeReturn:.12,gunRecoil:4},
 walker:{stepHz:1.12,bob:4.5,tilt:8,idleHz:.42,idleScale:.022,drag:.11,lurchChance:.12},
 runner:{stepHz:3.2,bob:3.5,tilt:10,lean:.08,idleHz:.8,idleScale:.02,drag:.035},
 crawler:{stepHz:3,bob:1.7,tilt:6,crawl:7,idleHz:.6,idleScale:.02,drag:.075},
 suicide:{stepHz:1.5,bob:4.1,tilt:8,idleHz:.4,idleScale:.022,drag:.12},
 acid:{stepHz:1.4,bob:3.8,tilt:7,spitWindup:.18,idleHz:.4,idleScale:.022,drag:.1},
 brute:{stepHz:.78,bob:5.7,tilt:5,stepTrauma:.035,idleHz:.3,idleScale:.025,drag:.08},
 hurt:{squash:.92,duration:.14,flash:.11},death:{fall:.4,corpse:1}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function actorType(type){return type==='normal'||type==='infected'?'walker':type||'walker'}
function profile(type,player){return player?ANIM.player:(ANIM[actorType(type)]||ANIM.walker)}
function vectorDirection(dx,dy){return Math.abs(dx)>Math.abs(dy)?(dx>=0?'right':'left'):(dy>=0?'down':'up')}
function angleDirection(angle){return Math.abs(Math.cos(angle))>Math.abs(Math.sin(angle))?(Math.cos(angle)>=0?'right':'left'):(Math.sin(angle)>=0?'down':'up')}
function updateDirection(a,dx,dy,moving,angle){
 if(!moving){if(!a.direction)a.direction=angleDirection(angle||0);a.directionChanged=false;return a.direction}
 const next=vectorDirection(dx,dy),current=a.direction;
 if(!current){a.direction=next;a.directionChanged=false;return next}
 if(next===current){a.directionChanged=false;return current}
 const sameAxis=(current==='left'||current==='right')===(next==='left'||next==='right');
 const dominant=Math.max(Math.abs(dx),Math.abs(dy)),minor=Math.min(Math.abs(dx),Math.abs(dy));
 if(sameAxis||dominant>=minor*1.18){a.direction=next;a.phase=0;a.walkFrame=0;a.directionChanged=true}
 else a.directionChanged=false;
 return a.direction;
}
function update(actor,dt,type,player){
 if(!actor.anim)actor.anim={phase:0,tilt:0,bob:0,scaleY:1,prevX:actor.x,prevY:actor.y};
 const a=actor.anim,p=profile(type,player),dx=actor.x-a.prevX,dy=actor.y-a.prevY,speed=Math.hypot(dx,dy)/Math.max(dt,.001);
 a.prevX=actor.x;a.prevY=actor.y;
 const moving=speed>(player?4:2.5),kind=actorType(type),speedRef=player?105:kind==='runner'?130:kind==='brute'?42:kind==='crawler'?58:62;
 const speedScale=clamp(speed/speedRef,.55,1.8);
 a.phase=(a.phase||0)+dt*p.stepHz*speedScale*Math.PI*2;a.moving=moving;a.speed=speed;actor.animClock=(actor.animClock||0)+dt;
 a.direction=updateDirection(a,dx,dy,moving,actor.angle||0);
 const amp=ANIM.multiplier,breath=Math.sin(actor.animClock*p.idleHz*Math.PI*2),stride=Math.sin(a.phase),compression=Math.cos(a.phase*2);
 a.breath=breath;
 a.bob=moving?stride*p.bob*amp:breath*(player?1.15:1.5);
 a.walkStretch=moving?compression*.052:0;
 a.scaleY=1+(moving?compression*.045:breath*(p.idleScale||.02));
 a.scaleX=1-(a.walkStretch||0)*.42;
 const drag=p.drag||0,dragPhase=a.phase*.5+(kind==='walker'?.9:kind==='acid'?1.35:kind==='suicide'?.55:.25);
 a.dragTilt=moving?Math.sin(dragPhase)*drag:Math.sin(actor.animClock*1.3)*drag*.18;
 const gaitTilt=moving?stride*p.tilt:breath*(player?1.4:p.tilt*.22);
 a.tilt=gaitTilt*(Math.PI/180)+a.dragTilt;
 a.forwardLean=moving?(player&&speed>135?(p.sprintLean||0):kind==='runner'?(p.lean||0):0):0;
 a.dragX=moving&&drag?Math.sin(dragPhase+1.1)*drag*4:0;
 const count=g.LastLightWalkFrames?.count(kind,a.direction)||4;
 a.walkFrame=moving?Math.floor((a.phase/(Math.PI*2))*count)%count:0;
 a.attackTime=Math.max(0,(a.attackTime||0)-dt);a.attackProgress=a.attackDuration?1-a.attackTime/a.attackDuration:1;
 a.attackTilt=0;a.lunge=0;a.recoil=0;a.swing=0;
 if(a.attackTime>0){const q=a.attackProgress,action=a.actionType;
  if(action==='melee'){a.lunge=(q<.42?Math.sin(q/.42*Math.PI/2):Math.cos((q-.42)/.58*Math.PI/2))*ANIM.player.attackLunge;a.swing=Math.sin(q*Math.PI)}
  else if(action==='gun'){a.recoil=-Math.sin(q*Math.PI)*ANIM.player.gunRecoil;a.attackTilt=-Math.sin(q*Math.PI)*.035}
  else if(action==='bite'){a.attackTilt=q<.42?-.16*Math.sin(q/.42*Math.PI/2):.22*Math.sin((q-.42)/.58*Math.PI);a.lunge=q>.42?Math.sin((q-.42)/.58*Math.PI)*8:0}
  else if(action==='spit'){a.attackTilt=q<.6?-.18*Math.sin(q/.6*Math.PI/2):.2*Math.sin((q-.6)/.4*Math.PI);a.lunge=q>.6?Math.sin((q-.6)/.4*Math.PI)*5:0}
 }
 a.hurtTime=Math.max(0,(a.hurtTime||0)-dt);a.hitFlash=a.hurtTime>0?1:0;
 if(a.hurtTime>0){const t=1-a.hurtTime/ANIM.hurt.duration;a.squash=Math.max(0,1-t*2.4)}else a.squash=Math.max(0,(a.squash||0)-dt*8);
 if(a.dead){a.deathElapsed=(a.deathElapsed||0)+dt;a.deathProgress=clamp(a.deathElapsed/ANIM.death.fall,0,1);a.deathAlpha=clamp(1-Math.max(0,a.deathElapsed-ANIM.death.fall)/ANIM.death.corpse,0,1)}
 if(kind==='brute'&&moving&&Math.sin(a.phase)<-.96&&!a.stepHit){a.stepHit=true;a.stepTrauma=ANIM.brute.stepTrauma}else if(Math.sin(a.phase)>-.4){a.stepHit=false;a.stepTrauma=0}
 return a;
}
function trigger(actor,name,variant){if(!actor.anim)actor.anim={};const a=actor.anim;
 if(name==='attack'){a.actionType=variant||'melee';a.attackDuration=variant==='gun'?.12:variant==='bite'?.34:.2;a.attackTime=a.attackDuration;a.attackProgress=0}
 if(name==='spit'){a.actionType='spit';a.attackDuration=ANIM.acid.spitWindup+.12;a.attackTime=a.attackDuration;a.attackProgress=0}
 if(name==='hurt'){a.hurtTime=ANIM.hurt.duration;a.squash=1;a.hitFlash=1}
 if(name==='death'){a.dead=true;a.deathElapsed=0;a.deathProgress=0;a.deathAlpha=1;a.attackTime=0}
}
g.ANIM=ANIM;g.LastLightAnimation={update,trigger,config:ANIM,actorType};
})(window);
