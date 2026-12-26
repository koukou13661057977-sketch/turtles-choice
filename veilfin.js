import {coursePose} from './course.js?v=4.0.0-release';
import * as C from './vendor/three.module.js';

// Measured along the spine starting at the tip of the rostrum.
// station x, dorsoventral radius, half breadth, centre height
const frames=[
  [-10,.025,.08,.08],[-9.85,.33,.9,.08],[-9.5,.61,1.56,.08],[-9,.98,2,.07],
  [-8,1.42,2.49,.05],[-6.6,1.93,2.87,.03],[-5,2.14,2.97,0],[-3,2.22,2.86,-.06],
  [-1,2.02,2.59,-.15],[1,1.62,2.12,-.23],[3,1.22,1.52,-.2],[4.6,.86,1,.03],
  [5.7,.56,.71,.43],[6.7,.38,.45,1.02],[7.45,.20,.28,1.38],[8,.02,.03,1.56]
];
const {sin,cos,PI,sqrt}=Math;
const mix=(a,b,t)=>a+(b-a)*t;
function section(x,a,s,extra=0){
  const k=frames.findIndex(row=>row[0]>=x);
  const i=k<0?frames.length-1:Math.max(1,k);
  const m=frames[i-1],n=frames[i],t=C.MathUtils.clamp((x-m[0])/(n[0]-m[0]),0,1);
  const h=mix(m[1],n[1],t),r=mix(m[2],n[2],t),y=mix(m[3],n[3],t);
  const folds=.035*Math.sin(a*58+.8*x)*C.MathUtils.smoothstep(a,1.75,2.2)*Math.min(1,r*.7);
  return [x,y+cos(a)*(h+extra+folds),s*sin(a)*(r+extra+folds)];
}

// Two draw calls, one opaque skin and one translucent membrane.
function surfaces(){
  const pos=[],attr=[],indices=[];
  function* patch(part,n,m,sample){
    const first=pos.length/3;
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      if(i===0&&j&&j%14===0&&n>60)yield;
      const u=i/n,v=j/m;
      pos.push(...sample(u,v));
      attr.push(u,v,part);
      if(i&&j){
        const a=first+j*(n+1)+i;
        indices.push(a-n-2,a-n-1,a,a-n-2,a,a-1);
      }
    }
  }
  function finish(){
    const g=new C.BufferGeometry();
    g.setAttribute('position',new C.Float32BufferAttribute(pos,3));
    g.setAttribute('skinUV',new C.Float32BufferAttribute(attr,3));
    g.setIndex(indices);
    return g;
  }
  return {patch,finish};
}
function* anatomy(){
  const flesh=surfaces(),veil=surfaces();
  for(const s of [-1,1]){
    yield* flesh.patch(0,112,44,(u,v)=>section(-10+18*u**1.3,v*PI,s));
    yield;
    // Three overlapping ridged shields. Their lower edge clears the hidden eye.
    for(let plate=0;plate<3;plate++){
      yield* flesh.patch(1,40,20,(u,v)=>{
        const a=v*(1.45-.24*plate-.31*u+.032*sin(u*16+plate));
        const x=mix([-10,-5.4,-3][plate],[-3.6,-1.05,2.65][plate],u)
          -v*v*(.98*u+.35*plate)+.06*cos(11*v);
        return section(x,a,s,.05+.08*(2-plate)+.08*sin(PI*u)+.035*sin(v*31));
      });
    }
    // Baleen follows the snout, independent of the flexible pectoral veil.
    yield* flesh.patch(2,48,10,(u,v)=>{
      const x=-9.99+4.14*u;
      return section(x,1.78-.11*u+.31*(v-.5)*sqrt(1-u),s,.052+.065*(2*v-1)**4);
    });
    yield* flesh.patch(3,24,12,(u,v)=>section(-5.98+.115*cos(2*PI*u)*sin(PI*v),1.39+.05*cos(PI*v),s,.036+.075*sin(2*PI*u)*sin(PI*v)));
    yield* veil.patch(4,180,30,(u,v)=>{
      const ray=PI*2*18*u,reach=v*(1+.034*cos(ray)+.012*sin(ray*2));
      const x=-5.15+1.7*u+reach*(1.8+9.4*u+u*u*2.1);
      const z=2.65+reach*(3.85+1.25*sin(PI*u*1.65)-2.15*u);
      const y=-.27-reach*(2+1.46*sin(PI*u*1.35)-.85*u)
        +.115*sin(ray+.65*reach)*reach+.58*sin(reach*PI)*cos(6*u);
      return [x,y,s*z];
    });
    yield* veil.patch(5,32,20,(u,v)=>{
      const w=sin(PI*v)**.75;
      return [6.7+v*3.65+(u-.5)*w*2.48,1.05+v*1.56+.23*sin(u*27)*w,
        s*(.11+v*2.2+(1-u)*w*1.04)];
    });
  }
  for(const side of [-1,1]){
    yield;
    // Gill covers, abrasion on the shoulder, parallel jaw folds and a
    // separate luminous rim grazing the near edge of the membrane.
    for(let j=0;j<6;j++){
      yield* flesh.patch(6,20,7,(u,v)=>{
        const x=-6.61+j*.315-.47*sin(PI*u)+.16*v;
        const a=1.29+.92*u+.061*j;
        return section(x,a,side,.023+.084*sin(PI*v)*sin(PI*u));
      });
    }
    yield;
    for(let j=0;j<13;j++){
      yield* flesh.patch(7,42,6,(u,v)=>{
        const a=2.024+j*.081+.046*v;
        return section(-9.94+10.67*u,a,side,.017+.033*sin(PI*v)*sin(PI*u));
      });
    }
    for(let j=0;j<5;j++){
      yield* flesh.patch(8,17,8,(u,v)=>{
        const a=1.11+j*.142+.049*sin(PI*u)*v+.31*u;
        const x=-8.12+.27*j+1.54*u+.036*sin(19*u);
        return section(x,a,side,.18+.029*sin(PI*v));
      });
    }
  }
  yield;
  return [flesh.finish(),veil.finish()];
}

