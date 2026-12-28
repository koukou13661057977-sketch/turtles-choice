// Original scores and animal voices for the last waters. All sources are
// generated locally. Event times are measured on the same clock as the dive.
import {listener,reflections} from './acoustics.js?v=4.0.0-release';
import {ROUTE_SPEED} from './course.js?v=4.0.0-release';
import {CALDERAS,scenicEruptions} from './thermal.js?v=4.0.0-release';
import {ROUTE_VENTS,VENT_ONSET} from './endless.js?v=4.0.0-escape';

const {sin,cos,PI,pow,exp,tanh,max,min}=Math,tau=PI*2;
const clamp=x=>min(1,max(0,x));
const smooth=x=>{const u=clamp(x);return u*u*(3-2*u)};
const bell=(t,centre,width)=>exp(-(((t-centre)/width)**2));
const lengths={ping:.43,answer:1.38,alto:4.3,whistle:3.2,hull:2.09,bow:1.63,call:5.27,passing:5.76,gill:3.45,lock:1.58,strike:1.34,boom:2.85,warning:.78,
  ice:2.76,chain:1.7,wave:2.67,paddle:.73,pearl:.29,heart:.59,string:5.74,stab:.46,drum:1.41,knell:3.26};
const rates={ping:24000,answer:22050,alto:22050,bow:22050,string:16000,stab:22050,knell:22050,chain:22050,strike:22050};
const cache=new WeakMap();

