import {FOOD_TYPES, TRASH_TYPES, isFood} from './catalog.js?v=4.0.0-release';
import {advanceTargets, applyMeal, difficultyConfig, MOUTH_Z, stageSpeed, tide} from './rules.js?v=4.0.0-release';
import {planEncounter} from './encounters.js?v=4.0.0-release';

// Only active play advances elapsed. time is local to a section (or a
// 75-second ocean lap), and stageStart is its origin on the elapsed clock.
// lap counts completed stage-10 crossings. ocean distinguishes a successful
// escape (lap 1+) from the original ending (finished, lap 1).
export const DIVE_DURATIONS = Object.freeze([30,45,45,40,40,40,40,55,60,75]);
export const ABYSS_SECONDS=5.5;
const RATIOS=[1,1,1,1.04,1.09,1.14,1.19,1.24,1.29,1.34];
const STILL=Object.freeze({x:0,y:0,dx:0,dy:0,drift:0,warning:false,kind:'calm',net:null,vent:null});
const LAST=9, WAVE_Z=-35;
const OPENING=Object.freeze({easy:2.52,normal:1.98,hard:1.62});
const STRIDE=Object.freeze({easy:1.96,normal:1.74,hard:1.57});
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
export function beginEndless(s,seed=Math.floor(Math.random()*4294967296)){
  Object.assign(s,{
    endless:true,seed:seed>>>0,stage:0,elapsed:0,time:0,stageStart:0,lap:0,ocean:false,flow:STILL,
    snag:null,netsFreed:0,netsLost:0,misses:0,missedTotal:0,recovery:0,netHit:-1,ventHit:-1,injuries:0,shield:0,
    stageBonus:0,plasticAtEntry:s.plastic
  });
}
// Keep world speed, warning times and target flight constant. Tighten the
// spacing and strengthen wakes gradually, with a ceiling after ten laps.
function pressure(s){return s.ocean?Math.min(10,s.lap):0;}
function cruiseSpeed(s){return stageSpeed(s.stage,s.difficulty)*RATIOS[s.stage];}
export function endlessSpeed(s){return cruiseSpeed(s)*(s.slow>0?.48:1);}
function draw(s,n){
  let x=s.seed^Math.imul(s.stage+1,0x45d9f3b)^Math.imul(n+1,0x9e3779b1);
  x=Math.imul(x^(x>>>16),0x7feb352d);
  x=Math.imul(x^(x>>>15),0x846ca68b);
  return (x^(x>>>16))>>>0;
}

