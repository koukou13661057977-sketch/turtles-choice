import * as T from './vendor/three.module.js';
import {createVeilfinModel} from './veilfin.js?v=4.0.0-release';
import {createFace} from './leviathan.js?v=4.0.0-release';
import {randomSource} from './marine.js?v=4.0.0-release';

const {smoothstep:ss,lerp}=T.MathUtils;

function screenPlane(fragmentShader,uniforms,overlay=false){
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,transparent:overlay,
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,.99,1.);}',
    fragmentShader:'varying vec2 p;uniform float black,sky,clock,ratio,plunge;\n'+fragmentShader
  }));
  mesh.renderOrder=overlay?120:-100;mesh.frustumCulled=false;return mesh;
}

// Sea snow, bubbles and flakes of the outer carapace. The radial pull
// accelerates toward the vanishing point just before the camera follows.
function flotsam(uniforms){
  const r=randomSource(959),data=[];
  for(let i=0;i<830;i++)data.push(r(),r(),r());
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(data,3));
  const points=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float sky,clock,ratio,plunge,res,sweep;
    varying vec3 fx;
    void main(){
      vec3 r=position;
      float th=r.x*6.2831853;
      vec2 axis=vec2(cos(th),sin(th));
      float a=fract(r.z+clock*(.024+.053*r.y)+.53*plunge);
      float R=(1.-a)*(.64+1.23*r.y);
      vec2 p=R*axis; p.x/=clamp(ratio,.72,1.45);
      p+=vec2(.038*sin(clock+34.*r.z),clock*.022*r.y)*(1.-plunge);
      // The current peels off into the wake on the side of the missed bite.
      p.x-=sweep*(.29+.54*r.y)*(1.-R*.35);
      th+=.26*sweep*sin(th);
      float hot=smoothstep(.78,1.,r.z);
      float weight=sky*(.16+.66*plunge);
      fx=vec3(th,weight*pow(sin(a*3.14159),.53)*(.21+.73*hot),hot);
      gl_PointSize=res*(1.42+1.85*r.y+2.68*hot+plunge*(12.+31.*hot)*R);
      gl_Position=vec4(p,-.97,1.);
    }`,
    fragmentShader:`
    uniform float plunge;
    varying vec3 fx;
    void main(){
      vec2 p=gl_PointCoord-.5;p.y*=-1.;
      vec2 v=vec2(cos(fx.x),sin(fx.x));
      vec2 q=vec2(dot(v,p),dot(vec2(-v.y,v.x),p)*(1.+12.*plunge));
      float d=dot(q,q);
      float ring=exp(-abs(d-.142)*59.);
      float a=exp(-d*16.)+.51*fx.z*ring*(1.-plunge);
      gl_FragColor=vec4(mix(vec3(.27,.69,.91),vec3(.99,.85,.56),fx.z*.39),a*fx.y);
    }`
  }));
  points.frustumCulled=false;points.renderOrder=18;return points;
}


// Debris starts at different distances from the swimmer. Each particle
// spirals through a moving capture disk and continues into the actual
// throat. Depth testing lets the near lip and teeth hide it as it crosses.
function entrainment(uniforms){
  const r=randomSource(29431),g=new T.BufferGeometry(),seeds=[];
  for(let j=0;j<620;j++)seeds.push(r(),r(),r());
  g.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
  const points=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    uniform float clock,res,ratio,plunge,sky;
    uniform vec3 mouthAt;
    varying vec3 shade;
    varying vec2 shape;
    void main(){
      vec3 seed=position;
      float a=seed.x*6.2831853;
      float layer=seed.z;
      float birth=1.95+.29*seed.y;
      float age=clamp((clock-birth)/(.34+.24*layer),0.,1.);
      float u=age*age*(3.-2.*age);
      float z0=1.7+7.1*layer;
      float theta=a+.69*u+.21*sin(4.*a+clock*5.);
      vec2 dir=vec2(cos(theta),sin(theta));
      float R=(.32+.72*seed.y)*z0;
      vec2 outer=dir*R*vec2(clamp(ratio,.71,1.61),1.);
      vec2 aperture=dir*vec2(6.13,3.76)*(.21+.71*seed.z)*(1.-.67*u);
      vec3 destination=mouthAt+vec3(aperture,-.71-8.*u*u);
      vec3 p=mix(vec3(outer,-z0),destination,u);
      p.y+=.28*sin(u*3.14159)+.12*sin(a*13.+clock*4.)*(1.-u);
      float flake=step(.87,seed.z);
      float opacity=sky*smoothstep(0.,.19,age)*(1.-smoothstep(.64,1.,u));
      shade=vec3(theta,opacity*(.27+.67*seed.y),flake);
      shape=vec2(seed.y,(.28+.57*u)*plunge);
      gl_Position=projectionMatrix*vec4(p,1.);
      gl_PointSize=clamp(res*(26.+77.*seed.z+21.*flake)*(1.+shape.y*2.6)/max(.5,-p.z),1.,49.);
    }`,
    fragmentShader:`
    varying vec3 shade;varying vec2 shape;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;p.y*=-1.;
      vec2 axis=vec2(cos(shade.x),sin(shade.x));
      vec2 q=vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x))*(1.+shape.y*4.));
      float d=length(q);
      float ring=exp(-abs(d-.59)*19.);
      float glint=exp(-11.*dot(q-vec2(.29,.41),q-vec2(.29,.41)));
      float chip=(1.-smoothstep(.36,.61,abs(q.x+.34*q.y)+abs(q.y)*1.19))*(.65+.35*glint);
      float alpha=mix(.69*ring+.57*glint+.07*(1.-smoothstep(.31,.61,d)),chip,shade.z);
      vec3 c=mix(vec3(.34,.79,.95),vec3(.93,.69,.34),shade.z);
      gl_FragColor=vec4(c,alpha*shade.y*1.36);
    }`
  }));
  points.frustumCulled=false;points.renderOrder=16;points.name='inhaled-bubbles';
  return points;
}

