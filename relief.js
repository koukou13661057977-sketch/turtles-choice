import * as T from './vendor/three.module.js';
import {TAU,meshKit,randomSource,mix,shade,add,V} from './marine.js?v=4.0.0-release';
import {banks,ROUTE_SPEED} from './fauna.js?v=4.0.0-release';
const {PI,cos,sin,pow,abs,sqrt}=Math;
const {smoothstep,clamp}=T.MathUtils;
export const span=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const xy=(p,a,d,z=0)=>add(p,[sin(a)*d,cos(a)*d,z]);
export const polar=(p,a,r,h=0)=>[p[0]+cos(a)*r,p[1]+h,p[2]+sin(a)*r];
export const depth=t=>3-ROUTE_SPEED*t;
export const inTime=(from,to,callback)=>{
  for(let i=Math.max(0,Math.floor(from));i<to;i++)callback(i);
};
export function strata(b,r,x,y,z,w,h,d,c=0x2c4559,top=0x567581,n=13){
  const layers=5+Math.floor(3*r()),u=(r()-.5)*.54,v=(r()-.5)*.42;
  let step=.72;
  const rows=span(layers+1,i=>{
    const t=i/layers;
    const width=(i===layers?.67:step=.78+.26*r()+.14*sin(t*3.14159));
    const dx=(1-t)*u,dz=(1-t)*v;
    const tone=i===layers?top:shade(c,.59+.39*t+.19*r());
    return [x+w*dx,y-(1-t)*h,z+d*dz,w*width,d*width*(.92+.18*r()),tone];
  });
  b.stone(rows,n,.182);
}
export function fan(b,r,p,h,tilt,c,detail=1){
  const d=sin(p[2]*1.23)*.54,cord=[];
  const branches=detail?23:13;
  const curve=(u,v)=>{
    const angle=(u-.5)*2.27+.061*sin(u*31+v*4.66)+.075*sin(v*6.52+.43*h);
    const radius=(.86+.059*sin(u*17)+.063*sin(u*27.34+h))*v*h;
    const dx=radius*sin(angle)*.99+tilt*h*v*v+.039*h*sin(v*9.83+u*4.18)*v;
    return add(p,[dx,h*.195+cos(angle*.89)*radius-.055*dx*dx/h,d*dx+.061*h*sin(u*16+v*4)*v]);
  };
  b.tube([p,add(p,[0,h*.135,.02]),curve(.5,0)],[h*.045,h*.025,h*.019],shade(c,.6),7,.03,[0,.09,.14]);
  for(let j=0;j<branches;j++){
    const u=j/(branches-1);
    const path=span(8,i=>curve(u,i/7));
    b.tube(path,span(8,i=>h*(.015-.00168*i)),span(8,i=>shade(c,.61+i*.092)),5,.13,span(8,i=>.13+.134*i));
    if(j){
      const prev=cord[j-1];
      const limit=detail?7:5;
      for(let l=2;l<limit;l++){
        const a=path[l],d=prev[l+1],mid=add(mix(a,d,.51),[(r()-.5)*h*.039,.02,.035]);
        b.tube([a,mid,d],[.006*h,.004*h,.003*h],shade(c,1.17),3,.19,l*.155,false);
        if(detail&&l>=2){
          const base=mix(path[l],prev[l],.51);
          b.tube([base,mid,mix(path[l+1],prev[l+1],.74)],[.0046*h,.0035*h,.0024*h],shade(c,1.4),3,.24,l*.151,false);
          const comb=mix(path[l+1],prev[l+1],r()*.55+.22);
          b.rod(mid,comb,.003*h,shade(c,1.25),.002*h,3,.26,l*.15);
          const twig=mix(a,mid,.53);
          const near=mix(prev[l],prev[l+1],.38);
          b.tube([near,add(twig,[-.021*h,.007*h,.013*h]),comb],[.0032*h,.0046*h,.0021*h],shade(c,1.14),3,.33,l*.14,false);
          const tip=add(comb,[.011*h*sin(j*9.9+l),.032*h,.005*h]);
          b.rod(comb,tip,.0047*h,0xffaa42,.0025*h,3,.28,l*.166);
          if((j+l)%3===0)b.ball(tip,h*.0061,0xffc37a,.28,4,2,l*.166);
        }
      }
    }
    cord.push(path);
    if(detail)for(let i=0;i<4;i++){
      const end=curve(u+(r()-.5)*.075,1+.121*r());
      const mid=add(mix(path[7],end,.62),[.012*h*cos(i+j),.011*h*sin(4*j),.009*h]);
      b.tube([path[7],mid,end],[.0067*h,.0046*h,.0028*h],shade(c,1.21),4,.21,[1.068,1.11,1.16]);
      const off=add(end,[.018*h*sin(i*8),.017*h,.008*h]);
      b.rod(mid,off,h*.0043,shade(c,1.3),h*.0016,3,.23,1.11,1.16);
      b.ball(end,h*.005,0xffb05a,.31,4,2,1.16);
      if(i===2)b.point(end,0xffebae,.025*h,7);
    }
  }
}
export function sponge(b,r,p,h,c=0x914ab9){
  const R=h*.207;
  for(let i=0;i<5;i++){
    const [x,y,z]=polar(p,i*2.39,R*1.53*sqrt(i/4));
    const a=h*(.47+.56*r()),w=R*(.39+.32*r()),dx=.21*h*cos(i*2.39),dz=.17*h*sin(i*2.39);
    b.stone([[x,y-.06,z,w*1.24,w,c],[x+dx*.36,y+a*.47,z+dz*.36,w*.91,w,shade(c,1.17)],
      [x+dx,y+a,z+dz,w*1.1,w*1.01,0xffb1d8],[x+dx,y+a,z+dz,w*.78,w*.73,0xe789cc],
      [x+dx*.8,y+a*.77,z+dz*.8,w*.47,w*.48,0x321c57]],9,.06,.09,false);
    b.ball([x+dx*.82,y+a*.76,z+dz*.82],[w*.69,.02,w*.69],0x2c173e,0,7,3);
    for(let j=0;j<5;j++){
      const u=.2+j*.145;
      b.ball([x+dx*u+w*cos(j*4),y+a*u,z+dz*u+w*sin(j*4)],w*.129,shade(c,.47),0,4,2);
    }
  }
}
export function plate(b,r,p,h,tone=0xe94b3e){
  for(let i=0;i<3;i++){
    const s=i===0?1:.48+.35*r(),q=polar(p,i*2.42,s*h*i*.46,i*h*.213),H=h*(.32+.59*r());
    b.rod(p,add(q,[0,H*.84,0]),h*.148,shade(tone,.48),h*.087,7);
    const [x,y,z]=q,R=s*h*.99;
    b.stone([[x,y+H*.78,z,R*.17,R*.19,shade(tone,.54)],[x,y+H,z,R*.95,R*.78,shade(tone,.79)],
      [x,y+H+.067,z,R,R*.82,0xffce88],[x,y+H+.102,z,R*.89,R*.72,tone],[x,y+H+.13,z,R*.34,R*.28,shade(tone,1.18)]],19,.106,.11);
    for(let j=0;j<16;j++){
      const a=j*TAU/16;
      b.ball([x+R*.84*cos(a),y+H+.09,z+R*.69*sin(a)],[.075,.064,.085],shade(tone,1.2),.13,4,2);
    }
  }
}
export function stag(b,r,p,h,color){
  const stem=add(p,[.07*h,h*.3,0]);b.rod(p,stem,.12*h,shade(color,.75),.081*h,6);
  for(let j=0;j<6;j++){
    const q=polar(stem,j*2.39,h*(.2+.24*r()),h*(.12+.25*r()));
    b.rod(stem,q,h*.074,color,h*.044,5);
    for(let k=0;k<3;k++){
      const top=polar(q,j*2.36+k*2,h*.12,h*(.095+.23*r()));
      b.tube([q,mix(q,top,.77),top],[.052*h,.028*h,.019*h],[color,shade(color,1.29),0xffefbe],5,.2,[.14,.19,.23]);
    }
  }
}
export function brain(b,r,p,h){
  b.ball(p,[h,.76*h,.95*h],0x63632d,.11,18,9);
  for(let j=0;j<22;j++){
    const q=span(24,i=>{
      const a=i/23*PI*.79+.28,w=j*TAU/22+.068*sin(i*1.28+j*.64);
      return add(p,[sin(a)*cos(w)*h,cos(a)*h*.75,sin(a)*sin(w)*h*.96]);
    });
    b.tube(q,h*.054,j%2?0xf7b83e:0xdbef64,4,.14);
  }
}
export function anemone(b,r,p,h){
  b.ball(p,[h*.5,h*.29,h*.45],0xf4647e,.18);
  for(let i=0;i<40;i++){
    const a=i*2.394,u=sqrt(i/40),l=h*(.34+.45*r()),q=polar(p,a,.46*h*u);
    const tip=polar(q,a,.14*h,l);
    b.tube([q,polar(q,a,.094*h,l*.52),tip],[.058*h,.037*h,.013*h],[0x9850a9,0xff7593,0xffb477],5,.22,[0,.27,.48]);
    b.ball(tip,h*.036,0xffe7a2,.52,5,3,.48);
  }
}
export function clam(b,r,p,h){
  b.ball(add(p,[0,.23*h,0]),[.97*h,.54*h,.53*h],0x0757a8,.33,21,10);
  for(const side of [-1,1]){
    b.grid(40,8,(u,v)=>{
      const a=u*PI,wrinkle=.09*cos(a*12);
      const x=(u-.5)*(1.42+.86*v),z=side*(.24+v*.24)*sin(a);
      b.v(add(p,[x*h,(v*(.72+wrinkle)-.22)*sin(a)*h,z*h]),v>.91?0x59fbfa:v>.75?0x2685d8:shade(0xe3b7ab,.82+wrinkle*3),.18);
    });
    for(let j=1;j<13;j++)b.ball(add(p,[(j/13-.5)*h*1.95,.66*h*sin(PI*j/13),side*.42*h*sin(PI*j/13)]),h*.027,0xc0ffff,.96,5,3);
  }
}
export function kelp(b,r,p,h,c,arch=false){
  const sign=Math.sign(p[0]),g=1.5*r(),drift=(r()-.5)*1.9;
  const path=span(15,j=>{
    const u=j/14;
    const reach=arch?smoothstep(u,.58,1)*abs(p[0])*.97:0;
    return add(p,[drift*u+sin(u*6+g)*.26-sign*reach,h*(u-(arch?.17:0)*smoothstep(u,.74,1)),u*.89*cos(u*5+g)]);
  });
  b.tube(path,span(15,j=>.073-j*.0039),shade(c,.79),5,.1,span(15,j=>j*.07));
  for(let i=2;i<14;i++){
    const q=path[i],side=i%2?1:-1,w=.23+.26*r(),l=1.18+1.02*r();
    const a=i*1.48+g;
    if(b.castLeaf)b.castLeaf(q,add(q,[1.05*side,l,sin(a)*.61]),w);
    b.grid(2,7,(u,v)=>{
      const edge=(u-.5)*2*sin(PI*v)**.62,spin=v*1.8+a;
      b.v(add(q,[(.31*v+.74*v*v)*side+w*edge*cos(spin),l*v-.18*edge*edge+.12*edge*cos(v*13),w*edge*sin(spin)+sin(a)*v*.61]),
        u===.5?shade(c,1.39):shade(c,.85+.24*v),.12,i*.062+v*.44);
    });
    if(i%4===0)b.ball(q,[.113,.15,.103],0xbcb94d,.15,6,3,i*.07);
  }
}
export function star(b,r,p,h){
  const c=r()>.55?0xf67d27:0xf54f40;
  for(let i=0;i<5;i++){
    const q=polar(p,i*TAU/5,h,.035);
    b.tube([p,mix(p,q,.47),q],[h*.25,h*.18,.012],c,6,.09);
    for(let j=0;j<4;j++)b.ball(add(mix(p,q,.19+j*.19),[0,h*(.22-j*.041),0]),.032*h,0xffda84,.5,5,3);
  }
}
function shell(b,r,p,h){
  const tilt=r()*TAU;
  b.grid(19,6,(u,v)=>{
    const a=tilt+(u-.5)*2.04;
    b.v(polar(p,a,h*v,(.11+.22*sin(PI*v)+.05*cos(u*54))*h),shade(r()>.52?0xffd4a4:0xffedd2,.78+.19*cos(u*54)),.15);
  });
}
export function ledge(b,r,p,h,material=0x486a76){
  const [x,y,z]=p;
  for(let i=0;i<9;i++){
    const a=i*TAU/9,q=polar(p,a,h*(.86+.07*r()),-h*(.17+r()*.29));
    b.ball(q,[h*.25,h*.38,h*.41],shade(material,.69+r()*.42),.06,7,4);
  }
  b.stone([[x+Math.sign(x)*.98,y-h*2.4,z,h*1.26,h*1.32,shade(material,.47)],
    [x,y-h*.47,z,h*1.08,h*.88,shade(material,.78)],[x,y,z,h*.92,h*.85,material]],12,.12);
}
export function anchoredLife(b,r,stage,from,to){
  for(const [time,name,x,y,size] of banks[stage]){
    if(time<from||time>=to||name==='ray')continue;
    const p=[x,y,depth(time)],s=Math.sign(x),coral=stage===2||stage===3;
    if(stage!==4){
      const foot=add(p,[s*.57,-.07,0]),stone=stage===0?0xb0a683:coral?0x645783:stage===1?0x6a8947:0x3d525a;
      ledge(b,r,foot,name==='hermit'?.97:1.47,stone);
      if(y>-.99){
        // Seat the high perches in the sand, including the tallest dragon roost.
        b.stone([[x+s*2.31,-5.38,p[2],2.23,2.39,shade(stone,.43)],
                 [x+s*1.52,y-3.4,p[2],1.83,1.88,shade(stone,.58)],
                 [x+s*1.19,y-2.25,p[2],1.24,1.47,shade(stone,.74)]],12,.13);
      }
    }
    if(name==='parrot'){
      // The same pecking target is present in high and low geometry.
      const perch=add(p,[s*.743*size,.287*size,0]),sr=randomSource(9307+(time*100|0));
      b.rod(add(perch,[.21*s,-.49,0]),perch,.13,0xe96552,.082,7);
      b.ball(perch,.114,0xfed078,.26,9,5);
      for(let i=0;i<9;i++){
        const base=polar(p,i*2.4,.17+sr()*.59,-.12);base[0]+=1.16*s;
        const v=polar(base,i*1.76,.141,.32+sr()*.59);
        b.rod(base,v,.08,0xe27554,.033,6);b.ball(v,.054,0xffc980,.23,7,4);
      }
    }
    if(name==='octopus'){
      const side=add(p,[s*1.42,.07,0]);
      b.ball(side,[.73,.81,1.19],0x534a68,.11,10,6);
    }
    if(name==='clown')anemone(b,r,add(p,[.37*s,-.11,.12]),size*1.38);
    if(name==='eel'&&stage!==4){
      for(let i=0;i<7;i++){
        const a=i*TAU/7;
        b.ball(add(p,[s*.33,.66*cos(a),.62*sin(a)]),[.43,.4,.45],i%2?0x687584:0x765c6a,.07);
      }
      b.ball(add(p,[s*.65,0,0]),[.2,.54,.54],0x071523);
    }
    if(name==='seahorse'||name==='dragon'){
      // A thin branch through the curled tail, anchored at the pivot.
      b.tube([add(p,[.61*s,-.36,.54]),add(p,[.016*s,-.012,.27]),add(p,[0,0,-.26]),add(p,[.38*s,.51,-.47])],[.052,.031,.021,.011],0xa5bf5e,7,.14);
      b.tube([add(p,[.83*s,-.72,.39]),add(p,[.21*s,.17,.15]),add(p,[-.08*s,-.13,0]),add(p,[.7*s,1.56,-.31])],[.081,.061,.035,.008],0xb4b03f,6,.15,[0,.06,.08,.23]);
    }
  }
}

