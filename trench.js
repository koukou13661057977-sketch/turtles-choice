import {TAU,add,V,shade,mix,randomSource} from './marine.js?v=4.0.0-release';
import {depth,span,polar,strata,anchoredLife} from './relief.js?v=4.0.0-release';
const {sin,cos,PI,sqrt,abs}=Math;
const ivory=0xc5c1af,enamel=0xebe4ca,dusk=0x635a59;
export function polyps(b,r,p,R){
  for(let j=0;j<9;j++){
    const a=j*TAU/9,c=polar(p,a,.41*R),e=polar(c,a,.125*R,R*(.24+r()*.42));
    b.rod(c,e,.084*R,0xc4b7a0,.053*R,4);
    for(let k=0;k<4;k++){
      const t=polar(e,k*TAU/4,.098*R,R*(.138+.12*r()));
      b.rod(e,t,.037*R,0xc44337,.011*R,4,.17);
    }
  }
}
function pock(b,r,p,m){
  for(let j=0;j<7;j++){
    const a=j*2.37,R=(.037+.108*r())*m;
    b.ball(polar(p,a,.24*m*r(),m*(r()-.5)*.53),[R,R*1.57,R*.97],j%3?0x776c5e:0x484449,.03,5,3);
  }
}
function rib(b,r,x,z,side,H,len,pitch,fractured){
  const point=u=>{
    const a=-1.049+2.46*u;
    const radius=10.11+1.07*cos(pitch);
    return [x+side*(1.4+radius*cos(a)),1.94+H*sin(a),z+pitch*.66*cos(a)+u*u*3.71];
  };
  const n=Math.ceil(24*len);
  const path=span(n,i=>point(i/(n-1)*len));
  const radii=path.map((p,i)=>.938-.789*i/23+.062*sin(i*2.36+z)+.17*(i===0));
  const colors=path.map((_,i)=>shade(ivory,.78+.19*r()));
  b.tube(path,radii,colors,13,.045);
  for(let j=0;j<n-1;j++){
    if(j%3===0){
      const edge=add(path[j],[-side*.77*radii[j],0,.47*radii[j]]);
      pock(b,r,edge,1);
      if(j===0&&r()>.34)polyps(b,r,edge,1.07);
    }
    if(j%5===1){
      const tangent=path[j+1].map((v,i)=>v-path[j][i]);
      b.ring(path[j],tangent,radii[j]*.99,radii[j]*.97,.024,shade(ivory,.71),11,3);
    }
  }
  // Flattened condyles sink into silt. Encrustation varies per rib,
  // independently of chunk order and the mesh detail level.
  const erosion=randomSource((55621+z*1171+side*541)|0);
  const root=path[0],silt=driftHeight(root[0],root[2]);
  const knuckle=[root[0],Math.max(silt-.14,-6.1),root[2]];
  b.ball(knuckle,[1.89,1.12,1.51],0x786e5d,.05,11,6,.0,.34*side);
  b.ball(add(knuckle,[-side*.49,-.24,.45]),[1.67,.87,1.52],0x555c5b,.065,10,5);
  for(let k=0;k<9;k++){
    const a=2.39*k,p=polar(knuckle,a,.71+1.47*erosion());
    p[1]=driftHeight(p[0],p[2])+.13;
    const R=.12+.39*erosion();
    b.ball(p,[1.21*R,.74*R,R],k%3?0x414754:0x927e5d,.08,6,4);
    if(k%4===0&&erosion()<.74)boneGarden(b,erosion,p,side,.72+erosion()*.57);
  }
  if(erosion()>.23){
    const j=1+Math.floor(erosion()*Math.min(5,n-2)),p=path[j];
    const anchor=add(p,[-side*radii[j]*.67,.17*radii[j],.63*radii[j]]);
    boneGarden(b,erosion,anchor,side,.88+erosion()*.63);
    if(j<=3)b.point(add(anchor,[0,.38,0]),0xff9344,.38,1);
  }
  const tip=path.at(-1),R=radii.at(-1);
  if(fractured){
    const angle=len*2.46-1.049;
    for(let j=0;j<7;j++){
      const p=polar(tip,j*2.39,R*.73);
      const end=add(p,[-side*sin(angle)*r(),cos(angle)*1.83*r(),r()-.7]);
      b.rod(p,end,.159,0xa49983,.024,5,.04);
    }
  }
}
export function spine(b,r,p,R,roll){
  const [x,y,z]=p;
  const axis=[.19*sin(roll),.03,1];
  const q=(a,h,d)=>[x+a+axis[0]*d,y+h+.03*d,z+d];
  b.tube([q(0,0,-1.22),q(0,0,-.89),q(0,0,0),q(0,0,.86),q(0,0,1.19)],
    [R*1.04,R*1.13,R*.92,R*1.1,R], [dusk,ivory,0x918a79,ivory,0x746862],13,.08);
  for(let s of [-1,1]){
    b.tube([q(.54*s,.29,0),q(1.11*s,.64,-.15),q(2.22*s,1.53,-.51)],
      [.47,.38,.096],[0x827577,ivory,0xafa694],8,.11);
    b.rod(q(.17*s,R*.67,0),q(.13*s,1.94*R,-.42),.36,ivory,.09,7);
  }
  if(r()>.53)polyps(b,r,q(.36,.62,.51),.79);
}
function skull(b,r,p,scale,side,broken){
  // A whale's cranium with hollow orbital arches, a long rostrum and
  // two detached curved mandibles. Broken sutures expose porous edges.
  const at=(x,y,z)=>add(p,[side*x*scale,y*scale,z*scale]);
  const up=(q,r0,r1,c)=>b.ball(q,[scale*r0,scale*r1,scale*r0*.91],c,.08,17,9);
  up(at(.85,.58,-1.06),2.67,2.61,0xb4ada0);
  up(at(.13,1.14,.15),1.97,1.73,0xd6cfb8);
  up(at(.24,.86,1.44),1.52,1.33,0x988e7a);
  for(let j=0;j<2;j++){
    const s=j?1:-1,eye=at(s*1.43,.97,1.72);
    b.ball(eye,[scale*.91,scale*.91,scale*.71],0x081523,.13,16,8);
    const arch=span(21,i=>{
      const a=i/20*TAU;
      return at(s*(1.51+1.08*cos(a)),.95+.86*sin(a),1.84-.12*cos(a)+.31*sin(a));
    });
    b.tube(arch,arch.map((_,i)=>scale*(.26+.11*sin(i*.37))),ivory,11,.054);
    for(let i=0;i<5;i++)pock(b,r,add(arch[i*4],[0,0,.21*scale]),scale);
    const jaw=span(19,i=>{
      const u=i/18;
      return at(s*(1.41+.87*sin(u*PI)-1.19*u*u),-.37-.51*sin(u*PI),.14+7.21*u);
    });
    b.tube(jaw,jaw.map((_,i)=>scale*(.31-.0092*i)),jaw.map((_,i)=>shade(ivory,.79+.21*r())),10);
    for(let i=4;i<17;i++){
      const a=jaw[i];
      if(broken&&i>=8&&i<11)continue;
      b.rod(a,add(a,[-s*side*.092*scale,(.42+.18*r())*scale,.219*scale]),.109*scale,enamel,.011*scale,6);
    }
    const snout=span(broken&&j?9:23,i=>{
      const u=i/22;
      return at(s*(.682+.42*sin(u*PI)-.54*u),.77+.38*cos(u*PI),1.12+u*6.14);
    });
    b.tube(snout,snout.map((_,i)=>scale*(.78-.027*i)),snout.map((_,i)=>shade(0xb3a78e,.84+.17*r())),12);
    if(broken&&j){
      const end=snout.at(-1);
      for(let k=0;k<9;k++){
        const a=polar(end,k*TAU/9,.32*scale);
        b.rod(a,add(a,[.171*scale*sin(k),.28*scale*sin(k),scale*r()]),.11*scale,0xd9c9aa,.013,6);
      }
    }
  }
  for(let k=0;k<4;k++){
    const p=at(.33*k-.28,2.07+.09*k,.72);
    b.rod(p,add(p,[.48*scale,.56*scale,-.67*scale]),.061*scale,0x60574d,.032*scale);
  }
  polyps(b,r,at(-1,-.12,2.5),1.14*scale);
}
function grave(b,r,start,offset,side,broken){
  for(let j=offset;j<=offset;j++){
    const z=depth(start+j*.92),x=.96*sin(j*.53)+side*.36;
    const s=broken?1.18:1;
    for(const sign of [-1,1]){
      const fractured=(broken&&j%2===0)||sign*side>0&&j%3===0||r()<.23;
      const len=fractured?.31+.31*r():.84+.14*r();
      if(broken&&j===3&&sign<0)continue;
      rib(b,r,x,z+sign*1.18,sign,(9.37+.85*sin(j*1.27))*s,len,.8+1.1*r(),fractured);
    }
    for(let i=0;i<2;i++)spine(b,r,[side*(5.84+.83*sin(j*.61)),-5.11+.14*sin(j),z-i*2.8],1.03+.31*r(),.81*j);
  }
}
// Coherent, eroded sediment shelves. The height is continuous across the
// two-second streaming boundaries and also anchors loose pieces of bone.
function driftHeight(x,z){
  const u=(depth(0)-z)/(depth(0)-depth(1));
  const pocket=.21*sin(x*.87+1.26*sin(.37*x))+.32*cos(x*.38)+.17*sin(.11*z+x*.45);
  const fixed=u<28?23-u:Math.min(u-33.4,46-u);
  const edge=fixed+pocket;
  // Continue below the sight line even at the innermost cuts of the lip.
  const cliff=Math.max(0,1.11-edge,1.06-1.95*fixed);
  const wall=Math.max(0,.58-fixed);
  return -5.85+.15*sin(2*x+.754*z)+.35*cos(.41*x+sin(z*.41))+.33*sin(.43*z)
    +.079*abs(x)+.13*cos(1.51*x+z*.88)+.38*cos(.19*z+x*.33)*sin(x*.36)
    -Math.min(39,8.4*cliff*cliff+88*wall*wall);
}
// Osedax-like feeding plumes grow in small patches in the joint recesses.
// The wiggle belongs to the feather tips only. Their roots stay on the bone.
export function boneGarden(b,r,p,s,scale){
  const tint=r()<.69?0xb33026:0xd05b2a;
  for(let j=0;j<12;j++){
    const root=polar(p,2.39*j,.42*scale*r(),-.08*scale);
    const H=(.19+.48*r())*scale,lean=scale*(.046+.17*r());
    const bend=add(root,[-s*lean,H,.12*scale*r()]);
    const tip=add(bend,[-s*.32*lean,.15*scale,.07*scale]);
    b.tube([root,bend,tip],[.047*scale,.031*scale,.023*scale],[0x472d25,0xcb9872,0xf9d9ad],4,.16,[0,.024,.043]);
    const c=shade(tint,.81+.41*r());
    for(let i=0;i<3;i++){
      const end=polar(tip,i*2.09+j,scale*(.064+.036*r()),scale*(.084+.134*r()));
      b.rod(tip,end,.04*scale,c,.007*scale,4,.41,.043,.19);
    }
  }
}
function sandDrift(b,r,z){
  const deposits=randomSource((9681-z*817.3)|0);
  b.grid(47,12,(u,v)=>{
    const x=(u-.5)*54,d=z-v*6.4,y=driftHeight(x,d);
    const light=.8+.15*sin(x*.73+d*.57)+.16*cos(d*1.28-x*.33)+.16*deposits();
    b.v([x,y,d],shade(y<-8?0x2a3a4c:0x546578,light));
  });
  for(let j=0;j<34;j++){
    const s=j%2?1:-1,x=s*(3.49+r()*11.43);
    const h=r(),d=z-6.38*r();
    const p=[x,driftHeight(x,d)+.053*h-.03,d];
    if(j%13===0){
      const tip=add(p,[s*(r()+1.5),-.21+r()*.51,r()*1.74]);
      b.rod(p,tip,.196,0xaba68e,.078,7,.07);
      b.ball(p,[.32,.29,.28],0x857f74,.1);
    }else b.ball(p,[.24+.41*r(),.11+r()*.31,.23+r()*.31],j%3?0x333842:0x707271,.07,6,3);
    if(j%11===0)b.point(add(p,[0,.48,0]),0x8eecda,.25,1);
  }
  for(let j=0;j<43;j++){
    const x=(deposits()-.5)*24,d=z-6.4*deposits(),y=driftHeight(x,d),R=.036+.11*deposits();
    if(y>-7)b.ball([x,y,d],[R*1.6,R*.61,R],j%3?0x344050:0x9a9a8f,.025,5,3,.0,x*.051);
  }
  for(let j=0;j<29;j++){
    const p=[(deposits()-.5)*32,6.31+deposits()*6.71,z-6.4*deposits()];
    b.point(p,0xb0d1d9,.057+deposits()*.205,6);
  }
}
// A much older skeleton. The double dorsal spurs and paired hoops do not
// match the whale that precedes it. Each station owns one solid attachment.
function vault(b,r,j,z){
  const phase=j/13,H=12.5+4.7*sin(phase*PI),w=13.7+3.9*sin(phase*PI);
  for(const s of [-1,1]){
    const cracked=(s<0&&[1,6,10,12].includes(j))||(s>0&&[0,3,8,11].includes(j));
    const part=cracked?.37+.31*r():.91+.08*r();
    const path=span(24,i=>{
      const k=i/23*part,a=k*1.59;
      return [s*(w*cos(a)+.42*sin(j+4*k)+.48),-6.28+(H+6.28)*sin(a),z+2.65*sin(k*2.8+j*.26)+s*1.15];
    });
    const radii=span(24,i=>(1.32+.26*cos(j*.7)-.93*i/23)*(1+.083*cos(i*4.1)));
    b.tube(path,radii,radii.map((q,i)=>shade(i%5===2?0x998776:0xb9ad97,.73+.24*r())),13,.062);
    for(let k=3;k<20*part;k+=5){
      const root=path[k],R=radii[k];
      b.ring(root,path[k+1].map((u,i)=>u-path[k-1][i]),R,R,.093,0x897968,13,5,.07);
      pock(b,r,add(root,[-s*.83*R,.18,.42]),R*1.73);
      if(k===3||k===8)boneGarden(b,r,add(root,[-s*.94*R,.15,.21]),s,1.62);
    }
    if(cracked)for(let k=0;k<9;k++){
      const root=polar(path.at(-1),k*2.4,.44);
      b.rod(root,add(root,[-s*(1+1.47*r()),.32+r()*1.36,r()-.5]),.24,ivory,.018,7,.07);
    }
    if(j%2===0&&s===1){
      const q=add(path[5],[-.76,0,.18]);
      b.tube([q,add(q,[-1.82,1.18,1.08]),add(q,[-2.86,2.59,3.15])],[.77,.47,.08],0xaba08b,9,.06);
    }
  }
  const x=-9.4+1.03*sin(j*.58);
  for(let k=0;k<2;k++){
    const p=[x,-4.67+.39*sin(.78*j),z-k*2.18];
    spine(b,r,p,1.67+.42*r(),j*.51);
    b.rod(p,add(p,[-1.17,3.31,1.82]),.62,0x9c9384,.21,9,.08);
    b.rod(p,add(p,[.81,2.82,1.39]),.58,ivory,.18,9,.1);
  }
}
function scar(b,r,time){
  // A snapped cylinder tapering towards the break. Parallel gouges on
  // the exposed end catch cool grazing light. A single recurved tine remains.
  const s=time>40?-1:1,z=depth(time),base=[s*8.74,-3.45,z];
  const at=(x,y,d)=>add(base,[x*s,y,d]);
  b.tube([at(1,.2,-6),at(.4,.45,-3),at(0,.35,0),at(0,.44,.42)],[2.6,2.84,2.79,2.96],
   [0x655e59,0x978878,0xc1ab8d,0xd9c9a7],19,.14);
  b.tube([at(0,.44,.5),at(-.1,.44,.69)],[2.34,2.17],0x877868,24,.15);
  for(let k=0;k<26;k++){
    const a=2.39*k,w=2.39+.38*r(),p=at(w*cos(a),.44+w*sin(a),.31);
    b.rod(p,add(p,[.28*r(),r()*.39,1.61*r()]),.19,ivory,.02,6,.14);
  }
  for(let j=-2;j<3;j++){
    const x=.6*j;
    const arc=span(11,k=>at(x+(k-5)*.18,.58+(k-5)*.32,.78+.039*sin(k)));
    b.tube(arc,arc.map((_,i)=>.04+.105*sin(i*.314)),0x292634,7,.08);
    b.tube(arc.map(q=>add(q,[.108,.026,.034])),.043,0xe0d3ad,5,.13);
    pock(b,r,at(x*.94,.5,.78),.54);
  }
  const tooth=span(12,k=>at(-.74-.31*k+.012*k*k,1.21+k*.32,1+.26*k-.013*k*k));
  b.tube(tooth,tooth.map((_,i)=>.428*(1-i/11)**1.42+.008),tooth.map((_,i)=>i<3?0x664845:i<6?0xb99564:0xffebaa),13,.32);
  for(let k=0;k<13;k++){
    const a=2.39*k,p=at(1.6*cos(a)-1,-1.65,2.14+3.75*r());
    b.rod(p,add(p,[r()*1.4,.81*r(),.21+1.8*r()]),.291,0xa49583,.08,6,.09);
  }
}
// A tethered survey ROV lies on a broken ledge. The cage is buckled
// around the pressure tube, exposing a cable and a missing gripper.
function wreckedProbe(b,r){
  const base=[-7.71,-1.26,depth(27.61)],a=-.28;
  const at=(x,y,z)=>add(base,[x*cos(a)-y*sin(a)+z*.21,x*sin(a)+y*cos(a),z-.21*x]);
  const bar=(p,q,d,c=0xe09536)=>b.beam(at(...p),at(...q),d,d,c,.39);
  const line=(p,q,d,c=0x90a0a6)=>b.rod(at(...p),at(...q),d,c,d,9,.36);
  const yellow=0xffad38,ink=0x223443,steel=0xa1bdbe;
  strata(b,r,-10.3,-3.44,base[2],5.37,22,5.8,0x182642,0x405983,13);
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      bar([s*1.92,-1.4,1.5*d],[s===1&&d>0?.84:1.92*s,1.49,1.5*d],.15,steel);
      bar([s*1.92,-1.41,1.54*d],[0,-1.41,1.54*d],.21,ink);
      for(let j=0;j<4;j++)line([s*1.84,-1.12+j*.51,1.56*d],[s*1.74,-1.12+j*.51,1.56*d],.105,0xb47c45);
    }
    bar([s*1.92,-1.43,-1.94],[s*1.92,-1.43,1.96],.25,yellow);
    bar([s*1.92,1.44,-1.5],[s*1.66,1.04,.51],.47,yellow);
    bar([s*1.66,1.04,.51],[s*(s>0?.81:1.92),1.48,1.55],.46,yellow);
    bar([-1.88,1.42,s*1.54],[s>0?.84:1.91,1.43,s*1.54],.21,yellow);
    line([s*1.23,-.13,-1.51],[s*1.23,-.13,1.16],.56,ink);
    b.ring(at(1.23*s,-.13,1.27),[.21,0,1],.55,.55,.087,steel,27,6,.4);
    for(let j=0;j<6;j++){
      const u=j*PI/3;
      line([1.23*s,-.13,1.27],[1.23*s+cos(u)*.42,-.13+.42*sin(u),1.3],.068,0x74959f);
    }
    line([1.22*s,.89,1.48],[1.22*s,.89,1.84],.24,steel);
    b.ball(at(1.22*s,.89,1.86),[.224,.22,.13],0xb4ebff,.78,12,7);
    b.point(at(1.22*s,.89,1.99),0xbfeaff,s===1?2.69:.85,9);
  }
  line([0,0,-1.8],[0,0,1.55],.77,0x526b78);
  b.ball(at(0,.03,1.61),[.71,.71,.57],0x12374a,.43,22,13);
  b.ring(at(0,0,1.84),[.21,0,1],.68,.68,.065,yellow,22,6,.58);
  b.ball(at(.27,.25,2.06),.15,0x65faff,.81,9,6);
  line([-.25,1.24,-.47],[-.25,2.24,-.47],.057);
  b.ball(at(-.25,2.24,-.47),.16,0xff5119,.83);
  b.point(at(-.25,2.24,-.36),0xff6928,2.5,10);
  const joint=at(1.94,-1.06,2.23);
  line([0,-.76,1.21],[1.94,-1.06,2.23],.17,yellow);
  b.ball(joint,.29,steel,.31);
  line([1.94,-1.06,2.23],[2.86,-1.82,3.54],.15,yellow);
  for(let s of [-1,1])line([2.86,-1.82,3.54],[2.86+s*.53,-2.14,3.78],.065);
  for(let j=0;j<4;j++){
    const cable=span(11,i=>at(-1.51+.24*j+.18*sin(i*.71+j),-.61-i*.11,1.19+.15*i));
    b.tube(cable,.038,j%2?0xd77032:ink,5,.35,.15);
  }
  const leash=span(36,i=>at(-.26-3.56*sin(.106*i)-.14*i,1.54+.25*i,-.19*i+.62*sin(.37*i)));
  b.tube(leash,.072,ink,7,.26,leash.map((_,i)=>.23*i/35));
  for(let j=0;j<8;j++){
    const tip=leash.at(-1),q=add(tip,[r()-.51,.17+r(),r()-.53]);
    b.rod(tip,q,.023,0xa0845b,.013,4,.31,.23,.35);
  }
}

