import {TAU,V,add,mix,shade,randomSource} from './marine.js?v=4.0.0-release';
import {strata,span,depth,polar} from './relief.js?v=4.0.0-release';
const {sin,cos,PI,abs,sqrt}=Math;
const rust=0x93462c,iron=0x495958,copper=0xae6f43,rope=0x998561,paint=0x49817c,wood=0x706347;
function chain(b,p,q,sag,R=.24,swing=false){
  const count=Math.ceil(Math.hypot(...p.map((v,i)=>v-q[i]))/(R*1.72));
  for(let i=0;i<count;i++){
    const t=i/count,pt=add(mix(p,q,t),[0,-4*sag*t*(1-t),0]);
    const side=i%2;
    b.ring(pt,[side?.81:.04,0,side?.31:1],R*.72,R*1.24,R*.19,i%3?0x787464:rust,10,4,.13,swing?t*1.79:0);
  }
}
export function scabs(b,r,p,n,scale=1){
  for(let i=0;i<n;i++){
    const q=polar(p,i*2.39,scale*.39*r(),r()*.28*scale),w=(.058+.137*r())*scale;
    b.stone([[...q,w,w,0xa99878],[...add(q,[.13*w,w*1.31,0]),w*.79,w*.74,0xf7ebbb],[...add(q,[.11*w,1.33*w,0]),.41*w,.43*w,0x57473c]],6,.1,.06);
  }
}
export function net(b,r,p,q,H){
  const n=22,m=9;
  function node(i,j){
    const t=i/n,f=j/m,wave=sin(PI*t);
    return add(mix(p,q,t),[.67*wave*sin(f*4.91),-H*f*(.64+.38*wave)-1.46*wave-.11*sin(t*12),.27*cos(i*.31+j*.36)]);
  }
  for(let i=0;i<n;i++){
    const a=node(i,0),c=node(i+1,0);
    b.rod(a,c,.074,rope,.074,6,.07);
    if(i%4===1){
      b.ball(a,[.27,.32,.32],0xeb6b23,.24,12,6);
      b.ring(a,[0,0,1],.268,.319,.031,0x382b25,11);
    }
    for(let j=0;j<m;j++){
      if(r()<.13||j>4&&i>4&&i<11)continue;
      const l=(i+j)%2;
      b.rod(node(i,j+l),node(i+1,j+1-l),.017,0x9aa57c,.013,3,.15,j*.02,j*.02);
    }
  }
}
function crate(b,p,s,k){
  const [x,y,z]=p;
  const mid=[x,y+s*.5,z],top=[x,y+s,z];
  b.beam(p,top,s,s,k?0x4b605c:wood);
  for(const j of [-1,1]){
    const u=s*.514*j;
    for(let i=0;i<5;i++){
      const a=add(mid,[0,(i-2)*s*.192,u]);
      b.beam(add(a,[-s*.48,0,0]),add(a,[s*.48,0,0]),s*.023,s*.168,k?shade(paint,1-.05*i):shade(wood,1.24-.09*i));
    }
    b.beam(add(p,[u,0,u]),add(top,[-u,0,u]),.082,.13,copper);
    for(let l of [-1,1])b.beam(add(p,[l*u,0,u]),add(top,[l*u,0,u]),.12,.09,iron);
    b.beam(add(p,[u,0,-u]),add(top,[u,0,u]),.079,.162,copper);
    b.beam(add(top,[u,0,-u]),add(top,[u,0,u]),.11,.076,iron);
  }
}
function pipe(b,r,p,radius,c,flange=true){
  b.tube(p,radius,c,12,.04,0,false);
  if(flange){
    const first=p[0],last=p.at(-1);
    for(let i of [0,p.length-1]){
      const q=p[i],v=p[i?i-1:1].map((n,j)=>n-q[j]);
      b.ring(q,v,radius*1.07,radius*1.07,radius*.14,0xb17448,15);
    }
  }
}
function valve(b,p,s,dir){
  b.ring(p,dir,s,s,.068*s,0xe85324,22,7,.19);
  for(let j=0;j<6;j++){
    const a=j*PI/3;b.rod(p,add(p,[dir[0]?0:s*cos(a),s*sin(a),dir[0]?s*cos(a):0]),s*.048,0xd35b2f,s*.039,5,.17);
  }
  b.ball(p,s*.19,0xffac52,.22,9,4);
}
function port(b,r,p,s,R){
  const q=add(p,[s*.1,0,0]);
  b.ring(p,[1,0,0],R,R,.146,0xa37045,24,7,.14);
  b.ring(q,[1,0,0],R*.92,R*.92,.067,0x6a9386,20,5);
  // Deep recess with a real break in the plating behind the ring.
  b.tube([q,add(q,[s*.84,0,0])],R*.93,0x335055,25,.05,0,false);
  for(let i=0;i<12;i++){
    const a=i*TAU/12,h=R*1.02;
    b.ball(add(p,[-s*.14,h*cos(a),h*sin(a)]),.059,0xc6a86b,.11,5,3);
  }
  b.point(add(q,[-s*.14,0,0]),0xbaffe7,4.51,1);
  scabs(b,r,add(p,[0,-R*.89,.31]),5,.7);
}

