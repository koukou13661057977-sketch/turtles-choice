import * as T from './vendor/three.module.js';
import {createVeilfinModel} from './veilfin.js?v=4.0.0';
import {createFace} from './leviathan.js?v=4.0.0';
import {randomSource} from './marine.js?v=4.0.0';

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
    uniform float sky,clock,ratio,plunge,res;
    varying vec3 fx;
    void main(){
      vec3 r=position;
      float th=r.x*6.2831853;
      vec2 axis=vec2(cos(th),sin(th));
      float a=fract(r.z+clock*(.024+.053*r.y)+.53*plunge);
      float R=(1.-a)*(.64+1.23*r.y);
      vec2 p=R*axis; p.x/=clamp(ratio,.72,1.45);
      p+=vec2(.038*sin(clock+34.*r.z),clock*.022*r.y)*(1.-plunge);
      float hot=smoothstep(.78,1.,r.z);
      float weight=sky*(.24+.9*plunge);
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

// The camera, ocean, turtle flippers and stars all continue from the last
// swimming frame. Only add the approaching animal, disturbed water and
// blackout. Nothing can change the route, score or camera selection here.
export function createAbyss(camera){
  const root=new T.Group();root.name='final-encounter';camera.add(root);
  const face=createFace(),wide=createVeilfinModel();
  const uniforms={clock:{value:0},ratio:{value:1},sky:{value:0},black:{value:0},plunge:{value:0},res:{value:1}};
  const grade=screenPlane(`
    void main(){
      float edge=smoothstep(.22,1.52,length(p*vec2(.8,1.)));
      float alpha=mix(edge*(.15+.43*plunge)*sky,1.,black);
      gl_FragColor=vec4(0.,0.,0.,alpha);
    }`,uniforms,true);
  const trail=flotsam(uniforms);
  root.add(wide.group,face.head,trail,grade);root.visible=false;
  function hide(){root.visible=false;}
  function update(renderer,{elapsed:t,soft,reduced}){
    root.visible=true;
    const ratio=camera.aspect,portrait=ss(1/ratio,1,2.5);
    const calm=soft||reduced;
    const lunge=calm?0:face.pose(t);
    const black=calm?ss(t,3.74,4.77):ss(t,2.713,2.75);
    uniforms.black.value=black;
    uniforms.ratio.value=ratio;
    uniforms.clock.value=t;
    uniforms.sky.value=calm?0:ss(t,1.87,2.49);
    uniforms.res.value=Math.max(.64,renderer.domElement.height/996);
    uniforms.plunge.value=calm?0:ss(t,2.23,2.7);
    wide.group.visible=calm&&black<1;
    face.head.visible=!calm&&t>=1.2&&black<1;
    trail.visible=!calm&&t>1.87&&black<1;
    grade.visible=black>0||trail.visible;
    if(calm){
      const u=ss(t,0,4.7),a=wide.group;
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
    face.head.position.set(.44*(1-advance)+.13*flare*Math.sin(t*56),
      .19+1.08*advance+.13*flare*Math.cos(t*65),-dz);
  }
  return {hide,update,root};
}
