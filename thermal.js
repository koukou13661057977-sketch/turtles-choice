import * as T from './vendor/three.module.js';
import {TAU,add,meshKit,mix,randomSource,shade} from './marine.js?v=4.0.0-release';
import {span,polar,strata,depth,anchoredLife} from './relief.js?v=4.0.0-release';
import {anchor,berth,ROUTE_SPEED} from './course.js?v=4.0.0-release';
const {sin,cos,PI,abs,sqrt,exp}=Math;
const {clamp,smoothstep}=T.MathUtils;
export function quill(b,r,p,H,c,large){
  const a=sin(p[2]*67.5)*.64-.34*Math.sign(p[0]),d=r()-.38;
  const N=large?19:10;
  const path=span(N,i=>{
    const u=i/(N-1);
    return add(p,[a*H*u*u*.53,H*(u-.071*u**3),H*d*u*u*.52]);
  });
  b.tube(path,path.map((_,i)=>H*(.031-.022*i/N)),path.map((_,i)=>i<N*.39?0x4b298c:c),large?7:4,.73,path.map((_,i)=>i/N));
  for(let i=3;i<N;i++){
    const u=i/N;
    const w=H*(.139*sin(PI*(u-.11))+.032),g=sin(p[2])*.71;
    for(const s of [-1,1]){
      const q=path[i];
      const mid=add(q,[w*.54*s,w*.24,w*.37*s*g]);
      const tip=add(q,[w*s,w*.68,w*.91*s*g]);
      b.tube([q,mid,tip],[H*.018,H*.013,H*.0054],[0x7546cc,c,0x81fbff],4,.84,[u,u+.08,u+.14]);
      b.point(tip,i%2?0x66ffff:0x47c9ff,large?.54:.27,1);
      if(i%3===2)b.point(tip,0x239dff,large?1.63:.82,4);
      if(large){
        b.ball(tip,.044,0xa9ffff,1,5,3,u+.14);
        for(let j=0;j<3;j++){
          const a=j*TAU/3,edge=add(tip,[.077*sin(a),.112,.077*cos(a)]);
          b.rod(tip,edge,.02,0x6afcff,.003,3,1,u+.14,u+.15);
        }
      }
    }
  }
}
function offshore(b,r,p,w,s){
  const [x,y,z]=p;
  b.stone([[x+s*21,y-13,z,15.54,7.75,0x031630],
    [x+s*12,y-8.1,z,10.4,8.81,0x14284d],
    [x+s*5,y-3.2,z,6.93,7.63,0x183568],[x+s*3,y-.83,z,w*1.19,5.66,0x232451],
    [x+s*3,y,z,w,4.57,0x364481]],16,.28);
  for(let i=0;i<13;i++){
    const q=polar(p,TAU*i/13,1.25+r()*2.2,r()*.36-.44);
    q[0]+=s*2.54;
    b.ball(q,[1.62,.56,.82],i%2?0x38396a:0x1a3051,.06,8,4);
    for(let j=0;j<8;j++){
      const tip=polar(q,TAU*j/8,.51,.36+r()*.21);
      b.rod(q,tip,.047,0x2854b0,.014,4,.39,0,.085);
      b.ball(tip,.047,0x4cbcff,.94,5,3,.12);
    }
  }
}
// A single ribbon of volcanic silt folds into the open water. All samples
// use global Z, including the boundaries shared by two adjacent mesh batches.
// The seam in the middle stays open into a trench before and after the bloom.
function gardenSlope(b,i){
  if(i<17||i>=33)return;
  const r=randomSource(19113+i*1543);
  const floor=(u,z,s)=>{
    const f=(3-z)/ROUTE_SPEED;
    const peak=smoothstep(f,17,21)*(1-smoothstep(f,29.4,33));
    const root=3+4*sin(.49*f+s)*.54+3.2*s+2.9*sin(1.37*f+s);
    const x=s*(2.99+(1-peak)*(17+root)+13.8*u)+.95*cos(1.73*f);
    const ridge=.6*sin(.95*x+.75*f)+.45*cos(1.42*f-x*.4)+.23*cos(2.16*x+1.36*f);
    const y=-9.6+4.84*smoothstep(u,-.22,.62)+1.17*sin(.57*f+s*1.7)
      +ridge-.63*cos(x*.45-.76*f)-(1-peak)*8.13-2.71*(1-smoothstep(u,0,.098));
    return [x,y,z];
  };
  for(const s of [-1,1]){
    const h=(u,v)=>floor(u,depth(i+v),s);
    b.grid(39,16,(u,v,j,k)=>{
      const p=h(u,v);
      const f=.68+.18*sin(p[2]*2.18+p[0]*3.12)+.11*cos(p[0]*7.32-p[2]*2.94);
      b.v(p,shade(j<6?0x18366a:0x3159aa,f),.08);
    });
    // Tapered luminescent fans grow from the same surface as their roots.
    // Crossed vanes are lighter at a distance than a forest of cylinders.
    for(let j=0;j<51;j++){
      const u=.11+r()*.88,v=r(),p=h(u,v);
      const H=.32+r()**3*1.43+(.57+.47*sin(.82*i+p[0]))*.46;
      const lean=-s*(.087+r()*.24),turn=r()*1.53-.76,petals=8;
      const stem=a=>add(p,[a*a*H*lean,H*(a-.06),turn*.36*H*a]);
      const c=j%3?0x2fb9ff:0x9874ff;
      b.rod(stem(0),stem(.41),H*.024,0x593fbd,H*.017,4,.63,0,.26);
      b.rod(stem(.41),stem(1),H*.017,c,H*.007,4,.88,.26,.65);
      for(let k=1;k<petals;k++){
        const a=k/petals,w=(.052+.12*sin(PI*a))*H;
        const b0=stem(a-.14),p0=stem(a),p1=stem(a+.09);
        for(const side of [-1,1]){
          const tip=add(p1,[w*side,.09*H,w*side*turn]);
          const mid=add(p0,[w*side*.91,.062*H,w*side*turn]);
          b.sheet(b0,p0,tip,mid,k<3?0x3941db:c,.79,a*.65);
          if(k===5||k===7)b.point(tip,k===5?0x7d89ff:0x69ebff,.128+.094*r(),1);
        }
      }
      b.point(stem(.93),0x4cbaff,.63+.77*r(),4);
    }
    // A second, lower line of pens runs across only part of the gap.
    // Vary the setback with depth to keep open water and silhouettes.
    if(i>=18&&i<31){
      const r2=randomSource(i*6889+s*409);
      for(let j=0;j<48;j++){
        const f=i+r2(),v=depth(f);
        const band=.47+.44*cos(f*.91+s*1.9);
        const p=h(.082+.22*r2(),f-i);
        const drop=.47+3.16*r2();
        const width=(.36+.54*band)*r2();
        p[0]-=s*(.37+width*1.47);p[1]-=drop;p[2]=v;
        // Thin curtains of feeding threads trail from the inner wall.
        const len=.54+.71*r2(),tip=add(p,[-s*len*.46,len*(.67+.48*r2()),len*(r2()-.5)]);
        const mid=add(p,[-s*len*.34,len*.45,0]);
        const c=j%4?0x7268f2:0x70bde7;
        const hold=h(.09,f-i);hold[1]-=.11;
        b.tube([hold,p,mid,tip],[.029,.041,.024,.008],[0x28294c,0x3b3187,c,0x96e6ff],3,.67,[0,.12,.34,.54]);
        b.point(tip,c,.15+.36*r2(),1);
        if(j%4===1)b.point(tip,0x6b31db,.65+.48*r2(),4);
      }
    }
    for(let j=0;j<136;j++){
      const q=h(.16+r()*.76,r());
      q[1]+=.087+r()*.17;
      b.point(q,j%4?0x247aff:0xa060ff,.068+r()*.15,1);
    }
  }
}
export function blueBell(b,r,[x,y,d],detail=2){
  const large=detail===2,medium=detail===1;
  const segments=large?36:medium?24:12,steps=large?8:medium?5:3;
  // The scalloped mantle shares its edge with the roots of the trailing arms.
  const cap=(a,u)=>{
    const radius=(.006+.347*Math.sin(u*PI*.53))*(1+.033*Math.cos(12*a));
    return [x+radius*cos(a),y+.315*cos(u*PI*.5)+u**4*(.024*cos(12*a)-.041),d+radius*sin(a)];
  };
  b.grid(segments,large?8:medium?5:3,(u,v,j)=>{
    const a=u*TAU,band=j%Math.max(2,segments/12)===0;
    b.v(cap(a,v),v===1?0x97fffa:band?0x81e7f8:v>.46?0x4959e7:0x46adfb,band?.96:.69);
  });
  b.ball([x,y+.038,d],[.209,.101,.207],0x874cff,.7,large?13:8,large?7:4);
  for(let k=0;k<12;k+=large?1:medium?2:3){
    const a=k*TAU/12,start=cap(a,1);
    const length=.26+(k%2?.14:.42)+.127*sin(k*7.51);
    const path=span(steps+1,j=>{
      const u=j/steps;
      return add(start,[u*(-.14*cos(a)+.065*sin(6*u+k)),-u*length,u*(-.13*sin(a)+.062*cos(6*u+k))]);
    });
    b.tube(path,path.map((_,i)=>.014-i*.0112/steps),path.map((_,i)=>i>.75*steps?0x93f6ff:i<.375*steps?0x798aff:0x6956ed),large?4:3,.81,path.map((_,i)=>i*.44/steps));
    if(large)b.ball(path[steps],.013,0xbffff3,.97,6,3,.44);
  }
  b.point([x,y+.136,d],0x276afa,2.34,4);
}
export function blueGarden(b,r,from,to){
  for(let i=from;i<to;i++){
    gardenSlope(b,i);
    const z=depth(i+.42);
    if(i>=2&&i<9||i>=15&&i<33){
      const s=i%2?1:-1;
      const x=s*(7.34+2.52*sin(i*.53)**2+4.8*smoothstep(i,17,22)),y=-3.86+1.18*cos(i*.48);
      if(i<7||i>16&&i<33||i===15){
        offshore(b,r,[x,y,z],4.42,s);
        const count=i>19&&i<27?6:5;
        for(let j=0;j<count;j++){
          const q=[x+s*(4*r()-.45),y-.09,z+6.27*(r()-.5)];
          const H=j===0?3.79+r()*2.89:.72+r()*2.56;
          quill(b,r,q,H,[0x714dff,0x02dbe8,0x3f7dff,0x4effd7][j%4],j<2);
        }
      }
      if(i%3===1||i===20||i===23){
        const x=-s*(12.1+r()*3.81);
        const h=-1.78+7.2*r();
        strata(b,r,x,h,z+3.81,3.41+r()*1.7,23,4.63,0x101d3c,0x235486,13);
        for(let j=0;j<5;j++)quill(b,r,[x-s*r()*1.79,h-.25,z+2+r()*3.4],1.43+r()*2.93,0x74b8ff,j===1);
      }
    }
    const density=i<10||i>23&&i<31?152:64;
    for(let j=0;j<density;j++){
      const a=j*TAU/density,g=r();
      const phi=i*.64+g*.85;
      const y=3.89*cos(phi)+sin(a)*r()*2.11+(j%3?2.39:-4.38);
      const x=(j%3?1:-1)*(10.19+4.1*cos(phi)+2.3*cos(a)*r());
      b.point([x,y,z-6.46*g],j%4?0x499cff:0xab75ff,.056+r()*.247,4);
    }
    if(i>10&&i<16||i>27&&i<35){
      for(let j=0;j<12;j++){
        const sign=j%2?1:-1;
        const [x,y,d]=[sign*(10+14*r()),-11+r()*23,z-6*r()];
        // Fine arms are subpixel on the far bank. Keep all bells and the same light anchors.
        blueBell(b,r,[x,y,d],b.coarse?0:Math.hypot(x,y)>15?1:2);
      }
    }
  }
}

