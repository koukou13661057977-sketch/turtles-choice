// Station (metres from the start of a zone), signed lateral offset, height.
// Integrate heading by arc length once. Nothing in this chart depends on
// animation time, camera pose, difficulty, frame rate, or player input.
import * as T from './vendor/three.module.js';
import {DIVE_DURATIONS} from './endless.js?v=4.0.0-release';
export const ROUTE_SPEED=6.4;
const turns=[
 [[0,0],[4,-4],[10,12],[17,-10],[23,-3],[28,0]],
 [[0,0],[6,10],[13,-12],[20,6],[27,14],[34,-11],[42,0]],
 [[0,0],[6,-13],[14,11],[20,5],[28,-12],[35,10],[43,0]],
 [[0,0],[8,14],[15,0],[21,-12],[29,-17],[37,0]],
 // A port turn on approach; parallel, undistorted ribs inside the hold.
 [[0,0],[5,1],[12,-18],[15,-18],[20,-15],[27,12],[32,12],[39,0]],
 [[0,0],[7,-12],[15,13],[23,-11],[29,-3],[34,13],[40,0]],
 [[0,0],[8,9],[14,-7],[22,10],[28,0],[33,-9],[40,0]],
 [[0,0],[7,-9],[14,10],[20,6],[28,-6],[35,-12],[41,5],[48,11],[55,0]],
 [[0,0],[7,10],[14,-6],[20,-10],[26,6],[33,0],[40,-9],[48,13],[55,4],[60,0]],
 [[0,0],[8,-8],[16,5],[22,0],[48,0],[55,7],[61,-5],[68,0],[75,0]]
];
const slopes=[
 [],[],[],[[0,0],[7,3],[15,-4],[25,1],[35,-4],[40,0]],
 [[0,0],[7,-3],[13,0],[23,0],[28,4],[35,-4],[40,0]],
 [[0,0],[9,-5],[16,4],[24,-5],[32,4],[40,0]],
 [[0,0],[9,2],[17,-3],[24,2],[34,-2],[40,0]],
 [[0,0],[10,-2],[18,3],[26,-3],[32,0],[41,-3],[50,1],[55,0]],
 [[0,0],[8,-5],[16,-3],[23,1],[32,-4],[39,3],[49,-5],[60,0]],
 [[0,0],[10,-3],[17,0],[24,-5],[39,-4],[46,0],[55,1],[62,-3],[68,0]]
];
function angle(nodes,t){
  for(let i=1;i<nodes.length;i++){
    const [a,u]=nodes[i-1],[b,v]=nodes[i];
    if(t<=b)return (u+(v-u)*T.MathUtils.smoothstep(t,a,b))*Math.PI/180;
  }
  return 0;
}
// Join all the stations, including the three uninterrupted sprint sections.
const step=.4, charts=[];
let x=0,y=0,z=3;
for(const [stage,seconds] of DIVE_DURATIONS.entries()){
  const samples=[];
  for(let i=0;i<=seconds*16;i++){
    const t=i/16,heading=angle(turns[stage],t),pitch=angle(slopes[stage],t);
    samples.push({x,y,z,heading,pitch});
    if(i===seconds*16)break;
    const a=angle(turns[stage],t+1/32),b=angle(slopes[stage],t+1/32);
    x+=step*Math.sin(a)*Math.cos(b);y+=step*Math.sin(b);z-=step*Math.cos(a)*Math.cos(b);
  }
  charts.push(samples);
}
const {sin,cos}=Math;
export function station(stage,s,out={}){
  // Continue through sprint boundaries for objects that straddle a zone.
  if(stage<2&&s>DIVE_DURATIONS[stage]*ROUTE_SPEED)return station(stage+1,s-DIVE_DURATIONS[stage]*ROUTE_SPEED,out);
  if(stage>0&&stage<=2&&s<0)return station(stage-1,s+DIVE_DURATIONS[stage-1]*ROUTE_SPEED,out);
  const points=charts[stage],v=s/step;
  const i=Math.max(0,Math.min(points.length-2,Math.floor(v))),a=points[i],b=points[i+1],u=v-i;
  out.x=a.x+u*(b.x-a.x);out.y=a.y+u*(b.y-a.y);out.z=a.z+u*(b.z-a.z);
  out.heading=a.heading+u*(b.heading-a.heading);out.pitch=a.pitch+u*(b.pitch-a.pitch);
  return out;
}
const origin={},a={},b={};
export function chartPoint(stage,s,lateral,height,out){
  const c=station(stage,s,origin);
  const sc=sin(c.heading),cc=cos(c.heading),sp=sin(c.pitch);
  return out.set(c.x+lateral*cc-height*sp*sc,c.y+height*cos(c.pitch),c.z+lateral*sc+height*sp*cc);
}
export function anchor(stage,time,p){
  return chartPoint(stage,ROUTE_SPEED*time+3-p.z,p.x,p.y,p);
}
export function berth(object,stage,s,lateral=0,height=0){
  chartPoint(stage,s,lateral,height,object.position);
  object.rotation.set(origin.pitch,-origin.heading,0,'YXZ');
}
export function coursePose(frame,stage,time){
  const s=time*ROUTE_SPEED;
  berth(frame,stage,s);
  // Swim coordinates have their origin 3 m behind the collision station.
  frame.translateZ(-3);
  station(stage,s-2.4,a);station(stage,s+2.4,b);
  return T.MathUtils.clamp((b.heading-a.heading)*1.23,-.092,.092);
}
// Bake terrain once per buffer. Keep original coordinates for local detail,
// procedural textures, light pools and anchored bioluminescence.
const p=new T.Vector3();
export function fixTerrain(geometry,stage){
  const v=geometry.getAttribute('position'),data=new Float32Array(v.count*3);
  for(let i=0;i<v.count;i++){
    chartPoint(stage,3-v.getZ(i),v.getX(i),v.getY(i),p);
    p.toArray(data,3*i);
  }
  geometry.setAttribute('tidal',v);
  geometry.setAttribute('position',new T.BufferAttribute(data,3));
  // Use the actual map vertices for CPU-side queries and culling.
  geometry.boundingSphere=new T.Sphere();
  geometry.boundingBox=new T.Box3().setFromBufferAttribute(geometry.getAttribute('position'));
  geometry.boundingBox.getBoundingSphere(geometry.boundingSphere);
  return geometry;
}