const swim=`
uniform float t,tuck;
attribute vec3 skinUV;
varying vec3 uvPart,rest,eye;
void main(){
  vec3 p=position;
  uvPart=skinUV;
  rest=p;
  float tail=smoothstep(-6.,10.,p.x);
  float cycle=t*1.19-p.x*.41;
  p.z+=tail*tail*1.63*sin(cycle)+tail*.41*sin(.81*t-.58*p.x);
  if(skinUV.z==6.)p.z+=sign(p.z)*sin(3.14159*skinUV.x)*.072*(.56+.44*sin(t*2.3+p.x*1.73));
  if(skinUV.z==3.)p.x+=.064*sin(.84*t);
  p.y+=tail*(.26+.56*tail)*sin(cycle+.94);
  if(skinUV.z==4.){
    float a=skinUV.y;
    float w=1.25*t-3.7*a-4.2*skinUV.x;
    p.y+=a*(1.07*sin(w)+.31*sin(w*2.+a));
    p.z+=sign(position.z)*a*.39*cos(w);
    p.x+=a*.25*cos(w);
    // Draw the side veils under the belly as the animal banks over the swimmer.
    float fold=tuck*smoothstep(0.,.7,a);
    p.y=mix(p.y,-1.23+.44*sin(w)+1.09*tail,fold);
    p.z=mix(p.z,sign(p.z)*(.61+.55*cos(w)),fold);
    p.x-=4.*a*fold;
  }
  vec4 mv=modelViewMatrix*vec4(p,1.);
  eye=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

const skin=`
uniform float t,unveil,exposure,fade;
varying vec3 uvPart,rest,eye;
float rand2(vec2 p){
  vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float cell(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(rand2(i),rand2(i+vec2(1,0)),f.x),mix(rand2(i+vec2(0,1)),rand2(i+1.),f.x),f.y);
}
float filament(float x,float w){
  float aa=max(.002,fwidth(x));
  return (1.-smoothstep(w,w+aa,abs(fract(x+.5)-.5)))*w/(w+.53*aa);
}
void main(){
  vec2 uv=uvPart.xy;
  float u=uv.x,v=uv.y;
  vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
  vec3 viewDir=normalize(-eye);
  float rim=pow(1.-abs(dot(n,viewDir)),2.);
  float key=max(0.,dot(n,normalize(vec3(-.4,.9,.45))));
  float spec=pow(max(0.,dot(reflect(-viewDir,n),normalize(vec3(-.4,.9,.45)))),11.);
  vec2 p=vec2(rest.x,v*6.);
  float grain=cell(p*38.);
  float nacre=cell(p*1.8+cell(p*4.)*.57);
  float crack=pow(1.-abs(cell(p*4.6+grain*.19)-.45),14.);
  vec3 gold=vec3(1.9,.74,.19),ice=vec3(.08,1.18,1.53);
  vec3 base=vec3(.01,.02,.05),light=vec3(0.);
  float alpha=1.;
  if(unveil<.15){
    // In the distance the gills, shell plates and filaments merge
    // into the body. Do not blend every hidden fold through its silhouette.
    if((uvPart.z>.5&&uvPart.z<3.5)||uvPart.z>5.5)discard;
    base=vec3(0.);
  }else if(uvPart.z<.5){
    base=mix(vec3(.007,.009,.037),vec3(.036,.128,.21),nacre);
    base*=.6+grain*.49;
    base+=ice*crack*.025;
    float scales=cell(p*10.+sin(p.yx*24.)*.17);
    base+=ice*.038*pow(1.-abs(scales-.55),19.);
    // UVs wrap both sides so a plate never floats off a flexing body.
    if(exposure>0.)for(int k=0;k<8;k++){
      float i=float(k),s=pow(.816,i);
      vec2 d=vec2(rest.x-(-3.49+12.8*(1.-s)),(v-.504)*5.7);
      d.y+=.18*d.x;
      d/=vec2(1.015*s,.57*sqrt(s));
      float r=length(d)*(1.+.047*sin(2.23*t-.58*i));
      // The two end spots never overlap. Skip scattering from distant organs.
      if(r>2.75)continue;
      float pulse=.63+.37*cos(1.63*t-.78*i);
      float core=smoothstep(.7,.99,r);
      float arc=smoothstep(-.21,.51,d.y-d.x*.87);
      float ring=abs(r-1.);
      base*=.13+.87*core;
      float b=exp(-ring*10.)+.49*exp(-ring*3.42)*nacre+.13*crack*exp(-ring);
      // Narrow amber rays grow only around lit organs and are attenuated at
      // distance so they never draw a regular row of spokes on the flank.
      float phase=atan(d.y,d.x);
      float streak=pow(.5+.5*sin(phase*61.+nacre*4.+.26*sin(phase*37.)),6.);
      float arcGlow=streak*exp(-ring*6.4)*(.48+.52*grain)*smoothstep(.52,1.,pulse);
      light+=exposure*pulse*mix(ice,gold,arc)*(b+1.2*exp(-ring*35.)+arcGlow*.91)*(.5+grain*.5+scales*.48);
    }
  }else if(uvPart.z<1.5){
    float scratches=smoothstep(.93,.99,cos(32.*rest.x+16.*rest.z+3.*grain+.87*sin(rest.x*4.)))*smoothstep(.32,.86,nacre);
    float edge=max(smoothstep(.78,1.,v),smoothstep(.91,1.,u));
    base=mix(vec3(.028,.04,.106),vec3(.14,.11,.23),nacre)+grain*.025;
    base+=vec3(.24,.225,.22)*edge*(grain+.3*crack);
    base+=ice*(crack*.08+rim*.16)+gold*.015*smoothstep(.7,.93,grain);
    light+=ice*.07*edge+vec3(.052,.042,.032)*scratches;
  }else if(uvPart.z<2.5){
    float lip=smoothstep(.36,.42,abs(v-.5));
    base=mix(vec3(.004,.007,.016),vec3(.078,.067,.18),lip);
    light=vec3(.72,.54,.38)*.46*filament(u*57.,.072)*sin(v*3.14)*(.6+.4*sin(u*3.14));
  }else if(uvPart.z<3.5){
    base=vec3(.002,.002,.008);
    vec2 cornea=vec2((u-.25)*2.,v-.5);
    cornea.x+=.06*sin(.77*t);
    light=gold*.29*filament(length(cornea)-.19,.015)+ice*.49*exp(-120.*dot(cornea-.066,cornea-.066));
  }else if(uvPart.z>7.5){
    base=mix(vec3(.045,.024,.047),vec3(.087,.121,.16),grain);
    light=vec3(.09,.41,.49)*.28*pow(sin(3.14159*v),4.);
  }else if(uvPart.z>6.5){
    base=vec3(.013,.046,.079)*(.74+grain+.41*sin(6.28*v));
    light=ice*.026*crack;
  }else if(uvPart.z>5.5){
    base=mix(vec3(.007,.011,.026),vec3(.04,.11,.21),v);
    light=ice*.19*(1.-smoothstep(.02,.17,v))*sin(3.14159*u)*(.52+.47*sin(2.3*t+rest.x*1.73));
  }else{
    float ray=uvPart.z<4.5?18.:7.;
    float rib=filament(u*ray,.009);
    float branch=filament(u*ray+v*v*3.+.23*nacre,.013);
    float second=filament(u*ray*3.1+v*4.3+1.76*nacre+.36*sin(v*13.),.024);
    float hairline=filament(u*ray*8.+v*11.4+sin(6.7*v)+.41*sin(22.*u+.95*v),.016);
    float opal=.5+.5*cos(v*19.-4.*u+.9*t+2.*nacre);
    float gauze=cell(vec2(u*89.+v*13.,v*13.+sin(19.*u)));
    float arc=pow(max(0.,1.-abs(gauze-.54)),18.);
    float edge=smoothstep(.91,1.,v);
    float lobes=sin(u*ray*6.283+v*.7);
    base=mix(vec3(.008,.103,.21),vec3(.05,.023,.14),v+.14*lobes);
    base+=vec3(.08,.085,.2)*(lobes*.21+.21+crack*.35+rim*1.4);
    base+=ice*nacre*.108;
    vec3 rimColor=mix(ice,vec3(.91,.34,1.39),smoothstep(.48,.97,v+.12*nacre));
    base*=.62+gauze*.41;
    light=rimColor*(rib*.64+branch*.19+.035*edge+.41*crack*edge);
    light+=rimColor*(second*.15+hairline*.26+arc*edge*.26)*(.36+.74*opal);
    light+=ice*opal*.16*(1.-v)*(.19+nacre);
    light+=gold*.16*arc*smoothstep(.83,.99,v);
    float beacon=length(vec2(fract(u*ray+.5)-.5,(v-.989)*4.));
    float turn=.1+.9*smoothstep(-.34,.51,cos(1.73*t-u*5.6));
    light+=gold*(exp(-beacon*15.)*6.+edge*.033)*(.29+.71*turn);
    alpha=.57+.27*rim+.13*nacre+.22*rib+.2*edge;
  }
  vec3 col=base*(.52+.87*key)+.22*spec*vec3(.54,.78,1.)+light;
  if(unveil>.15&&unveil<.22){
    // A thin ridge of photophores breaks the surface of the dorsal plates.
    // Seen from above, these are the only landmarks on a moving shadow.
    float mist=smoothstep(28.,111.,-eye.z);
    float s=clamp((rest.x+6.6)*.093,0.,1.);
    float line=abs(rest.z)-(.94+.56*sin(4.7*s)+.23*cos(15.*s));
    float organ=fract((s+.22*s*s)*7.6)-.5;
    float radius=length(vec2(organ*1.28,line));
    float beat=.5+.5*sin(2.*t-s*7.);
    float pattern=(1.-smoothstep(.9,1.,s))*smoothstep(0.,.09,s)*smoothstep(.82,1.45,rest.y);
    float halo=(2.2*exp(-radius*27.)+.18*exp(-radius*5.))*pattern;
    vec3 ink=mix(vec3(.0011,.0031,.009),vec3(.003,.008,.022),mist);
    col=ink*(.71+.23*key+.1*grain)+vec3(.002,.008,.022)*rim;
    col+=ice*halo*(.29+.57*beat)*exposure+.035*light*step(uvPart.z,.5);
    float veil=smoothstep(.034,.35,-normalize(eye).y);
    float organ2=fract((rest.x+6.4)*.61+.18*sin(rest.x))-.5;
    float radius2=length(vec2(organ2*1.38,(v-.27)*6.28));
    float mote=(1.-smoothstep(-1.4,1.6,rest.x))*smoothstep(-9.,-6.9,rest.x);
    float phase=.58+.36*sin(t*2.57+rest.x*1.25);
    col+=ice*(.87*exp(-radius2*31.)+.077*exp(-radius2*7.6))*mote*phase*step(uvPart.z,1.5);
    col+=ice*.018*rim*key;
    alpha*=(.84-.46*mist)*(.03+.97*veil);
  }else if(unveil<.15){
    float early=1.-smoothstep(.001,.103,unveil);
    float haze=smoothstep(30.,157.,-eye.z);
    float lightAbove=smoothstep(-.42,.47,-viewDir.y);
    vec3 water=mix(vec3(.00093,.0022,.0077),vec3(.0029,.0096,.0164),early);
    vec3 fog=mix(vec3(.0014,.0062,.023),vec3(.004,.017,.029),early);
    col=water*(.71+.32*lightAbove+.064*grain)+fog*(.14+.69*lightAbove)*haze;
    // Only the dorsal line catches blue light. Its intensity follows the
    // arched back as the swimmer banks, with no visible face at this range.
    float high=smoothstep(-.44,1.82,rest.y);
    float crest=pow(clamp(dot(n,normalize(vec3(-.12,.87,-.49))),0.,1.),1.64);
    float mottled=.34+.44*nacre+.14*grain+.08*crack;
    float grazing=(.78*rim+.73*crest+.16*key)*high;
    vec3 sky=mix(vec3(.014,.054,.129),vec3(.017,.063,.093),early);
    col+=sky*mottled*grazing*(1.-.47*early);
    if(uvPart.z>3.5){
      float foldLine=cos(u*113.+v*2.+.32*nacre);
      float thread=(.32+.23*foldLine+.45*rim)*(.21+.79*pow(v,3.));
      col+=vec3(.0021,.009,.033)*thread*(1.-.78*early)*mottled;
      col+=sky*.116*pow(v,9.)*(.31+.69*rim);
    }else col*=.78+.18*early;
    alpha=1.;
  }else{
    // A grazing light crawls along the ridges. A matte, dark centre
    // makes the old scars and the bands under the skin readable.
    float salt=clamp((nacre-.38)*2.57,.0,1.);
    float crest=smoothstep(.41,1.12,rest.y);
    float furrow=abs(fract(v*20.+.97*nacre+rest.x*.194)-.5);
    float ridge=exp(-furrow*21.)*salt;
    float flicker=.52+.48*sin(rest.x*.93+t*.96+.61*nacre);
    float shine=.5+.5*cos(rest.z*3.4+rest.x*.7+.73*t);
    vec3 cold=vec3(.003,.064,.119);
    float frost=exp(-abs(rest.z-.19*sin(rest.x*3.))*3.9)*crest;
    float star=length(vec2(fract((rest.x+.035)*1.03)-.5,abs(rest.z)-.7-.23*cos(.91*rest.x)));
    float spark=(exp(-star*26.)+.17*exp(-star*5.))*(.07+.93*pow(flicker,3.))*crest;
    col*=mix(vec3(.34,.52,.62),vec3(.104,.212,.36),crest);
    col+=cold*(crest*(.21+.45*shine+.22*ridge+.47*frost)*(.31+.69*salt)+.45*ridge);
    col+=vec3(.11,.83,1.07)*spark*exposure;
    col+=light*(.29+.18*rim)*smoothstep(.91,1.6,length(light));
    col=mix(vec3(.002,.005,.012)+rim*vec3(.009,.019,.03),col,unveil);
    float haze=smoothstep(24.,96.,-eye.z);
    col=mix(col,vec3(.002,.008,.016),.83*haze);
  }
  gl_FragColor=vec4(col,clamp(alpha,0.,1.)*fade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// Distant silhouettes, the long crossing and the gentle ending all use the same
// immutable stereo geometry. Each shot owns its own shader and pose.
let sharedAnatomy,bodyBuilder;
export function prepareVeilfin(){
  if(sharedAnatomy)return false;
  const next=(bodyBuilder??=anatomy()).next();
  if(next.done){sharedAnatomy=next.value;bodyBuilder=null;}
  return true;
}
export function createVeilfinModel(){
  const group=new C.Group();
  group.name='Veilfin';
  const uniforms={t:{value:0},unveil:{value:1},exposure:{value:1},fade:{value:1},tuck:{value:0}};
  while(prepareVeilfin()){}
  const helpers=[];
  sharedAnatomy.forEach((geometry,i)=>{
    const material=new C.ShaderMaterial({uniforms,vertexShader:swim,fragmentShader:skin,
      side:C.DoubleSide,transparent:true,depthWrite:i===0,forceSinglePass:true});
    const mesh=new C.Mesh(geometry,material);
    mesh.name=i?'veilfin-membranes':'veilfin-carapace';
    mesh.renderOrder=i-5;
    group.add(mesh);
    // At a distance, many semi-transparent folds previously blended into
    // black stripes as the animal faded. Resolve the nearest silhouette just
    // once for those two passes. Transparent order keeps the sky behind it.
    const shell=new C.Mesh(geometry,new C.ShaderMaterial({
      uniforms,vertexShader:swim,fragmentShader:`
        varying vec3 uvPart;
        void main(){
          if((uvPart.z>.5&&uvPart.z<3.5)||uvPart.z>5.5)discard;
          gl_FragColor=vec4(0.);
        }`,
      side:C.DoubleSide,transparent:true,forceSinglePass:true,depthWrite:true,colorWrite:false
    }));
    shell.renderOrder=-8+i;shell.name='distant-silhouette';shell.visible=false;
    helpers.push(shell);group.add(shell);

  });
  return {group,update(time,unveil=1,spots=1,fade=1,tuck=0){
    uniforms.t.value=time;
    for(const mesh of helpers)mesh.visible=unveil<.15;
    uniforms.unveil.value=unveil;
    uniforms.exposure.value=spots;
    uniforms.fade.value=fade;
    uniforms.tuck.value=tuck;
  }};
}

// The two distant sightings are placed in separate water layers. Keep the
// angular size stable on a phone and a projector, but never chase lateral
// player movements. The near pass uses its full physical dimensions.
const ss=C.MathUtils.smoothstep;
function pulse(time,from,to,edge=1){
  return ss(time,from,from+edge)*(1-ss(time,to-edge,to));
}
export function veilfinPass(stage,t){
  if(stage===7&&t>=28.2&&t<30.1){
    const u=(t-28.2)/1.9;
    return {id:'shadow',d:33.5+4*u,across:-.404+.213*u,up:.164+.058*u,width:.179,
      angle:PI,roll:-.038,bank:.13,fade:pulse(t,28.2,30.1,.39)*.39,
      skin:.002,lamps:0,fold:.59,speed:1.36};
  }
  if(stage===8&&t>=33.7&&t<38.2){
    const u=(t-33.7)/4.5;
    return {id:'crossing',d:34-4*u,across:.32-.64*u,up:.146+.070*sin(PI*u),width:.475,
      angle:-.035,roll:-.025,bank:-.13,fade:pulse(t,33.7,38.2,1.08)*.54,
      skin:.061,lamps:0,fold:.33,speed:.98};
  }
  if(stage===9&&t>=23&&t<46){
    const u=(t-23)/23,w=sin(u*PI),dip=ss(u,.62,1);
    // One unbroken passage. The leading edge of the mantle curls under the
    // observer, followed by the dorsal plates and a trailing filament.
    return {id:'underside',x:136-278*u,y:-41+16*w-11*dip,z:-42+18*w-20*dip,
      angle:-.28+.09*w,roll:.043-.091*dip,bank:-.14+.21*sin(u*PI*2),
      fade:pulse(t,23,46,2.07),skin:.58+.29*w,lamps:.45+.45*w,fold:.045,speed:.64};
  }
  return null;
}

// Hydrodynamic footprint of the live mesh. A tail trace is evaluated from
// its original station, so looking around, pausing or seeking never moves it.
export function passageField(body,p,stage,time,soft){
  if(!p)return null;
  body.updateWorldMatrix(true,false);
  const map=(x,y,z)=>new C.Vector3(x,y,z).applyMatrix4(body.matrixWorld);
  const reach=p.id==='underside';
  const head=map(-9.25,0,0),tail=map(7.34,1.32,.18),vector=tail.clone().sub(head);
  const center=map(-1,.22,0),mid=vector.lengthSq();
  const lamps=[];
  if(reach)for(let i=0;i<8;i++){
    const s=.816**i,x=-3.49+12.8*(1-s),k=C.MathUtils.clamp((x+6)/16,0,1);
    const u=k*k*(3-2*k),phase=time*p.speed;
    const wobble=u*u*1.63*sin(phase*1.19-x*.41)+u*.41*sin(.81*phase-.58*x);
    // The upper, camera-facing chain of flank lights.
    const rim=section(x,.504*PI,1);
    lamps.push({at:map(x,rim[1],rim[2]+wobble),
      power:p.lamps*p.fade*(.63+.37*cos(1.63*phase-.78*i))});
  }
  const intensity=p.fade*(soft?.54:1);
  function away(point,out){
    const t=C.MathUtils.clamp(((point.x-head.x)*vector.x+(point.y-head.y)*vector.y+(point.z-head.z)*vector.z)/mid,0,1);
    return out.copy(point).sub(head).addScaledVector(vector,-t);
  }
  return {head,tail,center,vector,reach,lamps,intensity,away};
}

// A piece of disturbed water is left at each sampled station. Newer spirals
// are tighter, older ones open, rise and disperse. Re-evaluating centres at
// past route stations keeps the wake behind the animal at a fixed instant.
export function createWake(scene){
  const count=1120,g=new C.BufferGeometry();
  const seed=new Float32Array(3*count),centers=Array.from({length:7},()=>new C.Vector4());
  let key=733809;
  const roll=()=>((key=Math.imul(1664525,key)+1013904223>>>0)/4294967296);
  for(let i=0;i<seed.length;i++)seed[i]=roll();
  g.setAttribute('position',new C.BufferAttribute(seed,3));
  const uniforms={centers:{value:centers},elapsed:{value:0},power:{value:0}};
  const mat=new C.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:C.AdditiveBlending,
    vertexShader:`
      uniform vec4 centers[7];uniform float elapsed,power;
      varying float alpha,icy;
      void main(){
        vec3 seed=position;
        float age=seed.x*5.97;
        int i=int(floor(age));
        vec4 trail=mix(centers[i],centers[i+1],fract(age));
        float inset=seed.y*2.-1.;
        float turn=elapsed*1.38+seed.z*6.283185+2.5*age+.68*inset;
        float r=1.3+age*.71+seed.y*3.9;
        vec3 pt=trail.xyz+vec3(inset*6.8+r*sin(turn),r*cos(turn)+age*.93,r*.47*sin(turn)+inset*3.1);
        vec4 mv=viewMatrix*vec4(pt,1.);
        gl_Position=projectionMatrix*mv;
        float d=-mv.z;
        alpha=trail.w*(1.-smoothstep(2.1,6.,age))*smoothstep(.01,.62,age)*power*
          smoothstep(1.,6.,d)*(1.-smoothstep(47.,82.,d))*(.21+.62*seed.y);
        icy=step(.76,seed.z);
        gl_PointSize=clamp((36.+28.*seed.y+icy*61.)/max(d,.5),1.2,18.);
      }`,
    fragmentShader:`
      varying float alpha,icy;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;float d=dot(p,p);
        float fleck=exp(-d*4.)+icy*.28*exp(-abs(d-.47)*13.);
        gl_FragColor=vec4(mix(vec3(.31,.62,.77),vec3(.83,.93,1.),icy),alpha*fleck);
      }`
  });
  const cloud=new C.Points(g,mat),frame=new C.Object3D(),p=new C.Vector3(),rot=new C.Euler();
  cloud.name='tail-eddies';cloud.frustumCulled=false;cloud.renderOrder=6;scene.add(cloud);
  function update(stage,time,soft,high){
    cloud.visible=stage===9&&time>32.4&&time<51.99;
    if(!cloud.visible)return;
    g.setDrawRange(0,high?count:470);
    uniforms.elapsed.value=time;uniforms.power.value=soft?.27:.79;
    for(let i=0;i<centers.length;i++){
      const t=C.MathUtils.clamp(time-i,23,45.9999),a=veilfinPass(9,t);
      coursePose(frame,9,t);frame.updateMatrixWorld();
      const quiet=soft?.81:1;
      // Inner edge of the return flow above the trailing ribbon.
      p.set(7.45*10,1.51*8.2,(1.33+.8*sin(t*a.speed*1.19-3.1))*6.75);
      p.multiplyScalar(quiet).applyEuler(rot.set(a.bank,a.angle,a.roll,'YXZ'));
      p.x+=a.x;p.y+=a.y+3.2;p.z+=a.z-(soft?12:0);
      // Water rolls up over the ribbon. The upper edge of the return
      // current is displaced towards the axis of the departing jet.
      p.x=23*Math.tanh(p.x/41);
      p.y=p.y*.23-2.04;
      p.z=-32+.35*p.z;
      p.applyMatrix4(frame.matrixWorld);
      centers[i].set(p.x,p.y,p.z,a.fade*ss(t,32.4,36.7));
    }
  }
  return {cloud,update,hide(){cloud.visible=false;}};
}