// The volcanoes are anchored to the reef. Only their eruption times vary
// by run. The seed is shared with the score and survives pauses and seeks.
export const CALDERAS=[
  [3.86,-20.3,-1.81,12.36,8.3],[11.97,21.55,1.67,8.84,11.6],
  [18.61,-16.97,-2.42,10.37,7.65],[26.04,19.35,1.68,8.36,9.76],[34.37,-19.3,1.51,9.7,8.64]
];
export function scenicEruptions(seed=0){
  // Time offsets never change collision windows. The minimum interval
  // also leaves room for the last plume to dissipate before the next.
  if(!seed)return CALDERAS;
  const random=randomSource(Math.imul(seed^(seed>>>16),0x9e3779b1));
  return CALDERAS.map(([at,...placement])=>[at+(random()-.5)*1.6,...placement]);
}
export function tremor(stage,t,vent,events=CALDERAS){
  let amount=0;
  if(stage===6)for(const [at] of events){
    const d=t-at;amount=Math.max(amount,smoothstep(d,-.36,.21)*(1-smoothstep(d,.31,2.24))*.73);
  }
  if(vent)amount=Math.max(amount,smoothstep(vent.phase,-1,.19)*(1-smoothstep(vent.delta,.27,1.24)));
  return amount;
}
export function chimney(b,r,p,R,h){
  const [x,y,z]=p;
  const path=span(13,i=>{
    const u=i/12;
    const a=R*(1.3-u*.78+r()*.27);
    return [x+R*.13*sin(i*3.81),y-h*(1-u),z+R*.18*sin(i*2.11),a,a*(.89+.24*r()),
      i===12?0x9f7358:i%3?0x323840:0x544d45];
  });
  path.push([x,y-.12,z,R*.38,R*.38,0x211012]);
  b.stone(path,13,.25);
  for(let i=0;i<17;i++){
    const angle=i*2.39,h1=r()*h*.71;
    const p1=polar(p,angle,R*(.74+.48*h1/h),-h1);
    b.tube([p1,add(p1,[0,h*.16,0]),add(p1,[.09,h*.24,.13])],[R*.23,R*.16,R*.056],
      [0x343037,0x706453,i%2?0xc58a44:0x9d7054],6);
  }
  // Mineral terraces, streaks of sulfur and shattered flanges on the
  // windward lip. Smoke follows the opening, independent of the route jets.
  const salt=randomSource((1281+z*281.3+x*671)|0);
  const lean=sin(.32*z+x);
  for(let k=0;k<34;k++){
    const ang=k*2.39+.16*salt(),u=salt()*.79,slope=R*(.53+.87*u);
    const base=polar(p,ang,slope,-u*h);
    const end=polar(base,ang,R*(.22+.59*salt()),R*(.23+.71*salt()));
    const cap=polar(end,ang,R*.14,R*(.18+.21*salt()));
    const w=(.089+.21*salt())*R;
    b.tube([base,end,cap],[w,w*.83,.36*w],[0x343138,k%3?0x67564a:0x8b6540,k%3?0x484949:0xe39526],7,.07);
    if(k%4===3){
      const ledge=polar(base,ang,R*.46,R*.047);
      b.ball(ledge,[R*.44,R*.092,R*.39],k%2?0x996932:0x7d5642,.082,9,4,.0,.38*lean);
    }
  }
  for(let k=0;k<18;k++){
    const a=TAU*k/18,g=polar(p,a,R*.47,.069);
    const tip=polar(g,a,R*(.1+.22*salt()),R*(.12+.39*salt()));
    b.rod(g,tip,.11*R,0x725335,.07*R,6);
    b.ball(tip,[.094*R,.076*R,.13*R],0xb18143,.12,6,3);
  }
  for(let j=0;j<48;j++){
    const q=polar(p,TAU*r(),r()*R*.45);
    b.point(q,j%3?0x07101a:0x18212a,2.26+r()*3.43,2);
  }
}
export function worms(b,r,p,n){
  for(let i=0;i<n;i++){
    const a=i*2.399,q=polar(p,a,r()*1.63,-r()*.13),h=.62+r()*1.67;
    const tilt=[r()-.5,h,r()*.72-.36],tip=add(q,tilt);
    b.tube([q,add(q,[0,h*.33,0]),mix(q,tip,.71),tip],[.128,.116,.109,.11],[0x9e8066,0xd3c3af,0xffe2bb,0xbca98f],7,.19);
    for(let j=0;j<6;j++){
      const u=j*TAU/6,leaf=polar(tip,u,.17,.18+r()*.17);
      b.tube([add(tip,[0,-.06,0]),mix(tip,leaf,.57),leaf],[.043,.057,.017],
        [0xaa2925,0xf04c34,0xff763a],4,.42,[.06,.26,leaf[1]-tip[1]+.18]);
    }
  }
}
function caldera(b,r,at,x,y,lead,w){
  const z=depth(at+lead/ROUTE_SPEED*3.15);
  strata(b,r,x,y-5.4,z,w*1.44,23,w*1.37,0x1d2734,0x442f2a,13);
  b.stone([[x,y-11,z,w*1.7,w*1.5,0x252530],[x,y-7,z,w*1.19,w*1.21,0x2f3033],
    [x,y-2.52,z,w*.75,w*.67,0x422a2c],[x,y,z,w*.53,w*.51,0x713020],[x,y-.7,z,w*.39,w*.41,0xff6027]],21,.2);
  for(let i=0;i<31;i++){
    const a=TAU*i/31,u=.33+.67*r(),R=w*(.47+u*.6);
    const p=polar([x,y,z],a,R,-u*7.23);
    strata(b,r,...p,w*.133,6.91,w*.19,0x31282b,0x5d4132,7);
    if(i%3===1){
      const q=span(8,j=>polar([x,y,z],a+.036*sin(j*1.58),w*(.47+j*.073),-j*.89));
      b.tube(q,.127,0xfd4717,4,.84);b.point(q[1],0xff5b21,2.23,1);
    }
  }
}
export function fault(b,r,from,to){
  anchoredLife(b,r,6,from,to);
  for(const e of CALDERAS){
    const mark=e[0]+e[3]*3.15/ROUTE_SPEED;
    if(mark>=from&&mark<to)caldera(b,r,...e);
  }
  for(let i=from;i<to;i++){
    const z=depth(i);
    if(i<31||i>=34){
      const floor=(x,z)=>-6.2+.36*sin(z*.41+x*.48)+.28*cos(x*1.86+z*.74)+.09*abs(x);
      const seam=z=>2.74*sin(z*.217)+1.87*sin(z*.42)+.64*cos(z*1.29);
      b.grid(20,9,(u,v,j,k)=>{
        const x=(u-.5)*32,d=z-6.4*v;
        const h=floor(x,d)-.32*Math.exp(-.73*abs(x-seam(d)));
        b.v([x,h,d],shade(0x382e34,.81+.22*sin(d+x)+.13*cos(x*.45)));
      });
      const melt=span(17,j=>{
        const d=depth(i+j/16),x=seam(d);return [x,floor(x,d)-.04,d];
      });
      b.tube(melt,melt.map((_,j)=>.039+.11*r()),melt.map((_,j)=>j%2?0xff9f36:0xfc3106),4,.97);
      if(i%2===0){
        const start=melt[7],side=i%4?1:-1;
        const branch=span(14,j=>{
          const x=start[0]+j*.471*side,d=start[2]+j*.07+sin(j*.8)*.68;
          return [x,floor(x,d)+.059,d];
        });
        b.tube(branch,branch.map((_,j)=>.102-.006*j),0xff6919,4,1);
      }
      for(let j=0;j<13;j++){
        const p=melt[j],s=j%2?1:-1,q=add(p,[s*(.26+.26*r()),-.118,r()*.15]);
        if(j%2===0)b.point(p,0xff5020,.96+r()*1.19,1);
        b.ball(q,[.28+r()*.39,.15+r()*.41,.3+r()*.39],0x442c29,.13,7,3);
        if(j%5===0)b.point(p,0xff6c15,.26,5);
      }
    }
    const s=i%2?1:-1,x=s*(9.56+4.25*sin(i*.672)**2),y=-3.81+1.71*sin(i*.94);
    for(let j=0;j<9;j++){
      const q=polar([x,y,z],j*2.399,3.4*r(),r()*3-1.86);
      const w=.65+r()*1.34,high=r();
      strata(b,r,...q,w,6.34+high*4,w*.86,0x2a2c36,j%3?0x594943:0x93612e,6);
    }
    // Basalt breccia grades out into the irregular pillow lava at the
    // foot of each chimney. Do not cover the glowing navigation cues.
    const apron=randomSource(87079+i*4531);
    for(let j=0;j<42;j++){
      const q=polar([x,y,z],j*2.399,1.3+apron()*4.43,apron()*2.19-2.76);
      q[0]=s*Math.max(6.38,abs(q[0]));
      const w=.26+apron()**2*1.32;
      const rusty=j%4===1;
      b.ball(q,[1.43*w,.91*w,w],rusty?0x654433:0x373542,.026,7,4,0,.49*sin(j*.84));
      if(j%4===0){
        const tip=polar(q,j*2.399,w*.63,w*(.77+.68*apron()));
        b.rod(q,tip,w*.31,0x69544b,w*.16,7);
        b.ball(tip,[w*.16,w*.08,w*.17],0xca8937,.14,7,3);
      }
    }
    if([1,5,9,11,15,18,19,23,28,30,35,39].includes(i)){
      const p=[x+s*1.9,-.41+r()*4.6+([5,18,28,35].includes(i)?3.66:0),z];
      chimney(b,r,p,1.27+r()*.93,14.6);
      if(i%2)chimney(b,r,add(p,[s*3.7,-2,-4]),1.23,11);
    }
    if(i%3===2){
      const p=[s*(7+1.31*r()),-3.75+.64*sin(i*3),z+1.57];
      strata(b,r,...p,2.7,5.66,2.7,0x40343a,0x81533a,10);worms(b,r,p,18);
    }
    for(let j=0;j<34;j++){
      const p=[s*(5.72+r()*7.92),1.23+r()*7.69,z+r()*5.82];
      b.point(p,j%3?0x715447:0x30262b,.049+r()*.33,6);
    }
  }
}