// A slight instability of pitch is common to all five parts of the call.
// Integrate phase instead of multiplying the pitch by time, so interrupted
// sweeps and the pressure change on the final rush stay continuous.
export function voice(ctx,name){
  if(!cache.has(ctx))cache.set(ctx,new Map());
  const bank=cache.get(ctx);if(bank.has(name))return bank.get(name);
  const L=lengths[name],rate=rates[name]||14000;
  const clip=ctx.createBuffer(1,Math.ceil(L*rate),rate),out=clip.getChannelData(0);
  let seed=1009,p=0,q=0,b=0,last=0,dark=0,foam=0,lift=0,low=0;
  const phase=f=>p+=tau*f/rate;
  for(let n=0;n<out.length;n++){
    const t=n/rate,u=t/L;
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const white=seed/2147483648-1;
    dark+=(white-dark)*.033;foam+=(white-foam)*.29;low+=(dark-low)*.011;
    const hiss=foam-dark,roll=(dark-low)*6.3,water=low*9.4;
    const flutter=sin(11.1*t+.33*sin(5*t))+.2*sin(23*t);
    let v=0;
    switch(name){
      case 'ping':{
        // A cracked ceramic transducer. The carrier survives small speakers.
        phase(587.33+13*exp(-22*t)+2*sin(t*52));
        const key=smooth(t*175)*(1-smooth((t-.069)*22));
        v=(.67*sin(p)+.1*sin(p*1.998)+.13*hiss*exp(-t*177))*(.73*key+.37*exp(-t*13));
      }break;
      case 'answer':{
        const trill=1+.041*sin(t*27)+.039*sin(t*7.5);
        phase((73.41+14*exp(-14*t)-11*u)*trill);
        q+=tau*(294-24*u+3*flutter)/rate;
        const fold=sin(p+.62*sin(2*p)+.12*roll);
        const reed=sin(q+.58*sin(p)+.3*sin(t*25));
        v=(.46*fold+.22*reed+.23*sin(p*.498)+.21*water+.09*roll)*smooth(t*15)*exp(-2.71*t);
      }break;
      case 'alto':{
        // An unstable bowed octave, with audible harmonics above the bass.
        phase(146.83+.93*sin(4.9*t)+.43*flutter);
        q+=tau*(147.58+1.2*sin(5.1*t+2))/rate;
        const grain=.71+.24*sin(t*14+.22*sin(7*t));
        const rasp=sin(2.01*p+.54*sin(p)+.21*roll)+.53*sin(p*3+.25*sin(q));
        v=(.3*sin(p)+.24*sin(q)+grain*(.163*rasp+.033*hiss)+.17*sin(.502*q))*sin(PI*u)**1.61;
      }break;
      case 'whistle':{
        phase(586.8+2.1*sin(t*4.1)+.87*flutter-17*u*u);
        const faint=sin(p)+.38*sin(1.004*p)+.16*sin(2.38*p+.67*sin(p));
        v=(.32*faint+.07*roll+.082*hiss)*sin(u*PI)**2;
      }break;
      case 'hull':{
        phase(83+38*exp(-t*32)-5*u+flutter*1.06);
        const shell=sin(p)+.52*sin(p*1.672+.32*sin(p))+.38*sin(2.773*p)+.2*sin(6.21*p);
        v=(.42*shell+.4*roll+.37*hiss*exp(-t*12))*exp(-2.32*t);
      }break;
      case 'bow':{
        phase(146.83+2.3*flutter+78*smooth((u-.46)/.54));
        const bow=.54+.41*sin(28*t+sin(6.24*t));
        v=(.35*sin(p+.29*sin(p*2.01))+.26*sin(1.059*p)+.25*sin(3.01*p)+.22*roll+.13*hiss)*bow*sin(PI*u)**1.26;
      }break;
      case 'call':{
        const open=bell(t,1.56,.76)+.67*bell(t,3.52,.59);
        phase(45+17*open+2.1*flutter+3.6*sin(3.16*t));
        q+=tau*(169+63*open+3*flutter+57*bell(t,3.71,.77))/rate;
        const voice=sin(p+.96*sin(2.09*p))+.49*sin(2*p+.71*sin(p*.47));
        const scrape=sin(q+.29*sin(1.294*q)+.096*roll)+.43*sin(q*1.79+.49*sin(p));
        v=(voice*.48+sin(p*.501)*.34+water*.22+scrape*.19*open)*sin(u*PI)**1.61;
      }break;
      case 'passing':{
        phase(33.8-7.3*smooth((u-.21)*2.2)+sin(t*3.61)*1.1);
        const ribs=.66+.31*sin(t*11.7+1.3*sin(t*4.56))+.05*sin(t*23.7);
        v=(.38*sin(p)+.19*sin(2.018*p)+.52*water+roll*.31*ribs+.146*hiss)*sin(PI*u)**1.83;
      }break;
      case 'gill':{
        const suck=bell(t,.87,.46),push=bell(t,2.18,.64);
        phase(52+43*suck-17*push+3*flutter);
        const ribs=sin(p*2.67+1.43*sin(.63*p));
        v=(.38*sin(p)+.65*water+.45*roll+.074*ribs)*(suck+.86*push);
        v+=hiss*(.52+.38*sin(38*t+sin(t*4)))*suck+hiss*push*.26;
      }break;
      case 'lock':{
        const k=bell(t,.32,.14)+.84*bell(t,.68,.18);
        phase(68+82*smooth(u*2.4)+51*k+flutter*7);
        q+=tau*(276+108*k-99*u)/rate;
        v=(.48*sin(p+.68*sin(q))+.21*sin(p*1.536)+.27*sin(q*1.018+1.18*sin(p))+.27*hiss)*k;
        v+=(.27*sin(p*.48)+.34*water)*sin(u*PI);
      }break;
      case 'strike':{
        const up=smooth(t/.84);
        phase(46+77*up+2.8*flutter+6*sin(31*t));
        q+=tau*(132+298*up+23*sin(15*t)+7*roll)/rate;
        const voice=tanh((sin(p)+.59*sin(q+2.74*sin(2.34*p))+.27*roll)*(1+4.16*up));
        v=(.36*sin(p*.495)+.59*voice+.27*water+.26*roll+.55*up*hiss)*smooth(t/.18)*(1-smooth((t-.86)/.43));
      }break;
      case 'warning':{
        phase(424+79*u);v=(sin(p)+.37*sin(p*1.538))*(bell(t,.11,.042)+bell(t,.35,.041))*.69;
      }break;
      case 'boom':{
        phase(28+73*exp(-t*11)+9*exp(-t*.83));
        const crack=.46*exp(-t*16)+.22*bell(t,.28,.085)+.21*bell(t,.43,.046);
        v=(.49*sin(p)+.22*sin(p*2.24)+.89*water+.45*roll)*exp(-1.1*t)+hiss*crack;
      }break;
      case 'ice':{
        phase(72+12*cos(t*7)+1.35*sin(66*t)+23*bell(t,1.21,.041));
        const shell=sin(p)+.43*sin(p*2.51)+.34*sin(p*4.13+.11*roll);
        v=(.37*shell+.35*roll+.32*water)*(.22+.55*bell(t,.83,.43)+.4*bell(t,1.97,.23))*sin(u*PI);
      }break;
      case 'chain':{
        for(const x of [0,.199,.34,.72]){
          const a=t-x;if(a<0)continue;
          v+=(.46*sin(2005*a)+.28*sin(5713*a)+.41*sin(3741*a)+.27*hiss)*exp(-8.4*a);
        }
      }break;
      case 'wave':case 'paddle':{
        const s=name==='paddle';
        v=(.69*water+.41*roll+hiss*(s?.53:.32))*sin(u*PI)**2.39;
      }break;
      case 'heart':{
        const a=bell(t,.083,.047),c=bell(t,.259,.05);
        phase(44+22*a+38*c);
        v=(sin(p)+.25*sin(2*p)+.51*water)*(.72*a+.43*c);
      }break;
      case 'pearl':{
        phase(428+208*smooth(u*4.53)+65*sin(t*61));v=sin(p)*.71*exp(-t*22)*smooth(t*142);
      }break;
      case 'string':{
        // Bow on an open A. Slightly detuned strings beat against one another.
        phase(55.01+.27*sin(t*3.91)+.11*flutter);
        const scrape=sin(p*3.007+.47*sin(2*p)+.3*roll)+.68*sin(5.017*p+.52*sin(p));
        v=(.4*sin(p)+.22*sin(1.014*p)+.24*sin(2*p)+.102*scrape+.048*hiss)*sin(u*PI)**1.48;
      }break;
      case 'stab':{
        phase(110.2+4.5*sin(t*31)+9*exp(-31*t));
        const bow=tanh(1.67*(sin(p)+.51*sin(2*p)+.21*sin(3.07*p)+.19*hiss));
        v=(.66*bow+.18*sin(5.14*p)+.24*roll)*smooth(t*43)*exp(-7.2*t);
      }break;
      case 'drum':{
        phase(43+109*exp(-t*19));
        v=(.73*sin(p)+.28*sin(p*1.946)+.27*roll+.69*hiss*exp(-t*15))*exp(-3.2*t);
      }break;
      case 'knell':{
        phase(220);v=(.42*sin(p)+.29*sin(p*1.507)+.21*sin(p*2.8)+.16*sin(p*5.56)*exp(-t*6))*exp(-1.5*t);
      }break;
    }
    lift+=((v-last)*.011-lift)*.11;last=v;
    out[n]=tanh(v*1.22+lift)*smooth(t*143)*smooth((L-t)*31);
  }
  bank.set(name,clip);return clip;
}