export function createVeilfin(scene){
  let animal;
  function hide(){if(animal)animal.group.visible=false;}
  function prepare(){
    if(!animal){animal=createVeilfinModel();scene.add(animal.group);hide();}
    return animal;
  }
  return {hide,prepare,update(dt,model,info){
    const {stage,time:t,soft,camera}=info,p=veilfinPass(stage,t);
    if(!p)return hide();
    const body=prepare().group;
    body.visible=true;
    if(p.d){
      // Keep the crossing inside the gap in the rock. A very wide
      // viewport otherwise puts the head beyond the far trench wall.
      const aspect=camera?.aspect??16/9;
      const first=model.view==='first';
      const depth=p.d*Math.min(1,(16/9)/aspect)*(first?1:.89);
      const height=2*depth*Math.tan((camera?.fov??63)*PI/360);
      const width=height*aspect;
      const scale=width*p.width/20.5;
      body.position.set(p.across*width,p.up*height,-depth);
      if(camera)body.position.applyQuaternion(camera.quaternion);
      // Anchor to the route centre, independent of player input. In chase
      // view the passage now stays below the timer on landscape phones.
      body.position.y+=first?.19:4.5+.008*height;
      body.position.z+=first?2.94:12;
      body.scale.set(scale,.79*scale,.59*scale);
    }else{
      const scale=soft?.81:1;
      body.position.set(p.x,p.y,p.z-(soft?12:0));
      body.scale.set(10*scale,8.2*scale,6.75*scale);
    }
    body.rotation.set(p.bank,p.angle,p.roll,'YXZ');
    animal.update(t*p.speed,p.skin,p.lamps,p.fade*(soft?.72:1),p.fold);
    return passageField(body,p,stage,t,soft);
  }};
}