export function bridge(b,r,z,H,volcanic=false){
  const c=volcanic?0x273342:0x60697e;
  for(const side of [-1,1]){
    const offset=side*1.61;
    strata(b,r,side*14,H-1,z+offset,5.67,26,5.3,c,0x9e8069,13);
    const path=span(11,i=>{
      const a=i/10*PI*.5;
      return [side*11.71*cos(a),-3+(H+3)*sin(a),z+offset*cos(a)+.5*sin(4*a)];
    });
    b.tube(path,span(11,i=>2.19+.68*cos(i*2.12)+.97*(1-i/10)),span(11,i=>shade(c,.81+.3*r())),12);
    for(let i=1;i<11;i++){
      const p=path[i];
      const R=1.2+1.09*r();
      strata(b,r,p[0],p[1]+2.14,p[2]+r()-.5,R,3.74,R*1.37,shade(c,.79+.45*r()),0xa88961,8);
      if(i%3===0)plate(b,r,add(p,[0,1.88,1.38]),1.47);
      if(i%3===2)stag(b,r,add(p,[0,1.57,1.39]),1.72,0xfa6637);
    }
  }
}
// A low, irregular apron joins each outcrop to the seabed. Features use
// their own seed so updating the rocks cannot move a shell or a fish.
function reefApron(b,p,side,scale,seed,sunlit){
  const r=randomSource(seed),palette=sunlit?[0x9eaf82,0x88956d,0x758b78,0xa9a077]:[0x8f747b,0x95726b,0x685465,0x936369];
  for(let i=0;i<20;i++){
    const reach=.62+r()*.76,sz=scale*(.086+.228*r()**2);
    const a=i*2.399,top=scale*(-.086-r()**2*.34);
    const q=add(p,[scale*reach*cos(a)*.95,top,scale*reach*sin(a)]);
    const c=shade(palette[i%4],.81+.21*r());
    b.ball(q,[sz*1.57,sz,sz*1.45],c,.036,6,4,0,.31*sin(45*a));
    if(i%3===0){
      const height=sz*(.68+.64*r());
      for(let j=0;j<5;j++){
        const p1=polar(q,2.39*j,sz*.89,.54*sz);
        const bud=add(p1,[cos(j*2.39)*sz*.39,height*(.56+.67*r()),sin(j*2.39)*sz*.39]);
        const d=sunlit?(i%2?0xd98b33:0x729833):(i%2?0xfa7139:0x93459c);
        b.rod(p1,bud,.097*sz,d,.085*sz,4,.09,0,.14);
        b.ball(bud,.087*sz,i%2?0xffd377:0xebead1,.19,4,2,.14);
      }
    }
  }
  if(sunlit){
    // Fine blades around one side, short ochre branching heads on the other.
    const a=add(p,[-.48*scale*side,-.46,+.31*scale]);
    for(let j=0;j<27;j++){
      const q=polar(a,2.39*j,.59*scale*r(),.17*r()-.19);
      const h=.64+r()**1.5*.89,dx=.38*cos(2.39*j)-.15*side,dz=.36*sin(2.39*j);
      b.grid(1,4,(u,v)=>{
        const t=v*v,k=.054*(u-.5)*2*(1.-v*v);
        b.v(add(q,[dx*t+k,.96*h*v,dz*t+sin(q[0]+v*2.32)*k]),shade(j%2?0x9fcb59:0x38a57c,.43+.68*v),.092,.52*t);
      });
    }
    if(r()>.38)stag(b,r,add(p,[side*scale*.72,-.18,-.34*scale]),scale*(.58+.37*r()),r()>.56?0xe98528:0xea7957);
    else sponge(b,r,add(p,[side*scale*.72,-.18,-.34*scale]),scale*.94,0xa567ba);
    if(side<0&&p[2]<-68)plate(b,r,add(p,[-1.65,-.26,1.25]),.76+1.01*r(),0xdb6552);
  }
}
function beach(b,r,t,side,z){
  const shells=t>3.7&&t<10,reef=t>=9&&t<17,grass=t>22;
  if(t<2.5||shells||grass){
    for(let j=0;j<(shells?8:2);j++){
      const x=side*(1.82+r()*5.17),d=z-r()*5.89,h=.051*r();
      const y=-4.46+.15*sin(x*.24+d*TAU/55)+.10*cos(d*TAU/22)+.45*(x/16)**2;
      const p=[x,y+h+.028,d];
      // Shallow beds of silt keep the shells embedded in the same dune
      // as the moving sand. No matching cylindrical plinth under each one.
      const radius=.52+.22*sin(x*2.84+d);
      b.ball(add(p,[0,-.16,0]),[radius,.17,radius*.86],0xd9cfaa,.21,11,5);
      if(r()<.28)star(b,r,p,.24+r()*.32);else shell(b,r,p,.26+r()*.22);
    }
  }
  if(reef||grass){
    const x=side*(8.52+1.93*sin(t*.53+side)+r()*1.67);
    const p=[x,-3.57+r()*1.1,z];
    if(reef){
      p[0]+=side*1.16*sin(.93*t+side);
      p[1]+=.41+.66*sin(t*1.87+side*2.6);
    }
    const scale=1.48+r();
    ledge(b,r,p,scale,0x849581);
    if(reef){
      reefApron(b,p,side,scale,1357+side*953+(t*1457|0),true);
      if(r()<.42)anemone(b,r,p,.87+.54*r());else stag(b,r,p,1.14+.51*r(),0xeb6849);
      if(t>11&&side>0)plate(b,r,add(p,[1,0,1.65]),1.21,0xcc5941);
    }
    if(grass)for(let j=0;j<4;j++)kelp(b,r,add(p,[side*(j*.89+.32),-.71,r()*2.8]),1.35+(t-22)*.51*r(),0x6f9d43);
  }
  if(t>=19&&t<20&&side<0){
    const sand=randomSource(19171);
    for(let j=0;j<172;j++){
      const a=sand()*TAU,span=.16+Math.sqrt(sand());
      b.point([-3.51+span*cos(a)*1.01,-4.24+sand()*.2,depth(20)+span*sin(a)*1.85],j%4?0xffefce:0xcfb586,.054+.31*sand(),3);
    }
  }
  if(t<10&&side<0||t>17&&t<23&&side>0){
    strata(b,r,side*(15.8+r()*7.8),-1.4+3.56*r(),z,4.24+r()*2,8.27,4.11,0x4f7777,0x79aba2,10);
  }
}
function forest(b,r,t,side,z){
  const tunnel=t>=17.5&&t<27.8,clearing=t>=28&&t<36;
  const boundary=side*(8.54+2.29*sin(t*.67+side*.9)+r()*1.8);
  const p=[boundary,-3.41,z];
  if(clearing){
    if(side>0&&t>31.5&&t<33.8){ledge(b,r,p,2.34);sponge(b,r,p,1.71);}
    return;
  }
  const thicket=smoothstep(t,1.5,11)*(1-smoothstep(t,36,43));
  const N=2+Math.floor(thicket*4);
  for(let j=0;j<N;j++){
    const a=add(p,[(.55+j*1.34)*side,-1.27,r()*4.8]);
    const under=tunnel&&j<2;
    kelp(b,r,a,under?16.63+r()*1.95:2.2+r()*3.4+thicket*(3.27+5.98*r()),[0x386f38,0x6d9932,0x89ad46,0x2c8753,0x7e914b,0x466f35][j],under);
    if(j%3===0)for(let k=0;k<4;k++)shell(b,r,add(a,[r()*.76,.63,r()*.48]),.42);
  }
  if(t%4.1<1.17)kelp(b,r,add(p,[0,-.9,0]),2.79,0xb38245);
  if(t>35){
    ledge(b,r,p,1.67,0x5e888d);
    if(side>0)plate(b,r,p,(t-34)*.2);else stag(b,r,p,1.5,0xeb8e3f);
  }
  for(let j=0;j<6;j++){
    const q=[side*(5+r()*7.5),r()*8-3.6,z+r()*6];
    b.sheet(q,add(q,[.036,.08,0]),add(q,[.18,.17,-.085]),add(q,[.15,.13,-.05]),j%2?0x96ac5b:0xc69e55,.21,1);
    b.point([q[0]*.51,q[1]+.33,q[2]],j%2?0xa7c259:0xf0bd52,.08+.047*(j%3),11);
  }
}
function shelfBed(b,r,p,side,h){
  const [x,y,z]=p;
  b.stone([[x+side*2.4,y-h*2,z,h*1.36,h*1.84,0x304762],
    [x+side*.46,y-.46*h,z,h*1.18,h*1.42,0x536779],[x,y-.12,z,h*.84,h*.93,0x907775]],12,.29);
  for(let j=0;j<6;j++){
    const u=polar(p,TAU*j/6,h*.84,-h*.47*r()-.21);
    b.ball(u,[h*(.23+.32*r()),.39*h,.54*h],j%2?0x6e6966:0x926f7e,.12,7,4);
  }
}
function garden(b,r,t,side,z){
  const valley=t<9.8,fields=t>=9.8&&t<18.2,arch=t>=18.2&&t<26,cliff=t>36;
  const far=cliff&&side>0||t>28&&t<34&&side<0;
  const x=side*(10.37+1.87*sin(t*.69+side*.72)+1.16*r()+(far?5.22:0));
  const H=valley?2.19+2.71*r():fields?.4+3.94*r():arch?.78+3.17*r():cliff?4.66*r():1.6*r();
  const p=[x,H-2.82,z];
  strata(b,r,x+side*4.34,H-.59,z,4.31,11.88,4.18,0x3f5871,0x876962);
  shelfBed(b,r,p,side,1.54+r()*.55);
  const n=Math.floor(t)+Number(side>0)*3;
  if(t>41)strata(b,r,x,-4.5,z,3.67,39,4.19,0x233753,0x546287);
  if(fields){plate(b,r,p,1.65+r()*.91,n%2?0xfe5738:0xd86d8a);}
  else if(n%7===1)brain(b,r,p,1.34);
  else if(n%7===2)clam(b,r,p,1.57);
  else if(n%7===3)fan(b,r,p,2.9+r()*1.4,-side*.23,n%2?0xfa5963:0xfa9919,0);
  else if(n%7===4)sponge(b,r,p,1.87);
  else if(n%7===5)anemone(b,r,p,1.39);
  else if(n%7===0)plate(b,r,p,1.52);
  else stag(b,r,p,2.6,n%2?0xf0782c:0xde5fa9);
  const q=add(p,[side*1.37,1.15,-1.56]);
  const x1=side*(6.93+1.12*r()+.87*sin(t*1.09)),y1=-3.72+1.53*r();
  const low=[x1,y1,z-1.86];
  shelfBed(b,r,low,side,1.31);
  reefApron(b,low,side,1.37,13571+side*953+(t*1457|0),false);
  [stag,sponge,plate,anemone][n%4](b,r,low,1.25+r()*1.72,[0xff773c,0x994dd3,0xe45148,0xe05396][n%4]);
  if(t<10||t>16&&t<29){
    const ledgeP=[x1+side*.59,y1+1.43+r()*1.35,z+1.81];
    shelfBed(b,r,ledgeP,side,1.41);
    if(n%3===0)plate(b,r,ledgeP,1.56,0xec6741);
    else if(n%3===1)fan(b,r,ledgeP,2.42+r(),-.15*side,0xff6149,0);
    else stag(b,r,ledgeP,1.83,0xfca431);
  }
  if(n%3===1)brain(b,r,low,.94);
  if(n%4===3)clam(b,r,add(low,[0,.21,.72]),1.08);
  if(r()<.53)stag(b,r,q,1.53,0xf5ae2a);else sponge(b,r,q,1.66,n%2?0x5e34bb:0xe05a48);
}
export function sunfall(b,r,from,to){
  const isIn=t=>t>=from&&t<to;
  if(isIn(27.8))bridge(b,r,depth(27.8),12.67);
  for(let i=Math.floor(from/1.44);i*1.44<to;i++){
    const t=i*1.44;if(!isIn(t))continue;
    const z=depth(t),gulf=t>35.5||t>17&&t<21.5;
    const lip= -4.67+3.68*cos(t*.51+1.4)-1.47*sin(t*1.14)-(gulf?7.56:0);
    const top=-4.28+sin(t*.81)*.34+.38*r()-smoothstep(t,33,39)*12;
    const x=lip-7.65;
    strata(b,r,x,top,z,11.4,32,8.25,0x3d566d,0xe2a065,17);
    strata(b,r,x+3.94,top-3.35,z+1.86,6.63,22,6.91,0x39566b,0x9c715b,12);
    for(let k=0;k<7;k++){
      const q=[lip+2.82*r(),top-1.19-r()*8.72,z+4.34*r()-2];
      strata(b,r,...q,1.87+1.26*r(),6.75,2.06,0x295071,0x885a49,8);
    }
    if(i%2===0){
      const rx=16+11*r(),y=gulf?-21: -11-4.68*r();
      strata(b,r,rx,y,z-4,6.92,32,9.27,0x133554,0x346b87,9);
      if(t<17)strata(b,r,rx+9,y+2.13,z-6,13.46,28,9.16,0x142e55,0x2c5779,9);
    }
    // A second, much lower shelf is visible beyond the edge of the drop.
    // Close rocks have layers, chipped edges and scattered plate colonies.
    const fine=randomSource(i*4037+6831);
    if(i%2===0){
      const wall=23.72+7.8*sin(i*.83);
      const west=lip-1.2+3.15*sin(i*1.41);
      for(let n=0;n<4;n++){
        const side=n>1?1:-1,x1=side===1?wall+3.46*n:west+2.16*n;
        strata(b,fine,x1,-24.9+6.8*cos(.47*i)+n*2.9,z-6.1*n,6.71+fine()*4.11,29,6.89,0x15345b,0x387393,10);
      }
    }
    if(!gulf){
      const p=[Math.min(-6.34,lip-1.59),top+.01,z];
      for(let n=0;n<6;n++){
        const u=n/6,a=[lip+.36+sin(16*i+5*n),top-.79-fine()*2.68,z+(u-.5)*9.12];
        strata(b,fine,...a,.61+fine()*.83,8.11,1.23,0x3c5366,0x95634c,8);
        if(n===2&&i%2===0)plate(b,fine,a,.76,.5>fine()?0xa24631:0x9e5949);
      }
      for(let n=0;n<6;n++){
        const q=add(p,[.14+fine()*2.43,.028+fine()*.096,fine()*5-2.5]);
        if(n===0)stag(b,fine,q,.43+fine()*.85,i%2?0xffb723:0xf7674a);
        if(n===2)sponge(b,fine,q,.63+fine()*.41,0x7a2e93);
        if(n===4)shell(b,fine,q,.37);
        for(let k=0;k<6;k++)b.ball(polar(q,k*2.39,.45*fine(),-.03),[.16,.086,.18],k%3?0x893f31:0xf76e38,.13,5,3);
      }
      ledge(b,r,add(p,[-.73,.14,0]),2.69,0xdba270);
      // A weathered wave-cut margin, with low colonies in the light pools.
      const rubble=randomSource(1357+i*659);
      for(let n=0;n<39;n++){
        const R=.11+rubble()**2*.65;
        const a=add(p,[rubble()*4.33-1.33,-R*.28+.037+rubble()*.103,8.37*rubble()-4.12]);
        const ochre=[0x8e4c27,0xa18559,0xaa6248,0x9a5142,0x555049][n%5];
        b.ball(a,[R*1.37,R*.54,R*.92],ochre,.02,8,4,.0,rubble()*.4-.19);
        if(n%3!==0)continue;
        for(let k=0;k<5;k++){
          const b0=polar(a,2.39*k,.58*R,.34*R);
          const b1=polar(b0,2.39*k,R*.36,R*(.24+.71*rubble()));
          b.rod(b0,b1,R*.119,k%3?0xe77827:0xa12d19,R*.043,5,.13,0,.14);
          b.ball(b1,R*.066,0xffba55,.27,5,3,.14);
        }
      }
      const grove=t>7.39&&t<16.7;
      if(grove||i===1||i===4||i===16||i===21||i===24){
        const H=grove?5.25+r()*2.42:4.43+r()*1.79;
        fan(b,r,add(p,[-1.46,0,-.76]),H,.22+.15*sin(i*6.7),grove&&i%2?0xfc4b16:0xd92f23);
        if(grove)fan(b,r,add(p,[-4,.19,2.9]),3.7+r(),.44,0xfe5e24,0);
      }
      if(i%3!==1)plate(b,r,add(p,[.43,.069,-1.66]),1.16+r()*.62);
      if(i%3!==0)sponge(b,r,add(p,[.56,.16,1.48]),1.38*r()+.67,0x87529b);
      if(i%4===0)stag(b,r,add(p,[.67,0,-.18]),1.49,0xf9764c);
      for(let j=0;j<19;j++){
        const q=add(p,[r()*4.28-.77,.11+.24*r(),r()*5.26-2.63]);
        b.ball(q,[.14,.075,.18],j%2?0xcaa575:0x9e7459,.11,5,3);
      }
    }
  }
  if(isIn(19.1))strata(b,r,-17,-6.8,depth(19.1),7,11,9,0x1d435e,0x987969);
  for(let i=0;i<38;i++){
    const t=34.9+i*.22;
    if(isIn(t))b.point([3.76+4*sin(i*.25),.33-i*.5,depth(t)],0x47b6ff,.129+.07*r(),1);
  }
}
export function coast(b,r,stage,from,to){
  anchoredLife(b,r,stage,from,to);
  if(stage===3){sunfall(b,r,from,to);return;}
  for(let i=Math.floor(from);i<to;i++){
    if(i<from)continue;
    for(const s of [-1,1]){
      const t=i+.77*r(),z=depth(t);
      if(stage===2&&(t>43.5||t>38&&s>0))continue;
      [beach,forest,garden][stage](b,r,t,s,z);
    }
  }
  if(stage===2&&from<=21.52&&to>21.52)bridge(b,r,depth(21.52),12.51);
}