// Score is public so the projection room, offline render and game all hit
// the same marks. No interval loop is allowed to advance a paused cut.
export function sectionScore(stage,soft=false,side=0,seed=0,ocean=false){
  const events=[];
  const fx=(at,name,gain,x=0,to=x,distance=0,rate=1,clear=false)=>{
    const event={at,name,gain,x,to,distance,rate,music:false,clear};
    // The probe and the erupting chimneys are fixed to their map station.
    // Route warnings, heartbeat and the final dry clicks bypass occlusion.
    if(stage===8&&name==='ping')event.point=[27.61*ROUTE_SPEED-1.58,-6.07,-.74];
    else if(stage<10&&!clear&&['ice','chain','hull','pearl'].includes(name)){
      const metal=stage===4&&at>13&&at<32;
      const radius=metal?(name==='chain'?7.95:12.4):name==='pearl'?7.1:13.7;
      event.point=[at*ROUTE_SPEED+4.7,Math.sign(x)*radius,name==='chain'?-.82:1.09];
    }
    events.push(event);return event;
  };
  const note=(at,name,pitch,level,x=0,to=x)=>events.push({at,name,gain:level,rate:2**(pitch/12),x,to,distance:.24,music:true,clear:false});
  const beast=(...args)=>{if(soft){args[2]*=.31;args[5]=.73;}fx(...args).creature=stage<10;};
  if(stage===4){
    fx(3.15,'chain',.077,-.83,-.32,.4,.8);
    fx(11.34,'ice',.129,.8,-.54,.45,.86);
    fx(15.41,'wave',.063,-.21,.63,.5);
    fx(19.41,'chain',.121,-.8,-.63,.25,.67);
    fx(24.13,'ice',.15,-.77,-.36,.3,.71);
    fx(29.65,'chain',.095,.83,.58,.16,.88);
    fx(32.54,'ice',.147,-.25,.35,.29,1.04);
    fx(36.6,'wave',.092,-.46,-.57,.31,.78);
  }
  if(stage===5){
    for(let i=0;i<8;i++)note(5+.7*i,'knell',[7,19,12,23,11,12,19,24][i],.048,.75-.21*i);
    for(let i=0;i<5;i++)fx(16+i*2.86,'pearl',.046,sin(i*4.13),sin(i*4.14),.44,1.54-.134*i);
    fx(31.72,'wave',.081,.41,-.6,.57,.78);
  }
  // D–F#–A, first heard on the shallow-water bells. Its timing stays
  // recognizable when the remote vehicle replies several octaves lower.
  const signal=(at,kind,gain,x,spacing=.39,scale=1)=>{
    const human=kind==='ping';
    for(const [j,semi] of [0,4,7].entries()){
      const rate=scale*2**(semi/12)*(human?1:1-.009*j);
      fx(at+j*spacing,kind,gain*(1-.06*j),x,x*.78,human?.14:.45,rate);
    }
  };
  const memory=(t,base,level,step=.59,voice='knell')=>{
    for(const [j,n] of [0,4,7].entries())note(t+j*step,voice,base+n,level*(1-.12*j),-.35+j*.35);
  };
  if(stage===5){
    memory(28.68,-5,.047,.71);
    note(31.6,'alto',0,.061,.29,-.18);
    note(35.8,'alto',-5,.081,-.33,.41);
    note(36.7,'string',-2,.091,.28);
  }
  if(stage===6){
    for(const [i,[time,x,y,lead]] of scenicEruptions(seed).entries()){
      fx(time-.21,'boom',soft?.086:.23,Math.sign(x)*.83,Math.sign(x)*.55,.49,.84+.17*cos(time)).point=
        [CALDERAS[i][0]*ROUTE_SPEED+lead*3.15,x,y];
    }
    for(let i=0;i<13;i++){
      const at=i*3.11;
      note(at,'string',[-3,-3,-5,-2,-4,-7,-6,-3][i%8],.148,i%2?.29:-.29);
      if(i%3!==1)note(at+.24,'string',[-2.16,3.84,8.15][i%3],.076,i%2?-.58:.58);
      note(at+.2,'drum',4-i%5,.182);
      note(at+(i%2?2.34:1.59),'drum',1,.122,-.29);
      if(i%3===1)note(at+1.98,'stab',-7,.14,.37);
      if(i===0||i===5||i===8)note(at+.27,'knell',i===5?-16:-17,.094,-.54,.17);
    }
  }
  if(stage===6){
    // A regular industrial pulse interrupted by the vents.
    memory(1.28,-7,.061);memory(21.26,-7,.053,.82);
    for(const [j,at] of [1,6.28,11.2,18.9,21.7,28.58,34.19].entries()){
      note(at,'alto',[-7,-5,-2,-7,-5,0,-3][j],.062,j%2?.38:-.46);
      if(j%2)note(at+1.47,'hull',-6,.073);
    }
  }
  for(const [id,time] of (ROUTE_VENTS[stage]||[]).entries()){
    const x=(stage===6?id===1||id===3:id===1)?0:side*(id>1&&id<4?-1:1)*.65;
    const start=time-VENT_ONSET;
    fx(start-1,'warning',.139,x,x,.1,1.05);
    fx(start,'boom',soft?.123:.258,x,x*.57,.08,1.18);
    fx(start-.47,'wave',.134,x*.74,x*.21,.06,1.16);
  }
  if(stage===7){
    // Whale bones. Long gaps between low swells; a single distant call
    // crosses the left edge, with no second visual or vocal entrance.
    for(const [i,at] of [0,3.75,7.54,11.7,16.1,19.5,23,30.5,34.4,37.6,42,46.2].entries()){
      const pan=i%2?.37:-.37;
      note(at,'string',[-5,-6.91,-5,-9,-10,-6,-7,-8,-6,-7,-3,-6][i],.142,pan,-pan);
      note(at+.51,'alto',[-12,-5,-2,-7,-12,-8][i%6],.078,-pan,pan);
      if(i%3===0)note(at+.63,'knell',i?-2:-12,.056,-.56,.07);
      if(i%2)note(at+.2,'hull',-3,.096);
    }
    note(7.26,'whistle',-12,.046,-.38);
    memory(11.63,-7,.072,.83);
    fx(12.86,'wave',.089,.72,-.79,.48,1.24);
    fx(17.42,'ice',.097,.62,.36,.42,.84);
    fx(21.33,'wave',.133,-.47,.73,.33,1.51);
    note(23.4,'bow',-8,.089,-.66,-.31);
    beast(26.67,'call',.238,-.92,-.26,.62,.86);
    fx(29.59,'wave',.122,-.81,.33,.39,.88);
    fx(35.31,'hull',.123,.71,.48,.32,.85);
    fx(36.14,'ice',.106,.79,.48,.34,.92);
    fx(40.97,'hull',.114,-.65,-.82,.21,.74);
    note(42.57,'whistle',-12.25,.048,.28,-.18);
    note(48.13,'knell',-14,.067,.52,-.1);
    fx(49.03,'paddle',.092,-.69,.81,.46,.76);
  }
  if(stage===8){
    // The moving eclipse reaches the hydrophone before its source appears.
    for(const [i,at] of [0,3.3,6.92,12.13,15.86,18.1,23.48,30.71,34.3,37.64,40.32,43.4,46.07,49.75].entries()){
      const root=[-8,-7,-11,-7,-6.9,-8,-9,-8,-7,-7.13,-11,-6,-8,-8][i];
      const side=i%2?.47:-.51;
      note(at,'string',root,.144,side,-side);
      if(i%3!==1)note(at+.38,'alto',root+(i%3?7:0),.089,-side,side);
      if(i===4||i===9||i===12)note(at+.56,'whistle',i===9?-6:-12,.055,side,-side);
      if(i>8)for(let j=0;j<3;j++)note(at+[0,1.05,1.73][j],'stab',root+[0,7,1][j],.107,side);
    }
    fx(6.01,'wave',.11,.42,-.44,.41,.88);
    fx(12.1,'hull',.14,-.87,-.43,.31,.65);
    beast(12.62,'passing',.22,-.79,.9,.65,.93);
    note(13.45,'bow',-10,.106,-.6,.45);
    fx(18.48,'wave',.106,.81,.92,.27,.93);
    fx(21.53,'chain',.068,-.81,-.58,.46,.73);
    signal(22.4,'ping',.102,-.55);
    signal(25.2,'ping',.13,-.84);
    fx(26.24,'ice',.06,-.6,-.88,.27,1.19);
    if(!soft)signal(29.1,'answer',.173,.68,.39,.852);
    else memory(29.1,-7,.074,.39);
    note(32.66,'bow',-4,.097,.43,-.51);
    beast(33.47,'passing',.217,.94,-.86,.36,1.21);
    beast(33.57,'call',.212,.79,-.91,.5,.97);
    fx(38.61,'wave',.151,.69,-.73,.25,.92);
    for(let i=0;i<5;i++)fx(40.31+i*1.81,'wave',.115,(i%2?.77:-.61),0,.32,1.32+.17*i);
    note(42.34,'bow',-2.03,.091,-.45,.26);
    note(45.56,'bow',1.04,.108,.55,-.55);
    note(48.53,'knell',-15,.058,-.1);
    if(!soft)signal(54.32,'answer',.181,-.29,.5,.71);
    else memory(54.32,-11,.069,.5);
  }
  if(stage===9&&ocean){
    // The unanswered D–F#–A signal finally resolves. Keep the vent cues
    // above, but leave the animal, countdown and blackout behind.
    fx(0,'wave',.157,-.79,.88,.17,1.37);
    memory(.21,0,.093,.41);
    note(1.42,'knell',12,.067,.58,-.23);
    for(const [i,root] of [0,-5,-3,-7,-5,0,-7,-3,-5,-7,-5,0,-3,-5,-7].entries()){
      const at=5*i,pan=.51*sin(i*2.13);
      note(at,'string',root,.113,pan,-pan);
      note(at+.24,'alto',root+7,.091,-pan,pan);
      note(at+.1,'drum',root+5,.114,-pan);
      if(i%3!==2)note(at+2.59,'drum',root+9,.093,pan);
      if(i%4===1)note(at+.83,'whistle',root,.044,-pan,pan);
      if(i%3===0&&i>0)memory(at+.63,root,.059,.625);
      else if(i>0)for(const j of [0,2,3,6]){
        note(at+.625*j,'stab',root+(j===3?12:j===6?7:0),.06+.017*sin(i),j%2?-.35:.35);
      }
    }
    fx(23.8,'wave',.107,.63,-.41,.28,1.16);
    fx(42.3,'wave',.126,-.73,.31,.29,.97);
    fx(73.29,'wave',.118,.81,-.61,.21,1.57);
  }else if(stage===9){
    // One passing body, moving continuously from right to left. The initial
    // ostinato grows denser without increasing the master bus gain.
    const roots=[-7,-7,-6,-7,-10,-11,-7,-8,-10,-8,-7,-11,-8,-9,-10,-6];
    for(let i=0;i<roots.length;i++){
      const at=i*2.59,root=roots[i],pan=cos(i*2.37)*.45;
      const weight=.66+.11*bell(at,17,6)+.37*bell(at,33,8);
      note(at,'string',root,.129*weight,pan,-pan);
      if(i%2)note(at+.22,'alto',root+6.83,.104*weight,-pan);
      note(at+.1,'drum',root+5,.152*weight,-pan);
      if(i>2)note(at+1.73,'drum',root+9,.125*weight,pan);
      if(i>3)for(const j of (i%2?[0,3,5]:[0,2,3,6])){
        note(at+j*.321,'stab',root+(j===3?7:j===6?13:0),.112*weight,j%2?.34:-.44);
      }
      if(i>8&&i<15)for(let j=0;j<6;j++)note(at+j*.42+.142,'stab',root+[12,19,13][j%3],.069*weight,cos(j*1.21)*.59);
    }
    note(1.23,'whistle',-12,.061,.28,-.22);
    note(4.27,'knell',-6,.078,.37);
    memory(9.86,-19,.058,.8);
    fx(13.19,'wave',.122,-.72,.9,.44,.62);
    fx(17.51,'wave',.122,-.31,.9,.26,1.17);
    note(19.13,'bow',-7,.081,.1,.48);
    fx(20.92,'hull',.132,.71,.79,.45,.68);
    beast(21.79,'passing',.23,.96,.54,.47,.73);
    beast(24.46,'gill',.218,.74,.39,.29,.73);
    beast(25.73,'call',.206,.66,-.26,.27,.67);
    beast(28.64,'passing',.196,.37,-.09,.29,.65);
    note(31.33,'bow',-7,.081,.52,-.37);
    beast(34.86,'gill',.184,-.01,-.54,.21,.68);
    beast(37.68,'passing',.206,-.38,-.95,.28,.66);
    fx(43.57,'wave',.158,-.84,-.36,.17,.78);
    // The blue plankton returns. A partial reprise almost resolves.
    note(47.8,'alto',-5,.103,.42,-.31);
    note(50.58,'string',-5,.124,-.44,.29);
    memory(48.89,-7,.078,.87);
    note(52.3,'knell',0,.062,-.28);
    note(56.52,'alto',0,.087,-.27);
    note(58.43,'string',-6,.11,.11);
    note(59.72,'whistle',-12,.059,.7,-.3);
    fx(57.17,'wave',.069,.32,-.38,.55,.92);
    // Same three pitches, now with the transducer and the reply on top
    // of each other. The last note slows down and no fourth ping follows.
    signal(61.48,'ping',.079,.29);
    signal(64.28,'ping',.097,-.29);
    if(!soft){
      signal(64.31,'answer',.15,.43,.39,.85);
      signal(67.08,'answer',.174,0,.39,.735);
      note(63.53,'string',-6,.089,.23,-.01);
      note(65.61,'bow',-4,.11,-.26,.33);
      note(66.03,'bow',-3.42,.068,.3,-.29);
    }else memory(67.08,-7,.07,.39);
    for(let i=0;i<4;i++)fx(69.88+1.1*i,'paddle',.05,i%2?.34:-.34,0,.14,.88+sin(i)*.21,true);
    let beat=69.26;
    for(let i=0;beat<73.9;i++){
      if(!soft)fx(beat,'heart',.099-.005*i,0,0,.05,.97+i*.034,true);
      beat+=1.055-i*.082;
    }
  }
  if(stage===10){
    if(soft){
      fx(.04,'wave',.077,.48,-.46,.32,1.03);
      beast(.1,'call',.22,.69,-.64,.59,1.21);
      memory(.33,-7,.095,.66);note(.19,'alto',0,.09,-.33,.17);
      fx(3.23,'pearl',.047,-.14,.14,.09,1,true);
    }else{
      // Nothing has to announce a film. Quiet recognition, a short caesura,
      // a sudden acceleration in 600 ms and exactly one bubble in black.
      note(1.17,'bow',5.75,.098,.21,-.12);
      note(1.25,'bow',6.08,.084,-.2,.11);
      note(1.66,'stab',-6,.063,-.26);
      for(const [i,at] of [2.15,2.251,2.334,2.402,2.464,2.522,2.57,2.612,2.648].entries()){
        const pitch=[-7,0,-6,6,-5,0][i%6]+3*Math.floor(i/5);
        note(at,'stab',pitch,.073+i*.004,i%2?.54:-.54);
        if(i%3===0)note(at,'stab',pitch-11.73,.083);
      }
      note(2.153,'drum',-3,.188);
      note(2.505,'drum',-1,.184);
      fx(2.15,'strike',.194,0,0,.04,1.76);
      fx(2.41,'wave',.11,-.55,.52,.12,2.15);
      fx(2.575,'boom',.157,0,0,.07,1.62);
      fx(4.5,'pearl',.057,-.14,.06,.19,.85,true);
    }
  }
  // Dedicated interludes for descents from the sixth sea onward. No
  // creature sounds in the last two cuts, no blue-to-red scare in the first.
  if(stage===12){
    note(0,'alto',-5,.091,.1,-.25);memory(.14,-7,.059,.65);
    fx(.09,'wave',.093,-.3,.32,.52,.84);
  }
  if(stage===13||stage===14){
    note(0,'string',stage===13?-4:-7,.13,-.22,.28);
    note(.17,'alto',stage===13?0:-5,.081,.36,-.43);
    fx(.1,'wave',.09,.26,-.41,.4,.96);
  }
  if(stage===15){
    note(0,'string',-7,.142,-.19,.22);
    note(.12,'alto',-4,.099,.27,-.28);
    note(1.03,'whistle',-5.92,.057,.28,-.22);
    note(2.01,'hull',-9,.079);
  }
  return events.sort((a,b)=>a.at-b.at);
}


