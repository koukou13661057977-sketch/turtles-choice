import {makeRadiance,localGlow} from './radiance.js?v=4.0.0-release';
import * as T from './vendor/three.module.js';
import {meshKit,randomSource,shade,TAU,V,add} from './marine.js?v=4.0.0-release';

const {sin,cos,PI,abs,pow,sqrt}=Math;
const {clamp,smoothstep}=T.MathUtils;
const keys=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const ring=(p,r,a)=>[p[0]+r*cos(a),p[1],p[2]+r*sin(a)];
const eye=(b,p,r,iris=0xffcb6b,detail=true)=>{
  b.ball(p,[r*1.1,r,r*.52],iris,.19,detail?10:6,detail?5:3);
  const s=Math.sign(p[2])||1;
  b.ball(add(p,[r*.13,0,s*r*.28]),r*.69,0x091733,.08,detail?9:6,detail?5:3);
  if(detail)b.ball(add(p,[.3*r,.27*r,.86*r*s]),.23*r,0xf4ffff,1,6,3);
};
// Body length, shoulder depth, half width, flank, belly, fin, stroke rate.
// All active swimmers point along their local +X axis.
const fishes={
  clown:[1,.225,.137,0xfc721a,0xffbf55,0xff8434,8.2],
  tang:[1.18,.32,.115,0x1d77ee,0x5dd6ff,0xffd747,6.5],
  butterfly:[.97,.355,.092,0xffcb28,0xfff3b9,0xffae15,6],
  parrot:[1.29,.27,.182,0x00acaa,0x94f4cb,0xf96a60,4.75],
  anthias:[.96,.156,.102,0xf85b35,0xffce63,0xfe982a,10],
  barracuda:[1.72,.143,.132,0x677e99,0xd8faff,0x366c7c,4.4],
  grouper:[1.55,.33,.267,0x926951,0xe7c077,0xa27352,3.5],
  lantern:[1.1,.15,.119,0x284c81,0x86e6fb,0x538ab3,8.9],
  angler:[1.28,.45,.328,0x323448,0x856962,0x403659,2.9],
  chromis:[.96,.19,.112,0x12eddd,0x8bf9ee,0x25acc2,9.7],
  banner:[.94,.34,.12,0xf5f8e8,0xffef94,0xf7b313,6.8],
  mackerel:[1.38,.18,.152,0x40638b,0xcbe6ec,0x527d89,6.8],
  snapper:[1.08,.232,.147,0xbc2942,0xffc079,0xff7241,5.9],
  cardinal:[1.04,.21,.108,0xfeb698,0xfbe7d3,0xec4148,7]
};
function makeFishBody(b,name,hi){
  const [L,H,W,C,B,F]=fishes[name],dark=0x102037;
  const long=name==='barracuda',short=name==='angler',disc=['tang','butterfly','banner'].includes(name);
  const section=(x,a)=>{
    const f=x+.5;
    const body=Math.max(0,sin(f*PI))**(short?.65:disc?.78:.69);
    const shoulder=body*(.58+.94*f)+(1-f)**4*.15+f**10*(short?.47:.14);
    const h=sin(a),y=H*h*shoulder+(short?-.045:disc?.02:0)*x;
    return [x*L,y,W*cos(a)*shoulder];
  };
  const stripes=(x,h,j,i)=>{
    let c=h<-.38?B:h>.55?shade(C,.8):C;
    if(name==='clown'){
      const d=Math.min(abs(x-.27+.036*h),abs(x+.012-.041*h*h),abs(x+.347+.014*h));
      if(d<.06)c=0xfff9de;else if(d<.095)c=dark;
    }else if(name==='tang'){
      if(h>.4||abs(h-.5*x-.16)<.145&&x<.28||x<-.16&&h>-.32)c=dark;
      if(x<-.31&&abs(h)<(-x-.3)*3)c=F;
    }else if(name==='butterfly'||name==='banner'){
      const bands=abs(x-.28+.083*h)<.076||abs(x+.19+.12*h)<(name==='banner'?.11:.04);
      if(bands||h>.87)c=0x161c29;
      else if(name==='butterfly'&&x>-.29&&x<.26)c=shade(c,.92+.08*cos(x*87+h*7));
    }else if(name==='grouper'||name==='angler'){
      if(cos(44*x+h*4)*sin(9*h+6*x)>.36)c=shade(c,.52);
    }else if(long||name==='mackerel'){
      if(h>.08&&x<.32&&sin(x*79-h*5)>.22)c=0x214055;
      if(abs(h)<.2)c=0x9ec7db;
    }else if(name==='parrot'){
      if(x>.26&&abs(h-.35)<.2)c=0xffbe72;else if(abs(h+.28+x)<.19)c=0x27dbdf;
      if(x<-.29&&h>0)c=0x1b689b;
    }else if(name==='cardinal'&&abs(h)<.18)c=0x872052;
    return c;
  };
  const N=hi?42:16,K=hi?18:8;
  for(let i=0;i<=N;i++){
    const x=i/N- .5;
    for(let j=0;j<K;j++){
      const a=j/K*TAU;
      b.v(section(x,a),stripes(x,sin(a),j,i),name==='lantern'?.36:.11);
    }
    if(i)b.join((i-1)*K,K);
  }
  b.cap(0,K);b.cap(N*K,K);
  const fan=(base,p1,p2,c,notch,side=0)=>{
    const segments=hi?12:5;
    b.grid(segments,2,(u,v)=>{
      const h=(u-.5)*2,w=sin(PI*u);
      const x=p1[0]+u*(p2[0]-p1[0])+notch*w;
      const y=p1[1]+u*(p2[1]-p1[1]);
      const z=side*(.04+w*.115);
      b.v([base[0]+(x-base[0])*v,base[1]+(y-base[1])*v,base[2]+z*v],
        v===1&&name==='clown'?dark:shade(c,.86+.14*cos(18*h)),.14,side*v);
    });
  };
  const tail=short?.178:disc?.245:long?.214:H*1.06;
  fan([-.451*L,0,0],[-.72*L,tail,0],[-.72*L,-tail,0],F,long||name==='anthias'?.158:.05);
  const ridge=short?.19:disc?.65:.38;
  for(const dir of [-1,1]){
    const n=hi?13:7;
    b.grid(n,2,(u,v,j)=>{
      const x=-.405+u*(long?.26:.6),y=section(x,dir*PI/2)[1];
      const frill=dir*(ridge*H*Math.pow(1-u,.7)+.025*(j%2)+.029)*(.21+.79*sin(u*PI)**.49);
      b.v([x*L-(1-u)*v*.067,y+v*frill-dir*.012*(1-v),-.023*sin(PI*u)*v],v===1&&name==='clown'?dark:dir>0?F:shade(F,.87),.12);
    });
    fan([.143*L,-.03,W*dir*.94],[-.129*L,-.16,0],[-.17*L,.008,0],F,-.06,dir);
    const x=short?.256:long?.29:.311,ep=section(x,.41);
    eye(b,[ep[0],ep[1],dir*ep[2]],short?.067:long?.031:.048,short?0x93ffee:0xffdb77,hi);
    if(hi){
      const gill=keys(7,j=>{const p=section(.173-.04*sin(j*PI/6),.59-j*.218);return [p[0],p[1],dir*p[2]*1.03];});
      b.tube(gill,.007,shade(C,.52),4);
      const mouth=keys(8,i=>{
        const a=i/7,x=.388+.112*a;
        return [x*L,.007*(1-a)-.023*sin(a*1.89),dir*section(x,.15)[2]*1.05];
      });
      if(!short)b.tube(mouth,mouth.map((_,i)=>.003+.005*sin((i+1)*PI/9)),0x40152a,5,.11);
      if(name==='parrot')b.ball([.483*L,-.009,0],[.074,.064,.08],0xffd690,.2);
      if(name==='butterfly')b.ball([.53*L,0,0],[.067,.04,.037],0xffb234,.23);
    }
    if(name==='lantern'||name==='angler')for(let i=0;i<9;i++){
      const p=section(-.38+i*.074,-.44);b.ball([p[0],p[1],dir*p[2]*1.03],.014+.007*cos(i*.71),0x99ffff,1,5,3);
    }
  }
  if(name==='banner')b.tube([[.07,H,0],[0,H*1.65,0],[-.36,.79,0],[-.78,.89,0]],[.035,.032,.017,.002],0xfff7de,5,.3);
  if(short){
    b.ball([.60,-.051,0],[.103,.221,.201],0x130e1e,.03);
    b.tube(keys(14,i=>[.3+.39*i/13,.35+.29*sin(i*PI/13)+.07*i/13,0]),.017,0x7e9cab,5,.2,keys(14,i=>i*.03));
    b.ball([.69,.42,0],.074,0xb9ffff,1,11,7,.39);
    for(let side of [-1,1])for(let i=0;i<9;i++){
      const a=(i-4)*.27,y=side*.186*cos(a)-.045,z=.17*sin(a);
      b.rod([.642,y,z],[.712,y-side*(.08+.042*cos(i*14)),z*.92],.014,0xf3d5ac,.002,4,.4);
    }
  }
}
function ray(b,giant,hi){
  const N=hi?30:15;
  for(const s of [-1,1]){
    b.grid(N,14,(u,v,j,i)=>{
      const x=1-2.2*v-u*.62+u*v*1.95;
      const y=.16*sin(v*PI)*(1-u)-.26*u+.23*u**3-.04*v;
      const z=s*u*(giant?2.38:1.55);
      const mark=sin(47*u+v*6)*sin(32*v+u*13)>.63&&u<.66;
      b.v([x,y,z],mark?0xe3e2c5:v<.09&&u<.65?0x88aeb0:giant?0x254563:0x648275,.14,u);
    });
    eye(b,[.7,.134,s*.245],.066,0xdbbf77,hi);
    if(giant)b.tube([[.61,.023,s*.37],[1.09,-.065,s*.41],[1.31,-.14,s*.26],[1.32,-.09,s*.16]],[.159,.12,.092,.012],0x77a3a3,9,.13);
    for(let i=0;i<5;i++)b.rod([.41-i*.115,-.17,s*.12],[.47-i*.115,-.11,s*.34],.017,0x273751,.008,5);
  }
  b.ball([.025,-.003,0],[1.003,.203,.384],v=>v<.45?0xb6dedd:0x35546c,.16,16,8);
  b.tube([[-.74,0,0],[-1.61,-.08,0],[-2.5,.013,0],[-3.22,.22,0]],[.072,.038,.021,.004],0x33445a,6);
}