function pier(b,r,z,k){
  const lean=k%2?-.79:.43;
  for(let j=0;j<3;j++){
    const x=-9.78-j*5.43;
    const top=[x+lean,4.72+r()*3.26,z+lean*.52];
    b.rod([x,-10,z],top,.71,shade(wood,.76),.54,10);
    b.rod(add(top,[0,-1.13,0]),add(top,[0,-.65,0]),.61,iron,.63,10);
    for(let i=0;i<5;i++)b.ring(add(top,[0,-2.3+i*.11,0]),[0,1,0],.593,.59,.068,rope,15,4);
    for(let i=0;i<7;i++){
      const p=polar([x+lean*.62,-3.61+r()*7.53,z+lean*.32],r()*TAU,.56,0);
      scabs(b,r,p,4,.79);
    }
    if(j<2){
      b.beam([x,4.27,z],[x-5.4,4.58,z],.74,.66,wood);
      b.beam([x,1.73,z],[x-5.6,4.76,z],.39,.49,shade(wood,.89));
    }
    b.beam([x,4.37,z+3.17],[x+.17,4.67,z-4.68],.43,.37,wood);
  }
  for(let j=0;j<11;j++){
    if(r()<.26)continue;
    const end=-8.3-r()*1.45;
    b.beam([-22,4.93,z-j*.76],[end,4.85+.36*r(),z-j*.76],.69,.19,shade(wood,.69+.61*r()));
    b.rod([end-.18,4.93,z-j*.76],[end+.64*r(),4.81,z-j*.76-.1],.132,wood,.008,4);
  }
}
function cargoShip(b,r,z,x,s,scale=1){
  // A listing second trawler in the harbour, stern towards the viewer.
  const at=(a,h,d)=>[x+scale*s*(a-.16*h),-4+scale*(h+.16*a),z-d*scale];
  for(let j=0;j<14;j++){
    const u=j*2.5,w=4.69*sqrt(1-(j/14)**4),f=4.69*sqrt(1-((j+1)/14)**4);
    for(const side of [-1,1]){
      b.sheet(at(0,-2,u),at(0,-2,u+2.5),at(f*side,4,u+2.5),at(w*side,4,u),0x68372e);
      b.sheet(at(w*side,4,u),at(f*side,4,u+2.5),at(f*side,7,u+2.5),at(w*side,7,u),paint);
      b.beam(at(w*side,7,u),at(f*side,7,u+2.5),.33,.29,iron);
      b.rod(at(w*side,7,u),at(w*side,8.47,u),.059,copper);
      b.rod(at(w*side,8.47,u),at(f*side,8.47,u+2.5),.067,rust);
      if(j<12)port(b,r,at(-w-.08,5.59,u+.75),1,.39);
    }
    b.sheet(at(-w,7,u),at(w,7,u),at(f,7,u+2.5),at(-f,7,u+2.5),wood);
  }
  b.sheet(at(-4.66,7,0),at(4.66,7,0),at(3.2,0,0),at(-3.2,0,0),0x92472c);
  b.beam(at(-3.15,9,9),at(3.15,9,9),8,3.97,paint);
  for(let i=0;i<6;i++){
    b.beam(at(-2.99+i,9.61,4.86),at(-2.2+i,9.61,4.86),.15,1.21,0x071c25);
  }
  b.beam(at(-4,11.1,9),at(4,11.1,9),9.5,.28,rust);
  b.rod(at(0,7,14),at(0,19,14),.258,iron,.12,9);
  b.beam(at(-5,16,14),at(6,16,14),.17,.19,iron);
  for(const side of [-1,1]){
    b.rod(at(0,18,14),at(side*4,7,29),.044,rope);
    b.rod(at(0,18,14),at(side*4,7,1),.044,rope);
  }
  propeller(b,r,at(0,1.49,-1.23),scale*2.82);
}
function propeller(b,r,p,R){
  b.rod(add(p,[0,0,-2.6]),p,R*.176,iron,R*.159,15);
  b.ball(p,[R*.227,R*.227,R*.292],copper,.13,16,9);
  for(let j=0;j<4;j++){
    const a=j*PI*.5+.41;
    b.grid(9,12,(u,v)=>{
      const sweep=a+v*.33+(u-.5)*(.72-.24*v);
      const radius=R*(.13+v*(.86+.127*sin(u*PI)-.18*abs(u-.45)));
      b.v(add(p,[radius*cos(sweep),radius*sin(sweep),R*(.17*(u-.53)+.05*sin(PI*u)-.142*v)]),
        shade(0xd6a164,.75+.27*u+.06*sin(v*6.4)),.17);
    });
    scabs(b,r,add(p,[R*.31*cos(a),R*.31*sin(a),R*.06]),9,.62);
  }
}
export function anchor(b,r,p){
  const at=(x,y)=>add(p,[x*.89+y*.23,y-.23*x,.21*sin(x)]);
  b.rod(at(0,-2.87),at(0,2.89),.34,iron,.24,9);
  b.rod(at(-2.25,1.74),at(2.34,1.74),.226,rust,.196,9);
  b.ring(at(0,3.55),[0,0,1],.71,.72,.194,copper);
  for(const s of [-1,1]){
    b.tube([at(0,-2.84),at(1.24*s,-2.68),at(2.42*s,-1.79),at(2.88*s,-.56)],[.391,.367,.29,.135],iron,9);
    b.sheet(at(2.01*s,-1),at(3.12*s,-1.56),at(3.28*s,.55),at(2.01*s,-1),rust);
  }
  chain(b,at(0,4.11),add(p,[2.8,14,-5]),1.3,.353,true);
  scabs(b,r,at(.28,-.92),16,1.21);
}

