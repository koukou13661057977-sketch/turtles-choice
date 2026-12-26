import * as T from './vendor/three.module.js';
import {makeSchool,FAUNA_TYPES} from './fauna.js?v=4.0.0-release';
import {meshKit,randomSource} from './marine.js?v=4.0.0-release';
import {star,clam,brain,anemone,fan,sponge,plate,stag,kelp} from './relief.js?v=4.0.0-release';
import {makeSeagrassBank} from './habitat.js?v=4.0.0-release';
import {quill,worms,blueBell} from './thermal.js?v=4.0.0-release';
import {polyps,boneGarden,lanternWeed} from './trench.js?v=4.0.0-release';
import {scabs} from './harbour.js?v=4.0.0-release';
import {createVeilfinModel} from './veilfin.js?v=4.0.0-release';
import {createTurtleModel,animateTurtle} from './models.js?v=4.0.0-release';
import {TURTLE_IDS} from './turtles.js?v=4.0.0-release';

// Use the same mesh factories as the actual dive. Keep the guide's time and
// instance matrices separate so looking at a fish cannot move one in play.
const reef={
  star,clam,brain,anemone,sponge,plate,polyps,bell:blueBell,
  fan:(b,r,p)=>fan(b,r,p,2.8,-.07,0xf06536),
  stag:(b,r,p)=>stag(b,r,p,2.1,0xff7943),
  kelp:(b,r,p)=>kelp(b,r,p,4.5,0x8bbf49),
  quill:(b,r,p)=>quill(b,r,p,3.4,0x29b4ee,true),
  worms:(b,r,p)=>worms(b,r,p,14),barnacle:(b,r,p)=>scabs(b,r,p,12,1.2),
  boneworms:(b,r,p)=>boneGarden(b,r,p,1,1),lanternweed:lanternWeed,
  plankton:(b,r)=>{for(let i=0;i<92;i++){
    const x=r()*2-1,y=r()-.5,z=r()-.5;
    b.ball([x,y*.8+Math.sin(x*4)*.18,z],.008+.04*r()**3,i%4?0x44bde6:0xc9f9ff,.84,7,4,.4+r());
  }}
};
function benthic(id,clock){
  const b=meshKit(),r=randomSource(415);
  reef[id](b,r,[0,0,0],1.5);
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{clock,loose:{value:Number(id==='plankton')}},
    vertexShader:`
    attribute vec3 pigment;attribute vec2 motion;
    varying vec3 col,vp;varying float glow;uniform float clock,loose;
    void main(){
      vec3 p=position;glow=motion.x;col=pigment;
      p.x+=motion.y*.11*sin(clock*1.2+p.y*1.83);
      p.z+=motion.y*.05*sin(clock*1.1+p.x*2.6);
      p.y+=loose*.16*cos(clock+.6*p.x+p.z);
      vec4 mv=modelViewMatrix*vec4(p,1.);
      vp=mv.xyz;gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    varying vec3 col,vp;varying float glow;
    void main(){
      vec3 n=normalize(cross(dFdx(vp),dFdy(vp)));
      float key=max(0.,dot(n,normalize(vec3(-.47,.8,.33))));
      float rim=pow(clamp(1.-abs(dot(n,normalize(vp))),0.,1.),3.);
      vec3 c=col*(.61+.51*key)+vec3(.43,.87,.99)*rim*.17;
      gl_FragColor=vec4(mix(c,col+vec3(.04,.12,.15)*glow,clamp(glow,0.,1.)),1.);
    }`});
  return new T.Mesh(b.mesh(),m);
}
export function makeSpecimen(id){
  const root=new T.Group(),pivot=new T.Group(),clock={value:0};
  let item,animate,yesTurtle=TURTLE_IDS.includes(id);
  if(FAUNA_TYPES.includes(id)){
    const uniform={uTime:clock,water:{value:new T.Color(.09,.25,.29)},depth:{value:0},soft:{value:0},dark:{value:0}};
    item=makeSchool(id,true,uniform,1);
    if(id==='octopus'||id==='seahorse')item.geometry.attributes.response.setXY(0,0,.71);
    item.count=1;item.setMatrixAt(0,new T.Matrix4());item.computeBoundingBox();
  }else if(id==='veilfin'){
    const model=createVeilfinModel();item=model.group;
    animate=t=>model.update(t,1,1,1,.06);
  }else if(id==='eelgrass'){
    item=makeSeagrassBank(1662,clock);
  }else if(yesTurtle){
    item=createTurtleModel(id);animate=t=>animateTurtle(item,t);
    item.rotation.y=-2.42;
  }else item=benthic(id,clock);
  // Flattened rays, stars and bottom dwellers are best viewed from above.
  const tilt=({ray:.72,manta:.7,star:1.04,clam:.35,brain:.51,plate:.39,crab:.59,hermit:.39,octopus:.46,
    isopod:.62,lobster:.45,slug:.32,sponge:.32,barnacle:.56,veilfin:.29})[id]??(yesTurtle?.38:.04);
  const box=new T.Box3().setFromObject(item),size=box.getSize(new T.Vector3());
  item.position.sub(box.getCenter(new T.Vector3()));
  pivot.rotation.x=tilt;pivot.scale.setScalar(2.7/Math.max(size.x,size.y,size.z));pivot.add(item);
  root.userData.keep=yesTurtle;root.add(pivot);root.name='field-'+id;
  root.userData.tick=t=>{clock.value=t;animate?.(t);};
  root.userData.release=()=>{
    const materials=new Set(),geometries=new Set();
    item.traverse(o=>{
      // Veilfin shares immutable geometry with the live crossing.
      if(!yesTurtle&&id!=='veilfin'&&o.geometry)geometries.add(o.geometry);
      if(!yesTurtle&&o.material)materials.add(o.material);
      if(o.isInstancedMesh)o.dispose();
    });
    for(const m of materials)m.dispose();
    for(const g of geometries)g.dispose();
  };
  return root;
}