function seep(b,name,hi){
  const leaf=name==='dragon',N=hi?24:14,body=leaf?0xabc55d:0xffa53d;
  const path=keys(N,i=>{
    const u=i/(N-1),a=u*PI*1.95;
    return [-.11+.21*cos(a),.51-.99*u,.034*sin(a*2)];
  });
  path.push([.102,-.61,0],[.06,-.696,0],[-.047,-.68,0],[-.069,-.59,0],[-.018,-.56,0],[.012,-.606,0]);
  b.tube(path,path.map((_,i)=>i>=N?.025-.003*(i-N):.046+.089*sin(PI*i/N)**3),path.map((_,i)=>i%3?body:shade(body,.75)),hi?9:6,.18);
  b.ball([.139,.5,0],[.17,.134,.092],body,.2);
  b.rod([.22,.48,0],[.46,.412,0],.061,body,.034);
  b.rod([.46,.411,0],[.484,.405,0],.045,0xffe092,.051);
  for(const s of [-1,1]){
    eye(b,[.21,.535,s*.079],.036,0xffcd6a,hi);
    for(let i=0;i<N;i+=leaf?2:3){
      const p=path[i];
      const end=add(p,[leaf?-.176:-.066,leaf?.19*sin(2*i):.058,s*(leaf?.101:.062)]);
      b.rod(p,end,.026,shade(body,1.22),.005,4,.18);
      if(leaf)b.ball(end,[.13,.048,.022],i%3?0x7e973d:0x577839,.11,6,3,.13,.53*sin(i));
    }
  }
}
function squid(b,name,hi){
  const vamp=name==='vampire',comb=name==='comb',C=vamp?0x743548:0xaddaff;
  if(comb){
    b.ball([0,0,0],[.295,.47,.295],0x6caee7,.7,16,11);
    for(let j=0;j<9;j++){
      const path=keys(17,i=>ring([0,.46*cos(PI*i/16),0],.311*sin(PI*i/16),j*TAU/9+.33*sin(i*.3)));
      b.tube(path,.012,0xc2eeff,4,1);
    }
    for(const s of [-1,1])b.tube(keys(13,i=>[s*.14+sin(i*.48)*.05,-.37-i*.072,0]),.008,0xe7bfff,4,1,keys(13,i=>.036*i));
    return;
  }
  b.ball([.27,.04,0],[.545,.238,.21],C,.27,15,7);
  b.ball([.11,0,0],[.235,.102,.086],0xe87680,.39);
  b.ball([-.26,0,0],[.241,.228,.264],vamp?0x9d475f:0x70cbdc,.38);
  for(const s of [-1,1]){
    eye(b,[-.292,0,s*.237],.107,0x52f9f9,hi);
    b.ball([.51,.1,s*.227],[.207,.04,.231],vamp?0xee6e71:0x91e7f3,.34,10,5,.51);
  }
  const N=hi?16:9;
  const pt=(j,i)=>{
    const a=j*TAU/8,u=i/N,r=.119+(vamp?.39:.155)*u;
    return [-.36-u*(j%4?.713:1.051),r*sin(a)+u*u*.13*cos(u*6),r*cos(a)];
  };
  for(let j=0;j<8;j++){
    const arm=keys(N+1,i=>pt(j,i));
    b.tube(arm,arm.map((_,i)=>.055-.051*i/N),C,5,.24,arm.map((_,i)=>i/N));
    if(vamp)b.grid(1,N-3,(u,v,m,i)=>b.v(pt(j+m,i),0xd33949,.3,i/N));
    for(let i=1;i<N;i+=3)b.ball(pt(j,i),.021,0xffdcc7,.92,5,3,i/N);
  }
}
function moray(b,name,hi){
  const N=hi?26:16,blind=name==='hagfish';
  const path=keys(N,i=>[.64-i*1.87/N,.057*cos(i*TAU/N),-.026*sin(i*TAU*2/N)]);
  const widths=path.map((_,i)=>(blind?.106:.184)*(.15+.94*sin(PI*(i/N*.75+.25))**.8));
  b.tube(path,widths,path.map((_,i)=>blind?0xac7389:i%3?0x7b873a:0x5b5f26),hi?12:6,.1);
  b.ball([.69,.06,0],[.242,widths[0]*.95,widths[0]],blind?0xecacbb:0x8c913f,.14);
  for(const s of [-1,1]){
    if(!blind)eye(b,[.725,.11,s*.14],.049,0xfbefa1,hi);
    b.tube([[.686,.021,.132*s],[.83,.026,.115*s],[.932,.041,.024*s]],.015,0x141428,5);
    if(blind)for(let j=0;j<3;j++)b.rod([.84,.028,s*.062],[1,.018+(j-1)*.09,s*.122],.013,0xe5acaa,.002);
  }
  for(let i=1;i<N;i++)if(!blind){
    const a=path[i-1],c=path[i];
    b.sheet(a,c,add(c,[0,widths[i]*1.34,0]),add(a,[0,widths[i-1]*1.34,0]),0x9ba343,.17);
  }
}
function bottom(b,name,hi){
  const pod=name==='isopod',crab=name==='crab'||name==='hermit',slug=name==='slug',oct=name==='octopus',hermit=name==='hermit';
  const C=slug?0x9971e8:oct?0xd54d35:crab?hermit?0xe45527:0xf4e3cc:pod?0xc5b6b3:0xcb5b32;
  if(slug){
    b.ball([0,.081,0],[.51,.155,.184],C,.22);
    for(let s of [-1,1])b.tube([[.27,.1,.09*s],[.35,.245,.114*s],[.361,.33,.127*s]],[.038,.03,.018],0xffc655,6,.4);
    b.grid(24,2,(u,v)=>b.v([u-.5,.071+.05*cos(u*56),(.3+.17*sin(u*PI))*(v-.5)],v===.5?C:0xffeb7c,.32));
    for(let j=0;j<8;j++)b.rod([-.25,.14,0],[-.34+.09*cos(j),.32+.04*sin(j*3),.09*sin(j)],.032,0xf7a8ff,.009);
  }else if(oct){
    b.ball([-.12,.427,0],[.29,.373,.28],C,.16);
    b.ball([.075,.274,0],[.269,.181,.233],0xff815a,.15);
    for(let j=0;j<8;j++){
      const a=j*TAU/8;
      const arm=keys(13,i=>ring([0,.046+.122*(1-i/12)**4+.023*sin(i*.79),0],.12+i*.059,a+.36*sin(i*.38+j)));
      b.tube(arm,arm.map((_,i)=>.079-.0061*i),C,6,.15,arm.map((_,i)=>i*.026));
      if(hi)for(let i=2;i<12;i++)b.ball(add(arm[i],[0,.021,.034]),.023,0xffc9a6,.19,5,3,i*.026);
    }
  }else{
    b.ball([0,.145,0],[crab?.236:.388,.127,crab?.33:.182],C,.16);
    if(!crab)for(let j=0;j<8;j++){
      const w=1-sqrt(j/8)*.31;
      b.ball([.116-j*.073,.186-.014*j,0],[.118,.141*w,.216*w],shade(C,.94+.11*(j%2)),.14,10,5);
    }
    if(hermit){
      const p=keys(18,i=>[-.14+.16*cos(i*.532),.33+.16*sin(i*.532),.022*i-.24]);
      b.tube(p,p.map((_,i)=>.237-i*.011),p.map((_,i)=>i%2?0xffb052:0xd45c49),8,.22);
    }
    for(let s of [-1,1]){
      const n=pod?7:4;
      for(let i=0;i<n;i++){
        const x=.161-i*.43/n;
        b.tube([[x,.14,s*.119],[x-.05,.183,s*.308],[x+.04,.13,s*(pod?.33:.46)],[x-.056,.01,s*(pod?.303:.53)]],[.038,.031,.026,.008],C,5,.16,[0,.06,.08,.11]);
      }
      if(!pod){
        b.tube([[.122,.18,s*.134],[.224,.159,s*.412],[.427,.123,s*.391]],[.058,.05,.068],C,6,.16);
        b.ball([.474,.16,s*.386],[.139,.074,.099],C,.21);
        for(let j=0;j<2;j++)b.rod([.512,.16,s*(.372+j*.05)],[.695,.185,s*(.32+j*.106)],.055,C,.012);
      }
      if(!crab)b.tube([[.299,.181,s*.111],[.53,.276,s*.182],[.771,.342,s*.312],[1.03,.238,s*.53]],[.016,.011,.007,.002],C,4,.1);
    }
  }
  if(!slug)for(let s of [-1,1])eye(b,[crab?.168:oct?.157:.28,oct?.391:.222,s*(crab?.181:oct?.169:.125)],oct?.076:.032,oct?0xffe679:0x384957,hi);
}
// Long silver ribbonfish appear only in the open, between the two
// gardens. A scalloped red dorsal sail runs continuously to the tail.
function ribbonfish(b,hi){
  const n=hi?66:38,m=hi?16:9;
  const back=u=>.039+.249*sin(PI*u)**.53*(1.58-.85*u)+.16*(1-u)**9;
  const spine=u=>.11*sin(PI*u*1.8);
  b.grid(n,m,(u,v,i,j)=>{
    const a=TAU*v,h=back(u),stripe=j%4===2&&u<.62,black=(i*47%19<2&&j%3===0);
    const c=black?0x1d3363:stripe?0x5d7fb3:cos(a)>.6?0xceeaff:0x93b8cc;
    b.v([1.14-4.9*u,spine(u)+h*cos(a),(.032+.075*(1-u))*sin(a)],c,.25+cos(a)*.06,u);
  });
  b.grid(n,3,(u,v,i)=>{
    const flare=.29*expCrest(u)+.072*sin(PI*u)+.056;
    b.v([1.14-4.9*u-.23*v,spine(u)+back(u)+flare*v*(.91+.09*cos(31*u)),.026*v*sin(27*u)],
      i%3?0x94305e:0xfe7f6f,.49+.31*v,u);
  });
  function expCrest(u){return Math.exp(-u*33);}
  b.ball([1.09,.03,0],[.31,.23,.135],0xc9e3ef,.28);
  for(const side of [-1,1]){
    eye(b,[1.176,.079,side*.129],.074,0xffac65,hi);
    for(let i=0;i<3;i++){
      const p=keys(15,j=>{
        const a=j/14;
        return [.99-i*.049-a*(.62+i*.18),.16+.52*sin(a*2.12)+.17*i*a,side*(.01+a*.18)];
      });
      b.tube(p,.013,0xde4564,4,.68,keys(p.length,k=>k*.018));
      b.ball(p.at(-1),[.084,.029,.027],0xff9584,.96,5,3,.25);
    }
    b.tube([[.83,-.1,.079*side],[.57,-.44,.26*side],[.11,-.51,.31*side],[-.56,-.46,.37*side]],[.03,.021,.014,.004],0xf46466,5,.42,[0,.04,.09,.14]);
  }
}
function build(name,hi){
  const b=meshKit();
  if(name==='ribbon')ribbonfish(b,hi);
  else if(fishes[name])makeFishBody(b,name,hi);
  else if(name==='manta'||name==='ray')ray(b,name==='manta',hi);
  else if(name==='seahorse'||name==='dragon')seep(b,name,hi);
  else if(['comb','squid','vampire'].includes(name))squid(b,name,hi);
  else if(name==='eel'||name==='hagfish')moray(b,name,hi);
  else bottom(b,name,hi);
  return b.mesh();
}

