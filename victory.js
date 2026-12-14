import * as THREE from './vendor/three.module.js';

export const VICTORY_SECONDS=4.6;
export const VICTORY_REDUCED_SECONDS=1.5;
export const SPECIAL_VICTORY_SECONDS=10;

const {clamp,lerp,smoothstep}=THREE.MathUtils;

function swimPath(time,player){
  const rise=smoothstep(time,.04,.82);
  const distance=smoothstep(time,0,.86);
  return {
    x:lerp(player.x,.55,distance)-Math.sin(time*Math.PI)*.65,
    y:lerp(player.y,6.65,rise),
    z:lerp(4.1,-4.2,distance),
  };
}

export function victoryPose(elapsed,player,aspect,reduced=false,start={}){
  const time=reduced?1:clamp(elapsed/VICTORY_SECONDS,0,1);
  const path=swimPath(time,player);
  const lift=smoothstep(time,.02,.22)*(1-smoothstep(time,.57,.86));
  const reveal=smoothstep(time,.51,.77);
  const gesture=smoothstep(time,.70,.86);
  const wave=gesture*(1-smoothstep(time,.88,1))*Math.sin((time-.74)*Math.PI*10);
  const orbit=lerp(.65,1.36,smoothstep(time,.04,.88));
  const distance=clamp(11.2/Math.sqrt(aspect),8.5,14.6)*(1-.09*reveal);
  const cameraHeight=lerp(1.7,-1.35,smoothstep(time,.04,.49))+1.57*reveal;
  const bank=Math.sin(time*Math.PI)*.09;
  const ready=smoothstep(time,0,.18);
  return {
    ...path,
    pitch:lerp(start.pitch??0,.31*lift+.035*gesture,ready),
    yaw:lerp(lerp(start.yaw??0,.2,ready),orbit-Math.PI-.22,reveal),
    roll:lerp(start.roll??0,bank-.04*gesture,ready),
    scale:lerp(start.scale??.77,.87,smoothstep(time,0,.45)),
    light:smoothstep(time,.10,.78),
    gesture,wave,
    cameraX:path.x+Math.sin(orbit)*distance,
    cameraY:path.y+cameraHeight,
    cameraZ:path.z+Math.cos(orbit)*distance,
    focusY:path.y+lerp(.25,.39,reveal),
    fov:aspect<1?57:43,
  };
}

function coralSwimPath(time,player){
  const travel=smoothstep(time,0,.83);
  const rise=smoothstep(time,.06,.81);
  const sweep=Math.sin(time*Math.PI*2.28)*Math.sin(time*Math.PI)**2;
  return {
    x:lerp(player.x,.25,travel)+sweep*2.5,
    y:lerp(player.y,7.8,rise)+Math.sin(time*Math.PI)*.55,
    z:lerp(4.1,-8,travel)-.7*Math.sin(time*Math.PI),
  };
}

export function coralVictoryPose(elapsed,player,aspect,reduced=false,start={}){
  const time=reduced?1:clamp(elapsed/SPECIAL_VICTORY_SECONDS,0,1);
  const path=coralSwimPath(time,player);
  const ready=smoothstep(time,0,.12);
  const climb=smoothstep(time,.04,.25)*(1-smoothstep(time,.55,.74));
  const turn=smoothstep(time,.35,.665);
  const gesture=smoothstep(time,.76,.90);
  const reveal=smoothstep(time,.36,.53)*(1-smoothstep(time,.74,.9));
  const orbit=.14+.15*smoothstep(time,.08,.3)+2.11*smoothstep(time,.29,.58)-.96*smoothstep(time,.60,.94);
  const distance=clamp(11.8/Math.sqrt(aspect),9.3,17.4)+1.3*climb-1.51*gesture;
  const cameraHeight=1.65-3.55*smoothstep(time,.06,.48)+2.05*smoothstep(time,.55,.89);
  const swimmingYaw=.34-.66*Math.sin(time*Math.PI*1.8);
  const fov=aspect<1?57:43;
  const lift=distance*Math.tan(fov*Math.PI/360)*(.31+.12*Math.min(1,aspect))*reveal;
  return {
    ...path,
    pitch:lerp(start.pitch??0,.42*climb-.24*reveal+.19*gesture,ready),
    yaw:lerp(lerp(start.yaw??0,swimmingYaw,ready),orbit-Math.PI-.16,turn),
    roll:lerp(start.roll??0,Math.sin(time*Math.PI*3.3)*.21*climb-.06*gesture,ready),
    scale:lerp(start.scale??.77,.93,smoothstep(time,0,.41)),
    light:smoothstep(time,.06,.58),
    gesture,
    wave:Math.sin((time-.54)*Math.PI*10)*climb,
    cameraX:path.x+Math.sin(orbit)*distance,
    cameraY:path.y+cameraHeight,
    cameraZ:path.z+Math.cos(orbit)*distance,
    focusY:path.y+lerp(.2,.44,gesture)+lift,
    fov,
  };
}