export function whalefall(b,r,from,to){
  const inRange=t=>t>=from&&t<to;
  anchoredLife(b,r,7,from,to);
  for(const [t,N,side,broken] of [[.81,6,-1,false],[35.5,4,1,true]]){
    // Split by rib so the last vertebra isn't culled with the first.
    for(let j=0;j<N;j++){
      const at=t+j*.92;
      if(inRange(at))grave(b,r,t,j,side,broken&&j!==2);
    }
  }
  if(inRange(7.49))skull(b,r,[-9.84,-3.76,depth(7.49)],1.21,-1,false);
  for(let j=0;j<14;j++){
    const at=10.78+j*.69;
    if(inRange(at))vault(b,randomSource(3639+j),j,depth(at));
  }
  if(inRange(20.81))skull(b,r,[-17.22,-2.81,depth(20.81)],4.21,-1,true);
  for(const at of [37.4,42.9])if(inRange(at))scar(b,r,at);
  for(let i=from;i<to;i++){
    const z=depth(i);
    if(i<24||i>=33&&i<47)sandDrift(b,r,z);
    if(i>=24&&i<35){
      if(i%2===0)strata(b,r,17+8*r(),-4*r(),z,6.74,21.7,9.55,0x263443,0x364554,10);
      if(i%3===0)strata(b,r,-18-11*r(),-11.4-r()*8,z,8.76,23.82,9.3,0x17273b,0x2e4c5b,9);
    }else if(i%3===0){
      for(const s of [-1,1]){
        const p=[s*(11.28+r()*4.44),-3.77+r()*1.52,z];
        strata(b,r,...p,3.79,7.1,5.21,0x35404a,0x455568,11);polyps(b,r,p,1.55);
      }
    }
    if([5,22,35,37,41].includes(i)){
      const q=[i%2?5.26:-6.03,-4.83,z];
      const path=span(19,j=>add(q,[sin(j*.19)*1.81,.051*j,j*.68-6]));
      b.tube(path,path.map((_,j)=>.18+.23*sin(j*.17)),0xaca895,10,.08);
      for(let k=0;k<17;k++){
        const p=path[k];
        b.rod(p,add(p,[.053,.51*r()+.25,.23]),.066,0xd4bf9b,.011,5);
      }
    }
  }
}