// Banks and their inhabitants share the same anchors. A perched animal
// is never recycled into mid-water when a reef scrolls out of view.
export const banks=[
  [[11.1,'parrot',-5.87,-1.46,1.08],[5.3,'hermit',-4.2,-4.1,1.25],[8.7,'hermit',3.4,-4.03,.84],[12.3,'clown',-6.55,-1.77,1],[15.5,'clown',7,-1.44,.79],[20,'ray',-3.51,-4.15,1.43]],
  [[4.8,'seahorse',6.7,-1,1.33],[10,'slug',-6.8,-2.6,1.5],[13.5,'dragon',-7.12,.69,1.64],[18.4,'seahorse',7.3,.59,1.22],[24.9,'seahorse',-6.95,-.24,1.61],[28.2,'dragon',6.83,-.3,1.66],[33,'slug',-6.9,-2,1.6],[41,'clown',7.12,-.88,1.11]],
  [[12.9,'parrot',-5.94,-1.03,1.19],[33.8,'parrot',6.04,-.77,1.1],[4.7,'clown',7.2,.07,.9],[8,'slug',-6.89,-1.31,1.32],[10.6,'octopus',6.98,-1.3,1.7],[15,'eel',-7.5,.21,1.25],[19.9,'slug',-7.12,-1.25,1.8],[25.5,'clown',7.22,.75,1.03],[32,'octopus',-7.22,-.9,1.58],[37.3,'eel',7.19,-1.1,1.26],[42,'clown',-6.88,-1.02,1]],
  [[17.32,'parrot',-6.19,-1.27,1.12],[5.2,'clown',-7.3,-1.35,.87],[11.1,'slug',-6.81,-1.11,1.36],[26.7,'eel',-7.16,-1.23,1.22]],
  [[4.3,'lobster',-6.85,-2.5,1.65],[11.8,'eel',7.5,-.86,1.47],[16.7,'octopus',-6.98,-1.54,1.93],[21.8,'eel',7.21,.21,1.65],[26.1,'lobster',-7.12,-1.4,1.78],[30.2,'octopus',7.52,-2.1,1.44],[35.6,'lobster',-7.17,-2.79,1.18]],
  [],
  [[6.6,'crab',-6.12,-2.63,1.65],[10.5,'crab',6.11,-3.25,1.51],[17.41,'crab',-6.54,-2.6,1.75],[25.2,'crab',6.63,-1.69,1.7],[32.5,'crab',-6.63,-1.85,1.29]],
  [[3.2,'crab',6.01,-2.29,1.46],[6.25,'isopod',-6.1,-2.51,2.14],[23.6,'isopod',-6.33,-1.89,1.97],[27.2,'crab',6.13,-2.3,1.74],[35.6,'isopod',7.4,-2.1,1.82]],
  [],[]
];
// Time at closest approach, silhouette, count, lateral/vertical origin,
// length multiplier and behaviour. Small free schools keep out of the lane.
export const schools=[
  [[4.86,'clown',3,5.62,-.48,1.08,'sweep'],[8.45,'tang',7,-5.75,1.16,.93,'sweep'],[13.6,'butterfly',2,5.47,-.49,1.27,'sweep'],[22.3,'banner',3,5.42,.93,1.01,'sweep'],[27.22,'snapper',7,-6.28,1.53,.93,'sweep'],[2.9,'tang',9,-6,.27,.88],[4.3,'butterfly',2,6.9,1.62,1.08],[7.2,'parrot',3,-7.2,-1.2,1.07],[10,'chromis',16,7.1,.4,.48],
   [13,'banner',4,-6.75,1.9,.95],[16.7,'anthias',23,5.4,2.35,.58,'merge'],[16.7,'anthias',22,-5.4,2.51,.54,'merge'],
   [18.5,'tang',7,6.8,1.32,.77],[21.2,'butterfly',2,-7,.72,1.07],[24,'parrot',4,7.1,-1.21,1],[26.9,'clown',5,-6.54,.07,.75],[29.8,'chromis',31,-6.4,1.75,.63]],
  [[5.69,'tang',5,-6.04,1.46,.89,'sweep'],[11.43,'cardinal',7,6.28,1.42,1.02,'sweep'],[17.73,'banner',3,-5.48,.34,1.05,'sweep'],[23.63,'parrot',2,5.97,-.41,1.17,'sweep'],[28.38,'tang',7,6.17,.11,.93,'sweep'],[35.4,'butterfly',2,-5.51,.56,1.21,'sweep'],[42.3,'chromis',13,-5.57,.36,.86,'sweep'],[2.5,'chromis',13,6,.81,.69],[5.6,'cardinal',5,-6.62,-.33,.95],[9.6,'butterfly',2,6.8,1.04,1.07],[13.4,'parrot',5,7.06,-1.09,1.06],
   [16.8,'mackerel',18,-6.4,2.26,.64],[20.6,'cardinal',9,-6.45,.63,.88],[24.1,'banner',4,6.85,1.06,1.05],[27,'chromis',31,-6.87,1.28,.53],
   [31.1,'mackerel',29,7.3,2.31,.85,'merge'],[34,'tang',5,-6.78,.26,.77],[37.6,'snapper',8,6.9,.29,.94],[41.6,'banner',6,-6.71,1.67,1.07],[44.5,'tang',12,7.16,1.18,.69]],
  [[3.21,'clown',3,5.82,-.61,1.23,'sweep'],[9.24,'banner',4,-6.1,.95,1.06,'sweep'],[14.17,'parrot',3,5.54,-.78,1.07,'sweep'],[20.26,'butterfly',2,5.67,.25,1.25,'sweep'],[26.65,'snapper',9,-6.05,1.29,.83,'sweep'],[38.73,'tang',11,6.34,.52,.93,'sweep'],[44.81,'clown',3,-6.02,.14,1.04,'sweep'],[3,'banner',4,-6.82,.62,1],[5.8,'tang',18,7.34,1.13,.69],[8.7,'parrot',3,-7,-.77,1.03],[11.7,'butterfly',2,6.65,.39,1.18],
   [14.6,'snapper',6,-7.8,2.6,1.02],[16,'cardinal',10,7.11,-.74,.72],[21.3,'tang',14,6.76,.44,.86],[23.1,'anthias',18,-7.23,1.85,.64],
   [27.4,'parrot',5,7.37,-.52,.89],[31.6,'mackerel',79,0,1.63,.78,'spiral'],[32.4,'chromis',39,0,1.4,.7,'spiral'],
   [36.4,'butterfly',2,-6.8,1.44,1.34],[39.4,'banner',5,7.31,.4,1.03],[42.4,'anthias',36,-7.57,.74,.54,'rise']],
  [[5.81,'banner',4,6.1,.63,1.13,'sweep'],[10.9,'anthias',17,-5.8,.54,.86,'sweep'],[15.8,'butterfly',2,5.73,1,1.11,'sweep'],[24.89,'snapper',5,-6.26,.73,1.11,'sweep'],[31.73,'barracuda',6,7.15,.46,1.19,'sweep'],[3.4,'snapper',9,-7.2,.17,.98],[6.5,'anthias',26,-6.17,1.2,.59],[8.7,'barracuda',14,8.62,.5,.91],[12.4,'parrot',3,-6.52,-.96,1.21],
   [14.7,'ray',2,8.79,-1.1,1.28],[17.5,'anthias',17,-6.88,.15,.71],[21.7,'manta',1,0,4.65,3.44,'eclipse'],[22,'mackerel',18,7.38,2.81,.79],
   [24.7,'barracuda',11,7.34,1.72,1.02],[28.4,'banner',4,-6.94,.73,1.04],[32.8,'anthias',65,-6.12,1.01,.7,'rise'],[35.3,'anthias',41,6.57,1.56,.53,'rise']],
  [[7.45,'grouper',1,-6.65,-.29,1.38,'sweep'],[12.84,'barracuda',4,6.67,.45,1.09,'sweep'],[21.86,'grouper',2,6.4,-.27,1.25,'sweep'],[28.37,'cardinal',8,-6.46,1.01,.85,'sweep'],[3,'mackerel',24,7.17,.13,.66],[6,'grouper',2,-7.46,.51,1.27],[9.2,'barracuda',11,7.42,2.1,.99],[13.8,'mackerel',22,-7.3,1.62,.61,'merge'],
   [16.6,'grouper',2,6.87,-1.31,1.23],[20.5,'cardinal',17,-6.82,1.56,.59],[23.8,'grouper',1,6.35,.36,1.69],
   [27.4,'snapper',4,-6.65,.03,.97],[30.9,'mackerel',27,6.75,1.91,.77,'flee'],[34.8,'barracuda',9,-7.68,.84,1.28],[38.5,'lantern',15,7,.56,.77]],
  [[11.89,'ribbon',1,-6.53,1.28,1.35,'sweep'],[29.8,'ribbon',1,8.76,2.16,1.21],[5.1,'lantern',18,-6.05,-1.03,.81,'sweep'],[15.62,'squid',3,6.38,.64,1.26,'sweep'],[24.8,'lantern',21,6.08,.52,.79,'sweep'],[3.8,'comb',8,-7.45,.41,1.29],[6.4,'lantern',25,7.29,-.34,.78],[9.8,'squid',7,-7.26,.15,1.31,'jet'],[12.5,'squid',12,7.28,1.7,.98,'jet'],
   [15.4,'comb',11,-8.2,1.19,1.38],[17.9,'lantern',36,7.67,-.2,.59],[21.5,'squid',8,-7.14,1.72,.98,'jet'],
   [23.8,'comb',7,7.49,.16,1.64],[27.1,'lantern',42,-7.16,-.21,.69,'spiral'],[30.6,'comb',14,7.88,2,1.28],[33.2,'lantern',38,-7.28,.12,.71,'flee']],
  [[5.27,'angler',1,-6.36,-.36,1.54,'sweep'],[14.43,'lantern',13,6.18,.51,.89,'sweep'],[26.85,'hagfish',3,6.4,-.63,1.16,'sweep'],[34.67,'lantern',17,-6.98,1.34,.82,'sweep'],[3.5,'lantern',18,-7.47,1.28,.68],[8,'angler',1,8.01,.13,1.28],[12.5,'lantern',8,-7.51,.16,1.08],[16.5,'hagfish',2,7.59,-1.61,1.02],
   [20.9,'angler',1,-7.63,1.54,1.44],[25.6,'lantern',18,-7.36,-.12,.77],[31.6,'angler',1,7.27,-1.18,1.36],[35.4,'lantern',19,-7,.23,.68,'flee']],
  [[33.9,'lantern',7,-8.41,-2.77,.46,'wake'],[5.21,'hagfish',3,-6.3,-1.47,1.07,'sweep'],[11.1,'lantern',12,6.32,.25,.88,'sweep'],[3.1,'hagfish',5,-7.15,-1.17,1.21],[6.1,'lantern',15,7.49,.43,.79],[10.5,'vampire',1,-7.14,1.85,1.66],[14.9,'lantern',37,-6.64,.38,.8,'flee'],
   [15.9,'lantern',44,6.38,.74,.74,'flee'],[24.8,'hagfish',4,7.39,-1.28,1.23],[27.3,'vampire',2,-7.39,.7,1.29],[34.7,'hagfish',3,7.24,-1.3,1.2],[25.3,'lantern',26,-6.83,1.07,.67,'startle'],[25.6,'lantern',31,6.6,-.67,.56,'startle'],[39.5,'hagfish',3,-6.83,-2.31,1.35],[44.2,'isopod',1,7.78,-3.09,1.08]],
  [[40.46,'lantern',9,7.93,-2.45,.46,'wake'],[7.86,'angler',1,-6.51,.04,1.33,'sweep'],[23.74,'lantern',9,7.44,.87,.96,'sweep'],[3.58,'angler',1,-8.14,.29,1.67],[8.4,'lantern',27,7.54,.53,.78,'flee'],[13.5,'vampire',2,-8.64,-1.31,1.54],
   [18.4,'lantern',28,-7.33,1.13,.76,'flee'],[23.6,'angler',1,7.89,-1,1.85],[30.3,'lantern',34,6.43,.55,.76,'flee'],[34.5,'angler',1,-7.44,.27,1.44],[42.2,'lantern',29,6.1,.2,.71,'escape'],[44.1,'lantern',42,-6.18,1.11,.65,'escape'],[45.33,'lantern',34,6.33,-1.1,.88,'escape'],[48.93,'lantern',27,-6.8,.7,.62,'escape'],[50.1,'vampire',2,7.31,.24,1.36,'jet']],
  [[6.5,'comb',4,8,.47,.76],[13.4,'lantern',24,-7.8,-1.1,.59,'flee'],[18.8,'lantern',23,7.6,-1.56,.58,'escape'],
   [21.82,'lantern',42,-6.66,.47,.72,'escape'],[22.31,'lantern',24,6.38,1.7,.64,'escape'],
   [28.6,'lantern',16,6.61,-4.3,.65,'flee'],[36.71,'lantern',11,-7.51,-4.98,.81,'flee'],
   [47.9,'lantern',18,-7.26,-1.2,.66],[52.3,'comb',3,6.8,.7,.93],[59.17,'lantern',8,7.53,.4,.73]]
];
export const FAUNA_TYPES=Object.freeze([...new Set([...banks.flat(),...schools.flat()].map(e=>e[1]))]);
import {ROUTE_SPEED,anchor} from './course.js?v=4.0.0-release';
export {ROUTE_SPEED};