export function createVictoryLight(){
  const glow=new THREE.Mesh(new THREE.PlaneGeometry(33,27),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uLight:{value:0},uTime:{value:0},uCoral:{value:0}},
    vertexShader:`
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float uLight;
      uniform float uTime;
      uniform float uCoral;
      varying vec2 vUv;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float distanceToLight=length(p);
        float halo=(1.-smoothstep(.12,1.,distanceToLight))*.22;
        float center=exp(-distanceToLight*distanceToLight*16.)*.31;
        float wave=.7+.3*sin(p.x*23.+p.y*15.+sin(p.y*8.-uTime)+uTime*1.4);
        vec3 warm=vec3(.99,.94,.72);
        vec3 coral=mix(vec3(.86,.36,.55),vec3(1.,.72,.42),1.-smoothstep(.06,.92,distanceToLight));
        gl_FragColor=vec4(mix(warm,coral,uCoral),(halo*wave+center)*uLight);
      }`,
  }));
  glow.rotation.x=Math.PI/2;
  glow.renderOrder=-1;
  glow.visible=false;
  return glow;
}

// School coordinates are on the carapace, in units of one stretched flipper.
// A fish keeps its streamline tangent and depth as the school takes shape.
function goldenSchool(uniforms){
  let seed=259;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const spots=[],fish=[];
  function place(x,y,z,angle,length,shine){
    spots.push(x,y,z,angle);
    fish.push(length*(.86+.28*random()),shine,random(),random());
  }
  function line(path,n,size,shine,scatter=.002,loop=false){
    const sample=t=>path(loop?(t+1)%1:clamp(t,0,1));
    for(let i=0;i<n;i++){
      const t=(i+random()*.28)/n,[x,y,z]=sample(t);
      const a=sample(t-.001),b=sample(t+.001);
      place(x+(random()-.5)*scatter,y+(random()-.5)*scatter,z,
        Math.atan2(b[1]-a[1],b[0]-a[0]),size,shine);
    }
  }
  const shell=(t,r=1)=>{
    const a=t*2*Math.PI;
    return [.364*r*Math.cos(a)*(1+.22*Math.sin(a)),.36*r*Math.sin(a)-.04,.216*Math.sqrt(Math.max(0,1-r*r))];
  };
  line(shell,59,.035,1,.009,true);
  line(t=>shell(t,.916),57,.027,.87,.015,true);
  for(const s of [-1,1]){
    // Three curved rows on each side of the central plates.
    for(const r of [.48,.72])line(t=>{
      const [x,y,z]=shell(.25+s*(.025+t*.45),r);
      return [x,y,z];
    },22,.024,.68,.019);
    for(let i=0;i<4;i++)line(t=>{
      const a=.25+s*(.13+i*.079+.015*t);
      return shell(a,.36+.55*t);
    },8,.020,.69,.008);
    for(let i=0;i<4;i++){
      const v=i/3;
      line(t=>{
        const x=.285+.756*t-.03*Math.sin(t*Math.PI),y=.103+.158*Math.sin(t*Math.PI)-.19*t;
        const spread=(.082+.14*Math.sin(t*Math.PI))*(1-t*.81);
        return [s*x,y+spread*(v-.38),-.02+.056*Math.sin(t*4)];
      },20,.035,i%3===0?.98:.72,.018);
    }
    for(const r of [0,.5,1])line(t=>[
      s*(.125+.22*t+.053*Math.sin(t*Math.PI)*r),
      -.302-.209*t+.095*t*r-.026*Math.sin(t*Math.PI),-.018
    ],10,.026,.88,.011);
    line(t=>[s*(.076+.028*t),.26+.16*t,-.018],8,.022,.85);
  }
  // Crown, snout, plate seams and individual fish swimming between the seams.
  for(const r of [1,.76,.42])line(t=>{
    const a=t*Math.PI*2;
    return [.13*r*Math.cos(a),.472+.131*r*Math.sin(a),.02+.077*(1-r)];
  },Math.round(25*r),.027,r,.012,true);
  for(const s of [-1,1])place(s*.087,.507,.087,0,.033,1);
  for(let i=0;i<4;i++)line(t=>{
    const a=t*2*Math.PI;
    const d=1.+.075*Math.cos(6.*a);
    return [.106*d*Math.cos(a),-.236+i*.157+.083*d*Math.sin(a),.21-Math.abs(i-1.5)*.04];
  },16,.022,.84,.004,true);
  const border=fish.length/4;
  for(let i=0;i<260;i++){
    const t=random(),r=Math.sqrt(random())*.95;
    place(...shell(t,r),2*Math.PI*t+Math.PI*.5,.013+random()*.008,.33+.42*random());
  }
  const geometry=new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1,1));
  geometry.setAttribute('aSpot',new THREE.InstancedBufferAttribute(new Float32Array(spots),4));
  geometry.setAttribute('aFish',new THREE.InstancedBufferAttribute(new Float32Array(fish),4));
  const full=geometry.instanceCount=fish.length/4;
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float uClock,uAspect,uDepth,uScale,uBanner;
      uniform vec3 uShape;
      attribute vec4 aSpot,aFish;
      varying vec2 vLocal;
      varying vec3 vTint;
      varying float vAlpha;
      void main(){
        float t=uClock,seed=aFish.z,seed2=aFish.w;
        float side=aSpot.x>0.?1.:-1.;
        float sweep=smoothstep(3.67+seed*.58,5.12+.33*seed,t);
        float scatter=smoothstep(7.35+seed*.6,8.58+seed*1.12,t);
        float head=smoothstep(.265,.47,aSpot.y)*(1.-smoothstep(.16,.32,abs(aSpot.x)));
        float wing=smoothstep(.28,1.,abs(aSpot.x));
        float nod=smoothstep(6.12,6.65,t)*(1.-smoothstep(6.67,7.29,t));
        float beat=sin((t-5.4)*3.14159-wing*.65);
        vec3 p=aSpot.xyz;
        p.x*=mix(mix(uShape.x,uShape.z,head),1.,wing);
        p.y*=mix(uShape.y,1.,wing);
        p.y+=wing*beat*.088-head*.116*nod;
        p.z+=wing*.177*beat+head*.17*nod;
        // Foreshorten the shoulders, then bank into the right-hand current.
        float bank=.168+.067*sin(t*1.9);
        vec2 target=vec2(p.x+p.y*.54,.756*p.y-p.x*bank-.24*p.z);
        target+=.007*vec2(sin(t*4.1+seed*80.),cos(t*4.+seed2*70.));
        float span=min(.80*uAspect,1.075);
        target=target*span+vec2(.038*sin(t*2.)*span,.412+.033*sin(t*2.76));
        float phase=seed*6.283+seed2*2.;
        float curl=(t-3.67)*4.2+seed*1.51+seed2*.78;
        vec2 entry=vec2(side*(1.13+.24*cos(curl)+seed2*.37)*uAspect,
          .03+.43*sin(curl)+.24*sin(phase));
        vec2 pos=mix(entry,target,sweep);
        pos+=vec2(.13*uAspect*sin(curl*2.),.49*cos(curl+side*.65))*sin(sweep*3.14159);
        float arc=phase+.97*t+.23*side;
        float trail=.54+.36*sin(arc)+.25*(seed2-.5);
        vec2 exitPos=vec2(side*(.84-.26*cos(arc)+.29*(seed-.38))*uAspect,
          mix(trail*1.64-.68,.81+.18*sin(arc),uBanner));
        pos=mix(pos,exitPos,scatter);
        pos+=vec2(side*.54*uAspect*sin(arc),.67*cos(arc-.5))*sin(scatter*3.14159);
        float depth=mix(.12+.96*seed2,1.31-p.z*.36,sweep);
        // The streams rush past the lens along the outside. Keep fish
        // behind the swimmer across the centre, even on a portrait device.
        depth=mix(depth,.52+seed2*.79,scatter);
        depth=mix(max(depth,1.39),depth,smoothstep(.42,.67,abs(pos.x)/uAspect));
        float wavy=sin(seed*34.+t*14.);
        float facing=atan(.756*sin(aSpot.w)-bank*cos(aSpot.w),cos(aSpot.w)+.54*sin(aSpot.w));
        float angle=mix(side>0.?3.14:0.,facing,sweep);
        angle=mix(angle,atan(cos(arc),side*sin(arc)),scatter)+.11*wavy;
        float sz=mix((.044+seed2*.064)*min(1.,uAspect),aFish.x*span,sweep);
        sz=mix(sz,(.027+seed2*.053)*min(1.,uAspect),scatter);
        vec2 q=position.xy*vec2(2.84,1.94);
        vLocal=q;
        q.y*=1.+.15*wavy;
        pos+=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*q*sz;
        float glint=pow(max(0.,cos(t*5.+p.x*6.+p.y*12.+seed*3.)),6.);
        vTint=mix(vec3(1.,.51,.03),vec3(1.,.84,.39),glint+.21*seed);
        vAlpha=mix(.42,.87+.43*glint,sweep)*aFish.y;
        vAlpha*=smoothstep(3.57,3.84,t)*(1.-scatter*smoothstep(.29,.64,seed));
        vAlpha*=1.+.43*exp(-pow(abs(t-5.45)*4.,2.));
        gl_Position=projectionMatrix*vec4(pos*(depth*uDepth)*uScale,-depth*uDepth,1.);
      }`,
    fragmentShader:`
      varying vec2 vLocal;
      varying vec3 vTint;
      varying float vAlpha;
      void main(){
        vec2 q=vLocal;
        float d=length((q-vec2(.084,0.))*vec2(2.56,5.92));
        float body=1.-smoothstep(.76,1.17,d);
        float tail=(1.-smoothstep(.012,.097,.81*(q.x+.26)+abs(q.y)))*smoothstep(-.55,-.46,q.x);
        float aura=exp(-dot(q,q)*3.1);
        vec3 amber=vec3(1.,.52,.055);
        gl_FragColor=vec4(vTint*(body*1.32+tail)+amber*aura*.255,vAlpha);
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=5;mesh.name='golden-school';
  return {mesh,quality:high=>{geometry.instanceCount=high?full:border;}};
}