// The model, audio, arrow and hit test use a single time and cross section.
// A narrow hot column can be passed on its far side. The broad, low jets
// leave room at the top of the corridor. The five irregular peaks in the
// scenery never share this collider.
const VENTS=[7.8,14.6,21.3,29.7,36.1],FINAL_VENTS=[11.6,55.1];
export const ROUTE_VENTS=Object.freeze({6:VENTS,9:FINAL_VENTS});
// Route times mark the centre of the vent at the swimmer. The rising jet
// starts before contact. Its own clock drives every advance cue.
export const VENT_ONSET=.39;
const NETS=[8.2,16.7,25.4,34.6],FINAL_NETS=[6.7,19.6,62.3];
const WAKES=[[],[],[],[],[],[],[],[29.5],[15.8,40.3],[14.8,45.9]];
export const ventSide=s=>draw(s,104)%2?1:-1;
export function ventAt(s,time){
  if(s.stage!==6&&s.stage!==LAST)return null;
  const events=ROUTE_VENTS[s.stage];
  const lead=s.difficulty==='easy'?3:s.difficulty==='hard'?2:2.5;
  for(let i=0;i<events.length;i++){
    const delta=time-events[i],phase=time-(events[i]-VENT_ONSET);
    if(phase < -lead-1.25||delta>1.6)continue;
    const low=s.stage===6?i===1||i===3:i===1;
    const side=ventSide(s)*(i&2?-1:1);
    return {id:i,x:low?0:side*2.84,z:3+delta*6.4,r:low?3.48:1.9,top:low?.52:4.6,low,
      at:events[i],delta,lead,phase,warning:phase>=-lead-1e-8&&phase< -1e-8,
      active:phase>=-1e-8&&delta<.48,hit:s.ventHit===i};
  }
  return null;
}
export function netAt(s,time){
  if(s.stage!==4&&s.stage!==LAST)return null;
  const events=s.stage===LAST?FINAL_NETS:NETS;
  for(let i=0;i<events.length;i++){
    const d=time-events[i];if(d< -3.86||d>.97)continue;
    // Wide broken nets bookend the last patrol. Their torn edges curl
    // outward, leaving a continuous, collision-free centre all the way up.
    const torn=s.stage===4?i%2===1:i!==1;
    if(torn){
      const gap=OPENING[s.difficulty],width=5.92-gap;
      return {id:i,x:0,y:.16,z:3+6.4*d,width,height:6.12,gap,hit:s.netHit===i};
    }
    const sign=(draw(s,127)+i)%2?1:-1;
    return {id:i,x:sign*(3.12-.39*Math.sin(1.5*d)),y:.22*Math.cos(d*2),z:3+6.4*d,
      width:2.9,height:3.65,hit:s.netHit===i};
  }
  return null;
}
export function hazard(s,time){
  const stage=s.stage;
  if(stage<3||stage===5||time<2)return STILL;
  const net=netAt(s,time);
  if(net)return {...STILL,kind:'net',dx:-Math.sign(net.x),warning:net.z<0,net};
  const vent=ventAt(s,time);
  if(vent&&(vent.active||vent.warning))return {...STILL,kind:'vent',vent,warning:vent.warning,
    dx:vent.low?0:-Math.sign(vent.x),dy:vent.low?1:0};
  const force=(s.difficulty==='easy'?.78:s.difficulty==='hard'?1.1:1)*(1+.015*pressure(s));
  if(stage===3&&time>=3&&time<38){
    const ix=Math.floor((time-3)/7),t=time-3-ix*7-1.6;
    const sign=(draw(s,127)+ix)%2?1:-1;
    if(t<2.7)return {...STILL,kind:'drift',warning:t<0,dx:sign,drift:sign*force*.64*Math.sin(Math.PI*Math.max(0,t)/2.7)};
  }
  for(const [ix,at] of WAKES[stage].entries()){
    const t=time-at;if(t< -1.6||t>5)continue;
    // A net or vent takes precedence over a trailing ripple.
    const sign=(ix+(stage===8?1:0))%2?1:-1;
    const flow={...STILL,kind:'wake',warning:t<0,vent};
    if(t<2.6){flow.dx=sign;flow.x=sign*force*1.33*Math.sin(Math.PI*Math.max(0,t)/2.6);}
    else {const wave=Math.sin(2*Math.PI*(t-2.6)/2.4);flow.dy=wave<0?-1:1;flow.y=force*wave;}
    return flow;
  }
  return vent?{...STILL,vent}:STILL;
}
// A snag holds the route and all encounters on the same frame. The only
// clock still ticking is the escape window, so a slow tap cannot cost two hits.
const RESCUE={easy:[3,6],normal:[4,5],hard:[5,4.5]};
function releaseNet(s,free){
  s.snag=null;
  if(free)s.netsFreed++;
  else{
    s.netsLost++;s.streak=0;
    if(!s.shield&&!--s.lives){s.status='finished';s.outcome='tangled';}
  }
  s.shield=Math.max(s.shield,free?.8:1.65);
}
export function tugNet(s){
  if(!s.endless||s.status!=='running'||!s.snag)return false;
  if(++s.snag.pulls===s.snag.goal)releaseNet(s,true);
  return true;
}
export function tickEndless(s,dt,player){
  if(!s.endless||s.status!=='running'||!Number.isFinite(dt)||dt<=0)return false;
  if(s.snag){
    s.snag.left=Math.max(0,s.snag.left-dt);
    if(s.snag.left<1e-7)releaseNet(s,false);
    return false;
  }
  const duration=DIVE_DURATIONS[s.stage];
  s.time=s.time+dt>=duration-1e-8?duration:s.time+dt;
  s.elapsed=s.stageStart+s.time;
  s.slow=Math.max(0,s.slow-dt);s.shield=Math.max(0,s.shield-dt);
  s.flow=s.stage===2?{...STILL,x:tide(s)}:hazard(s,s.time);
  const {net,vent}=s.flow;
  if(net&&!net.hit&&player&&Math.abs(net.z-3)<.65&&
      (net.gap?Math.abs(player.x)>net.gap-.18:Math.abs(net.x-player.x)<net.width/2+.18)&&
      Math.abs(net.y-player.y)<net.height/2+.18){
    s.netHit=net.id;net.hit=true;
    const [goal,limit]=RESCUE[s.difficulty];
    s.snag={pulls:0,goal,limit,left:limit};
  }
  if(vent?.active&&!vent.hit&&player&&!s.shield&&Math.abs(vent.z-3)<1.62&&
      Math.abs(vent.x-player.x)<vent.r&&player.y<vent.top){
    s.ventHit=vent.id;vent.hit=true;s.shield=1.65;s.injuries++;s.streak=0;
    if(!--s.lives){s.status='finished';s.outcome='scalded';}
  }
  return s.time>=duration;
}
// Pass true only for a successful escape at the first stage-10 boundary.
// A zero award can also mean a completed lap with plastic collected.
export function nextStage(s,escaped=false){
  if(!s.endless||s.status!=='running'||s.snag||s.time<DIVE_DURATIONS[s.stage])return 0;
  const last=s.stage===LAST;
  const award=(s.plastic===s.plasticAtEntry?20:0)+(last&&!s.ocean?30:0);
  s.stageBonus+=award;s.score+=award;s.bonus+=award;
  s.flow=STILL;s.netHit=s.ventHit=-1;s.plasticAtEntry=s.plastic;
  if(last){
    s.lap++;
    if(!s.ocean&&escaped!==true){
      s.status='finished';s.outcome='abyss';
      return award;
    }
    s.ocean=true;
    // A new deterministic seed drives the food lanes, moving net and vent
    // together. Keep stage fixed so the same geography and colliders apply.
    s.seed=(s.seed+0x9e3779b9)>>>0;
  }else s.stage++;
  s.time=0;s.stageStart=s.elapsed;
  return award;
}
export function returnDive(s){
  if(!s.endless||!['running','paused'].includes(s.status))return false;
  s.snag=null;s.status='finished';s.outcome='returned';return true;
}