// One stereo bus for the score, another for cues. Short, dark echoes feed
// back through a low-pass filter. Gating is downstream of *both* returns.
function space(ctx,mix,stage){
  const input=ctx.createGain(),master=ctx.createGain();
  input.connect(master);master.connect(mix);
  const pipes=[],returns=[];
  for(const [seconds,pan,g,cutoff,metal] of reflections(stage)){
    const delay=ctx.createDelay(.5),pass=ctx.createBiquadFilter(),echo=ctx.createGain();
    const wet=ctx.createGain(),side=ctx.createStereoPanner();
    side.pan.value=pan;delay.delayTime.value=seconds;
    pass.type='lowpass';pass.frequency.value=cutoff;pass.Q.value=-3;
    echo.gain.value=metal?.33:.24;wet.gain.value=metal?0:g;
    returns.push({param:wet.gain,g,metal});
    input.connect(delay);delay.connect(pass);pass.connect(echo);echo.connect(delay);
    pass.connect(wet);wet.connect(side);side.connect(master);
    pipes.push(delay,pass,echo,wet,side);
  }
  let last=-1;
  function place(room){
    if(stage!==4||room===last)return;
    for(const {param,g,metal} of returns){
      const amount=g*(metal?room:1-.81*room);
      if(last<0)param.setValueAtTime(amount,ctx.currentTime);
      else param.setTargetAtTime(amount,ctx.currentTime,.083);
    }
    last=room;
  }
  return {input,master,place,dispose(){for(const node of [input,master,...pipes])node.disconnect()}};
}
function play(ctx,bus,event,start,offset=0,limit=Infinity,place){
  const {name,x,to,gain,distance:r,rate}=event;
  const buffer=voice(ctx,name),d=buffer.duration/rate;
  if(offset>=d-.003||limit<=.001)return null;
  const src=ctx.createBufferSource(),pos=ctx.createStereoPanner(),vol=ctx.createGain(),air=ctx.createBiquadFilter();
  src.buffer=buffer;src.playbackRate.value=rate;
  air.type='lowpass';air.frequency.value=5800/(1+5.7*r);air.Q.value=-2.6;
  const when=Math.max(ctx.currentTime,start);
  const tracked=event.creature||event.point;
  const path=sec=>x+(to-x)*clamp(sec/d);
  const loud=gain/(1+.78*r),hz=5800/(1+5.7*r);
  const time=when-offset,end=time+d;
  function locate(ears,first=false){
    const now=max(ctx.currentTime,when);
    if(now>=end)return;
    const pan=path(now-time);
    const s=ears?.trace(event,pan);
    const level=loud*(s?.power??1)*(s?.blocked?.68:1);
    const cutoff=hz*(s?.colour??1)*(s?.blocked?.34:1);
    if(first){
      pos.pan.setValueAtTime(s?.pan??pan,now);
      if(!tracked)pos.pan.linearRampToValueAtTime(to,end);
      air.frequency.setValueAtTime(cutoff,now);
      vol.gain.setValueAtTime(offset>.03?0:level,now);
      if(offset>.03)vol.gain.linearRampToValueAtTime(level,now+min(.031,(end-now)*.25));
    }else{
      pos.pan.setTargetAtTime(s?.pan??pan,now,.074);
      air.frequency.setTargetAtTime(cutoff,now,.095);
      vol.gain.setTargetAtTime(level,now,.089);
    }
  }
  locate(tracked?place:null,true);
  if(tracked)src.follow=locate;
  src.connect(air);air.connect(pos);pos.connect(vol);vol.connect(bus);
  src.start(when,offset*rate);src.stop(when+min(d-offset,limit));
  src.onended=()=>{src.disconnect();air.disconnect();pos.disconnect();vol.disconnect();};
  return src;
}
export function createSoundscape(ctx,destination){
  let fragment='',last=-1,events=[],cursor=0,pantry,band,sourceSet=new Set();
  let place=null,lastSample=-1;
  let lastMusic=-1,lastCue=-1,lastBand=-1,lastClear=-1;
  const mix=ctx.createGain(),direct=ctx.createGain();
  mix.connect(destination);direct.connect(destination);
  const close=()=>{
    if(!fragment)return;
    for(const src of sourceSet){try{src.stop()}catch{}}
    sourceSet.clear();pantry.dispose();band.dispose();
    fragment='';last=-1;cursor=0;place=null;lastSample=-1;
    lastMusic=lastCue=lastBand=lastClear=-1;
  };
  function start(stage,soft,side,key,seed,ocean){
    close();fragment=key;
    events=sectionScore(stage,soft,side,seed,ocean);
    pantry=space(ctx,mix,stage);band=space(ctx,mix,stage);
  }
  function gains(stage,t,soft,volume,ocean){
    const hard=stage===10&&!soft;
    const fade=(a,b)=>1-smooth((t-a)/(b-a));
    const hush=stage===7?fade(49.5,53):stage===8?fade(56,58.6):
      stage===9&&!ocean?fade(68.66,69.84):stage===10&&soft?fade(3.65,4.71):
      stage>=12?stage===15?fade(3.15,5.17):fade(2.79,3.54):1;
    const rest=hard&&(t>=1.926&&t<2.15||t>=2.75);
    const pressure=ocean?0:place?.fin?.strength??0;
    const music=volume*(soft?.86:1)*(1-pressure*(soft?.06:stage===9?.21:.16))*([1,1,1,1,1,1,.89,1.27,1.275,1.32,soft?1.16:.92,0,1.23,1.21,1.29,1.24][stage]||1);
    const level=rest?0:hush;
    const now=ctx.currentTime;
    if(lastBand!==level){
      mix.gain.cancelScheduledValues(now);
      if(hard||level===0)mix.gain.setValueAtTime(level,now);
      else mix.gain.setTargetAtTime(level,now,.013);
      lastBand=level;
    }
    // A video frame need not land on either cut. Silence the dry sources
    // and both echo returns together, before the very next video frame.
    if(hard&&t<2.75){
      for(const [a,b] of [[1.926,2.15],[2.75,Infinity]]){
        if(a>=t&&a-t<.18){
          const at=now+a-t;
          mix.gain.cancelScheduledValues(now);
          mix.gain.setValueAtTime(1,max(now,at-.009));
          mix.gain.linearRampToValueAtTime(0,at);
        }
        if(t>=a&&t<b&&b-t<.15){
          mix.gain.setValueAtTime(1,now+b-t);
        }
      }
    }
    if(lastMusic!==music){
      if(lastMusic===-1||music===0)band.master.gain.setValueAtTime(music,ctx.currentTime);
      else band.master.gain.setTargetAtTime(music,ctx.currentTime,.072);
      lastMusic=music;
    }
    const cue=(soft?.87:1)*(stage===6?.67:stage===8?.865:stage===9?.82:stage===10&&!soft?.84:1);
    if(lastCue!==cue){pantry.master.gain.setTargetAtTime(cue,ctx.currentTime,.02);lastCue=cue;}
    const on=soft?.76:1;
    if(lastClear!==on){direct.gain.value=on;lastClear=on;}
  }
  function update({stage,time:t,soft=false,volume=.65,side=0,seed=0,musicOnly=false,world=null,player=null,ocean=false}){
    if(stage<4||stage===11||stage>15){close();return;}
    const key=stage+'/'+soft+'/'+side+'/'+(stage===6?seed:0)+'/'+ocean;
    if(key!==fragment||t<last-.01||t-last>.4)start(stage,soft,side,key,seed,ocean);
    if(stage<10&&(lastSample<0||t-lastSample>=.074)){
      place=listener(stage,t,world,player);lastSample=t;
      pantry.place(place.room);band.place(place.room);
      for(const source of sourceSet)source.follow?.(place);
    }
    gains(stage,t,soft,volume,ocean);
    // No wall-clock timeouts. A seek/visibility change restores each current
    // voice at its sample offset. Look ahead by only three video frames.
    while(cursor<events.length&&events[cursor].at<=t+.051){
      const event=events[cursor++];
      if(musicOnly&&!event.music)continue;
      const offset=max(0,t-event.at);
      const when=ctx.currentTime+max(0,event.at-t);
      if(offset>(lengths[event.name]/event.rate))continue;
      const output=event.clear?direct:event.music?band.input:pantry.input;
      const stop=stage===10&&!soft&&!event.clear?(event.at<2?1.926:2.75):stage===9&&!ocean&&!event.clear?69.84:Infinity;
      const source=play(ctx,output,event,when,offset,stop-event.at-offset,place);
      if(source){
        sourceSet.add(source);
        source.addEventListener('ended',()=>sourceSet.delete(source),{once:true});
      }
    }
    last=t;
  }
  return {update,close,prepare:name=>voice(ctx,name)};
}

