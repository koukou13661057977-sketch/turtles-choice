// The film and the interactive close call share a single shot clock.
// Each turn has a fixed deadline. No score or travel time accrues in this shot.
const DIRECTIONS=[[1,0,'→'],[0,1,'↑'],[-1,0,'←'],[0,-1,'↓']];
const WINDOWS=[1.06,.86,.73,.62,.54];
const HOLD=.15,CONTACT=.86,HALF=.116;
export function startEscape(seed,soft=false){
  const turns=[];
  const roll=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return Math.floor(seed*n/4294967296);};
  let dir=roll(4);
  for(let i=0;i<WINDOWS.length;i++){
    turns.push(DIRECTIONS[dir]);
    dir=(dir+1+roll(3))%4;
  }
  return {abyss:true,soft,turns,elapsed:0,evade:0,x:0,y:0,side:roll(2)?1:-1,
    phase:'ready',index:0,t:0,held:0,locked:false,ratio:1};
}
export function canBurst(s){
  return s.phase==='burst'&&Math.abs(s.t-CONTACT)<=HALF+1e-7;
}
export function tryBurst(s){
  if(s?.phase!=='burst')return;
  s.phase=canBurst(s)?'pass':'lost';
  s.t=0;
}
export function stepEscape(s,dt,x,y){
  if(s.phase==='won'||s.phase==='lost')return;
  s.t+=dt;
  s.x=x;s.y=y;
  switch(s.phase){
    case 'ready':
      s.elapsed=Math.min(1,s.t/1.62)*1.25;
      if(s.t>=1.62){s.phase='turn';s.t=0;}
      break;
    case 'turn':{
      const [a,b]=s.turns[s.index],limit=WINDOWS[s.index];
      s.ratio=Math.max(0,1-s.t/limit);
      s.elapsed=1.25+.89*(s.index+1-s.ratio)/5;
      // Require sustained steering in a cone. Opposite/diagonal key jams
      // and brushing across the stick while rotating never count.
      const along=x*a+y*b,across=Math.abs(y*a-x*b);
      s.held=along>=.48&&across<=along*.70?s.held+Math.min(dt,Math.max(0,limit-s.t+dt)):0;
      if(s.held>=HOLD-1e-7)s.locked=true;
      if(s.t+1e-7>=limit){
        if(!s.locked){s.phase='lost';return;}
        s.t=0;s.held=0;s.locked=false;s.ratio=1;
        if(++s.index===5)s.phase='burst';
      }
      break;
    }
    case 'burst':
      s.ratio=1-s.t/CONTACT;
      s.elapsed=Math.min(2.48,2.14+.34*s.t/(CONTACT+HALF));
      if(s.t>CONTACT+HALF)s.phase='lost';
      break;
    case 'pass':
      s.evade=Math.min(1,s.t/1.38);s.elapsed=2.48+.20*s.evade;
      if(s.evade>=1)s.phase='won';
  }
}
