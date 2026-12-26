import * as T from './vendor/three.module.js';
import {ROUTE_SPEED,anchor} from './course.js?v=4.0.0-release';

// Two local sources for the custom terrain and wildlife shaders. Standard
// materials receive the key through the existing point light, so turning a
// lamp on never recompiles every material. Units are metres in the route map.
export function makeRadiance(){
  return {poolA:{value:new T.Vector4(0,0,0,0)},poolB:{value:new T.Vector4(0,0,0,0)},
          front:{value:new T.Vector4()},spine:{value:new T.Vector4()},hueA:{value:new T.Vector3()},hueB:{value:new T.Vector3()},shadeBody:{value:new T.Vector4(0,0,0,0)}};
}
export const localGlow=`
uniform vec4 poolA,poolB,shadeBody;
uniform vec3 hueA,hueB;
vec3 wetLight(vec3 pos,vec4 light,vec3 hue){
  vec3 r=light.xyz-pos;
  return hue*light.w/(1.+dot(r,r)*.075);
}
vec3 seaLight(vec3 pos){
  return wetLight(pos,poolA,hueA)+wetLight(pos,poolB,hueB);
}
float bodyShade(vec3 pos){
  vec3 r=pos-shadeBody.xyz;
  return shadeBody.w*exp(-dot(r.xz,r.xz)*.0016-.0011*r.y*r.y);
}
`;
const {smoothstep,clamp}=T.MathUtils;

function source(uniform,colour,at,power,r,g,b){
  uniform.value.set(at.x,at.y,at.z,power);colour.value.set(r,g,b);
}
export function lightTide(world,stage,time,active,player,pulse,flow,pass){
  const f=world.radiance,key=world.ventLight;
  const {poolA:a,poolB:b,hueA:ha,hueB:hb,shadeBody:shade}=f;
  a.value.w=b.value.w=shade.value.w=f.front.value.w=0;
  if(!active||stage<3){key.intensity=0;return;}
  if(pass){
    const {head,vector,reach,intensity,away,lamps}=pass;
    const at=anchor(stage,time,new T.Vector3(player.x,player.y,3));
    const r=away(at,new T.Vector3()),d=r.length();
    const power=reach?intensity*(1-smoothstep(d,26,68)):intensity*.41;
    const center=reach?at.clone().addScaledVector(r,-.32):pass.center;
    shade.value.set(center.x,center.y,center.z,(reach?.46:.71)*power);
    f.front.value.set(head.x,head.y,head.z,intensity);
    f.spine.value.set(vector.x,vector.y,vector.z,reach?1:.41);
    if(reach){
      const col=new T.Vector3(),light=new T.Vector3();let total=0;
      for(const [i,source] of lamps.entries()){
        const dx=source.at.distanceToSquared(at);
        const w=source.power/(1+dx*.0025)**2;
        light.addScaledVector(source.at,w);
        col.x+=(i%3===0?.92:.11)*w;col.y+=.75*w;col.z+=(i%3===0?.36:1)*w;
        total+=w;
      }
      if(total>.00001){
        light.divideScalar(total);col.divideScalar(total);
        source(b,hb,light,Math.min(3.5,total*8),col.x,col.y,col.z);
      }
    }
    world.ambient.intensity*=1-.43*power;
    world.sun.intensity*=1-.53*power;
    world.rim.intensity*=1-.24*power;
  }
  const group=world.fauna?.luminous,flower=world.waterway?.beacon;
  if(stage===6||stage===9&&flow?.vent){
    key.color.setHex(0xff5420);key.distance=12;
    source(a,ha,key.position,Math.min(1,key.intensity/21),1,.29,.048);
    const far=world.thermal?.sunken;
    if(far?.visible)source(b,hb,far.position,pulse,1,.27,.023);
  }else{
    key.intensity=0;
    if(stage===3){
      const on=1-smoothstep(time,32,39);
      const lamp=anchor(stage,time,new T.Vector3(-7.8,3.5,3+(time-18)*ROUTE_SPEED));
      source(a,ha,lamp,.6*on,1,.47,.14);
    }else if(stage===4){
      const windows=[7.5,14.8,19.8,23.7,31.8];
      for(let i=0;i<windows.length;i++){
        const dt=time-windows[i],on=1-smoothstep(Math.abs(dt),.9,3.84);
        if(!on)continue;
        const at=anchor(stage,time,new T.Vector3((i%2?-1:1)*6.5,2.9,3+dt*ROUTE_SPEED));
        if(i%2)source(b,hb,at,.71*on,.3,.94,.81);
        else source(a,ha,at,.8*on,.42,.89,.74);
      }
    }else if(stage===8&&time>19&&time<29){
      const signal=(.5+.5*Math.sin(4*time+.72*Math.sin(11*time)))**2;
      const lamp=anchor(stage,time,new T.Vector3(-6.07,-.74,3+(time-27.61)*ROUTE_SPEED+1.58));
      const on=smoothstep(time,19,20.2)*(1-smoothstep(time,27.81,29));
      source(a,ha,lamp,on*(.29+.55*signal),.5,.85,1);
    }
    if(stage===5&&flower?.strength){
      const on=1-smoothstep(time,31,36);
      source(b,hb,flower.center,flower.strength*on*(.72+.21*Math.sin(time*2.64)),.29,.53,1);
    }
    if(stage>=4&&group?.strength){
      const strength=group.strength*(stage===5?1:stage===9?.44:.57);
      const useB=stage===4||stage===8;
      source(useB?b:a,useB?hb:ha,group.center,strength,.16,.87,1);
    }
    // The key moves continuously between active pools. No position snap
    // when two nearby schools exchange which is closest to the swimmer.
    const A=a.value,B=b.value,weight=A.w+B.w;
    if(pass?.reach&&B.w>.0001){
      key.color.setRGB(hb.value.x,hb.value.y,hb.value.z);
      key.position.set(B.x,B.y,B.z);key.distance=72;
      key.intensity=69*B.w;
      return;
    }
    if(weight>.0001){
      const fraction=B.w/weight;
      key.position.set(A.x,A.y,A.z).lerp(B,fraction);
      key.color.setRGB(ha.value.x,ha.value.y,ha.value.z).lerp({r:hb.value.x,g:hb.value.y,b:hb.value.z},fraction);
      key.distance=17;key.intensity=Math.min(1,weight)*29;
    }
  }
}