// Each school samples the same neighbours at three instants. Derivatives
// therefore include the actual turn, even after pausing, seeking or an FPS drop.
// The large spiral has a bounded cyclic neighbourhood, never an N² all-pairs pass.
export function steerShoal(samples,n,player,scale,out){
  for(let j=0;j<n;j++){
    const p=samples[j],q=out[j].copy(p);
    const side=p.x<player.x?-1:1;
    const a=p.x-player.x,h=p.y-player.y,d=p.z-2.9;
    const alert=1-smoothstep(Math.sqrt(a*a+h*h+d*d),1.6,6.8);
    const range=Math.min(n-1,14);
    let dx=0,dy=0,sum=0;
    for(let l=1;l<=range;l++){
      const k=n>15?(j+(l%2?1:-1)*Math.ceil(l*.5)+n)%n:(j+l)%n;
      const other=samples[k],x=other.x-p.x,y=other.y-p.y,z=other.z-p.z;
      const r2=x*x+y*y+.7*z*z;
      if(r2>18)continue;
      const pull=1-smoothstep(r2,6,18);
      const push=1-smoothstep(r2,.06,Math.max(.24,scale*scale*.94));
      const f=pull*.105*(1-alert)-push*.53/Math.sqrt(.044+r2);
      dx+=x*f;dy+=y*f;sum+=.23*pull;
    }
    const norm=1/(1+sum);
    q.x+=dx*norm+alert*side*(.57+.27*sin(5.7*j));
    q.y+=dy*norm+alert*(h<0?-1:1)*(.42+.19*cos(4.41*j));
  }
}
export function peck(t){
  // Two bites on the same coral tip followed by a short retreat.
  const bite=x=>Math.exp(-x*x*21);
  return bite(t+2.24)+bite(t+1.57);
}