const jetVertex=`
attribute vec3 pigment;attribute vec2 motion;
varying vec3 col;varying float alpha,type;
uniform float phase,warning,burst,top,radius,scenic;
void main(){
  vec3 a=position;type=motion.y;col=pigment;
  float seed=position.y;
  float u=fract(phase*(.49+.46*seed)+seed*11.54);
  float angle=position.z+sin(u*4.+phase)*.19;
  float r=position.x*radius;
  float size=motion.x;
  float ht=top+3.1;
  alpha=0.;
  float start=scenic>.5?phase+.47:phase;
  float raise=clamp(start*6.,0.,1.);
  float fall=1.-smoothstep(.41,1.41,phase);
  if(type<.5){
    float jet=clamp(start*(scenic>.5?4.8:8.8)-seed*.089,0.,1.);
    float rate=fract(seed*1.67+phase*.73);
    r*=.64+.16*sin(u*3.14159)+.16*rate;
    float h=ht*rate*jet;
    a=vec3(r*cos(angle),h,r*sin(angle));
    size*=.41+u*.92;
    alpha=(.77+.16*sin(seed*19.))*burst*(1.-.64*rate);
    col=mix(col,vec3(.51,.23,.13),rate);
  }else if(type<1.5){
    a=vec3(r*cos(angle),u*ht*(.42+.41*warning),r*sin(angle));
    alpha=warning*(.31+.47*sin(u*3.14159))*(1.-burst*.76);
  }else if(type<2.5){
    float up=fract(phase*.32+seed*77.24);
    float h=up*ht*raise;
    r*=.66+.36*up;
    a=vec3(r*cos(angle)+.71*sin(phase+up*3.),h,r*sin(angle));
    size*=.45+.81*up;alpha=raise*fall*(.36+.11*sin(phase*3.6))*smoothstep(.24,.72,up);
  }else{
    float age=fract(seed+phase*.71),h=age*ht*1.08*(1.1-age*.39);
    a=vec3(r*cos(angle)*age,h,r*sin(angle)*age);
    alpha=burst*(.35+.63*sin(age*3.14159));
  }
  vec4 mv=modelViewMatrix*vec4(a,1.);
  gl_Position=projectionMatrix*mv;
  alpha*=smoothstep(.21,1.26,-mv.z);
  gl_PointSize=clamp(618.*size/max(.9,-mv.z),1.,scenic>.5?116.:237.);
}`;
const jetFragment=`
varying vec3 col;varying float alpha,type;
void main(){
  vec2 d=gl_PointCoord*2.-1.;float r=length(d);
  if(r>1.)discard;
  float f=1.-smoothstep(.12,1.,r);
  if(type>.5&&type<1.5)f=.91*smoothstep(.47,.79,r)*(1.-smoothstep(.8,1.,r))+.39*exp(-16.*dot(d+.26,d+.26));
  else if(type<.5)f*=.71+.29*sin(9.*d.x+sin(7.*d.y));
  else if(type>1.5&&type<2.5)f*=.63+.19*sin(12.*d.x+sin(7.*d.y*2.));
  gl_FragColor=vec4(col,f*alpha);
}`;
function plume(parent,scenic){
  const b=meshKit(),r=randomSource(4123);
  const vars={};for(const key of ['phase','warning','burst','top','radius','scenic'])vars[key]={value:0};
  vars.scenic.value=Number(scenic);
  const tint=[0xff721c,0xf63d0d,0xffcc5d,0xffe2a5,0xff641d,0xb8230a];
  for(let i=0;i<560;i++){
    const q=[sqrt(r()),r(),TAU*r()];
    if(i%4===0)b.point(q,0xeeeacf,(scenic?.48:.09)*(.47+1.44*r()),1);
    else if(i%4===1)b.point(q,i%3?0x080e1d:0x413835,(scenic?6.19:2.35)*(.74+.48*r()),2);
    else if(i%4===2)b.point(q,tint[i%6],(scenic?.46:.18)*r(),3);
    else b.point(q,tint[Math.floor(r()*6)],(scenic?4.38:1.48)*(.46+.85*r()),0);
  }
  const mat=new T.ShaderMaterial({uniforms:vars,vertexShader:jetVertex,fragmentShader:jetFragment,transparent:true,depthWrite:false});
  const points=new T.Points(b.mesh(true),mat);points.frustumCulled=false;points.renderOrder=2;parent.add(points);
  return (d,lead,top,r,high)=>{
    const bloom=scenic?smoothstep(d,-.45,-.19)*(1-smoothstep(d,.38,.94)):
      smoothstep(d,0,.11)*(1-smoothstep(d,.77,1.33));
    const bubble=smoothstep(d,-lead,-1.22)*(1-smoothstep(d,.52,1.41));
    points.visible=d>=-lead&&d<1.53;
    points.geometry.setDrawRange(0,high?560:328);
    vars.phase.value=d;vars.warning.value=bubble;vars.burst.value=bloom;vars.top.value=top;vars.radius.value=r;
  };
}
// The route vents are entirely procedural. Radius and height are in play
// coordinates, not screen space, so either camera sees the same opening.
function mouth(){
  const root=new T.Group(),b=meshKit(),r=randomSource(943);
  const place=plume(root,false);
  const vars={beat:{value:-4},heat:{value:0},base:{value:0},gentle:{value:0}};
  const rim=(a,f)=>[cos(a)*f*(.963+.063*sin(5*a+.8)+.041*cos(11*a)),sin(a)*f*(.947+.037*cos(7*a+.27)+.085*sin(4*a))];
  const pool=(a,u)=>{
    const [x,z]=rim(a,u);
    return [x,-.178+.066*cos(a*7)*u-.101*(1-u*u)+.041*sin(5.5*u+a*3)*u,z];
  };
  b.grid(64,12,(u,v)=>b.v(pool(TAU*u,v),0xf6430a,1));
  b.grid(64,7,(u,v)=>{
    const a=u*TAU,h=v*v,[x,z]=rim(a,.89+1.5*h+.071*v*cos(a*8));
    b.v([x,-.19-3.93*h+.18*sin(a*17+v)*v,z],shade(v>.27?0x2d2b32:0x823d2c,.69+.41*r()));
  });
  for(let j=0;j<46;j++){
    const a=j*TAU/46,h=1.1*r(),[x,z]=rim(a,.87+r()*.32);
    const y=-.25+h*h*.49;
    b.stone([[x*1.87,-3.75,z*1.81,.471,.512,0x202732],[x*1.27,y-.91,z*1.22,.245,.31,0x343239],
      [x*1.08,y-.19,z*1.06,.157,.211,j%2?0x4b4547:0x8f705f],[x,y,z,.077,.137,0x855841]],7,.27);
    if(j%3===1){
      const line=span(13,k=>{
        const u=k/12,v=a+.023*sin(3*k)+u*.052,[x,z]=rim(v,1.103+u*1.26);
        return [x,-.072-3.46*u+.081*sin(6*u+v),z];
      });
      b.tube(line,line.map((p,k)=>.024+.02*r()+k*.002),0xfc6010,5,.74);
    }
    for(let k=0;k<5;k++){
      const [x0,z0]=rim(a+.04*k,1.16+.156*k),w=.023+r()*.096;
      b.ball([x0,y-.19-k*.39,z0],[w*1.63,w*.94,w],k%2?0x986144:0x594344,0,5,3);
    }
  }
  const mat=new T.ShaderMaterial({uniforms:vars,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 pigment;attribute vec2 motion;
      uniform float beat,heat;
      varying vec3 c,p,v;varying float k;
      void main(){
        c=pigment;p=position;k=motion.x;
        vec3 q=position;
        if(k>.92)q.y+=.043*heat*sin(p.x*11.+beat*4.+sin(p.z*8.+beat))+.12*heat;
        vec4 mv=modelViewMatrix*vec4(q,1.);v=mv.xyz;gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform float heat,beat,base;varying vec3 c,p,v;varying float k;
      float hash(vec2 q){vec3 t=fract(q.xyx*vec3(.107,.1103,.1321));t+=dot(t,t.zyx+16.119);return fract((t.x+t.y)*t.z);}
      float n(vec2 q){
        vec2 z=floor(q),f=fract(q);f=f*f*(3.-2.*f);
        return mix(mix(hash(z),hash(z+vec2(1,0)),f.x),mix(hash(z+vec2(0,1)),hash(z+1.),f.x),f.y);
      }
      float cells(vec2 q){
        vec2 z=floor(q);float a=8.,b=8.;
        for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
          vec2 cell=z+vec2(float(i),float(j));
          vec2 d=cell+.14+.72*vec2(hash(cell),hash(cell+.616))-q;
          float u=dot(d,d);b=min(b,max(a,u));a=min(a,u);
        }
        return sqrt(b)-sqrt(a);
      }
      void main(){
        vec3 norm=normalize(cross(dFdx(v),dFdy(v)));
        float sun=max(dot(norm,vec3(-.39,.82,.41)),0.);
        vec2 q=vec2(p.x+p.z*.71,p.y*.84+p.z*.31);
        float stratum=n(q*11.)+.26*n(q*27.)+.29*n(q*41.);
        float crust=n(q*5.+.63*n(q*19.));
        vec3 basalt=base<.5?vec3(.11,.18,.26):vec3(.035,.061,.097);
        vec3 col=vec3(0.);
        if(k>.92){
          vec2 l=p.xz*3.8;
          l+=.53*n(l*2.+beat*.93)+.22*n(l*7.-beat*1.8);
          l+=.3*sin(l.yx*1.6+beat*.67);
          float veins=cells(l*.78);
          float shell=smoothstep(.027,.049+.39*heat,veins);
          float light=clamp(.76*n(l*.8+beat*.78)+.44*n(l*2.19-beat*1.03),0.,1.);
          float simmer=(1.-shell)*(.23+.78*heat)+.32*light;
          vec3 glow=mix(vec3(.98,.071,.014),vec3(1.,.89,.22),simmer*simmer*.83);
          vec3 rock=vec3(.19,.09,.07)*(.32+stratum);
          col=mix(rock,glow,clamp(simmer+.11*heat,0.,1.));
          col+=vec3(.43,.09,.012)*heat*(1.-smoothstep(.25,1.,length(p.xz)));
        }else{
          float top=smoothstep(-2.32,.41,p.y);
          float seam=1.-smoothstep(.013,.085,abs(crust-.51));
          float fleck=smoothstep(.91,1.23,stratum);
          col=mix(basalt,c,.38)*(.49+.56*sun)*(.42+.54*stratum);
          col+=vec3(.16,.24,.29)*sun*fleck;
          col+=vec3(.81,.164,.018)*(seam*.84+fleck*.65+.11)*heat*top;
          col+=vec3(.56,.091,.016)*heat*top*(.42+.36*stratum);
          col=mix(col,vec3(.84,.13+.46*stratum*heat,.025),k*(.26+heat));
        }
        float d=length(v);
        col=mix(col,basalt,smoothstep(13.,40.,d)*.69);
        col=mix(col,vec3(.006,.015,.041),base*smoothstep(4.1,15.,-p.y));
        gl_FragColor=vec4(col,1.);
      }`
  });
  const body=new T.Mesh(b.mesh(),mat);root.add(body);
  // In the last habitat there is no seafloor. Both chimneys rise on
  // isolated, tapering volcanic plugs that continue down into darkness.
  const cliff=meshKit();
  strata(cliff,r,.03,-2.71,0,2.44,28,2.29,0x0b1120,0x21202e,21);
  for(let j=0;j<23;j++){
    const a=j*2.4,d=1.43+r()*.83;
    const x=cos(a)*d,z=sin(a)*d,h=-2.83-r()*6.47;
    const w=.36+.75*r();
    strata(cliff,r,x,h,z,w,29,w*.92,0x0e1c2c,j%4?0x3e3540:0x50312b,7);
    if(j%3===0){
      const vein=span(10,k=>[(d+.63*w+.12*k)*cos(a+.057*sin(k)),h-.88*k,(d+.78*w+.1*k)*sin(a+.041*cos(k))]);
      cliff.tube(vein,vein.map((_,k)=>.026-.0023*k),0xcd4309,4,.54);
    }
  }
  const pillar=new T.Mesh(cliff.mesh(),mat);root.add(pillar);
  const guide=new T.Mesh(new T.CylinderGeometry(1,1,1,52,12,true),new T.ShaderMaterial({
    uniforms:vars,side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 st;uniform float beat,gentle;
      void main(){
        st=uv;vec3 q=position;
        float a=uv.x*6.283185;
        float live=1.-.81*gentle;
        float swirl=sin(7.*a-7.*uv.y+beat*3.)+.81*sin(11.*a+uv.y*5.+1.8*beat);
        q.xz*=(.89+.081*uv.y)+.034*swirl*live;
        q.y-=uv.y*uv.y*.026*live*(1.+.54*sin(7.*a-beat*1.83)+.39*sin(13.*a+beat*3.));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
    fragmentShader:`
      varying vec2 st;uniform float beat,heat,gentle;
      void main(){
        float u=st.x*6.283185,v=st.y;
        float stream=cos(u*15.+sin(v*6.-2.*beat)+.46*cos(7.*u-3.*v+beat));
        float fine=pow(.5+.5*cos(32.*u+.38*sin(v*5.+beat*4.)),13.);
        float thread=pow(.5+.5*stream,7.);
        float rise=.5+.5*cos(13.*v-beat*7.+sin(u*4.));
        float knot=sin(9.*u-2.*beat+4.*v)*sin(19.*u+11.*v-6.*beat);
        float froth=.47+.28*sin(13.*u-4.*v+3.3*beat)+.18*knot;
        float cut=smoothstep(.49,.96,v-.18*knot-.11*froth);
        float crest=(1.-smoothstep(.014,.19,1.-v))*(.23+.77*smoothstep(-.48,.41,stream));
        float riseGate=1.-.87*cut;
        float heatColumn=(.127*(1.-v)+.24*thread*(.5+.69*rise)+.097*fine+.082*froth*rise)*riseGate;
        float fade=(.36+.64*heat)*(heatColumn+.43*crest+.081*smoothstep(.68,1.,v)*thread);
        vec3 c=mix(vec3(1.,.18,.014),vec3(1.,.89,.32),.41*thread+.36*rise+.28*crest);
        float edge=1.-smoothstep(.72+.105*froth+.045*knot,1.,v);
        gl_FragColor=vec4(c,fade*edge*(1.-.37*gentle));
      }`
  }));
  root.add(guide);
  function update(v,high,stage,soft){
    root.visible=!!v;if(!v)return;
    pillar.visible=stage===9;

    berth(root,stage,v.at*ROUTE_SPEED,v.x,-3.41);
    body.scale.set(v.r,1,1.36);
    pillar.scale.copy(body.scale);
    const glow=smoothstep(v.phase,-v.lead,-.22)*(1-smoothstep(v.delta,.35,1.33));
    const burst=v.phase>=0&&v.delta<1.22;
    vars.heat.value=glow;vars.beat.value=v.delta;vars.base.value=stage===9?1:0;vars.gentle.value=Number(!!soft);
    place(v.phase,Math.min(v.lead,1.8),v.top,v.r,high);
    guide.visible=!!v.warning||v.active||burst;
    const h=v.top+3.41;
    guide.scale.set(v.r,h,1.44);guide.position.y=h/2;
  }
  return {root,update};
}

// Scoria is thrown outward from a background eruption. The same seeded
// trajectories are evaluated from age so a pause, resume or seek is exact.
function scoria(parent){
  const pieces=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:0xffffff,roughness:.94,flatShading:true}),46);
  const r=randomSource(12571),pose=new T.Object3D(),tint=new T.Color();
  const rocks=Array.from({length:pieces.count},(_,i)=>{
    const angle=i*2.4,rad=.16+r()*.62;
    pieces.setColorAt(i,tint.setHex(i%7===0?0xce4b1a:i%3?0x251e24:0x603625));
    return {x:rad*cos(angle),z:rad*sin(angle),delay:r()*.44,speed:9.71+r()*10.87,
      size:.071+.51*r()**2,spin:angle,lean:1.36+.59*r()};
  });
  pieces.name='falling-basalt';pieces.frustumCulled=false;pieces.visible=false;parent.add(pieces);
  return (time,width,soft)=>{
    pieces.visible=!soft&&time>-.23&&time<2.22;
    if(!pieces.visible)return;
    for(let j=0;j<rocks.length;j++){
      const p=rocks[j],t=Math.max(0,time+.23-p.delay),s=p.size*smoothstep(t,0,.13)*(1-smoothstep(time,1.51,2.22));
      const reach=width*(.48+t*.89);
      pose.position.set(p.x*reach,t*(p.speed-10.51*t)-.13,p.z*reach);
      pose.rotation.set(p.spin+t*2.41,t*3.1,p.spin-t*1.66);
      pose.scale.set(s*p.lean,s*.76,s);
      pose.updateMatrix();pieces.setMatrixAt(j,pose.matrix);
    }
    pieces.instanceMatrix.needsUpdate=true;
  };
}
export function createThermal(scene,sharedLight){
  const root=new T.Group(),vent=mouth();
  const distant=new T.Group(),far=plume(distant,true),fragments=scoria(distant);
  distant.name='distant-eruption';
  let lastSeed=0,events=CALDERAS;
  root.add(vent.root,distant);scene.add(root);
  const glow=sharedLight??new T.PointLight(0xff5420,0,12,1.62);
  if(!sharedLight)scene.add(glow);
  function update(info,camera){
    root.visible=true;const {stage,time,flow={},high,soft}=info;
    const v=flow.vent;
    vent.update(v,high,stage,soft);distant.visible=false;
    if(stage===6){
      const seed=info.seed||0;
      if(lastSeed!==seed){events=scenicEruptions(seed);lastSeed=seed;}
      for(let i=0;i<events.length;i++){
        const [at,x,y,lead,w]=events[i],d=time-at;
        if(d< -2.51||d>2.33)continue;
        const z=3+(time-CALDERAS[i][0])*ROUTE_SPEED-lead*3.15;
        distant.visible=true;distant.position.set(x,y,z);
        anchor(stage,time,distant.position);
        far(d,1.92,23,w*.72,high);
        fragments(d,w,soft||!high);
        break;
      }
    }
    const impulse=tremor(stage,time,v,events);
    if(v)berth(glow,stage,v.at*ROUTE_SPEED,v.x,-2.7);
    glow.intensity=v?4*smoothstep(v.phase,-v.lead,-1.04)+24*impulse:0;
    if(!soft){
      const shake=.036*impulse;
      camera.position.x+=shake*sin(83*time);
      camera.position.y+=shake*cos(74*time);
      camera.rotateZ(.0032*sin(57*time)*impulse);
    }
    return impulse;
  }
  return {root,sunken:distant,update,hide(){root.visible=false;glow.intensity=0;}};
}