// A group retains the outcome of the other jelly after it has left the
// render pool. Finishing either half of a pair avoids the wave penalty.
function resolveFood(s,t,ate){
  if(t.resolved)return;
  t.resolved=true;
  const group=t.group;
  if(group){group.remaining--;if(ate)group.caught=true;}
  if(ate){
    if(s.misses&&++s.recovery===2){s.misses--;s.recovery=0;}
    return;
  }
  if(group&&(group.remaining>0||group.caught))return;
  s.streak=0;s.missedTotal++;
  if(++s.misses===4){
    s.misses=0;s.recovery=0;
    if(!s.shield&&!--s.lives){s.status='finished';s.outcome='missed';}
  }
}
export function collectDive(s,items,player,dt){
  if(!s.endless||s.status!=='running'||s.snag||!Number.isFinite(dt)||dt<=0)return [];
  for(const t of items){
    if(t.eaten||t.consumed||!t.motion)continue;
    const p=clamp((t.z+35)/19,0,1),k=p*p*(3-2*p);
    t.x=t.motion.start+(t.motion.end-t.motion.start)*k;
    if(p===1)t.motion=null;
  }
  const ready=advanceTargets(items,player,dt,{
    speed:endlessSpeed(s),difficulty:s.difficulty,species:s.species,
    drift:s.stage===1?tide(s):s.flow.drift
  });
  const captured=[];
  for(const t of ready){
    if(s.shield&&!isFood(t.type)){t.pulling=false;t.releaseDelay=s.shield;t.z=2.6;continue;}
    if(!applyMeal(s,t))continue;
    captured.push(t);
    if(isFood(t.type))resolveFood(s,t,true);
  }
  for(const t of items){
    if(s.status!=='running')break;
    if(t.z<=2.5||t.eaten||t.consumed||t.missed||t.decorative||!isFood(t.type))continue;
    t.missed=true;resolveFood(s,t,false);
  }
  return captured;
}