// Bake projections of the actual blades once per terrain slice. The texture
// stays in seabed coordinates through a turn or a change of camera.
export function makeCanopy(){
  const w=240,h=1280,data=new Uint8Array(w*h);
  const texture=new T.DataTexture(data,w,h,T.RedFormat,T.UnsignedByteType);
  texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true;
  const seen=new Set(),point=new T.Vector3(),leaf=new T.Vector3();
  function ground(p){
    point.set(...p);anchor(1,0,point);
    const y=Math.max(0,point.y+4.45);
    return leaf.set((point.x+.31*y+30)*4,(point.z+.14*y+490)*4,y);
  }
  function cast(p,q,r){
    ground(p);
    const x=leaf.x,y=leaf.y,h=leaf.z;
    ground(q);
    const dx=leaf.x-x,dy=leaf.y-y,rr=Math.max(1.1,4*r+.056*h);
    const d=Math.max(.01,dx*dx+dy*dy);
    const a=Math.max(0,Math.floor(Math.min(x,leaf.x)-rr)),c=Math.min(w,Math.ceil(Math.max(x,leaf.x)+rr));
    const b=Math.max(0,Math.floor(Math.min(y,leaf.y)-rr)),e=Math.min(1280,Math.ceil(Math.max(y,leaf.y)+rr));
    for(let i=b;i<e;i++)for(let j=a;j<c;j++){
      const t=clamp(((j-x)*dx+(i-y)*dy)/d,0,1);
      const u=(j-x-dx*t)/rr,v=(i-y-dy*t)/rr;
      const opacity=clamp(1-u*u-v*v,0,1)*.68*(.63+.37*Math.sin(Math.PI*t));
      const off=i*w+j;
      data[off]+=Math.round((255-data[off])*opacity);
    }
  }
  function bind(b,i){
    if(seen.has(i))return;
    seen.add(i);b.castLeaf=cast;texture.needsUpdate=true;
  }
  return {texture,bind};
}