function bow(b,r){
  const z=depth(13.87);
  // The bow's port side is sheared away. Arc plates leave a clear opening
  // (x ±7.25, floor below −3.85, top above 7.6) for both camera rigs.
  const pt=(a,k)=>{
    const s=cos(a),h=sin(a);
    const jag=sin(47*a)+.52*cos(19*a);
    const w=8.43+jag*.53+k*9.62;
    const y=2.04+h*(6.89+jag*.44+k*8.74);
    return [s*w+(k?1.73:0),y,z+1.9*sin(a*3.1)+.83*jag-k*2.22];
  };
  for(let i=0;i<60;i++){
    const a=i*TAU/60,next=(i+1)*TAU/60;
    if(i===15||i===16||i===17||i===35)continue;
    const p=pt(a,0),q=pt(next,0);
    b.sheet(p,q,pt(next,1),pt(a,1),i%5?sin(a)>.18?paint:rust:iron);
    b.rod(p,q,.117,copper,.14,5);
    if(i%3===0){
      b.beam(pt(a,.12),pt(a,1),.23,.21,shade(iron,.71));
      for(let j=1;j<7;j++)b.ball(add(pt(a,j/8),[0,0,.21]),.11,0xb28553,.13,6,3);
    }
    if(i%4===0)scabs(b,r,p,9,1.12);
    if(i%2){
      const edge=add(p,[.21*sin(i),.37*cos(i),2.34*r()]);
      b.sheet(p,q,edge,p,0xb66b43);
    }
  }
  for(let side of [-1,1]){
    const deck=(x,y,d)=>[side*x,y,z+d];
    for(let j=0;j<8;j++){
      const x=10+j*1.29,u=8.1+6.9*sin(j*.34);
      const a=deck(x-.03,12.8,u),c=deck(x+1.32,12.8,8.1+6.9*sin((j+1)*.34));
      b.sheet(a,c,add(c,[side*1.47,-8.25,0]),add(a,[side*1.47,-8.25,0]),j%3?paint:iron);
      b.sheet(add(a,[side*1.47,-8.3,0]),add(c,[side*1.47,-8.3,0]),add(c,[side*1.91,-22,-2]),add(a,[side*1.91,-22,-2]),rust);
      b.beam(a,c,.38,.39,0xa17150);
    }
    b.beam(deck(11,2.4,5),deck(10.69,7.86,-3.47),.45,.31,copper);
    b.rod(deck(8.9,9.51,0),deck(10,16.07,-.4),.29,iron);
    chain(b,deck(12,12.7,8),deck(9.17,-5.7,21),1.76,.37);
    net(b,r,deck(10.24,4.1,15),deck(9.86,2.47,3.18),4.61);
  }
  anchor(b,r,[-10.37,-.89,z+20.6]);
  b.rod([7,13,z-1.2],[14,25,z+1],.56,iron,.24,8);
  b.rod([14,25,z+1],[-4,12,z+1],.051,rope);
  b.beam([-15,12,z],[-1.2,12.44,z+1],.98,.91,rust);
}
function hull(b,r,t){
  const z=depth(t),L=8;
  const angle=.071*sin(.58*t)+(t>23.3?.064:0);
  const at=(x,y,d)=>[x-y*angle,y+x*angle,z-d];
  const room=t>=23.6;
  const skin=room?0x875137:0x43726b;
  for(const side of [-1,1]){
    const pt=(x,y,d)=>at(x*side,y,d);
    const cut=(h,l,a,d,c)=>b.sheet(pt(9.71,h,a),pt(9.71,h,d),pt(9.71,l,d),pt(9.71,l,a),c);
    cut(-6.35,1.21,0,L,t%3>1?rust:iron);
    cut(4.32,10.42,0,L,skin);
    if(!room||side<0){
      cut(1.21,4.32,0,2.43,skin);cut(1.21,4.32,5.57,L,skin);
      port(b,r,pt(9.57,2.78,4),side,1.54);
    }else cut(1.21,4.32,0,L,iron);
    b.beam(pt(8.48,-5,0),pt(9.45,9.5,0),.51,.52,iron);
    b.beam(pt(8.24,-4.8,0),pt(8.98,9.34,0),.21,.68,shade(rust,1.37));
    b.beam(pt(8.58,5.82,0),pt(5.41,9.26,0),.54,.64,iron);
    b.beam(pt(8.69,5.11,0),pt(8.69,5.11,L),.31,.34,copper);
    if(t<19||room)for(let k=0;k<3;k++){
      const y=-2.78+k*.59;
      pipe(b,r,[pt(8.62,y,0),pt(8.66,y,6.81),pt(8.6,y,L)],.232,k%2?0x66827a:0x9c6339);
    }
    for(let i=0;i<7;i++){
      b.ball(pt(8.59,4.88,i+1),.074,0xcca574,.18,5,3);
      scabs(b,r,pt(8.64,-2.43+r()*2.87,2+r()*5),3);
    }
    if(t<19&&side>0||t>27.2&&side<0)chain(b,pt(7.83,9.59,2.1),pt(7.56,1.43,2.83),.27,.237,true);
    else if(t>21.9&&t<26){
      for(let i=0;i<3;i++)crate(b,pt(8.17,-4.14,i*2.18+.25),1.98,i%2);
      crate(b,pt(8.14,-2.06,2.03),2.12,1);
    }
    if(room){
      const h=2.52+r()*1.67,a=pt(8.68,-4.51,3.51),q=pt(8.61,h,3.56);
      b.rod(a,q,1.27,side>0?0x3f6f6a:0x845435,1.35,18);
      for(let k=0;k<6;k++){
        const y=-3.71+(h+3.75)*k/5;
        b.ring(pt(8.61,y,3.55),[0,1,0],1.39,1.39,.101,iron);
      }
      pipe(b,r,[q,pt(8.61,5.79,3.56),pt(8,6.38,3.56),pt(7.8,8.62,3.56)],.42,0xa96a46);
      const valveP=pt(7.11,h*.42,3.49);
      b.rod(valveP,q,.148,iron);
      valve(b,valveP,.83,[1,0,0]);
      pipe(b,r,[pt(7.31,-3.74,5.33),pt(7.32,1.25,5.33),pt(7.34,1.71,5.83),pt(7.33,1.72,7.8)],.21,0x9c754b);
    }
  }
  // Hull plates overlap their neighbours at the listing joints.
  b.beam(at(-9.51,-5.26,4),at(9.51,-5.26,4),9.2,.68,room?0x4b4339:0x395054);
  b.beam(at(-9.51,9.5,0),at(9.51,9.5,0),.71,1.3,iron);
  for(let j=0;j<9;j++){
    const x=-8+j*2;
    if((Math.floor(t)+j*13)%6!==0){
      b.beam(at(x,9.88,-.71),at(x,9.91,L+.45),2.04,.29,shade(skin,.69+.24*r()));
    }else{
      b.beam(at(x,9.88,-.31),at(x+.13,9.42,2.7),1.79,.27,rust);
      for(let i=0;i<4;i++)b.rod(at(x+r()-.5,9.41,2.65),at(x+r()-.5,8.54+r(),3.6),.07,rust,.02);
    }
    if(j%3===0)b.beam(at(x,-4.86,0),at(x,-4.86,L+.5),.13,.23,copper);
  }
  if(t>15&&t<23.5){
    for(let j=0;j<5;j++){
      const x=-5.76+r()*11.45;
      b.beam(at(x,-4.52,r()*L),at(x+1.21,-4.63,r()*L),.63,.25,wood);
    }
    if(t>18&&t<21)chain(b,at(-8,9,.52),at(8,9,.52),1.28,.283,true);
  }
  for(let i=0;i<27;i++){
    const x=(r()-.5)*16.1;
    b.ball(at(x,-4.54,r()*L),[.28*r(),.27*r(),.38*r()],i%2?rust:iron,.11,5,3);
  }
}
function stern(b,r,z){
  for(const s of [-1,1]){
    for(let i=0;i<11;i++){
      const y=-4.94+i*1.41,edge=[s*(8.2+r()*2.19),y,z-r()*4.49];
      const stop=add(edge,[s*(3.33+r()*5.33),.28,1.66]);
      b.beam(edge,stop,.47,1.54,i%3?paint:rust);
      b.rod(edge,add(edge,[s*(r()-.76),r()-.61,-r()*2.41]),.23,rust,.018,5);
      if(i%2)scabs(b,r,edge,6);
    }
  }
  propeller(b,r,[11.75,-.28,z-11.1],5.8);
  b.rod([12,-.36,z-11.1],[15,-1.25,z+2.81],.64,iron,.78,13);
  b.beam([-10,10,z],[-8,-5,z-8.41],1.36,.85,iron);
  b.beam([-8,10,z],[8,8.53,z-.65],.82,.52,iron);
  net(b,r,[-8.71,4.3,z-7.58],[-7.91,.14,z-21],6.2);
}
export function harbour(b,r,from,to){
  const has=t=>t>=from&&t<to;
  for(let i=0;i<6;i++)if(has(1.25*i)){
    const z=depth(1.25*i);
    pier(b,r,z,i);
    if(i%2===0)net(b,r,[-9.01,2.1+r()*2,z],[-8.69,3.74,z-16],6.2);
  }
  if(has(4.91))cargoShip(b,r,depth(4.91),15.12,1,1.12);
  if(has(9.4))bow(b,r);
  if(has(4.3))crate(b,[-7.23,-4.56,depth(4.3)],2.03,0);
  for(let i=0;i<15;i++){
    const t=13.75+i*1.25;
    if(has(t))hull(b,r,t);
  }
  if(has(32.25))stern(b,r,depth(32.2));
  for(const [t,x,y,radius] of [[11.8,7.5,-.86,.75],[21.8,7.21,.21,.88]])if(has(t)){
    const p=[x,y,depth(t)];
    pipe(b,r,[p,add(p,[3.83,0,0])],radius,0xb26a42);
    b.rod(add(p,[.42,0,0]),add(p,[1.36,0,0]),radius*.94,0x040b0e);
  }
  for(const [t,x,y] of [[16.7,-7.29,-1.54],[26.1,-7.41,-1.4],[30.2,7.78,-2.1],[35.6,-7.63,-2.79]])if(has(t)){
    const s=y+4.41;
    crate(b,[x,-4.41,depth(t)],s,0);
    crate(b,[x+Math.sign(x)*1.47,y,depth(t)-1.43],1.33,1);
  }
  for(let i=from;i<to;i++){
    if(i>=13&&i<33){
      const drift=randomSource(21839+i);
      for(let j=0;j<29;j++){
        const x=(j%2?1:-1)*(.9+drift()*6.4),y=drift()*7.55-3;
        b.point([x,y,depth(i+drift())],j%4?0xbb6b41:0xffb672,.039+.096*drift(),12);
      }
    }
    if(i<13||i>=32&&i<38){
      const z=depth(i);
      b.stone([[0,-7.2,z,21,6.71,0x314746],[0,-5.18+.19*sin(i),z,21,6.58,0x6a7364]],17,.08);
      for(let j=0;j<31;j++){
        const x=(r()-.5)*24;
        b.ball([x,-5.01,z+3*r()-.5],[.26+r()*.46,.14+r()*.25,.36+r()*.3],j%2?0x5c6456:0x595046,.13,6,4);
      }
      if(i===2||i===6||i===34){
        const p=[-7.9,-4.36,z];
        b.rod(p,add(p,[.21,2.54,0]),.52,iron,.45,11);
        b.rod(add(p,[.21,2.47,0]),add(p,[.21,2.81,0]),.68,rust,.72,12);
        chain(b,add(p,[.16,1.97,0]),add(p,[1.15,-.32,-5.74]),.75,.169);
      }
    }
    if(i>35)strata(b,r,(-1)**i*(18+r()*8),-6.1-r()*6,depth(i),6.3,21,8.3,0x23364f,0x365875,9);
  }
}
