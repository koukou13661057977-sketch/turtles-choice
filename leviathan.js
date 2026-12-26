import * as T from './vendor/three.module.js';
import {TAU,add,randomSource} from './marine.js?v=4.0.0-release';

// A dedicated front-facing rig. Each vertex has a rest position and a
// fully dilated position. Rakers are rooted in the same lip profile as
// the throat, so opposing rows fold together when the jaws shut.
const {PI,sin,cos,abs}=Math;
const {smoothstep}=T.MathUtils;
function skinGrid(){
  const shut=[],open=[],param=[],indices=[];
  function* patch(kind,around,along,point,opt=0){
    const base=shut.length/3;
    for(let j=0;j<=along;j++)for(let i=0;i<=around;i++){
      if(i===0&&j&&j%12===0&&around>80)yield;
      const u=i/around,v=j/along;
      shut.push(...point(u,v,0));open.push(...point(u,v,1));param.push(u,v,kind,opt);
      if(i&&j){
        const q=base+j*(around+1)+i;
        indices.push(q-around-2,q-around-1,q,q-around-2,q,q-1);
      }
    }
  }
  const finish=()=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(shut,3));
    g.setAttribute('gape',new T.Float32BufferAttribute(open,3));
    g.setAttribute('spot',new T.Float32BufferAttribute(param,4));
    g.setIndex(indices);return g;
  };
  return {patch,finish};
}
function spow(n,exp){return Math.sign(n)*abs(n)**exp;}
function lip(a,k){
  const u=cos(a),v=sin(a),w=spow(u,.89);
  return [w*(12.25+1.76*k),(.13+.34*abs(u)+k*(v>0?7.41:8.89))*spow(v,.79)+1.17*u*u-.64*k,
    .46-.72*w*w+.19*cos(a*4)+k*(.91-.89*u*u)];
}
function throat(a,t,k){
  const [x,y,z]=lip(a,k),d=Math.max(.001,1-t);
  const R=d**1.34*(1-.073*sin(PI*t*14)**2);
  const fold=.085*sin(44*a+4*t+.73*sin(7*a))*k*sin(PI*t);
  return [x*(R+fold),y*(R+fold)+.52*sin(t*8)-1.3*t,z-45*t];
}
function mantle(a,t,k){
  const start=lip(a,k),s=sin(a),c=cos(a);
  const h=(.3+.7*t)*sin(t*PI);
  const dx=18.3+4.28*sin(PI*t*.76)+.31*sin(14*a+4*t);
  const dy=13.52+2.71*cos(PI*t*.63)+1.16*sin(PI*t);
  const u=smoothstep(t,0,.43)**.47;
  const ridge=.139*sin(a*23+3.61*t)+.17*cos(11*a-5*t);
  return [start[0]*(1-u)+u*c*dx+ridge*c,(1-u)*start[1]+u*s*dy+1.62*u+s*ridge,
    start[2]-t*43+.37*cos(7*a)*h-.69*u*cos(4*a)];
}
function* exterior(){
  const b=skinGrid(),r=randomSource(81743);
  yield* b.patch(0,176,51,(u,v,k)=>mantle(u*TAU,v,k));
  yield* b.patch(1,156,60,(u,v,k)=>throat(u*TAU,v,k));
  for(let layer=0;layer<3;layer++){
    yield;
    yield* b.patch(2,173,13,(u,v,k)=>{
      const a=u*TAU,g=v*TAU;
      const root=layer?mantle(a,.018*layer,k):lip(a,k);
      const d=(layer?.39:.54)*(1-.57*abs(cos(a))*.3);
      return add(root,[d*cos(a)*sin(g),d*sin(a)*sin(g),d*cos(g)+.082*cos(a*29)]);
    },layer);
  }
  // Overlapping hard shields with a chipped outer margin.
  for(let i=0;i<4;i++){
    yield* b.patch(3,139,20,(u,v,k)=>{
      const a=-.035+u*(PI+.07),s=sin(a),c=cos(a);
      const t=.016+.09*i+.201*v+.11*(1-s)+.03*cos(a*6);
      const p=mantle(a,Math.max(.003,t),k);
      const w=(1-v)**1.33;
      return add(p,[c*(.72+.28*w),(.82+.59*w)*s+.138*sin(32*a+v*6),w*(.52+.52*cos(a*5)+.077*sin(a*64))]);
    },i);
  }
  for(const side of [-1,1]){
    yield;
    for(let j=0;j<7;j++){
      yield* b.patch(4,25,13,(u,v,k)=>{
        const a0=side>0?0:PI;
        const a=a0+side*(-.74+1.37*u);
        const p=mantle(a,.21+j*.062+.042*v+.036*sin(PI*u),k);
        const lift=sin(PI*u)*(.25+.72*sin(v*PI));
        return add(p,[side*lift,.23*sin(a*5),.61*(1-v)]);
      },side*(j+1));
    }
    for(let j=0;j<4;j++){
      if(j%2===0)yield;
      yield* b.patch(6,50,27,(u,v,k)=>{
        const a=u*TAU,f=sin(PI*v),R=(j===0?2.25:1.32/(1+j*.24));
        const node=[side*(13.07+j*1.82+k*1.38),1.98+j*1.53+k*.66,-1.27-j*3.3-k*.14];
        const p=add(node,[R*cos(a)*f,R*.71*sin(a)*f,R*.78*cos(PI*v)]);
        p[2]-=side*.18*R*cos(a)*f;
        return p;
      },side*(j+1));
    }
    for(let j=0;j<2;j++){
      yield;
      yield* b.patch(7,39,54,(u,v,k)=>{
        const reach=sin(u*PI)**.46;
        const x=side*(13.61+v*(16+22*reach)+2.36*k);
        const y=(j?-1:1)*(1.42+u*11+v*8.7*sin(u*PI*1.67)+2.32*cos(6*v+.47*u))+.27*sin(61*u+v);
        return [x,y,-7.76-u*21-v*14+3.24*sin(v*PI)];
      },side);
    }
    // Trailing mandibular tendrils have delayed secondary motion.
    for(let j=0;j<6;j++){
      const a=side>0?-.16-j*.087:PI+.16+j*.087;
      yield* b.patch(8,7,24,(u,v,k)=>{
        const p=mantle(a,.052+j*.021,k);
        const R=.265*(1-v*.95);
        return add(p,[side*(v*(8.65+j*1.16)+.61*sin(v*8+j))+R*cos(TAU*u),
          -v*(2.31+j*.33)-2*sin(PI*v)+R*sin(TAU*u),.43+v*(4.56-9*v)+R*cos(TAU*u)]);
      },side);
    }
  }
  for(const row of [0,1]){
    const n=row?108:144;
    for(let j=0;j<n;j++){
      if(j%48===0)yield;
      const angle=TAU*(j+(row?.51:0))/n;
      const groove=sin(angle),wid=(.146+.086*r())*(row?.82:1);
      const len=(1.98+r()*1.74)*(.41+.67*abs(groove))*(row?.85:1);
      yield* b.patch(5,6,7,(u,v,k)=>{
        const root=throat(angle,row?.084:.012,k);
        const a=u*TAU,spread=(.19+.81*k);
        const x=root[0]-len*.74*cos(angle)*v*spread;
        const y=root[1]-len*groove*v*spread;
        const z=root[2]-.65*v-1.31*v*v+.11*cos(2*angle);
        const radius=wid*(1-.96*v)**.77;
        return [x+radius*sin(a)*sin(angle),y-radius*sin(a)*cos(angle),z+radius*cos(a)];
      },row);
    }
  }
  yield;
  return b.finish();
}
const vertex=`
attribute vec3 gape;attribute vec4 spot;
uniform float t,mouth;
varying vec3 rest,view;
varying vec4 uvw;
void main(){
  uvw=spot;rest=position;
  vec3 p=mix(position,gape,mouth);
  float breath=sin(t*2.57+p.x*.14-p.z*.26);
  if(spot.z==4.)p.x+=sign(p.x)*.46*breath*sin(spot.x*3.14159)*sin(spot.y*3.14159);
  if(spot.z==5.)p.z+=.129*sin(4.*t+p.x*1.7)*spot.y;
  if(spot.z==7.)p.y+=spot.y*(2.27*sin(t*2.36-spot.x*3.14-spot.y*4.46)+.61*sin(spot.y*15.+t));
  if(spot.z==8.)p.y+=spot.y*1.72*sin(t*2.83-spot.y*7.+p.x*.31);
  p.z+=.106*breath;
  vec4 mv=modelViewMatrix*vec4(p,1.);
  view=mv.xyz;gl_Position=projectionMatrix*mv;
}`;
const fragment=`
uniform float t,mouth,unveil,ignite;
varying vec3 rest,view;
varying vec4 uvw;
float rand(vec2 p){
  vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float cell(vec2 p){
  vec2 a=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(rand(a),rand(a+vec2(1,0)),f.x),mix(rand(a+vec2(0,1)),rand(a+1.),f.x),f.y);
}
void main(){
  float u=uvw.x,v=uvw.y,kind=floor(uvw.z+.5);
  vec3 N=normalize(cross(dFdx(view),dFdy(view))),V=normalize(-view);
  float rim=pow(max(0.,1.-abs(dot(N,V))),2.63);
  vec3 key=normalize(vec3(-.46,.81,.33));
  float spec=pow(max(0.,dot(reflect(-V,N),key)),21.);
  float sun=max(0.,dot(N,key));
  vec2 uv=rest.xy+rest.z*vec2(.23,.41);
  float veins=cell(uv*1.21);
  float nacre=cell(uv*.52+.57*veins);
  float grain=cell(uv*16.1);
  float salt=pow(1.-abs(cell(uv*3.13+.25*veins)-.48),15.);
  vec3 ice=vec3(.11,1.03,1.22),gold=vec3(1.32,.65,.18);
  vec3 c=mix(vec3(.007,.021,.054),vec3(.072,.229,.288),nacre*nacre);
  float edge=.4+.45*sun+.27*grain+.36*rim;
  c=c*edge+vec3(.047,.23,.34)*rim+spec*vec3(.17,.37,.5);
  c+=vec3(.033,.079,.114)*salt;
  float alpha=1.;
  if(kind<.5){
    c+=vec3(.025,.092,.101)*pow(1.-abs(sin(u*123.+32.*v+nacre)),7.);
    c+=ice*.053*exp(-v*14.)*mouth;
    c*=.52+.59*sun;
  }else if(kind<1.5){
    // Inner folds darken very quickly toward the pharynx.
    float folds=pow(.5+.5*cos(v*87.+.17*grain),4.)*.47+.17;
    float ray=.52+.45*sin(u*314.+.47*veins+v*14.);
    c=mix(vec3(.154,.054,.123),vec3(.26,.19,.27),grain);
    c*=exp(-v*8.)*(folds+.36*ray+.07*spec);
    c+=ice*pow(1.-abs(sin(u*314.+v*19.)),11.)*.158*exp(-v*6.);
    c*=mouth;
  }else if(kind<2.5){
    float ridges=.31+.41*abs(sin(u*487.+veins*3.17));
    c=mix(vec3(.052,.113,.17),vec3(.24,.29,.47),nacre);
    c*=.26+.47*ridges+.56*sun+.19*grain;
    c+=ice*(.054+.119*mouth)*salt;
    c+=gold*.15*spec;
  }else if(kind<3.5){
    float crest=pow(1.-v,6.);
    float fracture=pow(1.-abs(sin(uv.x*3.16+uv.y*2.7+.73*veins)),14.)*smoothstep(.51,.76,nacre);
    c=mix(vec3(.022,.045,.091),vec3(.094,.151,.276),nacre*grain)*(.76+sun);
    c+=vec3(.15,.24,.44)*spec*.81;
    c+=mix(ice,gold,.5+.46*sin(rest.x*.51))*crest*(grain*.064+salt*.089+.063*rim);
    c+=vec3(.15,.17,.18)*(salt*.37+fracture*.48+rim*.4);
  }else if(kind<4.5){
    c*=.53+.34*v;
    c+=ice*exp(-v*11.)*(.064+.16*mouth+.17*sin(3.16*t+uvw.w))*sin(3.14159*u);
  }else if(kind<5.5){
    c=mix(vec3(.22,.18,.29),vec3(.92,.76,.52),v)*(.26+.24*sun+.24*rim+.23*grain);
    c+=ice*(spec*.31+.087*rim)*v;
    c*=pow(.71,uvw.w)*(.39+.61*mouth);
  }else if(kind<6.5){
    float s=sign(uvw.w),j=abs(uvw.w)-1.;
    float lock=smoothstep(1.72,2.16,t);
    vec2 r=vec2(cos(u*6.283185),sin(u*6.283185))*sin(v*3.14159);
    r.x+=s*(.37-.36*lock+.036*cos(t*2.+j));r.y+=.047*sin(t*1.51+j);
    float dist=length(r);
    float iris=abs(dist-.59-.083*sin(t*1.6-j));
    float pitch=atan(r.y,r.x);
    vec3 lamp=mix(ice,gold,.5+.5*sin(pitch-.52));
    c=vec3(.008,.013,.022)+.027*nacre;
    float pupil=1.-smoothstep(.09,.157,abs(r.x)*.72+abs(r.y)*.13);
    float sparks=(.26+.75*grain)*(.54+.47*cos(81.*pitch+5.*dist));
    c+=lamp*(exp(-iris*17.)*(1.21+.17*ignite)+.61*exp(-iris*4.71)*sparks);
    c+=lamp*smoothstep(.25,.53,dist)*.078*salt;
    c+=vec3(.83,.99,1.)*exp(-130.*dot(r-vec2(-.19,.23),r-vec2(-.19,.23)));
    c*=1.-pupil*.78;
    float wake=j<.5?smoothstep(1.2,1.61,t):smoothstep(2.02+.055*j,2.24+.041*j,t);
    c*=wake*(.19+.24*lock+.92*ignite);
    c+=ice*exp(-3.*dist)*.21*wake*(1.-ignite);
  }else if(kind<7.5){
    float fold=pow(.5+.5*cos(u*63.+.67*v),4.);
    c=mix(vec3(.061,.25,.33),vec3(.138,.07,.23),v);
    c+=ice*(.186*fold+.13*salt+.09*rim);
    c+=gold*pow(v,11.)*(.25+.48*salt);
    alpha=.4+.25*rim+.15*nacre;
  }else c+=mix(ice,gold,v)*(.38*pow(v,4.)+.054*salt);
  if(kind!=6.){
    if(unveil<.001)discard;
    c*=unveil;
  }
  if(kind==7.){
    if(unveil<.01)discard;
    c*=alpha;
  }
  c*=.81+.13*grain+.067*rim;
  gl_FragColor=vec4(c,1.);
}`;
// Build the paired jaw positions in small batches. Both cameras share
// immutable vertices. A direct seek can finish outstanding work immediately.
let faceBuilder,sharedFace;
export function prepareFace(){
  if(sharedFace)return false;
  const next=(faceBuilder??=exterior()).next();
  if(next.done){sharedFace=next.value;faceBuilder=null;}
  return true;
}
export function createFace(){
  while(prepareFace()){}
  const uniforms={t:{value:0},mouth:{value:0},unveil:{value:0},ignite:{value:0}};
  const head=new T.Mesh(sharedFace,new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms,side:T.DoubleSide}));
  head.name='veilfin-open-jaw';head.frustumCulled=false;
  return {head,pose(t){
    const spring=smoothstep(t,2.15,2.757)**1.84;
    const open=smoothstep(t,2.06,2.49);
    uniforms.t.value=t;
    uniforms.ignite.value=smoothstep(t,2.08,2.32);
    uniforms.unveil.value=.056*smoothstep(t,1.81,2.12)+.96*smoothstep(t,2.15,2.395);
    uniforms.mouth.value=(.018+.98*open)*(1-smoothstep(t,2.694,2.76));
    head.rotation.set(-.032*(1-open),.093*(1-smoothstep(t,1.34,2.17)),
      .046*(1-smoothstep(t,1.65,2.6))+.012*sin(t*4.2));
    return spring;
  }};
}