export function crystals(b,r,p,N){
  for(let i=0;i<N;i++){
    const a=i*2.39,q=polar(p,a,1.16*r(),-.061);
    const h=.1+1.79*r()**2,R=.06+.111*r(),top=polar(q,a,h*.27,h);
    b.tube([q,mix(q,top,.72),top],[R,R*.89,.006],[0x151944,0x324d9d,0x9cd6ff],6,.35);
    if(i%3===0)b.point(top,0x6fbcff,.19,1);
  }
}
// Long, broken escarpments rim the trench. Adjacent patches evaluate the
// same height and strata functions, so no boundary cuts the cliff face.
function escarpment(b,stageTime,side){
  const rim=(t,h)=>{
    const u=side,tower=sin(1.07*t+u)+.48*cos(2.52*t+.61*u)+.31*sin(3.93*t+.326*u);
    const cove=12.3*Math.exp(-((t-18)**2)/18)+14*Math.exp(-((t-39)**2)/18)+(u>0?11*Math.exp(-((t-26)**2)/16):0);
    const setback=2.76*sin(.51*t+u)+1.93*cos(1.16*t+u*.5)+1.25*tower;
    const height=3.96+5.31*sin(.41*t+u*1.5)+2.97*tower-cove*.72;
    const ledges=1.86*sin(12.4*h+t*.64)+.58*sin(33*h-2*t)+.38*sin(83*h+t*4.54);
    const shelf=-3.62*Math.exp(-((h-.16)**2)/.033);
    return [side*(24.2+setback+cove+ledges+shelf+h*3),height-h*54,depth(t)];
  };
  b.grid(17,28,(u,v)=>{
    const t=stageTime+u,p=rim(t,v);
    const fissure=.79+.083*sin(t*57.23-v*8.71)+.23*sin(34*t+cos(26*v+2*t));
    b.v(p,shade(v<.036?0x526b95:v<.14?0x343e7a:0x203454,fissure));
  });
}
export function lanternWeed(b,r,p){
  for(let i=0;i<14;i++){
    const q=polar(p,i*2.39,r()*.88),tip=add(q,[.053,r()*.73+.17,.09]);
    b.rod(q,tip,.027,0x496a87,.013,4,.28,0,.29);
    b.ball(tip,.045,0x95edff,.91,5,3,.29);
    b.point(tip,0x9edbff,.65,1);
  }
}
export function trench(b,r,from,to,stage){
  if(stage===8&&from<=27.61&&to>27.61)wreckedProbe(b,randomSource(18427));
  for(let i=from;i<to;i++){
    const z=depth(i+.21);
    if(stage===9){
      // Beyond the last outcrop the whole water column belongs to the
      // animal. Even fully fogged rock would still punch a depth hole in
      // the translucent pectoral fins as they pass on the far side.
      if(i>8)continue;
      if(i%4===0){
        const x=(i%8?1:-1)*(21+r()*12);
        strata(b,r,x,-8.61-r()*8.9,z,7.8,37,8,0x111531,0x192642,9);
        for(let j=0;j<19;j++){
          const p=[x*.64+r()*3.1,r()*8.11-10,z+r()*4.25];
          b.point(p,j%3?0x1b989b:0x88fffc,.044+r()*.16,1);
        }
      }
      continue;
    }
    if(i>=12&&i<=26){
      const swarm=randomSource(72158+i*307);
      for(let n=0;n<192;n++){
        const x=swarm()*32-16;
        b.point([x,-6.7-6*swarm()+1.3*sin(.44*x+i),depth(i+swarm())],n%6?0x44bde6:0xc9f9ff,.073+.3*swarm()**3,8);
      }
    }
    for(const s of [-1,1]){
      escarpment(b,i,s);
      const drift=sin(i*.31+s*.21),reach=abs(i-18)<5||s>0&&abs(i-26)<5;
      const below=abs(i-8)<6;
      if(i>=24&&i<31&&s<0||i>32&&i<43&&i%2)continue;
      const x=s*(12.87+3*drift+1.91*cos(i*.72)+r()*4.38+(reach?10.5:0));
      const y=below?-9.5+r()*6.1:reach?-9.7+r()*8.2:-3+5.25*sin(i*.63+s*.72)+2*r();
      if(i%3!==2||!reach){
        const width=3.69+r()*2.08;
        strata(b,r,x+s*3.27,y,z,width,45,6.7,0x172c49,0x324365,12);
        // Sloping, staggered mineral accretions hide the geometric lip and
        // leave a ledge for short, pale colonies with their own tiny glow.
        for(let k=0;k<9;k++){
          const phase=i*13.01+k*7.71+s;
          const a=[x+s*(.86+.91*cos(phase)),y-.31+.69*sin(phase*2.41),z+3.4*sin(phase*.57)];
          const scale=.49+.34*cos(6.71*phase);
          b.ball(a,[1.85*scale,scale,2.2*scale],k%3?0x283855:0x433576,.1,7,4,.0,.29*sin(phase));
          if(k===3||k===6){
            const point=add(a,[0,.96*scale,.08]);
            b.rod(point,add(point,[.08,.56,.18]),.14,0x7451ad,.013,6,.52);
            b.point(add(point,[.08,.56,.18]),0xa186ff,.69,1);
          }
        }
        for(let j=0;j<6;j++){
          const q=[x+s*(r()-.55)*width,y-r()*16.4,z+r()*5.2];
          strata(b,r,...q,.69+r()*2.15,24,2.9,0x13213d,0x324769,8);
          if(j%3===0)lanternWeed(b,r,q);
        }
        if(i%2===0){
          crystals(b,r,[x+s*1.21,y-.06,z],13);
          lanternWeed(b,r,[x+s*2.14,y+.08,z+1.71]);
        }
      }
      if(i%4===0){
        const k=reach?33:29;
        strata(b,r,s*k,reach?-8:r()*13+1,z-7,8.77,42,12,0x112442,0x2c445f,12);
      }
    }
    if(i>19&&i<29){
      for(let j=0;j<45;j++){
        const a=j*2.39;
        b.point([9+sin(a)*r()*6.5,1.58*cos(a)+r()*4.33,z+r()*5.14],0x67bed9,.108*r()+.036,1);
      }
    }
  }
}