// A projected sea, from the sunlit shallows to deeper blue water. The
// caustics, horizon and light shafts never cut through an orbiting camera.
function blueCurrent(uniforms){
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
    uniforms,depthWrite:false,
    vertexShader:`
      uniform float uAspect,uScale;
      varying vec2 vScreen;
      void main(){
        vScreen=position.xy;
        float d=100.;
        gl_Position=projectionMatrix*vec4(position.xy*vec2(uAspect,1.)*uScale*d,-d,1.);
      }`,
    fragmentShader:`
      uniform float uAspect,uClock,uSpecial;
      varying vec2 vScreen;
      float caustics(vec2 q,float t){
        vec2 w=q+.56*vec2(cos(q.y+t*.58)+.5*cos(q.x*1.85),sin(q.x+t*.72)+.4*sin(q.y*2.47));
        float stripes=sin(1.91*w.x+.74*cos(w.y))*.49+sin(1.31*w.y+sin(w.x))*.51;
        return pow(1.-abs(stripes),13.);
      }
      float current(vec2 p,float time){
        float eddy=sin(7.2*p.y-time*.64);
        float wave=.42*sin(3.6*p.y+time*.78)+.195*eddy;
        float d=p.x-wave+.035*sin(13.6*p.x+7.8*p.y+time*.6);
        float strand=d+.014*sin(p.y*23.+time*1.4)+.09*eddy;
        float ripples=.62+.38*cos(strand*92.+p.y*13.+time*4.);
        float caustic=exp(-abs(strand)*32.)+exp(-abs(d)*115.);
        return .24*exp(-abs(d)*9.)+.78*ripples*caustic;
      }
      void main(){
        vec2 p=vScreen;
        float t=uClock;
        vec2 plane=vec2(p.x*uAspect,p.y);
        float crest=.11*sin(t*.93)+.21;
        float beam=plane.x/(2.3-p.y)+.05*sin(t*.64);
        float light=.5+.5*sin(beam*31.+2.4*sin(beam*11.-t*.55));
        float pool=exp(-.94*dot(plane-vec2(crest,.91),plane-vec2(crest,.91)));
        vec3 sea=mix(vec3(.004,.034,.14),vec3(.013,.224,.49),.5+.33*p.y);
        sea+=pool*(.41+.52*light)*vec3(.02,.32,.42);
        sea+=vec3(.02,.16,.24)*exp(-2.8*length(plane+vec2(.12,.49)));
        float flow=current(vec2(p.x*1.65-.98,p.y),t)+current(vec2(-p.x*1.6-1.13,p.y+.58),t+.95);
        flow+=.45*current(vec2(p.y+.44,p.x),t+.3);
        sea+=flow*vec3(.02,.64,.74)*smoothstep(3.65,5.4,t);
        sea*=1.-.22*dot(p,p);
        float dive=smoothstep(1.56,4.81,t)*uSpecial;
        float rise=smoothstep(.13,3.34,t);
        float turquoise=clamp(.63+.24*p.y+.13*rise,0.,1.);
        vec3 clearSea=mix(vec3(.024,.09,.29),vec3(.0,.67,.79),turquoise);
        clearSea+=pool*vec3(.18,.27,.32)*(.44+light);
        float ripple=caustics(vec2(plane.x*6.,10.)/(1.49-p.y),t);
        clearSea+=ripple*vec3(.49,.67,.6)*smoothstep(.38,1.,p.y);
        float depth=clamp(-p.y+.18-.39*rise,.01,1.);
        float glint=caustics(vec2(plane.x*7.5,12.)/(.34+depth),t);
        vec3 sand=vec3(.4,.67,.69)+vec3(.17,.16,.12)*glint+depth*.09;
        clearSea=mix(clearSea,sand,smoothstep(.46,.98,depth)*(.87-.58*rise));
        clearSea*=1.-.11*dot(p,p);
        float age=t-1.9;
        vec2 source=vec2(-.394*uAspect,.351);
        float r=length(plane-source);
        float pulse=smoothstep(-.13,.07,age)*(1.-smoothstep(.29,1.62,age))*uSpecial;
        float crestLine=exp(-abs(r-.27*min(1.,uAspect)-age*1.19)*26.);
        float afterglow=exp(-abs(r-.07-age*1.13)*8.)*.48+exp(-r*4.);
        vec3 halo=pulse*(crestLine+afterglow)*vec3(.54,.58,.46);
        gl_FragColor=vec4(mix(clearSea,sea,dive)+halo,1.);
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=-5;mesh.name='blue-current';
  return mesh;
}

// A shared surface for the jellyfish. Each bell is a curved translucent
// membrane and each trailing filament has its own length and phase.
function moonlight(uniforms){
  const points=[],ids=[],indices=[];
  function surface(id,rings,steps,part){
    const start=ids.length;
    for(let i=0;i<=rings;i++)for(let j=0;j<=steps;j++){
      points.push(i/rings,j/steps,part);
      ids.push(id);
      if(i*j){
        const a=start+i*(steps+1)+j;
        indices.push(a-steps-2,a-steps-1,a,a-steps-2,a,a-1);
      }
    }
  }
  for(let i=0;i<7;i++){
    surface(i,14,52,-1);
    for(let strand=0;strand<20;strand++)surface(i,18,1,strand);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('aId',new THREE.Float32BufferAttribute(ids,1));
  geometry.setIndex(indices);
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,transparent:true,side:THREE.DoubleSide,depthWrite:false,
    vertexShader:`
      uniform float uAspect,uClock,uDepth,uScale;
      attribute float aId;
      varying vec3 vLocal;
      varying float vOpacity,vFlash;
      void main(){
        float t=uClock;
        float u=position.x,phi=position.y*6.283185,s=position.z;
        float phase=t*3.25+aId;
        float turn=1.+.086*sin(phase);
        vec3 p;
        if(s<0.){
          float a=u*1.68,r=sin(a)*turn;
          p=vec3(r*cos(phi),.69*cos(a)/turn+.04*sin(phi*12.)*u*u,r*sin(phi));
        }else{
          float a=s*6.283185/20.;
          float r=s<4.?.32:.95;
          float theta=u*6.+phase*.56+a;
          float w=s<4.?.061+.04*sin(theta*3.):.009;
          p=vec3(r*turn*cos(a)+u*.12*sin(theta)+(position.y-.5)*w,
            -.047-u*(.94+.79*abs(sin(s*26.))),
            r*turn*sin(a)+u*.14*cos(theta));
        }
        p.xy+=vec2(.27*sin(phase*.54)*p.y,.24*p.z);
        float travel=smoothstep(-.82,4.12,t);
        float k=min(1.,uAspect);
        vec2 center=vec2((1.45-3.20*travel)*uAspect,-.58+.49*t);
        float radius=.301*k*(.92+.14*sin(phase));
        float depth=.32+.039*t;
        vFlash=exp(-abs(t-1.9)*5.);
        vOpacity=1.-smoothstep(2.43,3.5,t);
        if(aId>.5){
          float side=mod(aId,2.)>.5?1.:-1.;
          float group=floor((aId-1.)*.5);
          center=vec2(side*uAspect*(.716+group*.117+sin(phase*.48)*.046),
            -.57+.16*group+.15*sin(t*.83+aId*5.)+.037*(t-5.));
          radius=(.063+.029*sin(aId*9.+2.))*k;
          depth=.63+aId*.086;
          vFlash=.45+.25*sin(phase);
          vOpacity=smoothstep(3.45,5.3,t);
        }
        vLocal=position;
        gl_Position=projectionMatrix*vec4((center+p.xy*radius)*uScale*depth*uDepth,(-1.+p.z*radius*uScale)*depth*uDepth,1.);
      }`,
    fragmentShader:`
      varying vec3 vLocal;
      varying float vOpacity,vFlash;
      void main(){
        float u=vLocal.x,a=vLocal.y*6.283185;
        vec3 color=vec3(.88,.95,1.);
        float alpha=.68*(1.-u*u);
        if(vLocal.z<0.){
          float rib=pow(abs(cos(6.*a+.09*sin(u*6.))),18.);
          float rim=smoothstep(.735,.99,u);
          float flower=exp(-abs(u-.308-.087*cos(a*4.))*24.);
          color=mix(vec3(.38,.49,1.),vec3(1.,.68,.92),flower+.46*rim);
          color+=vec3(.38,.49,.45)*(vFlash+rim+rib*.4);
          alpha=.24+.69*rim+.26*rib+.58*flower;
        }else if(vLocal.z<4.){
          color=vec3(1.,.66,.89);
          alpha*=.72;
        }
        gl_FragColor=vec4(color,vOpacity*alpha);
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=4;mesh.name='moon-jellyfish';
  return mesh;
}

// The last shelf of the reef moves into the bottom of the shot on the
// upward pan. Branches, shelves and the rocks share one indexed mesh.
function coralShelf(uniforms){
  let seed=2366;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const points=[],colors=[],index=[];
  function surface(rings,steps,sample){
    const start=points.length/3;
    for(let i=0;i<=rings;i++)for(let j=0;j<=steps;j++){
      const [x,y,z,r,g,b]=sample(i/rings,j/steps*2*Math.PI);
      points.push(x,y,z);
      colors.push(r,g,b);
      if(i*j){
        const a=start+i*(steps+1)+j;
        index.push(a-steps-2,a-steps-1,a,a-steps-2,a,a-1);
      }
    }
  }
  function sprig(x,y,z,tilt,len,depth,hue){
    const dx=Math.sin(tilt)*len,dy=Math.cos(tilt)*len,dz=(rand()-.5)*len*.53;
    const next=depth>0;
    surface(5,6,(t,a)=>{
      const radius=len*(next?.114:.142)*(next?1.-.26*t:Math.sqrt(1.-t**6));
      const u=Math.cos(a)*radius,v=Math.sin(a)*radius;
      const light=.45+.28*Math.sin(a+.47)+.13*t+.118*(3-depth);
      const tip=next?0:t*t*.49;
      const bend=.086*len*Math.sin(t*Math.PI)*Math.sign(tilt);
      return [x+t*dx+u*Math.cos(tilt)+bend,y+t*dy-u*Math.sin(tilt),z+t*dz+v,
        hue[0]*light+tip,hue[1]*light+tip,hue[2]*light+tip];
    });
    if(next)for(const turn of [-1,1])sprig(x+dx,y+dy,z+dz,
      tilt*.63+turn*(.19+rand()*.55),len*(.68+.23*rand()),depth-1,hue);
  }
  const hues=[[1.,.28,.47],[1.,.56,.16],[.77,.29,.95],[1.,.38,.64]];
  for(const side of [-1,1]){
    for(let i=0;i<9;i++){
      const pos=.045+i*.081,x=side*(1-pos),y=-1.013+Math.pow(1-pos,2)*.236;
      const z=.02+rand()*.24;
      const size=.13-.086*pos;
      surface(6,10,(t,a)=>{
        const rad=Math.cos(t*Math.PI/2)*size*(1+.084*Math.sin(a*4));
        const h=.36+t*.64;
        return [x+rad*Math.cos(a),y-size+.154*t,z+rad*Math.sin(a),.147*h,.212*h,.421*h];
      });
      const hue=hues[(i+(side>0?1:0))%4];
      for(let j=0;j<3;j++)sprig(x,y-.076,z-.09,(j-1)*.56+(rand()-.5)*.36,
        (.144-.122*pos)*(.61+rand()*.52),3,hue);
      if(i%2)continue;
      for(let j=0;j<3;j++){
        const dz=j*.04;
        surface(5,25,(t,a)=>{
          const rim=.94+.075*Math.sin(a*6)+.044*Math.sin(a*8+j);
          const radius=size*(.45+.17*j)*t*rim;
          const edge=t**8;
          const light=.48+.22*Math.sin(a+.38)+edge*.37;
          const tint=hues[(i+j+2)%4];
          return [x+radius*Math.cos(a),y+.03-j*.052+radius*(rim-.46),
            z+.044+dz+radius*Math.sin(a),light*tint[0]+edge*.28,
            light*tint[1]+edge*.31,light*tint[2]+edge*.23];
        });
      }
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(index);
  const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({
    uniforms,side:THREE.DoubleSide,vertexColors:true,
    vertexShader:`
      varying vec3 vColor;
      uniform float uAspect,uDepth,uScale,uClock,uSpecial;
      void main(){
        float t=uClock;
        vec3 p=position;
        p.y+=.009*sin(p.z*24.+p.x*6.+t);
        p.y-=.119*(1.-smoothstep(.96,2.4,t));
        p.y-=.122*(1.-min(1.,uAspect));
        float d=uDepth+5.-p.z*2.;
        float light=exp(-abs(t-2.26-(1.-abs(p.x))*1.74)*4.5)*uSpecial;
        float shimmer=.92+.13*cos(t*3.-p.x*25.+p.z*11.);
        float glow=mix(.79,1.,smoothstep(2.,3.6,t));
        vColor=color*shimmer*glow+light*vec3(.84,.73,.32);
        gl_Position=projectionMatrix*vec4(p.xy*vec2(uAspect,1.)*d*uScale,-d,1.);
      }`,
    fragmentShader:`
      varying vec3 vColor;
      void main(){gl_FragColor=vec4(vColor,1.);}
    `
  }));
  mesh.frustumCulled=false;mesh.name='illuminated-shelf';
  return mesh;
}

function sparks(uniforms){
  const geometry=new THREE.BufferGeometry();
  const points=[];
  for(let i=0;i<1830;i++){
    points.push(Math.sin(i*120.37)*.996,2*((i*.61803399)%1)-1,(i*.337333)%1);
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  const mesh=new THREE.Points(geometry,new THREE.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`
      uniform float uAspect,uDepth,uScale,uClock,uPixels;
      varying vec3 vTint;
      void main(){
        float t=uClock,seed=position.z;
        vec2 p=position.xy;
        float phase=seed*636.;
        p.y=mod(p.y+1.+t*(.033+seed*.045),2.)-1.;
        p.x=p.x*uAspect+.08*sin(phase+t*.82+p.y*7.);
        float sparkle=pow(.5+.5*sin(phase+t*(2.+seed*4.)),4.);
        float d=uDepth*(.47+seed*.77);
        float fade=smoothstep(1.84,3.3,t);
        vec3 color=mix(vec3(.22,.77,1.),vec3(1.,.73,.36),step(.72,seed));
        vTint=color*(.22+sparkle)*fade;
        gl_Position=projectionMatrix*vec4(p*d*uScale,-d,1.);
        gl_PointSize=(1.53+seed+sparkle*5.)*uPixels;
      }`,
    fragmentShader:`
      varying vec3 vTint;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float radius=dot(q,q);
        gl_FragColor=vec4(vTint,.82*exp(-radius*12.)+.21*exp(-radius*4.));
      }`
  }));
  mesh.frustumCulled=false;mesh.renderOrder=3;mesh.name='drifting-plankton';
  return mesh;
}

function shotUniforms(){
  return {
    uClock:{value:0},uDepth:{value:9},uScale:{value:.4},uAspect:{value:1.66},
    uSpecial:{value:0},uPixels:{value:1}
  };
}

function frameShot(uniforms,time,camera,turtle,high){
  uniforms.uClock.value=time;
  uniforms.uAspect.value=camera.aspect;
  uniforms.uScale.value=Math.tan(camera.fov*Math.PI/360);
  uniforms.uDepth.value=camera.position.distanceTo(turtle.position);
  uniforms.uPixels.value=high?Math.min(globalThis.devicePixelRatio||1,1.75):1;
}

// Only the fixed, non-scrolling set is visible during either ending.
// The arch borrows the reef's geometry and golden wave shader, never its
// moving transform. Its entire bounding box stays behind the swimmer.
export function createVictoryStage(sourceArch){
  const uniforms=shotUniforms();
  const mesh=new THREE.Group(),arch=sourceArch.clone(),dust=sparks(uniforms);
  mesh.name='victory-stage';arch.name='victory-arch';
  mesh.add(blueCurrent(uniforms),coralShelf(uniforms),arch,dust);
  mesh.visible=false;
  return {
    mesh,arch,
    update({elapsed,special,reduced},camera,turtle,high){
      const time=reduced?(special?SPECIAL_VICTORY_SECONDS:VICTORY_SECONDS):elapsed;
      frameShot(uniforms,time,camera,turtle,high);
      mesh.visible=true;
      uniforms.uSpecial.value=special?1:0;
      dust.visible=time>1.84;
      dust.geometry.setDrawRange(0,high&&special?1830:660);
      const turn=special?smoothstep(time,3.16,4.6):smoothstep(time,.13,2.56);
      arch.visible=turn<1;
      if(!arch.visible)return;
      const depth=uniforms.uDepth.value+13;
      const height=depth*uniforms.uScale.value;
      const drift=smoothstep(time,0,3.3);
      const scale=height*(.085+.023*drift)*Math.min(1.34,camera.aspect);
      // Widen and raise the opening as the camera turns. Its feet stay
      // planted below the frame, and its depth never reaches the swimmer.
      arch.scale.set(scale+height*camera.aspect*turn*.21,height*(.205+.027*drift+.244*turn),scale);
      arch.quaternion.copy(camera.quaternion);
      arch.position.set((.018+.08*turn)*height*camera.aspect,-1.128*height,-depth)
        .applyQuaternion(camera.quaternion).add(camera.position);
    }
  };
}

export function createCoralCelebration(){
  const uniforms={
    ...shotUniforms(),uBanner:{value:0},uShape:{value:new THREE.Vector3(1,1,1)}
  };
  const school=goldenSchool(uniforms);
  const ribbonCount=114,pearlsPerBurst=36,laurelCount=49;
  const bursts=[{at:2.32,life:2.15},{at:4.72,life:2.42},{at:6.60,life:3.05},{at:8.46,life:2.42}];
  const count=ribbonCount+bursts.length*pearlsPerBurst+laurelCount;
  const geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage);
  const opacity=new THREE.BufferAttribute(new Float32Array(count),1).setUsage(THREE.DynamicDrawUsage);
  const sizes=Float32Array.from({length:count},(_,i)=>.23+(i%9)*.078);
  const kinds=Float32Array.from({length:count},(_,i)=>i<ribbonCount?0:i>=count-laurelCount&&i%4===0?4:i%3+1);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('aOpacity',opacity);
  geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  geometry.setAttribute('aKind',new THREE.BufferAttribute(kinds,1));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uPixelRatio:{value:Math.min(globalThis.devicePixelRatio||1,1.75)}},
    vertexShader:`
      attribute float aOpacity;
      attribute float aSize;
      attribute float aKind;
      uniform float uPixelRatio;
      varying float vOpacity;
      varying float vKind;
      void main(){
        vec4 point=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*point;
        gl_PointSize=clamp((aKind>3.5?530.:332.*aSize)/max(3.,-point.z),2.,aKind>3.5?46.:23.)*uPixelRatio;
        vOpacity=aOpacity;
        vKind=aKind;
      }`,
    fragmentShader:`
      varying float vOpacity;
      varying float vKind;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float r=length(p);
        float line=(r-.37)*21.;
        float reflection=exp(-pow(length(p-vec2(-.13,-.15))*11.,2.));
        float bubble=exp(-line*line)*.63+reflection*.60;
        float pearl=(1.-smoothstep(.21,.38,r))*.78+reflection*.40+(1.-smoothstep(.30,.49,r))*.14;
        vec3 tint=vec3(.72,.98,.96);
        if(vKind>.5)tint=vec3(1.,.65,.52);
        if(vKind>1.5)tint=vec3(.96,.81,.48);
        if(vKind>2.5)tint=vec3(.80,.69,1.);
        if(vKind>3.5){
          vec2 q=abs(p);
          float ray=exp(-54.*min(q.x,q.y))*(1.-smoothstep(.08,.49,r));
          tint=vec3(1.,.9,.66);
          pearl=ray+exp(-r*r*91.)+.42*exp(-r*r*14.);
        }
        gl_FragColor=vec4(tint,min(1.,vKind<.5?bubble:pearl)*vOpacity);
      }`,
  });
  const mesh=new THREE.Points(geometry,material);
  mesh.add(moonlight(uniforms),school.mesh);
  mesh.visible=false;
  mesh.frustumCulled=false;
  mesh.renderOrder=2;

  function drawRibbon(elapsed,player){
    for(let i=0;i<ribbonCount;i++){
      const side=i%2===0?-1:1;
      const birth=.10+Math.floor(i/2)*.145+(i%2)*.032;
      const age=elapsed-birth,life=2.75+(i%7)*.17;
      if(age<=0||age>=life){opacity.setX(i,0);continue;}
      const origin=coralSwimPath(birth/SPECIAL_VICTORY_SECONDS,player);
      const turn=birth*2.7+age*1.23;
      positions.setXYZ(i,
        origin.x+side*(1.10+.64*Math.sin(turn)+age*.26),
        origin.y-.46+age*(.48+(i%5)*.11)+Math.sin(turn+.7)*.38,
        origin.z+1+age*.52+Math.cos(turn)*.39,
      );
      const fade=smoothstep(age,0,.28)*(1-smoothstep(age,life-.79,life));
      opacity.setX(i,fade*(1-smoothstep(elapsed,8.2,9.45))*.86);
    }
  }

  function drawPearls(elapsed,player,scale){
    bursts.forEach(({at,life},burst)=>{
      const origin=coralSwimPath(at/SPECIAL_VICTORY_SECONDS,player);
      for(let j=0;j<pearlsPerBurst;j++){
        const i=ribbonCount+burst*pearlsPerBurst+j;
        const age=elapsed-at-(j%4)*.045;
        if(age<=0||age>=life||scale<1){opacity.setX(i,0);continue;}
        const angle=j*Math.PI*2/pearlsPerBurst+burst*.22;
        const radius=.58+(1-Math.exp(-age*1.4))*(3.2+(j%5)*.38);
        const horizontal=Math.cos(angle)*radius;
        const depth=-1.95+Math.sin(j*2.4)*.5;
        positions.setXYZ(i,origin.x+horizontal*.29+depth*.86,origin.y+Math.sin(angle)*radius*.74+age*.36,origin.z-horizontal*.96+depth*.33);
        opacity.setX(i,smoothstep(age,0,.28)*(1-smoothstep(age,life-.90,life))*.88);
      }
    });
  }

  function drawLaurel(elapsed,player,scale){
    const center=coralSwimPath(1,player);
    const reveal=smoothstep(elapsed,7.7,9.52);
    const radius=lerp(2.36,3.05,reveal);
    for(let j=0;j<laurelCount;j++){
      const i=count-laurelCount+j;
      const angle=.16+j/(laurelCount-1)*(Math.PI-.32);
      const offset=radius+Math.sin(j*2.08)*.34;
      const horizontal=Math.cos(angle)*offset;
      positions.setXYZ(i,center.x+(horizontal*.15-1.9)*scale,center.y+(-.26+Math.sin(angle)*offset*.78)*scale,center.z-(horizontal+.26)*scale);
      opacity.setX(i,reveal*(.69+(j%4)*.094));
    }
  }

  return {
    mesh,
    update(elapsed,player,reduced=false,scale=1,camera,turtle,high=true){
      mesh.visible=!!player;
      if(!player)return;
      const time=reduced?SPECIAL_VICTORY_SECONDS:elapsed;
      frameShot(uniforms,time,camera,turtle,high);
      uniforms.uBanner.value=scale<1?1:0;
      const shape=uniforms.uShape.value;
      switch(turtle.userData.species){
        case 'leatherback':shape.set(.88,1.09,.95);break;
        case 'hawksbill':shape.set(.91,.99,.84);break;
        case 'loggerhead':shape.set(1.08,.95,1.23);break;
        default:shape.set(1,1,1);
      }
      school.quality(high);
      school.mesh.visible=time>3.57;
      drawRibbon(time,player);drawPearls(time,player,scale);drawLaurel(time,player,scale);
      positions.needsUpdate=true;opacity.needsUpdate=true;
    },
  };
}

