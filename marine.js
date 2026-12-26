import * as T from './vendor/three.module.js';

// Indexed, pigmented patches. Object-scale detail is drawn in a single
// batch per stretch of water, including flexible tips and attached polyps.
export const TAU=Math.PI*2;
const {sin,cos,sqrt,pow,abs}=Math;
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
export const V=(a,b,f)=>[a[0]+b[0]*f,a[1]+b[1]*f,a[2]+b[2]*f];
export const mix=(a,b,f)=>V(a,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f);
export const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
export const unit=a=>{const m=1/(Math.hypot(...a)||1);return [a[0]*m,a[1]*m,a[2]*m];};
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export function shade(c,f){
  return Math.min(255,(c>>16)*f)<<16|Math.min(255,((c>>8)&255)*f)<<8|Math.min(255,(c&255)*f);
}
export function randomSource(seed){
  let x=seed|0;return ()=>((x=Math.imul(1664525,x)+1013904223|0)>>>0)/4294967296;
}
// A coarse batch still runs every placement callback in the same order.
// The seed, silhouette, sway and attachment points survive a detail change.
export function meshKit(coarse=false){
  const pos=[],rgb=[],motion=[],index=[],motes=[],colors=[],sizes=[];
  const tint=(arr,c)=>arr.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);
  function point(a,c,size,kind=0){motes.push(...a);tint(colors,c);sizes.push(size,kind);}
  function face(a,b,c,d){index.push(a,b,c);if(d!==undefined)index.push(a,c,d);}
  const count=()=>pos.length/3;
  function v(a,c,glow=0,sway=0){
    const id=pos.length/3;pos.push(a[0],a[1],a[2]);tint(rgb,c);motion.push(glow,sway);return id;
  }
  function sheet(a,b,c,d,tone,glow=0,sway=0){
    face(v(a,tone,glow),v(b,tone,glow),v(c,tone,glow,sway),v(d,tone,glow,sway));
  }
  function join(base,n){for(let j=0;j<n;j++){const a=base+j,b=base+(j+1)%n;face(a,b,b+n,a+n);}}
  function cap(base,n){for(let i=2;i<n;i++)face(base,base+i-1,base+i);}
  function stone(rows,n=9,rough=.12,glow=0,closed=true){
    if(coarse&&rows[0][3]<2)n=Math.max(4,Math.ceil(n*.62));
    const at=count();
    rows.forEach(([x,y,z,rx,rz,c,sway=0],k)=>{
      for(let j=0;j<n;j++){
        const a=TAU*j/n,f=1+rough*(.51*sin(75*j+k+x)+.49*sin(17*j+z));
        const h=rough*.23*(sin(17*j+k)+.36*cos(a*3))*Math.min(2,rx);
        v([x+cos(a)*rx*f,y+h,z+sin(a)*rz*f],c,glow,sway);
      }
      if(k)join(at+(k-1)*n,n);
    });
    if(closed){cap(at,n);cap(at+n*(rows.length-1),n);}
  }
  function ball(p,r,c,glow=0,n=9,k=5,sway=0,angle=0){
    const [x,y,z]=p,[rx,ry,rz]=Array.isArray(r)?r:[r,r,r],ca=cos(angle),sa=sin(angle);
    if(coarse&&typeof c!=='function'){
      const R=Math.max(rx,ry,rz);
      if(R<.079)return;
      n=R<.36?4:Math.max(5,Math.ceil(n*.56));k=R<.36?2:Math.max(3,Math.ceil(k*.57));
    }
    const base=count();
    for(let i=0;i<=k;i++){
      const h=Math.PI*((i+.1)/(k+.2)-.5),s=sin(h),q=cos(h);
      for(let j=0;j<n;j++){
        const a=TAU*j/n,u=rx*cos(a)*q,w=ry*s;
        v([x+u*ca-w*sa,y+w*ca+u*sa,z+rz*sin(a)*q],typeof c==='function'?c(i/k,j/n):c,glow,sway);
      }
      if(i)join(base+n*(i-1),n);
    }
    cap(base,n);cap(base+n*k,n);
  }
  function tube(path,r,c,n=6,glow=0,sway=0,closed=true){
    if(coarse){
      const R=Array.isArray(r)?r[0]:r;
      if(R<.018&&glow<.45)return;
      n=R<.18?3:Math.max(4,Math.ceil(n*.61));closed=closed&&R>=.13;
    }
    const start=count(),last=path.length-1;
    let u;
    for(let i=0;i<=last;i++){
      const p=path[i],d=unit(delta(path[Math.min(last,i+1)],path[Math.max(0,i-1)]));
      if(!u||Math.abs(u[0]*d[0]+u[1]*d[1]+u[2]*d[2])>.999)u=Math.abs(d[2])>.93?[1,0,0]:[0,0,1];
      const w=unit(cross(d,u));u=cross(w,d);
      const R=Array.isArray(r)?r[i]:r,C=Array.isArray(c)?c[i]:c,S=Array.isArray(sway)?sway[i]:sway;
      for(let j=0;j<n;j++){
        const a=TAU*j/n;v(V(V(p,u,cos(a)*R),w,sin(a)*R),C,glow,S);
      }
      if(i)join(start+n*(i-1),n);
    }
    if(closed){cap(start,n);cap(start+n*last,n);}
  }
  function rod(a,b,r,c,r2=r,n=5,glow=0,sway=0,sway2=sway){
    tube([a,b],[r,r2],c,n,glow,[sway,sway2]);
  }
  function beam(a,b,width,height,c,glow=0,roll=0){
    const d=unit(delta(b,a)),u=unit(cross(d,Math.abs(d[1])>.95?[0,0,1]:[0,1,0])),w=cross(u,d);
    const hx=V(u.map(x=>x*cos(roll)),w,sin(roll)),hy=cross(hx,d);
    const base=count();
    for(const p of [a,b])for(let j=0;j<4;j++)v(V(V(p,hx,(j===0||j===3?-1:1)*width*.5),hy,(j<2?-1:1)*height*.5),c,glow);
    cap(base,4);join(base,4);cap(base+4,4);
  }
  function ring(p,norm,rx,ry,r,c,segments=18,n=5,glow=0,sway=0){
    if(coarse)segments=Math.max(6,Math.ceil(segments*.62));
    const axis=unit(norm),u=unit(cross(axis,Math.abs(axis[1])>.94?[0,0,1]:[0,1,0])),w=cross(u,axis);
    const arc=Array.from({length:segments+1},(_,i)=>V(V(p,u,rx*cos(TAU*i/segments)),w,ry*sin(TAU*i/segments)));
    tube(arc,r,c,n,glow,sway,false);
  }
  function grid(cols,rows,vertex){
    const base=count();
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      vertex(j/cols,i/rows,j,i);
      if(i&&j){const q=base+i*(cols+1)+j;face(q-cols-2,q-cols-1,q,q-1);}
    }
  }
  function mesh(points=false){
    const geometry=new T.BufferGeometry();
    for(const [key,arr,size] of [['position',points?motes:pos,3],['pigment',points?colors:rgb,3],['motion',points?sizes:motion,2]])
      geometry.setAttribute(key,new T.Float32BufferAttribute(arr,size));
    if(!points)geometry.setIndex(index);
    if(geometry.getAttribute('position').count)geometry.computeBoundingSphere();
    return geometry;
  }
  return {coarse,v,count,face,join,cap,point,rod,tube,stone,sheet,beam,ring,ball,grid,mesh};
}
