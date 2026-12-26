import * as T from './vendor/three.module.js';
import {createLandmarks,coralArch} from './drop.js?v=4.0.0-release';
import {animateTurtle} from './models.js?v=4.0.0-release';

// Depth is local to the expedition, independent of the lane's height.
export const DEPTHS=[3,14,32,68,125,220,360,550,830,1200];
export function depthAt(stage){return DEPTHS[stage];}
export function diveDepth(cut){
  const a=depthAt(cut.from),b=depthAt(Math.min(9,cut.from+1));
  return Math.round(T.MathUtils.lerp(a,b,T.MathUtils.smoothstep(cut.p,.09,.93)));
}
const colours=['#127897','#0a6976','#124688','#114565','#0a3441','#133955','#193246','#081f37','#071734','#040d25'];
const accents=['#a3ffdf','#79fcd3','#6dedff','#ffd082','#9de8c6','#4dbaff','#ffbd6d','#86dfe6','#6f9bff','#58ffed'];
const {smoothstep}=T.MathUtils;
export function createDescent(){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1,.08,85);
  const landmarks=createLandmarks(scene);
  const water=new T.Color(),glint=new T.Color(),end=new T.Color();
  scene.background=water;scene.fog=new T.FogExp2(water,.052);
  const top=new T.DirectionalLight(0xfff9eb,3.5),rim=new T.DirectionalLight(0x4acbff,4.8);
  top.position.set(4,10,3);rim.position.set(-6,3,-6);
  scene.add(top,rim,new T.HemisphereLight(0xc5eaff,0x5192b0,1.45));
  // A vertical cleft. The camera follows only part of the drop, so the
  // swimmer crosses the horizon while the surrounding shelves rise past it.
  const rock=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x254256,flatShading:true}),310);
  const flecks=new T.InstancedMesh(new T.SphereGeometry(1,6,4),new T.MeshBasicMaterial({color:glint}),480);
  const obj=new T.Object3D();
  const rand=i=>Math.abs(Math.sin(i*31.82+1.95)*4631.2)%1;
  function place(mesh,i,x,y,z,a,b,c,r=0){
    obj.position.set(x,y,z);obj.scale.set(a,b,c);obj.rotation.set(.18*Math.sin(i),r,.19*Math.cos(i));obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  }
  for(let i=0;i<rock.count;i++){
    const side=i%2?1:-1,far=i%3===0;
    const x=far?rand(i)*31-15:side*(12.8+rand(i)*7.2),y=10-rand(i+36)*51,z=far?-27-rand(i+8)*10:5-rand(i+33)*27;
    const w=1.4+rand(i+5)*2.1;
    place(rock,i,x,y,z,w,.42+rand(i+11)*1.76,2.8,i);
    rock.setColorAt(i,new T.Color().setScalar(.08+rand(i+2)*.56));
    if(i<160)for(let j=0;j<3;j++){
      const r=.027+.058*rand(i*j+7);
      place(flecks,i*3+j,x-(far?0:side*w*.9)+j*.1,y+.18*j,z+(far?2.4:.82),r,r*1.6,r);
    }
  }
  scene.add(rock,flecks);
  const bedrock=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({color:0x0a1d2e}),3);
  place(bedrock,0,0,-16,-34,66,90,10);
  place(bedrock,1,-21,-16,-8,12,90,70);
  place(bedrock,2,21,-16,-8,12,90,70);
  // Do not tilt the walls toward the camera on wide or portrait shots.
  for(let j=0;j<3;j++){
    bedrock.getMatrixAt(j,obj.matrix);obj.matrix.decompose(obj.position,obj.quaternion,obj.scale);
    obj.rotation.set(0,0,0);obj.updateMatrix();bedrock.setMatrixAt(j,obj.matrix);
  }
  scene.add(bedrock);
  scene.fog.density=.063;
  rock.material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 q=vViewPosition;
      float stripe=sin(q.y*3.+q.x*.7+sin(q.x*1.8+q.z*1.1)+.7*sin(q.y*13.));
      diffuseColor.rgb*=.95+.23*stripe;
    `);
  };
  const curtains=new T.Mesh(new T.PlaneGeometry(42,62),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{tint:{value:glint},phase:{value:0},level:{value:1}},
    vertexShader:`varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform vec3 tint;uniform float phase,level;
      void main(){
        float x=(v.x-.44)/(1.53-v.y)*8.+.06*sin(v.y*11.+phase);
        float rays=.48+.2*sin(x*9.+phase)+.17*sin(x*28.-phase)+.08*cos(x*42.+phase)+.05*sin(x*101.);
        float a=pow(max(0.,rays),2.)*smoothstep(.12,.68,v.y)*(1.-smoothstep(.2,.53,abs(v.x-.5)));
        gl_FragColor=vec4(tint,level*a);
      }`
  }));
  scene.add(curtains);
  const sparks=new T.InstancedMesh(new T.SphereGeometry(1,6,5),new T.MeshBasicMaterial({color:0xbaffff}),320);
  scene.add(sparks);sparks.frustumCulled=false;
  for(let n=0;n<320;n++){
    const r=.009+rand(n+.1)*.027;
    place(sparks,n,(rand(n+3)*2-1)*8,7-rand(n+35)*32,-3-rand(n+56)*15,r,r,r);
  }
  const shaft=new T.Mesh(new T.SphereGeometry(54,40,28),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{water:{value:water},glint:{value:glint},phase:{value:0}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform vec3 water,glint;uniform float phase;
      void main(){vec3 d=normalize(v);float l=smoothstep(-.85,.68,d.y);
      float r=atan(d.x,-d.z)+phase*.018;
      float rays=pow(.5+.5*sin(17.*r+.7*sin(32.*r)+sin(phase)),5.);
      gl_FragColor=vec4(water*(.14+1.24*l)+glint*l*l*(.12+.095*rays),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  }));scene.add(shaft);
  // Rim-lit bubbles released from the two trailing edges at earlier instants.
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,9,7),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{tint:{value:glint}},
    vertexShader:`varying vec3 n;void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;uniform vec3 tint;void main(){vec3 u=normalize(n);
      float shine=pow(max(0.,dot(u,normalize(vec3(-.4,.71,.52)))),26.);
      gl_FragColor=vec4(mix(tint,vec3(1.),.58+shine),.06+.65*pow(1.-abs(u.z),1.65)+shine);
      #include <colorspace_fragment>
    }`
  }),165);
  bubbles.frustumCulled=false;scene.add(bubbles);
  // Render after the water, the swimmer and the bubbles. A re-seek
  // in the offline cinema uses exactly the same extinction as live play.
  const eclipse=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:false,
    uniforms:{amount:{value:0},red:{value:0}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(p,0.,1.);}',
    fragmentShader:`varying vec2 p;uniform float amount,red;
      void main(){
        vec2 d=p-vec2(.26,-.64);
        vec3 c=vec3(.108,.018,.009)*red*exp(-5.*dot(d,d));
        gl_FragColor=vec4(c,amount);
      }`
  }));
  eclipse.renderOrder=2000;eclipse.frustumCulled=false;scene.add(eclipse);
  const arch=coralArch();scene.add(arch);
  arch.rotation.x=-1.12;
  const pos=new T.Vector3(),rot=new T.Euler(),scale=new T.Vector3();
  function draw(renderer,turtle,cut,aspect,t){
    const p=cut.p,k=smoothstep(p,.085,.93),stroke=Math.sin(Math.PI*k);
    const i=cut.from,j=Math.min(9,i+1),gentle=cut.soft||cut.reduced;
    water.set(colours[i]).lerp(end.set(colours[j]),k).multiplyScalar(gentle?1.45:1);
    glint.set(accents[i]).lerp(end.set(accents[j]),k);
    scene.fog.color.copy(water);rim.color.copy(glint);flecks.material.color.copy(glint);
    eclipse.visible=i===8;
    if(eclipse.visible){
      eclipse.material.uniforms.amount.value=smoothstep(p,gentle?.59:.18,.88);
      eclipse.material.uniforms.red.value=gentle?0:smoothstep(p,.38,.58)*(1-smoothstep(p,.57,.81));
    }
    arch.visible=i===2;
    arch.position.set(0,gentle?-.4:-2.2,-1.1);
    arch.scale.setScalar(gentle?1.7:1.36);shaft.material.uniforms.phase.value=t;
    const fall=gentle?5:17,drop=k*fall,run=6*k;
    const swimY=1.2-drop,swimZ=-run;
    camera.aspect=aspect;camera.fov=aspect<1?Math.min(78,48/aspect):46;camera.updateProjectionMatrix();
    const zoom=(aspect<.7?1.24:1)*(gentle?1.08:1);
    const angle=[1.34,1.62,1.51,1.66,1.3,1.56,1.28,1.63,1.47,1.51][i];
    const orbit=cut.reduced?1.05:gentle?.67+.48*stroke:.14+angle*stroke*(i===2?smoothstep(p,.26,.5):1);
    landmarks.draw(i,t,orbit,i%2?-1:1,run,fall,p,gentle);
    curtains.material.uniforms.phase.value=t*.65;
    curtains.material.uniforms.level.value=(.27-i*.024)*(i===5?.43:i>=6?.29:.72);
    arch.material.uniforms.phase.value=t;
    sparks.material.color.copy(glint).lerp(end.set(0xffffff),.5);
    sparks.position.y=p*2;
    rock.position.y=flecks.position.y=(i%4)*1.8;
    camera.position.set((i%2?-1:1)*Math.sin(orbit)*6.45*zoom,swimY+zoom*(3.75-.65*stroke),swimZ+Math.cos(orbit)*6.45*zoom);
    camera.lookAt(0,swimY+(.94*k-.58)*stroke,swimZ-.35);shaft.position.copy(camera.position);
    curtains.position.set(-camera.position.x*1.15,-10,swimZ-(camera.position.z-swimZ)*1.15);
    curtains.rotation.y=orbit*(i%2?-1:1);
    for(let n=0;n<bubbles.count;n++){
      const trail=n<82,age=(rand(n+20)+p*(.9+rand(n)*.25))%1,r=(.012+.055*rand(n+17))*(trail?Math.sin(Math.PI*age):.55);
      const side=n%2?-1:1,at=Math.max(0,k-age*.42);
      const x=trail?side*(.5+.67*rand(n+1))+.24*Math.sin(9*age+n):side*(1.45+rand(n)*4);
      place(bubbles,n,x,trail?1.4-at*fall+age*4:8-rand(n+38)*33,trail?-at*6+1+age:rand(n+8)*13-10,r,r,r);
    }
    bubbles.instanceMatrix.needsUpdate=true;
    const parent=turtle.parent,visible=turtle.visible;
    pos.copy(turtle.position);rot.copy(turtle.rotation);scale.copy(turtle.scale);
    scene.add(turtle);turtle.visible=true;
    turtle.position.set(0,swimY,swimZ);
    turtle.rotation.set(-(gentle?.52:.94)*Math.max(0,Math.sin(Math.PI*p))**.72,-(i%2?-1:1)*.21*stroke,-.21*stroke*(i%2?-1:1));
    turtle.scale.setScalar(.9);
    animateTurtle(turtle,t,{vy:-3*stroke});
    for(const fin of turtle.userData.fins){
      fin.rotation.z+=fin.userData.side*.29*stroke*Math.sin(p*Math.PI*5);
      fin.rotation.y-=fin.userData.side*.34*stroke;
    }
    turtle.userData.head.rotation.x-=.075*stroke;
    try{renderer.render(scene,camera);}
    finally{parent.add(turtle);turtle.visible=visible;turtle.position.copy(pos);turtle.rotation.copy(rot);turtle.scale.copy(scale);}
  };
  draw.prepare=landmarks.prepare;
  draw.compile=(renderer,turtle)=>{
    renderer.compileAsync?.(scene,camera);
    renderer.compileAsync?.(turtle,camera,scene);
  };
  return draw;
}