// The camera, ocean, turtle flippers and stars all continue from the last
// swimming frame. Only add the approaching animal, disturbed water and
// blackout. Nothing can change the route, score or camera selection here.
export function createAbyss(camera){
  const root=new T.Group();root.name='final-encounter';camera.add(root);
  const face=createFace(),wide=createVeilfinModel();
  const uniforms={sweep:{value:0},mouthAt:{value:face.head.position},clock:{value:0},ratio:{value:1},sky:{value:0},black:{value:0},plunge:{value:0},res:{value:1}};
  const grade=screenPlane(`
    uniform float sweep;
    void main(){
      float edge=smoothstep(.22,1.52,length(p*vec2(.8,1.)));
      float alpha=mix(edge*(.15+.43*plunge)*sky,1.,black);
      float foam=abs(sweep)*smoothstep(-.45,1.,-p.x*sign(sweep));
      vec3 tint=vec3(.06,.56,.68)*foam;
      gl_FragColor=vec4(tint,alpha+.24*foam*(1.-alpha));
    }`,uniforms,true);
  const trail=flotsam(uniforms),jets=entrainment(uniforms);
  root.add(wide.group,face.head,trail,jets,grade);root.visible=false;
  function hide(){root.visible=false;}
  function update(renderer,{elapsed:t,soft,reduced,evade=0,side=1,x=0,y=0}){
    root.visible=true;
    const ratio=camera.aspect,portrait=ss(1/ratio,1,2.5);
    // Three.js culls only explicit false. Interactive replays supply soft
    // without reduced, so never let undefined expose the alternate animal.
    const calm=!!(soft||reduced);
    const lunge=calm?0:face.pose(t);
    const rush=Math.sin(evade*Math.PI);
    uniforms.sweep.value=calm?0:side*rush;
    const black=calm?ss(t,3.74,4.77):ss(t,2.713,2.75);
    uniforms.black.value=black;
    uniforms.ratio.value=ratio;
    uniforms.clock.value=t+1.1*evade;
    uniforms.sky.value=calm?0:ss(t,1.87,2.49)*(1-ss(evade,.71,1));
    uniforms.res.value=Math.max(.64,renderer.domElement.height/996);
    uniforms.plunge.value=calm?0:lerp(ss(t,2.23,2.7),1,rush);
    wide.group.visible=calm&&black<1;
    face.head.visible=!calm&&t>=1.2&&black<1;
    trail.visible=!calm&&t>1.87&&black<1;
    jets.visible=!calm&&t>1.95&&black<1;
    grade.visible=black>0||trail.visible;
    if(calm){
      const u=ss(t+2.2*evade,0,4.7),a=wide.group;
      const distance=portrait*9+(reduced?48:34);
      const span=reduced?22:76;
      a.position.set(span*(.49-u),11.6+8.17*u,-distance-6*u);
      a.rotation.set(.12,-.22,-.083,'YXZ');a.scale.set(4.96,4.21,3.26);
      wide.update(t*.6+.42,.46,.4,.68*ss(t,.1,1.34)*(1-ss(t,3.4,4.66)),.23);
      return;
    }
    // Keep the mouth fully visible before the rush, even on a tall phone.
    const advance=ss(t,1.22,2.18),flare=Math.sin(Math.PI*lunge);
    const d=lerp(106,38,advance)*(1+.84*portrait);
    const dz=lerp(d,-3.5,lunge);
    const lean=(1-ss(evade,0,.28))*(1-.39*portrait);
    face.head.position.set(.44*(1-advance)+.13*flare*Math.sin(t*56)-x*lean*2.35,
      .19+1.08*advance+.13*flare*Math.cos(t*65)-y*lean*1.65,-dz);
    if(evade>0){
      // Clear the lip first. Turn the mantle away before bringing the eye
      // abreast of the swimmer, then accelerate the trailing fins past us.
      const slip=ss(evade,0,.67),wake=ss(evade,.43,1);
      const head=face.head;
      head.rotation.y+=side*.43*ss(evade,.14,.57);
      head.rotation.z+=side*rush*.13;
      head.position.x-=side*(25*slip+36*wake);
      head.position.y-=4.1*slip+.86*wake;
      head.position.z=lerp(-dz,50,ss(evade,.30,1));
    }
  }
  return {hide,update,root};
}
