// Use the same static triangles, stations and animal pose as the renderer.
// Cache only sizeable faces, not each barnacle, strand of kelp or rivet.
// The cache dies with the streamed mesh. No scene traversal or GPU readback.
import * as T from './vendor/three.module.js';
import {station,chartPoint,ROUTE_SPEED} from './course.js?v=4.0.0-release';
import {veilfinPass} from './veilfin.js?v=4.0.0-release';

const {sin,cos,min,max,hypot}=Math;
const {smoothstep,clamp}=T.MathUtils;
const faceSets=new WeakMap();
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),hit=new T.Vector3(),normal=new T.Vector3();
const path=new T.Ray();
function solidFaces(geometry){
  const old=faceSets.get(geometry);
  if(old)return old;
  const index=geometry.index.array,p=geometry.attributes.position.array,faces=[];
  for(let i=0;i<index.length;i+=3){
    a.fromArray(p,3*index[i]);b.fromArray(p,3*index[i+1]);c.fromArray(p,3*index[i+2]);
    normal.crossVectors(b.sub(a),c.sub(a));
    if(normal.lengthSq()>.0225)faces.push(i);
  }
  const set=new Uint32Array(faces);
  faceSets.set(geometry,set);
  return set;
}
export function blockedRay(chunks,from,to){
  path.origin.copy(from);path.direction.subVectors(to,from);
  const end=path.direction.length()-.29;
  if(end<=.26)return false;
  path.direction.normalize();
  for(const chunk of chunks.values()){
    const g=chunk.userData.land?.geometry;
    if(!g?.index||!g.boundingBox||!path.intersectBox(g.boundingBox,hit))continue;
    const index=g.index.array,p=g.attributes.position.array,faces=solidFaces(g);
    for(let n=0;n<faces.length;n++){
      const i=faces[n];
      a.fromArray(p,3*index[i]);b.fromArray(p,3*index[i+1]);c.fromArray(p,3*index[i+2]);
      if(path.intersectTriangle(a,b,c,false,hit)){
        const d2=from.distanceToSquared(hit);
        if(d2>.0676&&d2<end*end)return true;
      }
    }
  }
  return false;
}

// Distinct short metallic reflections and long, dark returns. Crossfade
// delay sends at a doorway; moving the delay taps would bend the pitch.
export function chamber(stage,t){
  return stage===4?smoothstep(t,12.77,14.24)*(1-smoothstep(t,31.93,33.34)):0;
}
export function reflections(stage){
  if(stage===4)return [[.157,-.74,.184,958],[.331,.65,.149,748],[.039,.56,.264,1720,1],[.084,-.8,.211,1420,1]];
  if(stage===5)return [[.206,-.66,.17,1010],[.409,.6,.138,753]];
  if(stage===6)return [[.124,-.72,.17,945],[.259,.75,.147,703]];
  if(stage===7)return [[.162,-.75,.204,908],[.353,.61,.155,710]];
  if(stage===8)return [[.229,-.76,.202,834],[.482,.71,.154,619]];
  if(stage===9)return [[.25,-.63,.178,712],[.461,.74,.133,549]];
  return [[.174,-.75,.21,844],[.389,.61,.156,844]];
}
export function listener(stage,time,world,player){
  const s=time*ROUTE_SPEED,at=station(stage,s);
  const ear=chartPoint(stage,s,player?.x||0,player?.y||0,new T.Vector3());
  const side=new T.Vector3(cos(at.heading),0,sin(at.heading));
  const p=veilfinPass(stage,time);
  let fin=null;
  if(p){
    const live=world?.passageField;
    let center,distance;
    if(live&&live.reach===!p.d){
      center=live.center;
      distance=live.away(ear,new T.Vector3()).length();
    }else{
      // A soundtrack rendered offline has no camera. Keep its pan and
      // dynamics in sync using the canonical wide-screen route.
      const x=p.d?p.across*p.d*2.18:p.x,y=p.d?p.up*p.d*1.23:p.y,z=p.d?-p.d:p.z-3;
      center=chartPoint(stage,s-z,x,y,new T.Vector3());
      distance=p.d?ear.distanceTo(center):hypot(max(0,Math.abs(x-(player?.x||0))-78),y-(player?.y||0),z);
    }
    const offset=center.clone().sub(ear),lateral=side.dot(offset);
    const pan=clamp(1.18*lateral/max(1,offset.length()),-.97,.97);
    const blend=smoothstep(p.fade,0,p.d?.34:.92);
    const strength=(1-smoothstep(distance,p.d?25:32,p.d?62:82))*blend;
    fin={center,distance,pan,blend,strength};
  }
  function trace(event,pan){
    let source;
    if(event.creature){
      if(!fin)return null;
      source=fin.center;
    }else if(event.point){
      source=chartPoint(stage,...event.point,new T.Vector3());
    }else return null;
    const blocked=!!world?.waterway?.blocked(stage,ear,source);
    if(event.creature){
      return {blocked,pan:pan+(.69*fin.blend)*(fin.pan-pan),
        power:1+(.46*fin.strength-.21*fin.blend),colour:1+.47*fin.strength-.19*fin.blend};
    }
    const v=source.sub(ear),d=max(1,v.length());
    return {blocked,pan:clamp(.45*pan+.55*side.dot(v)/d,-.98,.98),
      power:1.1-.31*smoothstep(d,7,38),colour:1-.36*smoothstep(d,8,36)};
  }
  return {trace,fin,ear,room:chamber(stage,time)};
}