export function animalPoint(e,time,index,player,out){
  const [at,name,count,x,y,size,action]=e;
  const t=time-at,j=index,k=sin(j*37.13+at),m=cos(j*2.49+at),sign=x<0?-1:1;
  let px=x,py=y,pz=3+t*ROUTE_SPEED;
  if(action==='perch'){
    if(name==='clown'){
      const orbit=1.91*time+j*PI;
      px+=.64*cos(orbit);py+=.44+.21*sin(time*2.7+j)-.32*smoothstep(t,-1.8,-.6);pz+=.43*sin(orbit);
    }else if(name==='seahorse'||name==='dragon'){
      // Pivot at the loop, which is attached to the horizontal strand on the bank.
      py+=size*.61;
    }else if(name==='parrot'){
      const bite=peck(t),lift=smoothstep(t,-1.12,-.16);
      px+=sign*size*(.23*bite-.48*lift);py+=size*(.89-.22*bite+.42*lift);pz+=.14*sin(t*2.1)*(1-bite);
    }else if(name==='ray'){
      const up=smoothstep(t,-2.94,-.45);px+=8.5*up;py+=.22+3.98*up;pz-=6.4*up;
    }else if(name==='eel'||name==='octopus'){
      const near=1-smoothstep(Math.abs(x-player.x),2.3,10);
      const hide=smoothstep(t,-1.64-near*.68,-.53-near*.43);
      px+=sign*(name==='eel'?-.49+hide*1.73:-.25+.94*hide);
      py+=name==='octopus'?-.09*hide:.081*sin(time*1.61)*(1-hide);
    }else{
      const emerge=smoothstep(t,-3.96,-.43),pace=name==='slug'?.36:name==='isopod'?1.08:.72;
      px+=sign*(.58-emerge)*pace;pz+=.078*cos(t*1.37);
      if(name==='crab')pz+=.45*sin(1.9*t)*emerge;
    }
  }else{
    const swarm=count>8,spread=swarm?1:count===1?0:.54;
    const flick=sin(time*.83+at*.61+.18*k),wheel=sin(time*.64+at*.35);
    let scatter=smoothstep(t,-2.1,-.16);
    if(action==='flee')scatter=9*smoothstep(t,-3.12,-1.06);
    const avoid=1-smoothstep(Math.hypot(x-player.x,y-player.y,pz-2.9),1,8);
    px+=sign*(1.27*flick+scatter*(.81+.41*m)+avoid*1.33)+k*spread*.91;
    py+=spread*(1.24*m+k*.38)+.42*wheel+.19*cos(time*1.46+j)+avoid*.57+scatter*.34;
    px+=1.54*sin(1.13*t+.63*at+.24*k)*smoothstep(-t,-.48,.98);
    // Give cruising fish a real forward component through the water.
    // Otherwise the oscillation alone flips their heading twice per stroke.
    pz+=spread*(3.67*cos(j*37.85)+1.47*k)+1.04*t+.29*sin(time*1.42+j*.45);
    if(action==='escape'){
      const s=smoothstep(t,-1.47,.18);
      pz=3+11.9*t+4.39*m+1.54*k;
      px=sign*(2.37+1.31*k+3.36*s)+.49*cos(3.11*time+1.4*j);
      py=y+.97*m+.66*k+.21*sin(time*3.+j)+.67*s;
    }
    if(action==='wake'){
      // Keep the fleeing silhouettes below the distant visitor.
      px=x+1.28*k;py=y+.66*m-.35*sin(2*time+.7*j);pz=3+t*ROUTE_SPEED+2.67*m;
    }
    if(action==='startle'){
      const alarm=smoothstep(time,21.28+.1*k,23.02+.17*m);
      px=sign*(5.72+m*1.53+alarm*7.8)+.22*cos(2*time+k);
      py=y+1.41*k-3.43*alarm;
      pz=3+t*ROUTE_SPEED+m*4.25+.17*sin(1.28*time+j)-alarm*4.61;
    }
    if(action==='sweep'){
      // A school arcs across a side cove and accelerates away, broadside
      // for a moment before it recedes past the edge of the player's view.
      const w=t+1.44+.24*m,shoal=smoothstep(w,-1.83,.37);
      const depart=smoothstep(w,.39,1.82);
      const gap=1.17*avoid+depart*(1.96+.41*k);
      px=x+sign*(3.47-5.13*shoal+gap)+.48*k+.37*m+.31*sin(2.37*time+.18*j);
      py=y+.59*m+.43*k+.28*sin(time*2.18+.34*j)+.47*avoid+.82*depart;
      pz=-6.6+3.13*w+.24*w*w*Math.sign(w)+.48*m+.88*k+2.18*cos(4.146*j);
      // Individuals leaving a turn keep their spacing in the shoal.
      if(count>5){py+=.44*cos(j*7.26);px+=.69*sin(j*3.71);}
    }
    if(action==='merge'){px-=sign*(5.62+2.93*m)*sin(PI*smoothstep(t,-5.6,-1.14));py+=.83;}
    if(action==='jet'){const a=time*2.34+.33*m;pz+=.23*sin(a);px+=sign*(.92*sin(a)+.25*sin(2*a));}
    if(name==='butterfly'&&count===2){const pair=Math.sin(time*1.44+at);py=y+.23*wheel+.34*pair+(j?1:-1)*.34;px+=.36*pair;}
    if(action==='rise'){py+=9*smoothstep(t,-3.5,.1);px-=sign*2.56;}
    if(action==='eclipse'){px=3.95*(t+3.45);pz=3+t*5.72;py+=.33*cos(time*1.26);}
    if(action==='spiral'){
      const a=j*2.4+time*1.39+at,peel=smoothstep(t,-3.26,-.7);
      px=cos(a)*(5.1+k*1.3+peel*4.8);
      py=1.5+sin(a)*(2.97+m+peel*3.6);
      pz=3+ROUTE_SPEED*t+(j/count-.5)*11+sin(a)*1.73;
    }
  }
  return out.set(px,py,pz);
}

