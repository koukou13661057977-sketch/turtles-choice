import {blockedRay} from './acoustics.js?v=4.0.0-release';
import {localGlow,makeRadiance} from './radiance.js?v=4.0.0-release';
import * as T from './vendor/three.module.js';
import {meshKit,randomSource} from './marine.js?v=4.0.0-release';
import {coast,depth} from './relief.js?v=4.0.0-release';
import {ROUTE_SPEED,fixTerrain,anchor} from './course.js?v=4.0.0-release';
import {whalefall,trench} from './trench.js?v=4.0.0-release';
import {blueGarden,fault} from './thermal.js?v=4.0.0-release';
import {harbour} from './harbour.js?v=4.0.0-release';
import {shaft} from './lighting.js?v=4.0.0-release';
const {sin,cos}=Math;
const {smoothstep,clamp}=T.MathUtils;
const waters=[
 [0x1284aa,0x4ac9d2,0x123d60,-.46,.69],[0x126061,0x90de77,0x0c3f4a,-.35,.51],[0x124688,0x70eefe,0x103453,-.43,.5],
 [0x06416c,0xf59033,0x011335,-.62,.51],[0x0a4547,0x7ee2bb,0x031828,-.23,.71],
 [0x091535,0x1866a1,0x01041d,.26,.89],[0x182e40,0x2c6084,0x090d19,-.18,.85],
 [0x163a4e,0x6a96a9,0x04121f,-.21,.8],[0x09203f,0x244a7f,0x010212,.09,.56],[0x030b16,0x063449,0x01010a,.09,.26]
];
const vec=c=>new T.Vector3((c>>16)/255,((c>>8)&255)/255,(c&255)/255);
const common=localGlow+`
uniform float t;
uniform vec4 front,spine;
uniform vec3 horizon,lightColor,abyss;
vec3 fromSpine(vec3 pos){
  vec3 d=pos-front.xyz;
  return d-spine.xyz*clamp(dot(d,spine.xyz)/max(.001,dot(spine.xyz,spine.xyz)),0.,1.);
}
vec3 wash(vec3 pos,float gain){
  if(front.w<.0001)return vec3(0.);
  vec3 dir=fromSpine(pos);
  float r=length(dir);
  float push=front.w*gain*(1.-smoothstep(4.,19.+38.*spine.w,r));
  vec3 norm=dir/max(.11,r),along=normalize(spine.xyz);
  return (norm*.87-along*.62+cross(along,norm)*sin(r*.36-t*2.7)*1.32)*push;
}

uniform vec2 source;
uniform float zone,soft,wind,pulse,crush,afterglow;
varying vec3 w;
float hash(vec3 p){
  p=fract(p*.1031);p+=dot(p,p.zyx+33.33);return fract((p.x+p.y)*p.z);
}
float noise3(vec3 p){
  vec3 f=fract(p);p=floor(p);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(p),hash(p+vec3(1,0,0)),f.x),mix(hash(p+vec3(0,1,0)),hash(p+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(p+vec3(0,0,1)),hash(p+vec3(1,0,1)),f.x),mix(hash(p+vec3(0,1,1)),hash(p+1.),f.x),f.y),f.z);
}
vec3 ambientWater(vec3 d){
  vec3 c=mix(abyss,horizon,smoothstep(-.86,.22,d.y));
  vec2 uv=d.xy/(.73+abs(d.z)*.27);
  float r=length(uv-source);
  float slope=(uv.x-source.x)/max(.24,1.26-uv.y);
  float bands=.87+.066*sin(slope*78.+.53*sin(t*.37))+.048*sin(slope*146.-t*.32)+.061*sin(27.*slope+t*.17);
  float glow=exp(-r*r*(zone<4.5?3.3:5.8));
  if(zone<2.5)return horizon;
  if(zone<3.5){
    float high=smoothstep(.11,.59,uv.y);
    vec2 v=vec2(d.x,d.z)/max(.115,d.y)*14.;
    v+=cameraPosition.xz;
    float ripple=sin(v.y*2.76+sin(v.x*1.85+sin(v.y*.85)+t*.76)+sin(v.x*4.1-v.y*.57+t*.46)*.75);
    float noise=noise3(vec3(v*.42,t*.38));
    float shine=smoothstep(.22,.96,noise+.19*ripple);
    float flares=.33*high+.93*high*shine;
    glow=.89*glow+exp(-r*r*22.)+.24*exp(-r*.7);
    c=mix(c,c*vec3(.55,.78,.91),high);
    c+=vec3(.03,.27,.31)*flares*.57;
    float glitter=pow(max(.0,.51+.49*sin(2.54*v.y+sin(3.*v.x)+noise*8.2)),4.5);
    float seams=smoothstep(.7,.93,noise+.21*ripple)*high;
    float pool=glow*bands+flares*(1.07*glow+.034);
    c+=lightColor*(.68*pool+.42*high*glow+.35*glitter*seams)*afterglow;
    c+=vec3(1.,.5,.15)*(glitter*1.47+.07)*flares*pow(glow,1.6)*afterglow;
    c+=vec3(.87,.29,.04)*seams*(.37+.75*glow)*afterglow;
    c+=vec3(.19,.047,.002)*pow(max(0.,bands),5.)*glow*afterglow;
    float amber=afterglow*smoothstep(.025,.51,uv.y)*smoothstep(-.42,.62,-uv.x);
    c*=mix(vec3(1.),vec3(1.27,.87,.61),amber);
    c+=vec3(.149,.013,.004)*amber*seams;
    c*=.31+.69*afterglow;
  }else{
    c+=lightColor*glow*bands*(zone<4.5?.68:zone<7.5?.53:.41);
    c+=lightColor*.048*(bands-.76)*smoothstep(-.4,.42,d.y);
    if(zone>4.5&&zone<5.5){
      c*=1.-.18*crush;
      c+=vec3(.042,.113,.154)*crush;
      // A distant layer of blue plankton lifts and splits over the open gaps.
      vec3 cloudPos=(cameraPosition+38.*d)*vec3(.056,.124,.046);
      float veil=noise3(cloudPos+vec3(t*.066,t*.038,0.));
      float threads=noise3(cloudPos*2.21+vec3(0.,.4*veil,-.058*t));
      float haze=smoothstep(.52,.92,.71*veil+.47*threads)*smoothstep(-.21,.51,abs(d.y));
      c+=mix(vec3(.035,.154,.29),vec3(.16,.038,.33),threads)*haze*(1.-crush)*.68;
      c+=vec3(.29,.172,.056)*afterglow*exp(-4.1*dot(uv-vec2(.13,-.24),uv-vec2(.13,-.24)));
    }
    if(zone>5.5&&zone<6.5)c+=pulse*vec3(.36,.084,.016)*exp(-3.*abs(d.y+.2));
    if(zone>7.5)c*=1.-(zone<8.5?.41:.81)*crush;
    if(front.w>0.){
      vec3 mist=cameraPosition+32.*d;
      c*=1.-.85*bodyShade(mist);
      c+=seaLight(mist)*.09;
    }
  }
  return c+soft*vec3(.045,.084,.105);
}`;
const vertex=`
attribute vec3 tidal,pigment;attribute vec2 motion;
varying vec3 albedo,p;
varying float emissive;
void main(){
  p=tidal;albedo=pigment;emissive=motion.x;
  vec3 a=p;
  if(motion.y>0.){
    float flow=.23*sin(t*1.53+p.z*.97+p.y*.28)+.14*cos(t*.8+p.x*.7)+.34*wind;
    if(zone<1.5)flow+=.33*sin(p.z*.23+t*.73+p.y*.26);
    if(zone>2.5&&zone<3.5)flow+=.44*wind;
    if(zone>3.5&&zone<4.5)flow*=.47;
    if(zone>5.5&&zone<6.5){
      a.y-=motion.y*pulse;
      a.x+=.21*motion.y*(1.-pulse)*sin(t*2.42+p.x*1.86+p.z);
    }
    else a.x+=motion.y*flow;
  }
  w=position+(a-p);
  if(front.w>0.&&motion.y>0.)w+=wash(w,motion.y*.39);
  if(zone>5.5&&zone<6.5&&pulse>0.&&soft<.5){
    float heat=pulse*exp(-abs(p.y+2.7)*.19)*smoothstep(4.,12.,distance(w,cameraPosition));
    w.x+=.079*heat*sin(4.*w.y-7.*t+1.86*p.x);
    w.y+=.061*heat*cos(w.x*2.11+8.*t+w.z);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const fragment=`