// Each formation has a guaranteed food point (or the open lane in a gate).
// Use the same event clock as the collider and allow extra time for a late
// pull. During a broad eruption every suggested approach is above the jet.
const BEATS=[3.1,2.95,2.8,2.65,2.53,2.42,2.32];
const FORMS={
  // Gate rows have no edible and never accrue a miss.
  easy:['pair','row','split','pair','row','four','pair','step','rest','split','gate','pair'],
  normal:['row','four','split','step','pair','cross','gate','row','six','rest','four','split','row','step'],
  hard:['four','cross','step','six','cross','four','gate','split','six','step','cross','cross','rest','six','four','split','step']
};
const GRID=[-3.96,-1.32,1.32,3.96],ROW=[-3.05,0,3.05],LEVELS=[-1.18,1.49];
function formation(s,i){
  if(!i&&(s.stage===3||s.stage===5))return 'rest';
  if(s.stage===3)return ['pair','pair','row','step','split','pair','row','four','rest','step'][i%10];
  if((s.stage===5||s.stage===7)&&i===2)return 'chain';
  if(s.stage===5&&i===6||s.stage===7&&i===5)return 'slot';
  // Place longer patterns away from vents and nets. They require most
  // of the lane, and cannot be spliced into a hazard by a random draw.
  if(s.stage===8&&s.difficulty!=='easy'){
    if(i===3||s.difficulty==='hard'&&i===12)return 'chain';
    if(i===8||s.difficulty==='hard'&&i===16)return 'slot';
  }
  const sequence=FORMS[s.difficulty];
  const offset=s.ocean?s.lap%sequence.length:0;
  const key=sequence[(i+3*(s.stage-4)+offset)%sequence.length];
  if((key==='six'||key==='cross')&&s.stage<5)return key==='six'?'split':'step';
  return key;
}
function route(s,wave,flight){
  const beat=BEATS[s.stage-3]*difficultyConfig(s.difficulty).spawnIntervalScale*(1-.008*pressure(s));
  let prevX=0,prevY=.05,spawn=3,delay=beat,lastWake=false,plan;
  for(let i=0;i<=wave;i++){
    const roll=draw(s,i),arrival=spawn+flight+.64;
    const wake=hazard(s,arrival).kind==='wake';
    let side=0,high=false,centre=false;
    for(let j=-6;j<=7;j++){
      const time=arrival+j*.3,v=ventAt(s,time),net=netAt(s,time);
      if(net&&Math.abs(net.z-3)<2.55){
        if(net.gap)centre=true;
        else side=Math.sign(net.x);
      }
      if(v&&Math.abs(v.delta)<.52){if(v.low)high=true;else side=Math.sign(v.x);}
    }
    // Keep the crossing legible. The player can still swim and eat here.
    const watch=s.stage===LAST&&!s.ocean&&arrival>=22&&arrival<46;
    let form=watch||lastWake&&!wake?'rest':formation(s,i);
    lastWake=wake;
    // A chain is a single opportunity for miss counting and four for scoring.
    // Advance the route clock and its safe endpoint by the whole formation.
    if(form==='chain'){
      const dx=(prevX!==0?Math.sign(prevX):(roll&1?1:-1))*2.21;
      const dy=(prevY>.21?1:-1)*1.33;
      const stride=STRIDE[s.difficulty];
      plan={x:dx,y:.13+dy,form,delay:3*stride+beat,stride};
      spawn+=plan.delay;prevX=-dx;prevY=.13-dy;delay=beat;
      continue;
    }
    if(centre&&(form==='four'||form==='cross'||form==='six'))form='row';
    if((side||high||centre)&&form==='gate')form='row';
    if(high&&form==='step')form='split';
    if((side||high)&&(form==='six'||form==='cross'))form='split';
    const options=[];
    const xs=form==='four'?GRID:ROW;
    const layered=['six','split','cross'].includes(form);
    for(const x of xs){
      if(side&&x*side>0||centre&&x!==0)continue;
      const heights=form==='slot'?[.05]:high?[LEVELS[1]]:layered?LEVELS:form==='step'?[x/3*(i%2?1:-1)]:[-.97,.05,1.08];
      for(const y of heights){
        const distance=Math.hypot(x-prevX,y-prevY);
        if(distance>Math.max(3.48,Math.min(4,3.8*(delay-.9))))continue;
        // Bias toward swimming to a new lane, without requiring a long dash.
        const weight=(Math.abs(x-prevX)>1?2:1)+(side&&x===0?1:0);
        for(let k=0;k<weight;k++)options.push({x,y});
      }
    }
    let {x,y}=options[roll%options.length]??{x:0,y:high?1.49:prevY};
    if(watch){x=0;y=.05;}
    if(!options.length)form='rest';
    if(!i&&form==='rest'){x=0;y=.05;}
    delay=beat*(form==='rest'?1.12:form==='six'||form==='cross'?1.09:i%3===0?.96:i%3===1?1.04:1);
    if(watch)delay=beat*1.62;
    plan={x,y,form,delay,side,high};
    spawn+=delay;prevX=x;prevY=y;
  }
  return plan;
}
export function planDive(s,wave){
  if(!s.endless||s.status!=='running'||s.snag||!Number.isSafeInteger(wave)||wave<0||wave>40)return null;
  const stage=s.stage,speed=cruiseSpeed(s),shallow=stage<3;
  const z=shallow?-38:WAVE_Z,flight=(MOUTH_Z-3.75-z)/speed;
  const reserve=flight+3.75/(1.9+speed*.12)+.63+Math.min(flight,s.slow)*.52;
  if(s.time+reserve>(stage===LAST&&!s.ocean?70:DIVE_DURATIONS[stage]))return null;
  if(shallow)return planEncounter({stage,wave,difficulty:s.difficulty});
  const {x,y,delay,form,side,high,stride}=route(s,wave,flight);
  if(stride&&s.time+reserve+3*stride>DIVE_DURATIONS[stage])return null;
  const pick=draw(s,wave+64);
  const food=wave===0&&stage===5?'flowerHat':wave===0&&stage===6?'compass':FOOD_TYPES[pick%FOOD_TYPES.length];
  const fakes=stage===4?['wrapper','sixPack','bag','mask','bottle','cup']:
    stage===5?['bag','film','glove','cup','balloon','wrapper']:TRASH_TYPES;
  const targets=[];
  const add=(tx,ty,type,dz=0,start=tx)=>{
    const j=targets.length;
    targets.push({type:type||fakes[(wave+j+(pick>>>9))%fakes.length],x:start,y:ty,z:z+dz,
      scale:form==='six'||form==='four'||form==='slot'?.78:.87,variant:((pick>>>8)+j)%3,
      ...(start===tx?{}:{motion:{start,end:tx}})});
  };
  if(form==='chain'){
    for(let k=0;k<4;k++){
      const f=1-2*k/3;
      add(x*f,.13+(y-.13)*f,FOOD_TYPES[(pick+k)%FOOD_TYPES.length],-k*speed*stride);
    }
  }else if(form==='slot'){
    for(const ty of [-1.76,1.86])for(const tx of GRID)add(tx,ty,null);
  }else if(form==='four'){
    for(const tx of GRID)add(tx,y,tx===x?food:null);
  }else if(form==='six'){
    // Two food choices, on opposite levels in different columns.
    const other=x?0:(pick&1?3.05:-3.05);
    for(const ty of LEVELS)for(const tx of ROW){
      const choice=ty===y&&tx===x||ty!==y&&tx===other;
      add(tx,ty,choice?(tx===x?food:FOOD_TYPES[(pick+2)%FOOD_TYPES.length]):null,ty===y?0:-.9);
    }
  }else if(form==='split'||form==='cross'){
    const other=x?0:side?side*3.05:pick&1?3.05:-3.05;
    const lower=LEVELS[y===LEVELS[0]?1:0];
    const swap=form==='cross';
    add(x,y,food,0,swap?other:x);add(other,y,null,0,swap?x:other);
    add(x,lower,null,-.6,swap?other:x);
    if(s.difficulty!=='easy'){
      // The lower pair trades places in the opposite direction, leaving
      // both safe destinations fixed for the last stretch.
      add(other,lower,swap&&!high?FOOD_TYPES[(pick+1)%FOOD_TYPES.length]:null,-.6,swap?x:other);
    }
  }else if(form==='gate'){
    for(const tx of ROW)if(tx!==x)for(const ty of LEVELS)add(tx,ty,null);
  }else if(form==='step'){
    for(const tx of ROW)add(tx,tx/3*(wave%2?1:-1),tx===x?food:null,(x-tx)*.32);
  }else{
    add(x,y,food);
    if(form!=='rest'){
      const others=ROW.filter(v=>v!==x);if(pick&4)others.reverse();
      for(const [j,tx] of others.entries()){
        if(form==='pair'&&j)break;
        add(tx,y+(stage>=6?(j?-.3:.3):0),null,stage===7?(j?-.85:.85):0);
      }
    }
  }
  const count=targets.filter(t=>isFood(t.type)).length;
  if(count>1){
    const group={remaining:count,caught:false,chain:form==='chain'};
    for(const t of targets)if(isFood(t.type))t.group=group;
  }
  return {targets,delay,beat:form==='row'?'rush':form==='pair'?'choose':form,approach:{x,y}};
}
