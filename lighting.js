import {anchor} from './course.js?v=4.0.0-release';
import * as T from './vendor/three.module.js';

// Surface gradients and shafts sample the same world-space swell. No
// camera-facing quads and no painted lines glued to a viewport edge.
const waterNoise=`
float hash21(vec2 p){
  vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
  a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float vf(vec2 p){
  vec2 q=floor(p),a=fract(p);a=a*a*(3.-2.*a);
  return mix(mix(hash21(q),hash21(q+vec2(1,0)),a.x),
             mix(hash21(q+vec2(0,1)),hash21(q+1.),a.x),a.y);
}
float swell(vec2 p,float t){
  vec2 q=p+vec2(sin(p.y*.57+t*.49),sin(p.x*.94-t*.46))*.53;
  q=mat2(.8,.6,-.6,.8)*q;
  return vf(q*vec2(.47,1.51)+t*.22)*.62+
         vf(q*vec2(1.,4.2)-vec2(t*.41,t*.13))*.245+
         vf(q*vec2(2.37,8.9)+vec2(-t*.21,t*.34))*.119;
}`;
export function makeWaterSurface(time,travel={value:0}){
  const material=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false,
    uniforms:{time,travel,level:{value:0},canopy:{value:0}},
    vertexShader:`varying vec3 water;void main(){
      water=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(water,1.);
    }`,
    fragmentShader:waterNoise+`
      varying vec3 water;uniform float time,travel,level,canopy;
      void main(){
        vec3 ray=normalize(water-cameraPosition);
        vec2 p=water.xz+vec2(0.,travel);
        float dist=distance(cameraPosition,water);
        float blur=1.-smoothstep(32.,98.,dist);
        float surface=swell(p*.65,time);
        float g=surface-.47;
        vec2 tilt=vec2(vf(p*.33+time*.155),vf(p*.57-time*.16))-.52;
        vec3 normal=normalize(vec3(tilt.x*.51+g*.38,1.,tilt.y*.52+g*.74));
        vec3 sun=normalize(vec3(-.52,1.,-.81));
        float light=max(0.,dot(ray,sun));
        float lens=pow(max(0.,dot(reflect(-ray,normal),sun)),5.);
        float sparkle=pow(smoothstep(.28,.78,surface),3.);
        float window=smoothstep(.55,.91,dot(ray,normal)+g*.38);
        vec3 shallow=mix(vec3(.012,.35,.56),vec3(.14,.85,.89),surface);
        vec3 blue=mix(vec3(.015,.18,.36),vec3(.07,.58,.82),surface);
        vec3 base=mix(shallow,level<1.5?vec3(.035,.49,.42)+g*.64:blue,min(1.,level));
        vec3 sky=mix(base,vec3(.38,.87,.96),window);
        sky+=vec3(.48,.79,.82)*sparkle*blur*(.37+lens+light*.19);
        sky+=vec3(.93,1.,.89)*(pow(light,8.)*.39+pow(light,39.)*(.36+g*.85)+pow(light,57.)*sparkle);
        sky*=1.-.43*canopy*(1.-smoothstep(.14,.64,vf(p*.17)));
        gl_FragColor=vec4(sky,smoothstep(.09,.47,ray.y)*(.92-.29*level*.5)*(1.-smoothstep(66.,113.,dist)));
      }`});
  const surface=new T.Mesh(new T.PlaneGeometry(300,1090),material);
  surface.rotation.x=Math.PI/2;surface.position.set(0,12,-410);surface.renderOrder=-35;return surface;
}

// Integrate a tapered light volume along each eye ray. The box is only a
// conservative bound. The closest point to the light axis determines
// density, and the actual column length determines optical thickness.
const shaftsVertex=`
varying vec3 world;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const shaftsFragment=`
varying vec3 world;
uniform vec3 top,bottom,tint;
uniform float width,light,phase,time;
void main(){
  vec3 delta=bottom-top,origin=cameraPosition-top;
  float len=length(delta);
  vec3 axis=delta/len,ray=normalize(world-cameraPosition);
  float d=dot(axis,ray),safe=max(.032,1.-d*d);
  float t=(dot(origin,axis)*d-dot(origin,ray))/safe;
  float h=dot(origin+t*ray,axis)/len;
  float f=clamp(h,0.,1.);
  float r=width*(.54+f*1.17);
  vec3 off=(origin+t*ray)-delta*h;
  float rr=dot(off,off)/(r*r);
  float integral=exp(-3.6*rr)*smoothstep(-.12,.21,h)*(1.-smoothstep(.58,1.13,h))*smoothstep(1.,10.,t);
  float mark=dot(off,normalize(cross(axis,vec3(.04,0.,1.))))/r;
  float bands=.84+.135*cos(mark*31.+phase+sin(time*.43))+.085*sin(mark*65.-time*.23);
  float vapor=1.-smoothstep(31.,69.,t);
  gl_FragColor=vec4(tint,light*integral*bands*vapor*.83);
}`;
export function shaft(time){
  const uniforms={time,top:{value:new T.Vector3()},bottom:{value:new T.Vector3()},tint:{value:new T.Vector3(.59,.99,.92)},
    width:{value:3},light:{value:0},phase:{value:0}};
  const m=new T.ShaderMaterial({uniforms,vertexShader:shaftsVertex,fragmentShader:shaftsFragment,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.BackSide});
  const box=new T.Mesh(new T.BoxGeometry(1,1,1),m);
  box.renderOrder=-15;
  box.userData.set=(a,b,width,light,color,phase=1)=>{
    uniforms.top.value.fromArray(a);uniforms.bottom.value.fromArray(b);uniforms.width.value=width;
    uniforms.tint.value.fromArray(color);uniforms.light.value=light;uniforms.phase.value=phase;
    box.position.addVectors(uniforms.top.value,uniforms.bottom.value).multiplyScalar(.5);
    box.scale.set(Math.abs(a[0]-b[0])+width*3.8,Math.abs(a[1]-b[1])+width*1.4,Math.abs(a[2]-b[2])+width*3.8);
  };
  box.userData.project=(stage,t)=>{
    const a=anchor(stage,t,uniforms.top.value),b=anchor(stage,t,uniforms.bottom.value),w=uniforms.width.value;
    box.position.addVectors(a,b).multiplyScalar(.5);
    box.scale.set(Math.abs(a.x-b.x)+w*3.8,Math.abs(a.y-b.y)+w*1.4,Math.abs(a.z-b.z)+w*3.8);
  };
  return box;
}
export function makeLightShafts(time){
  const group=new T.Group();
  for(let i=0;i<6;i++)group.add(shaft(time));
  group.userData.advance=(travel,level,shade,clock)=>{
    const color=level===0?[.61,.94,.99]:level===1?[.56,.94,.64]:[.41,.76,1];
    group.children.forEach((mesh,i)=>{
      const z=17-((i*16.17+24+Math.sin(i*17)*4+travel)%98+98)%98;
      const x=-4.8+Math.sin(5.16*i+.6)*10;
      const width=2.5+1.49*Math.cos(i*1.29);
      mesh.userData.set([x,12.4,z],[x+6.9,-5,z+5.8],width,
        (.105+.057*Math.sin(i*2.31+1))*(1-shade*.53),color,i*7);
      if(Number.isFinite(clock))mesh.userData.project(0,clock);
    });
  };
  return group;
}
