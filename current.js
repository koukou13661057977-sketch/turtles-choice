import {anchor,berth,ROUTE_SPEED} from './course.js?v=4.0.0-release';
import * as T from './vendor/three.module.js';

import {add,meshKit,randomSource} from './marine.js?v=4.0.0-release';

// Local +X points away from the tear. The entire net flexes in Z.
// Mesh, boundary cord, frayed ends and floats share each node.
function panel(torn,side){
  const b=meshKit(),r=randomSource(4123+side),cols=torn?16:12,rows=torn?22:14;
  const w=torn?4:2.9,h=torn?6.12:3.65;
  const node=(i,j)=>{
    const u=i/cols,v=j/rows;
    const edge=torn?.07+.085*Math.sin(1.3*j)+.25*Math.sin(.48*j+side)**4:.01;
    return [u*w+edge*(1-u)**6,(v-.5)*h-.13*Math.sin(3.14*u)*Math.cos(v*7)+.034*Math.sin(i*1.35+v*11),
      .114*Math.sin(7*u-3*v)-.53*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)];
  };
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=(i+j)%2;
    if(i>1&&i<cols-1&&j>2&&j<rows-2&&r()<.049)continue;
    const a=node(i,j+k),c=node(i+1,j+1-k);
    const tone=i===0?0xdadbb0:r()<.56?0x81b5af:0xb6cec5;
    b.rod(a,c,.012,tone,.012,4,.19);
    if(!k&&r()<.68)b.ball(a,.023,0xaed6ce,.12,5,3);
  }
  for(const j of [0,rows]){
    const path=Array.from({length:cols+1},(_,i)=>node(i,j));
    b.tube(path,j?.039:.03,j?0xffbc5d:0x96785a,7,.25);
    for(let i=0;i<=cols;i+=2){
      const p=node(i,j);
      if(j){
        const y=add(p,[0,.021,0]);
        b.ball(y,[.129,.191,.12],u=>u>.62||u<.33?0xe48330:0xffdd82,.64,12,8,0,.14*Math.sin(i));
        b.ring(y,[0,1,0],.13,.13,.01,0xfff4cf,14,4,.65);
      }else b.ball(p,[.083,.113,.073],0x647681,.07,8,4);
    }
  }
  for(const i of [0,cols]){
    const path=Array.from({length:rows+1},(_,j)=>node(i,j));
    b.tube(path,i?.027:.034,i?0xbd9564:0xffce71,6,.44);
    if(i!==0)continue;
    for(let j=1;j<rows;j+=2){
      const p=path[j];
      if(torn){
        const d=.13+.19*r();
        b.tube([p,add(p,[-.09,-.086,.073]),add(p,[-.105,-d,.24]),add(p,[-.05,-d-.087,.36])],[.022,.017,.014,.005],0xf5d595,5,.44);
        if(j%4===1)b.ball(p,[.086,.108,.084],0xffb749,.82,9,5);
      }
      if(j%6===3){
        b.ring(p,[0,0,1],.065,.1,.018,0x876744,11,5,.27);
        const tip=add(p,[.11,-.26,.1]);
        b.sheet(p,add(p,[.036,.026,0]),tip,add(tip,[-.095,-.05,.042]),0x3d8b72,.09);
      }
    }
  }
  const uniforms={clock:{value:0},opacity:{value:1},side:{value:side}};
  const net=new T.Mesh(b.mesh(),new T.ShaderMaterial({
    side:T.DoubleSide,forceSinglePass:true,transparent:true,uniforms,depthWrite:false,
    vertexShader:`
    attribute vec3 pigment;attribute vec2 motion;uniform float clock,side;
    varying vec3 c,p;varying float light;
    void main(){
      vec3 q=position;
      q.z+=.104*sin(q.x*1.75+clock*2.+q.y*.65+side)+.072*cos(2.*q.y-clock);
      vec4 mv=modelViewMatrix*vec4(q,1.);
      p=mv.xyz;c=pigment;light=motion.x;gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    uniform float opacity,clock;varying vec3 p,c;varying float light;
    void main(){
      vec3 norm=normalize(cross(dFdx(p),dFdy(p)));
      float diffuse=abs(dot(norm,normalize(vec3(.28,.71,.64))));
      float sun=.39+.51*diffuse+.38*light;
      vec3 col=c*sun+c*light*(.18+.12*sin(clock*4.3-p.x));
      gl_FragColor=vec4(col,opacity*smoothstep(.08,.71,-p.z)*(1.-smoothstep(18.,27.,-p.z)));
    }`
  }));
  net.name=torn?'torn-net':'drifting-net';net.frustumCulled=false;
  net.renderOrder=1;
  return {net,uniforms,w,h};
}
export function createCurrent(scene){
  const root=new T.Group(),single=panel(false,0),left=panel(true,-1),right=panel(true,1);
  root.add(single.net,left.net,right.net);scene.add(root);
  const stream=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(72*6),3);stream.setAttribute('position',a);
  const lines=new T.LineSegments(stream,new T.LineBasicMaterial({color:0x94edff,transparent:true,depthWrite:false,opacity:.45}));
  const a0=new T.Vector3(),a1=new T.Vector3();
  lines.frustumCulled=false;root.add(lines);
  return {root,hide(){root.visible=false;},update({stage,flow,time}){
    root.visible=true;
    const n=flow.net;
    single.net.visible=!!n&&!n.gap;
    left.net.visible=right.net.visible=!!n?.gap;
    if(n){
      const panels=n.gap?[left,right]:[single];
      for(const {net,uniforms,w,h} of panels){
        const outward=uniforms.side.value;
        berth(net,stage,ROUTE_SPEED*time+3-n.z,n.gap?n.gap*outward:n.x-n.width/2,n.y);
        net.scale.set((outward||1)*n.width/w,n.height/h,1);
        uniforms.opacity.value=n.hit?.34:.93;
        uniforms.clock.value=time;
      }
    }
    const {dx,dy}=flow;
    lines.visible=!!(dx||dy)&&flow.kind!=='net';
    if(!lines.visible)return;
    lines.material.opacity=flow.warning?.31+.1*Math.sin(time*7):.5;
    for(let i=0;i<72;i++){
      const f=((i*.438+time*(flow.warning?.085:.16))%1-.5);
      const z=-2-(i*7.43)%25;
      const x=dx?dx*f*28:(i%2?-1:1)*(3.15+(i*1.73)%10);
      const y=dy?dy*f*17:(i%2?-1:1)*(2.4+(i*1.43)%6);
      const len=flow.warning?.29:.93;
      anchor(stage,time,a0.set(x,y,z));anchor(stage,time,a1.set(x+dx*len,y+dy*len,z+.1));
      a.setXYZ(i*2,a0.x,a0.y,a0.z);a.setXYZ(i*2+1,a1.x,a1.y,a1.z);
    }
    a.needsUpdate=true;
  }};
}