const vertex=`
attribute vec3 pigment;
attribute vec2 motion;
attribute vec2 response;
uniform float uTime,rate,kind,habit;
varying vec3 tint,vLocal,vView,vMap;
varying float glow;
void main(){
  vLocal=position;glow=motion.x;tint=pigment;
  vec3 p=position;
  float clock=rate*uTime+float(gl_InstanceID)*2.963;
  float tail=1.-smoothstep(-.7,.36,position.x);
  if(kind<.5){
    float flex=tail*tail;
    // Bend around the centre of mass. Head and eye sockets keep their shape.
    p.z+=sin(clock+p.x*5.1)*(.014+(.125+.062*response.y)*flex);
    p.z+=response.x*flex*(.25+.19*abs(position.x));
    p.x+=abs(response.x)*flex*.072;
    if(habit==1.&&p.x>.41)p.y-=response.y*.033*smoothstep(.41,.61,p.x);
    p.x+=.02*sin(clock*2.+p.x*5.)*tail;
    p.y+=.046*motion.y*sin(clock*1.45);
    if(rate<3.0)p.x+=motion.y*sin(clock)*.17;
  }else if(kind<1.5){
    p.y+=.31*abs(p.z)*sin(clock-abs(p.z)*1.52)+.16*motion.y;
    p.z+=sin(clock+p.x*2.)*.27*smoothstep(.8,2.9,-p.x);
  }else if(kind<2.5){
    p.z+=.115*sin(clock+p.x*5.7);
    p.y+=.041*cos(clock+p.x*4.1);
  }else if(kind<3.5){
    p.x+=motion.y*.24*sin(clock+p.y*3.14);
    p.z+=motion.y*.23*cos(clock-p.y);
    float lock=1.-smoothstep(-.56,-.43,p.y);
    if(habit==2.){
      float tailOpen=.5+.5*cos(clock*1.46);
      float wrap=clamp(response.y+tailOpen*.18,0.,1.);
      p.x+=lock*(1.-wrap)*.083;
      p.y-=lock*(1.-wrap)*.074*(1.-smoothstep(-.06,.099,position.x));
    }
    p.x+=sin(clock)*.089*smoothstep(-.52,.48,p.y);
    p.z+=cos(clock)*.066*smoothstep(-.48,.39,p.y);
  }else if(kind<4.5){
    p.yz*=1.+(.11+.56*motion.y)*sin(clock);
    p.z+=motion.y*.15*sin(clock+p.x*6.5);
  }else if(kind<5.5){
    p.y*=1.+.06*sin(clock);
    p.z+=motion.y*.13*sin(clock+p.y);
  }else if(kind>6.5){
    float u=clamp((1.14-p.x)/4.9,0.,1.);
    p.y+=.32*sin(3.6*clock-15.*u)*u+.23*sin(clock-6.2*u);
    p.z+=.72*sin(clock-9.2*u)*u+.17*motion.y*cos(2.18*clock-14.*u);
  }else{
    if(habit==3.){
      float reach=smoothstep(.087,.72,length(p.xz));
      p.x+=reach*response.y*(.5+.32*cos(clock+p.z*6.));
      p.y+=reach*(.13+.13*sin(2.1*clock+7.*p.z))*response.y;
      p.z*=1.-.27*response.y*reach;
    }else if(habit==4.){
      p.y+=.036*sin(2.*clock+p.x*11.)*(1.-smoothstep(.03,.21,p.y));
    }else{
      p.x+=sin(clock*3.7+17.*p.x+sign(p.z)*1.57)*smoothstep(.09,.44,abs(p.z))*.064;
    }
    p.y+=motion.y*.17*sin(3.*clock+p.x*7.);
    p.z+=motion.y*.14*cos(2.*clock+p.x*7.);
  }
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);
  vMap=(modelMatrix*instanceMatrix*vec4(p,1.)).xyz;
  vView=mv.xyz;gl_Position=projectionMatrix*mv;
}`;
const fragment=localGlow+`
uniform vec3 water;
uniform float kind,depth,uTime,dark,soft,clearBody;
varying vec3 tint,vLocal,vView,vMap;
varying float glow;
void main(){
  float d=length(vView);
  vec3 n=normalize(cross(dFdx(vView),dFdy(vView)));
  float light=clamp(dot(n,normalize(vec3(-.45,.8,.33)))+.12,0.,1.);
  float rim=pow(max(0.,1.-abs(dot(n,normalize(vView)))),2.1);
  vec3 color=tint*(.56+.48*light+.17*rim);
  if(kind<.5){
    vec2 q=vLocal.xy*vec2(105.,139.);
    float line=sin(q.x+1.25*sin(q.y*.76))*sin(q.y);
    float pearl=(1.-smoothstep(1.,4.,fwidth(q.x)+fwidth(q.y)))*smoothstep(.49,.98,line);
    float flash=pow(max(0.,dot(n,normalize(vec3(-.33,.57,.76)-normalize(vView)))),19.);
    color+=vec3(.64,.94,1.)*(.26*rim+.16*pearl+.26*flash)*(1.-smoothstep(4.,16.,d));
  }
  color=mix(color,tint,glow);
  float alpha=1.;
  if(kind>4.5&&kind<5.5){
    vec3 bands=.68+.32*cos(vec3(0.,2.1,4.3)+vLocal.y*8.-uTime*3.6);
    color=mix(vec3(.18,.58,.99),bands,smoothstep(.76,.95,glow));
    alpha=mix(.18+.65*rim,.97,step(.85,glow));
  }else if(clearBody>.5){
    alpha=max(glow,.38+rim*.43);color+=.16*vec3(.4,.95,1.)*sin(vLocal.x*16.-uTime*3.5);
    if(length(tint)<.4)alpha=.97;
  }
  color=mix(color,color*vec3(.46,.63,.85),depth*(1.-glow));
  color+=glow*glow*vec3(.12,.22,.24);
  color+=seaLight(vMap)*(.38+.34*rim);
  color*=1.-bodyShade(vMap);
  float fog=1.-exp(-.00091*d*d);
  // Opaque schools use depth writes, so alpha alone cannot dim their lights.
  float fade=(1.-smoothstep(36.,56.,d))*(1.-.88*dark);
  bool glass=clearBody>.5||(kind>4.5&&kind<5.5);
  gl_FragColor=vec4(mix(water,color,(1.-fog)*(glass?1.:fade)),glass?alpha*fade:1.);
}`;
export function makeSchool(name,high,common,capacity=128){
    const k=fishes[name]?0:name==='ray'||name==='manta'?1:name==='eel'||name==='hagfish'?2:
      name==='dragon'||name==='seahorse'?3:name==='squid'||name==='vampire'?4:name==='comb'?5:name==='ribbon'?7:6;
    const translucent=k===5||name==='squid';
    const habit=({parrot:1,seahorse:2,octopus:3,slug:4})[name]??0;
    const m=new T.ShaderMaterial({uniforms:{...makeRadiance(),...common,habit:{value:habit},kind:{value:k},rate:{value:fishes[name]?.[6]??[6,name==='manta'?1.86:3.13,4.74,2.1,2.34,2.47,1.9,3.25][k]},
      clearBody:{value:name==='squid'?1:0}},vertexShader:vertex,fragmentShader:fragment,side:T.DoubleSide,
      transparent:translucent,depthWrite:!translucent,forceSinglePass:true});
    const mesh=new T.InstancedMesh(build(name,high),m,capacity);mesh.name='fauna-'+name+Number(high);mesh.frustumCulled=false;
    mesh.geometry.setAttribute('response',new T.InstancedBufferAttribute(new Float32Array(capacity*2),2).setUsage(T.DynamicDrawUsage));
    mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    return mesh;
}
export function createFauna(scene,radiance=makeRadiance()){
  const luminous={center:new T.Vector3(),strength:0};
  const root=new T.Group(),cache=new Map(),o=new T.Object3D(),p0=new T.Vector3(),p1=new T.Vector3(),p2=new T.Vector3();
  root.name='wildlife';scene.add(root);
  const common={...radiance,uTime:{value:0},water:{value:new T.Color()},depth:{value:0},dark:{value:0},soft:{value:0}};
  const groups=schools.map((list,i)=>[...list,...banks[i].map(([t,n,x,y,s])=>[t,n,n==='clown'?2:1,x,y,s,'perch'])]);
  function prepare(name,high){
    const id=name+Number(high);
    if(cache.has(id))return cache.get(id);
    const mesh=makeSchool(name,high,common);
    root.add(mesh);cache.set(id,mesh);
    return mesh;
  }
  const samples=keys(128,()=>new T.Vector3()),poses=keys(3,()=>keys(128,()=>new T.Vector3()));
  function sample(e,t,player,n,out){
    for(let j=0;j<n;j++)animalPoint(e,t,j,player,samples[j]);
    if(n>1&&e[6]!=='perch')steerShoal(samples,n,player,e[5],out);
    else for(let j=0;j<n;j++)out[j].copy(samples[j]);
  }
  const lightPoint=new T.Vector3();
  let lastStage=-1;
  const away=new T.Vector3(),alarm=new T.Vector3(),push=new T.Vector3();
  function update(stage,time,player,high,soft,pass){
    root.visible=true;
    luminous.strength=0;luminous.center.set(0,0,0);
    let sumLight=0;lightPoint.set(player.x,player.y,1);
    common.uTime.value=time;
    common.water.value.copy(scene.fog.color).convertLinearToSRGB();
    common.soft.value=+!!soft;common.depth.value=Math.min(1,Math.max(0,(stage-2)/4));
    common.dark.value=stage===5?smoothstep(time,32,36):stage===8?smoothstep(time,49,56):0;
    for(const mesh of cache.values()){mesh.visible=false;mesh.count=0;}
    for(const e of groups[stage]){
      const [at,name,N,x,y,S,action]=e;
      const dz=(time-at)*ROUTE_SPEED;
      if(dz< -61||dz>28)continue;
      const detail=(high||N<=2)&&dz> -24&&N<=24||name==='manta';
      const mesh=prepare(name,detail);
      const total=high?N:Math.ceil(N*.57);
      const step=.052;
      sample(e,time,player,total,poses[0]);sample(e,time+step,player,total,poses[1]);sample(e,time-step,player,total,poses[2]);
      for(let j=0;j<total;j++){
        if(mesh.count>=mesh.instanceMatrix.count)break;
        p0.copy(poses[0][j]);
        if(p0.z>17||p0.z< -54)continue;
        p1.copy(poses[1][j]);p2.copy(poses[2][j]);
        const alert=1-smoothstep(Math.hypot(p0.x-player.x,p0.y-player.y,p0.z-2.9),2,8);
        // A fish faces its velocity in water, never the camera's velocity.
        anchor(stage,time,p0);anchor(stage,time+step,p1);anchor(stage,time-step,p2);
        if(stage>=4&&['lantern','comb','squid','angler','vampire'].includes(name)){
          const falloff=1-smoothstep(poses[0][j].distanceToSquared(lightPoint),16,372);
          const strength=(name==='lantern'?.117:name==='angler'?1.16:.53)*falloff*falloff*(.72+.27*sin(2.4*time+at+j*.24));
          luminous.center.addScaledVector(p0,strength);sumLight+=strength;
        }
        let threat=0;
        if(pass&&action!=='perch'){
          // Motion is evaluated in the same chart as the animal. Distance
          // to the nearest point on its body drives each fish individually.
          pass.away(p0,away);
          const d=away.length();
          threat=pass.intensity*(1-smoothstep(d,pass.reach?13:4,pass.reach?56:27));
          if(threat>0){
            alarm.copy(away).multiplyScalar(1/Math.max(.4,d));
            alarm.x+=.45*sin(at+j*3.17);alarm.y+=.42*cos(j+at*5.5);
            const urge=threat*(pass.reach?3.44:2.58)*(.85+.15*sin(j*5.4));
            push.copy(alarm).multiplyScalar(urge);
            p0.add(push);p1.addScaledVector(push,1+step*1.73);p2.addScaledVector(push,1-step*1.73);
          }
        }
        const ax=p0.x-p2.x,az=p0.z-p2.z,bx=p1.x-p0.x,bz=p1.z-p0.z;
        const bend=clamp((ax*bz-az*bx)*2.35/(.00089+Math.hypot(ax,az)*Math.hypot(bx,bz)),-1,1);
        let reaction=Math.min(1,alert+threat*1.76);
        o.position.copy(p0);p1.sub(p2);
        if(action==='perch'&&name==='ray'){
          // Maintain the takeoff bearing when resting. atan2 of two almost
          // zero components would make the stingray turn over in the sand.
          const lift=smoothstep(time-at,-2.94,-.45);
          o.rotation.set(0,Math.atan2(6.4,8.5),.37*sin(PI*lift),'YZX');
        }else if(action==='perch'&&name!=='clown'){
          const yaw=x>0?PI:0;
          const t=time-at;
          if(name==='seahorse'||name==='dragon'){
            o.rotation.set(0,yaw+.11*sin(time*1.79),0,'YZX');
            reaction=.42+.57*smoothstep(t,-3.12,-1.78);
          }else if(name==='parrot'){
            reaction=peck(t);o.rotation.set(0,PI-yaw,-.14-reaction*.46+.38*smoothstep(t,-1.2,-.4),'YZX');
          }else{
            if(name==='octopus')reaction=(.6+.4*sin(t*3.8))*(1-smoothstep(t,-2.1,-.8));
            o.rotation.set(0,yaw+.26*sin(at+j)+.12*sin(time*1.7),0,'YZX');
          }
        }else{
          // Use the derivative of the rendered path (including forward
          // travel), rather than assigning a fixed left/right rotation.
          const horizontal=Math.hypot(p1.x,p1.z);
          const yaw=Math.atan2(-p1.z,p1.x),pitch=clamp(Math.atan2(p1.y,horizontal),-.81,.81);
          const bank=.11*sin(j*2.47+time*1.4)+.29*pitch-.39*bend;
          o.rotation.set(bank,yaw,pitch,'YZX');
        }
        o.scale.setScalar(S*(N===1?1:.9+.18*sin(j*7.6+at)));
        mesh.geometry.attributes.response.setXY(mesh.count,bend,reaction);
        o.updateMatrix();mesh.setMatrixAt(mesh.count++,o.matrix);
      }
      if(mesh.count){mesh.visible=true;mesh.instanceMatrix.needsUpdate=true;mesh.geometry.attributes.response.needsUpdate=true;}
    }
    if(sumLight>0){
      luminous.center.divideScalar(sumLight);
      luminous.strength=(1-Math.exp(-1.65*sumLight))*(1-common.dark.value);
    }
    if(lastStage!==stage){
      const valid=new Set(groups[stage].map(e=>e[1]));
      for(const [id,mesh] of cache)if(!valid.has(id.slice(0,-1))){
        root.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();cache.delete(id);
      }
      lastStage=stage;
    }
  }
  function warm(stage,high){
    for(const [at,name,N] of groups[stage]){
      if(at>9.6)continue;
      const fine=(high||N<=2)&&at*ROUTE_SPEED<24&&N<=24||name==='manta';
      if(!cache.has(name+Number(fine))){prepare(name,fine).visible=false;return true;}
    }
    return false;
  }
  return {root,luminous,update,warm,hide:()=>{root.visible=false;}};
}