varying vec3 albedo,p;
varying float emissive;
void main(){
  vec3 outTint=albedo;vec3 n=normalize(cross(dFdx(w),dFdy(w)));
  vec3 d=w-cameraPosition;
  float dist=length(d);
  float rim=pow(max(0.,1.-abs(dot(n,normalize(d)))),2.8);
  float sun=max(dot(n,normalize(vec3(source.x*1.61,1.,-.38))),0.);
  float bounce=max(0.,dot(n,vec3(.48,.41,.63)));
  float ridge=noise3(vec3(p.x*.71,p.y*1.36,p.z*.55));
  float pits=noise3(p*3.7);
  float grain=(hash(floor(p*123.))-.5)*(1.-smoothstep(6.,24.,dist));
  float strata=sin(p.y*16.+ridge*9.+sin(p.z*.92)+p.x*.45+pits*2.);
  float weather=.68+ridge*.36+.26*pits+.28*grain+.033*strata;
  float seam=smoothstep(.44,.5,abs(fract(.11*p.x+.21*p.y+p.z*.276+ridge*.76+pits*.07)-.5));
  float sheen=pow(max(0.,sin(.8*p.z+p.x*3.+sin(p.x*1.8-p.z+t*.53))+cos(.7*p.z-p.x+sin(p.z*2.3+t*.5)))*.5,5.);
  float ao=.66+.34*smoothstep(-5.,.4,p.y);
  vec3 c=albedo*(.37+sun*.78+.14*bounce+rim*.047)*weather*(1.-.22*seam)*ao;
  c+=vec3(.055,.15,.22)*rim*(.29+.66*sun);
  if(zone<2.5){
    c+=lightColor*(.12+.26*sun)*sheen+.079*albedo;
    c*=1.29;
    float living=smoothstep(.15,.39,max(albedo.r-albedo.b,albedo.b-albedo.g));
    float micro=noise3(p*vec3(14.,12.,11.)+ridge*2.);
    float pores=smoothstep(.66,.81,micro+.064*sin(p.y*31.));
    float tips=pow(clamp(1.-abs(micro-.66),0.,1.),26.);
    float nearReef=living*(1.-smoothstep(6.,18.,dist));
    c*=1.-.33*pores*nearReef;
    c+=vec3(1.,.79,.55)*nearReef*tips*(.16+.22*sun);
    if(zone>.5&&zone<1.5){
      float fern=.64+.36*sin(2.4*p.y+t*.74+sin(p.x*1.92+p.y*1.67));
      c*=.85+.21*fern;
      c+=vec3(.14,.19,.037)*rim*fern;
    }
  }else if(zone<3.5){
    float lace=sin(p.z*5.+p.x*4.+sin(p.x*2.+p.z*5.)+wind*2.19)*sin(p.z*3.7+p.x*2.);
    float boughs=abs(sin(p.x*3.46+p.z*1.94+ridge*2.14+pits*.57+wind*.4))+.064*cos(17.*p.z);
    float blades=smoothstep(.073,.17,boughs);
    float shadow=(1.-.54*smoothstep(.14,.49,lace+pits*.31)*smoothstep(1.,5.,-p.y))*(.54+.46*blades);
    float west=1.-smoothstep(-5.,7.,p.x);
    float gold=west*afterglow*shadow;
    c*=vec3(.45,.65,.87)+vec3(.89,.52,.34)*gold;
    c+=lightColor*(.09+.49*sheen+.31*sun)*gold*smoothstep(-9.,-3.,p.y);
    c+=vec3(.24,.075,.024)*west*afterglow*max(0.,1.-sun)*smoothstep(.56,.85,pits);
    c*=1.-.27*(1.-sun)*smoothstep(.31,.84,ridge)*smoothstep(4.9,12.,-p.y);
    c+=vec3(1.,.34,.072)*rim*.24*west;
    c*=mix(vec3(1.),vec3(1.05,.97,.82),west*afterglow);
    float grit=noise3(vec3(p.xz*2.56,p.y*5.12));
    float crust=smoothstep(.61,.9,pits*.32+.21*ridge+.63*grit);
    c*=1.-.35*crust*(1.-rim);
    c+=vec3(.25,.087,.018)*gold*(.43+.64*sun)*crust;
    float eroded=abs(sin(p.y*4.37+.46*p.x+ridge*4.38+.21*sin(p.z*6.)+pits*.57));
    float bedding=smoothstep(.16,.85,1.-abs(n.y));
    float split=(1.-smoothstep(.021,.14,eroded))*bedding;
    c*=1.-.51*split;
    c+=vec3(.16,.077,.035)*gold*bedding*smoothstep(.82,.92,grit);
    c=mix(c,vec3(.02,.16,.24),.39*smoothstep(10.,39.,dist));
  }else if(zone<4.5){
    float spot=smoothstep(.18,.81,ridge*.72+pits*.42);
    float rust=smoothstep(.3,.81,ridge+pits*.29);
    float fleckLight=smoothstep(.11,.88,cos(p.z*.61+.73*p.y+.25*p.x)+.37*ridge);
    c*=mix(vec3(.31,.41,.53),vec3(.91,1.,.93),fleckLight);
    c+=vec3(.021,.094,.074)*sun*(.31+fleckLight);
    c+=lightColor*(.22*sheen+.23*fleckLight)*sun;
    c=mix(c,c*vec3(1.44,.88,.67),rust*.79);
    c+=spot*vec3(.06,.095,.053)*sun;
    float iron=smoothstep(.28,.51,albedo.r+.47*albedo.g)*(1.-smoothstep(.12,.27,albedo.b-albedo.r));
    float drips=noise3(p*vec3(4.4,.38,4.4)+ridge*.61);
    float patina=smoothstep(.51,.78,.46*drips+.31*pits+.37*ridge)*iron;
    c=mix(c,c*vec3(.86,.44,.21)+vec3(.14,.035,.012),patina);
    c*=1.-.22*patina*smoothstep(.71,.93,noise3(p*18.));
    c+=vec3(.15,.29,.23)*rim*.49;
  }else if(zone<5.5){
    float alive=1.-smoothstep(5.,30.,dist);
    float awake=1.-smoothstep(31.,36.,t+.115*(cameraPosition.z-w.z)+.27*sin(p.x));
    c*=vec3(.44,.52,.88);
    c+=vec3(.067,.39,.81)*rim*(.32+.78*alive)*awake;
    c+=vec3(.053,.179,.37)*smoothstep(.38,.84,ridge)*alive*awake;
    float organism=.48+.52*sin(2.7*t+.33*p.z+.29*p.x-p.y*.3);
    float ribbon=smoothstep(.62,.99,noise3(p*vec3(.83,3.72,1.69)+3.2)*.81+.37*ridge);
    c+=ribbon*vec3(.038,.19,.51)*awake*(.41+.54*organism+.49*alive);
    c+=vec3(.042,.081,.25)*awake*(.13+grain+.41*ridge)*smoothstep(2.,7.,-p.y);
    outTint*=.05+awake*(.48+.22*sin(t*3.1+p.z*.56+p.y*.91)+.74*alive);
    outTint+=awake*vec3(.07,.13,.16)*organism;
    outTint+=vec3(.13,.28,.48)*awake*alive*rim;
  }else if(zone<6.5){
    float coal=smoothstep(.84,1.05,pits+.19*ridge)*(1.-smoothstep(-4.,-1.,p.y));
    c+=vec3(.76,.174,.013)*coal*(.21+.5*pulse);
    c+=vec3(.54,.074,.003)*max(0.,-n.y)*(.31+pulse)*exp(-abs(p.y+4.)*.22);
    c+=vec3(.85,.16,.04)*rim*pulse*.47;
    float sulfur=smoothstep(.78,.95,.51*ridge+.69*pits);
    c+=vec3(.56,.31,.041)*sulfur*(.26+.37*sun);
    c+=vec3(.121,.19,.26)*rim*(.36+.58*sun);
    c*=.91+.23*sin(p.y*3.13+pits*7.2+ridge*11.)*ridge;
  }else if(zone<7.5){
    float bone=smoothstep(.37,.68,albedo.r)*smoothstep(-.01,.087,albedo.r-albedo.b+.036)*(1.-smoothstep(.14,.32,albedo.r-albedo.g));
    float grit=noise3(10.35*p);
    float pore=smoothstep(.68,.88,grit+.087*pits);
    float silt=smoothstep(1.1,6.,-p.y+ridge*1.39);
    float mineral=smoothstep(.48,.93,.47*ridge+.41*pits+.29*grit+.06*grain);
    float fracture=smoothstep(.958,.997,abs(sin(.77*p.y+.53*p.x+p.z*1.27+1.08*ridge+.11*pits)));
    float silver=max(0.,dot(n,normalize(vec3(.43,1.,.19))));
    float glint=pow(max(0.,dot(n,normalize(vec3(-.13,.71,-.6)-normalize(d)))),9.);
    float veil=.61+.39*sin(.22*p.z+.72*p.x+1.19*ridge+t*.061);
    c*=vec3(.71,.88,.99)*(1.-pore*(.13+.58*bone));
    c+=vec3(.055,.101,.145)*rim;
    vec3 shell=c*(1.04-.36*fracture*min(1.,mineral+.11)-.39*silt*mineral);
    shell=mix(shell,shell*vec3(.62,.96,.73),silt*mineral);
    shell+=vec3(.23,.30,.33)*(silver*silver*.73+.31*rim+.46*glint)*(1.-pore)*(.42+.64*veil);
    shell+=vec3(.14,.086,.028)*smoothstep(.56,.83,grit+.084*ridge)*mineral*(.27+.73*silt);
    c=mix(c,shell,bone);
    float ripples=sin(6.49*p.z+ridge*4.17+1.27*sin(p.x+p.z)+.71*pits);
    c+=vec3(.04,.084,.107)*(1.-bone)*silt*silver*veil*(.48+.52*ripples);
    c*=1.-.26*smoothstep(4.,7.5,abs(p.x))*smoothstep(3.,5.,-p.y);
  }else{
    c*=vec3(.33,.4,.65)*(1.-.68*crush);
    float edge=smoothstep(.62,.97,ridge+.27*grain);
    float split=smoothstep(.8,.96,noise3(vec3(p.xz*2.1,p.y*.28+ridge*.81))+.081*grain);
    float rift=smoothstep(.69,.99,pits*.66+ridge*.41);
    float night=1.-max(crush,smoothstep(45.,54.,t+.087*(cameraPosition.z-w.z)-.078*(w.x-cameraPosition.x))*step(zone,8.5));
    float reflected=(.52+.48*cos(.73*t+p.x*.3+p.z*.16))*night;
    c+=vec3(.025,.063,.11)*edge*(.17+.41*rim+.49*sun+.23*grain);
    c+=vec3(.15,.062,.32)*(split*.64+rift*.55)*reflected;
    c+=vec3(.056,.12,.21)*rift*edge*reflected;
    c*=1.-.62*smoothstep(9.,26.,-p.y);
    c+=vec3(.044,.106,.22)*rim*(1.-.81*crush);
    outTint*=.102+.898*night;
  }
  c=mix(c,outTint,emissive);
  if(zone>2.5){
    vec3 glow=seaLight(w);
    c+=glow*(.33+.44*rim+.22*sun)*(.91+.18*pits);
    c*=1.-bodyShade(w);
  }
  float fog=1.-exp(-(.00061+.00016*step(4.5,zone))*dot(d,d));
  gl_FragColor=vec4(mix(c+soft*.052,ambientWater(normalize(d)),fog),1.);
}`;
const sparkVertex=`
attribute vec3 tidal,pigment;attribute vec2 motion;
varying vec3 col;
varying float alpha,kind;
void main(){
  vec3 a=tidal;
  col=pigment;kind=motion.y;float size=motion.x;
  alpha=1.;
  w=position;
  float rand=fract(sin(dot(tidal,vec3(.136,.457,.916)))*463.79);
  if(kind<.5){
    w.x+=.43*sin(.83*t+rand*6.28)+.31*wind;w.y+=.67*sin(t*.62+tidal.z);
    alpha=.33+.19*sin(1.5*t+position.y*3.);
    if(zone>4.5)alpha*=1.-.82*crush;
    if(zone>8.5){
      float pull=smoothstep(13.,20.,t)*(1.-smoothstep(24.,31.,t));
      float wash=smoothstep(39.,44.,t)*(1.-smoothstep(46.,51.,t));
      w.x+=1.86*(wash-pull)*sin(.78*t+tidal.z*.13+.5*rand);
      w.y-=.58*(wash+pull)*cos(.67*t+tidal.z*.12+.31*rand);
      alpha*=1.+.61*(wash+pull);
    }
  }else if(kind<1.5){
    float alive=1.-smoothstep(31.,36.,t+.115*(cameraPosition.z-w.z)+.34*sin(a.x));
    alpha=.74+.23*sin(3.11*t+tidal.y*.81+tidal.z*.43);
    if(zone>4.5&&zone<5.5)alpha*=.4+.6*alive;
    if(zone>7.5)alpha*=1.-max(crush,smoothstep(45.,54.,t+.087*(cameraPosition.z-w.z)-.078*(w.x-cameraPosition.x))*step(zone,8.5));
    if(zone>4.5&&zone<5.5){w.x+=.21*sin(a.z+t*.58);w.y+=.09*cos(a.z*.24+t);}
  }else if(kind<2.5){
    float u=fract(t*(.157+.076*rand)+rand*4.39);
    float curl=sin(t*.93+u*8.1+position.x*.16+.71*rand);
    w.y+=u*18.41;w.x+=u*(2.48*curl+1.52+3.12*(rand-.5));
    w.z+=u*(sin(position.x+t+u*5.6)*1.86+1.1);
    alpha=.68*pow(max(0.,sin(u*3.14159)),.69);size*=.49+1.76*u;
    col+=vec3(.063,.091,.12)*smoothstep(.24,.94,u)*(.28+.61*rand);
  }else if(kind<3.5){
    float lag=rand*.44+.16*abs(a.x+3.51);
    float age=max(t-17.03-lag,0.);
    float sand=smoothstep(0.,.69,age)*(1.-smoothstep(1.04,3.17,age));
    float expansion=age*(1.+.19*sin(rand*33.3));
    w.x+=(a.x+3.51)*.74*expansion-.34*age;
    w.z+=(a.z+125.)*.28*expansion+.7*age;
    w.y+=min(age,.8+rand)*(.43+.86*rand)+.17*sand*sin(age*4.+rand*15.);
    size*=1.31+1.47*age;alpha=sand*(.17+.26*rand);
  }else if(kind<4.5){
    w.y+=.711*sin(t*.71+rand*3.14159);w.x+=sin(a.z*.54+t*.71);
    alpha=.56+.29*sin(t*1.37+rand*6.28);
    alpha*=1.-smoothstep(30.,37.,t+.095*(cameraPosition.z-w.z)+.34*sin(a.x));
  }else if(kind<5.5){
    float u=fract(t*.69+rand);
    w.y+=u*9.*(1.-u*.43);w.x+=(rand-.5)*u*5.;
    size*=1.+u*2.;alpha=pulse*sin(u*3.14159);
  }else if(kind<6.5){
    float u=fract(t*.14+rand);
    w.y-=u*13.;w.x+=1.6*sin(rand*21.+t);
    alpha=.5*sin(u*3.14159);
  }else if(kind<7.5)alpha=.61;
  else if(kind<8.5){
    float sweep=(t-15.82)*6.8;
    float front=tidal.x-sweep+1.56*sin(tidal.z*.12)+.067*(tidal.z+111.);
    float shade=1.-smoothstep(5.2,10.4,abs(front));
    alpha=(.63+.33*sin(.91*t+rand*59.))*(1.-shade*.992);
    size*=2.1;w.y+=.54*sin(.72*t+tidal.x*.5);w.x+=sin(t*.54+rand*4.);
  }else if(kind<9.5){
    float spark=step(.21,sin(t*4.)+.72*sin(t*11.)+.37);
    alpha=.23+.72*spark;size*=1.7;
  }else if(kind<10.5){
    float beat=mod(t-22.4,2.8);
    float signal=1.-step(.1,min(beat,min(abs(beat-.39),abs(beat-.78))));
    alpha=.12+.88*signal*step(22.4,t)*(1.-step(26.12,t));
  }else{
    float phase=rand*55.+t*(.47+.31*rand);
    w.x+=.76*sin(phase)+.21*wind;
    w.z+=.44*cos(phase);
    w.y+=cos(phase*.47)+.28*sin(phase*2.);
    alpha=(.48+.28*sin(phase*2.))*(kind<11.5?.8:.64);
    size*=kind<11.5?1.71:1.11;
  }
  if(front.w>0.){
    vec3 surge=wash(w,.86+2.4*rand);
    w+=surge;
    alpha*=1.-.83*bodyShade(w);
    col+=seaLight(w)*.59;
    size+=.023*length(surge);
  }
  vec4 p=viewMatrix*vec4(w,1.);
  float d=-p.z;
  alpha*=smoothstep(.5,3.,d)*(1.-smoothstep(24.,68.,d));
  gl_Position=projectionMatrix*p;
  gl_PointSize=clamp(size*630./max(.5,d),1.,198.);
}`;
const sparkFragment=`
varying vec3 col;
varying float alpha,kind;
void main(){
  float r=length(gl_PointCoord*2.-1.);
  if(r>1.)discard;
  if(kind>1.5&&kind<2.5){
    vec2 a=gl_PointCoord;
    float billow=noise3(vec3(a*7.4,t*.72))+.39*noise3(vec3(a*14.81,t*1.24));
    r+=.37*(billow-.71)*smoothstep(.1,.81,r);
  }
  if(kind>10.5){
    vec2 q=gl_PointCoord*2.-1.;
    float a=t*.79+col.x*13.+gl_FragCoord.w;
    q=mat2(cos(a),sin(a),-sin(a),cos(a))*q;
    q.y+=.21*q.x*q.x;
    float leaf=1.-smoothstep(.47,.96,length(q*vec2(1.,2.7)));
    gl_FragColor=vec4(col*(.83+.28*smoothstep(-.05,.015,q.y)),alpha*leaf);return;
  }
  float f=1.-smoothstep(.03,1.,r);
  if((kind>.5&&kind<1.5)||kind>3.5)f=.25*f+exp(-51.*r*r);
  gl_FragColor=vec4(col,alpha*f);
}`;

export function createWaterway(scene,radiance=makeRadiance(),canopy=null){
  const beacon={center:new T.Vector3(),strength:0};
  let stage=-1;
  const root=new T.Group(),chunks=new Map(),lights=[],uniforms={...radiance};
  root.name='habitat-route';scene.add(root);
  for(const k of ['zone','t','wind','soft','pulse','crush','afterglow','source','horizon','lightColor','abyss'])uniforms[k]={value:0};
  const program=(v,f,options)=>new T.ShaderMaterial({uniforms,vertexShader:common+v,fragmentShader:common+f,...options});
  const bg=new T.Mesh(new T.SphereGeometry(143,48,24),program(
    'void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    'void main(){gl_FragColor=vec4(ambientWater(normalize(w-cameraPosition)),1.);}',{side:T.BackSide,depthWrite:false}));
  bg.renderOrder=-50;root.add(bg);
  const land=program(vertex,fragment,{side:T.DoubleSide});
  const sparks=program(sparkVertex,sparkFragment,{transparent:true,depthWrite:false});
  for(let j=0;j<5;j++){const light=shaft(uniforms.t);root.add(light);lights.push(light);}
  // Two seconds of water per batch. Prepare one distant shelf per frame
  // during a cut, and add its small corals and barnacles before it gets near.
  const span=2;
  function free(i){
    const group=chunks.get(i);
    if(!group)return;
    root.remove(group);
    for(const geo of group.userData.levels)geo?.dispose();
    group.userData.snow.geometry.dispose();
    chunks.delete(i);
  }
  function build(i,fine){
    let group=chunks.get(i);
    const level=+fine;
    if(group&&group.userData.levels[level]!==undefined)return group;
    const b=meshKit(!fine),from=i*span,to=from+span,r=randomSource(2451+stage*16807+i*1007);
    const tips=[];
    if(stage===1)canopy?.bind(b,i);
    if(stage===5){
      const addPoint=b.point;
      b.point=(p,c,size,kind)=>{
        if(kind===1&&size>=.51&&size<.6){
          const at=new T.Vector3(...p);
          tips.push(anchor(stage,0,at));
        }
        addPoint(p,c,size,kind);
      };
    }
    if(stage<=3)coast(b,r,stage,from,to);
    else if(stage===4)harbour(b,r,from,to);
    else if(stage===5)blueGarden(b,r,from,to);
    else if(stage===6)fault(b,r,from,to);
    else if(stage===7)whalefall(b,r,from,to);
    else trench(b,r,from,to,stage);
    const geo=b.count()?fixTerrain(b.mesh(),stage):null;
    if(!group){
      group=new T.Group();group.userData.levels=[];group.userData.tips=tips;
      if(geo){
        const mesh=new T.Mesh(geo,land);mesh.name='contour-'+stage+'-'+i;
        group.add(mesh);group.userData.land=mesh;
      }
      for(let j=0;j<span*79;j++){
        const x=(r()-.5)*38,y=r()*22-9,z=depth(from+r()*span);
        if(stage===3&&x<1)b.point([x,y,z],0xffcd62,.023+.046*r(),7);
        b.point([x,y,z],stage===4&&j%3===0?0xffbe80:0xdeffff,.016+r()*.071);
      }
      const snow=new T.Points(fixTerrain(b.mesh(true),stage),sparks);snow.name='snow-'+stage+'-'+i;
      group.userData.snow=snow;group.add(snow);group.visible=false;
      chunks.set(i,group);root.add(group);
    }
    group.userData.levels[level]=geo;
    return group;
  }
  function prepare(zone,high){
    if(stage!==zone)start(zone);
    root.visible=false;
    for(let i=0;i<=Math.floor(12/span);i++){
      const fine=high&&i*span<6;
      if(chunks.get(i)?.userData.levels[+fine]===undefined){build(i,fine);return true;}
    }
    return false;
  }
  function reset(){
    for(const i of [...chunks.keys()])free(i);
    stage=-1;
  }
  function start(zone){
    reset();stage=zone;
    const [h,l,a,x,y]=waters[zone];
    uniforms.zone.value=zone;uniforms.wind.value=0;
    uniforms.horizon.value=zone<3?new T.Color():vec(h);uniforms.lightColor.value=vec(l);uniforms.abyss.value=vec(a);
    uniforms.source.value=new T.Vector2(x,y);
    bg.visible=stage>=3;
  }
  function update(dt,model,info){
    const {stage:zone,soft,flow={},high,time:t}=info;
    if(stage!==zone)start(zone);
    root.visible=true;
    bg.position.set(0,0,3);anchor(stage,t,bg.position);
    uniforms.t.value=t;
    uniforms.wind.value+=((flow.dx||0)-uniforms.wind.value)*(1-Math.exp(-dt*4));
    uniforms.soft.value=soft?1:0;
    const eclipse=smoothstep(t,16,18.67)*(1-smoothstep(t,19,21.56));
    const fade=1-smoothstep(t,34.7,39.7);
    const sun=fade*(1-.72*eclipse);
    const dusk=stage===5?smoothstep(t,30.9,36):stage===8?smoothstep(t,48,61):stage===9&&!info.ocean?smoothstep(t,65,74):0;
    uniforms.crush.value=dusk;
    uniforms.afterglow.value=stage===3?sun:stage===5?smoothstep(t,30,39.8):0;
    uniforms.pulse.value=info.pulse||0;
    if(stage<3)uniforms.horizon.value.copy(scene.background).convertLinearToSRGB();
    if(stage>=3){
      scene.background.setHex(waters[stage][0]);scene.fog.color.copy(scene.background);scene.fog.density=soft?.014:.017;
    }
    const behind=stage===4?8.1:4.4;
    const a=Math.max(0,Math.floor((t-behind)/span)),last=Math.floor((t+(high?12.55:10.3))/span);
    for(const i of chunks.keys())if(i<a||i>last)free(i);
    beacon.strength=0;beacon.center.set(0,0,0);
    let weight=0;
    for(let i=a;i<=last;i++){
      // Use the original detail when changing quality until a new batch
      // enters the view. Avoid synchronously rebuilding every visible bank.
      const old=chunks.get(i),near=high&&i*span<t+5.88;
      const group=!near&&old?old:build(i,near);
      const {levels,land,snow,tips}=group.userData;
      if(stage===5&&Math.abs(i*span-t)<5.7){
        for(let n=0;n<tips.length;n+=6){
          const tip=tips[n],ds=tip.distanceToSquared(bg.position);
          const light=1-smoothstep(ds,65,418);
          const power=light*light*(.51+.49*sin(2.7*t+.33*tip.z+.29*tip.x-tip.y*.3));
          weight+=power;beacon.center.addScaledVector(tip,power);
        }
      }
      if(land)land.geometry=(high&&levels[1])||levels[0]||levels[1];

      group.visible=i*span<t+(high?10.8:8.6);
      snow.geometry.setDrawRange(0,high?Infinity:Math.max(63,snow.geometry.attributes.position.count-98));
    }
    if(weight>0){
      beacon.center.divideScalar(weight);beacon.strength=1-Math.exp(-weight*.39);
    }
    lights.forEach((mesh,i)=>{
      mesh.visible=(stage===3||stage===4)&&(high||i%2===0)||stage===8&&i===0&&t>=19&&t<29;
      if(stage===8&&mesh.visible){
        const flicker=sin(4*t)+.72*sin(11*t)+.37>.21?1:.25;
        mesh.userData.set([-6.07,-.74,depth(27.61)+1.58],[1.5,-4.1,depth(27.61)+12.88],.88,.51*flicker,[.58,.85,.97],2);
        mesh.userData.project(stage,0);return;
      }
      if(!mesh.visible)return;
      if(stage===3){
        const z=14-((i*15.5+61-t*ROUTE_SPEED)%78+78)%78;
        const x=-13.6+sin(i*1.94)*4.5;
        mesh.userData.set([x,10,z],[x+13,-8,z+3.7],3.19+sin(i*6.51+.72)*1.3,sun*.245,[1,.62,.28],i*7);
      }else{
        const z=depth([7.5,14.8,19.8,23.7,31.8][i])+t*ROUTE_SPEED;
        const x=i%2?-1:1;
        mesh.userData.set([x*8,6.3,z],[-x*5.8,-4.6,z+3.1],2.5,.24,[.54,.96,.78],i*6);
      }
      mesh.userData.project(stage,t);
    });
    return {sun,dusk};
  }
  function blocked(zone,ear,source){return zone===stage&&root.visible&&blockedRay(chunks,ear,source);}
  return {root,beacon,update,prepare,blocked,hide(){if(stage>=0){root.visible=false;reset();}}};
}