export function createVictoryBubbles(){
  const count=36,geometry=new THREE.BufferGeometry();
  const positions=new THREE.BufferAttribute(new Float32Array(count*3),3);
  const opacity=new THREE.BufferAttribute(new Float32Array(count),1);
  const sizes=Float32Array.from({length:count},(_,i)=>.27+(i%7)*.092);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('aSize',new THREE.BufferAttribute(sizes,1));
  geometry.setAttribute('aOpacity',opacity);
  const pixelRatio=Math.min(globalThis.devicePixelRatio||1,1.75);
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{uPixelRatio:{value:pixelRatio}},
    vertexShader:`
      attribute float aSize;
      attribute float aOpacity;
      uniform float uPixelRatio;
      varying float vOpacity;
      void main(){
        vec4 point=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*point;
        gl_PointSize=clamp(210.*aSize/max(2.,-point.z),2.,21.)*uPixelRatio;
        vOpacity=aOpacity;
      }`,
    fragmentShader:`
      varying float vOpacity;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float radius=length(uv);
        float rim=(radius-.37)*21.;
        float edge=exp(-rim*rim)*(.72-.34*uv.y);
        float gleam=exp(-pow(length(uv-vec2(-.16,-.19))*11.,2.));
        float tint=(1.-smoothstep(.12,.37,radius))*.09;
        gl_FragColor=vec4(.80,.99,.96,(edge+gleam*.57+tint)*vOpacity);
      }`,
  });
  const mesh=new THREE.Points(geometry,material);
  mesh.visible=false;
  mesh.frustumCulled=false;
  return {
    mesh,
    update(elapsed,player){
      mesh.visible=!!player;
      if(!player)return;
      const fade=1-smoothstep(elapsed,4.03,VICTORY_SECONDS);
      for(let i=0;i<count;i++){
        const birth=.14+Math.floor(i/3)*.30+(i%3)*.052;
        const age=elapsed-birth;
        const life=1.42+(i%4)*.26;
        if(age<=0||age>=life){opacity.setX(i,0);continue;}
        // Each bubble keeps the earlier swimmer position that released it.
        const trail=swimPath(birth/VICTORY_SECONDS,player);
        const side=i%2===0?-1:1;
        const sway=Math.sin(i*2.4+age*2.3);
        positions.setXYZ(i,
          trail.x+side*(.54+(i%4)*.22+age*.31)+sway*.13,
          trail.y-.39+(i%3)*.10+age*(.65+(i%5)*.17),
          trail.z+.75+(i%5)*.14+age*.29+Math.cos(i*2.4+age*1.6)*.16,
        );
        opacity.setX(i,smoothstep(age,0,.17)*(1-smoothstep(age,life-.44,life))*fade*.88);
      }
      positions.needsUpdate=true;
      opacity.needsUpdate=true;
    },
  };
}
