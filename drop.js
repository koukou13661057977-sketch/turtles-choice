import * as T from './vendor/three.module.js';
import {randomSource,meshKit,add,shade,TAU} from './marine.js?v=4.0.0-release';
import {kelp,plate,fan,stag,sponge,polar,span,strata} from './relief.js?v=4.0.0-release';
import {anchor,net,scabs} from './harbour.js?v=4.0.0-release';
import {polyps,crystals} from './trench.js?v=4.0.0-release';
import {quill,chimney,worms} from './thermal.js?v=4.0.0-release';
import {makeSchool} from './fauna.js?v=4.0.0-release';

const {sin,cos,PI}=Math;
const colors=[0x10638c,0x086674,0x0b5292,0x0b455c,0x0a2a50,0x174059,0x0c2336,0x061930,0x061127];
const vec=c=>new T.Color(c).convertLinearToSRGB();

// A single material for opaque surfaces in each shaft. The pigments,
// moving tips and attachment points are shared with the playable zones.
function contour(b,i){
  const m=new T.ShaderMaterial({
    uniforms:{phase:{value:0},zone:{value:i},water:{value:vec(colors[i])}},side:T.DoubleSide,
    vertexShader:`
      attribute vec3 pigment;attribute vec2 motion;
      uniform float phase;
      varying vec3 v,p,c;varying float glow;
      void main(){
        p=position;c=pigment;glow=motion.x;
        vec3 q=p;
        q.x+=motion.y*(.24*sin(phase*1.39+p.z+p.y*.48)+.18*cos(.73*phase+p.x));
        vec4 mv=modelViewMatrix*vec4(q,1.);v=mv.xyz;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec3 v,p,c;varying float glow;
      uniform float zone,phase;uniform vec3 water;
      float noise(vec3 q){q=fract(q*.103);q+=dot(q,q.zxy+33.3);return fract((q.x+q.z)*q.y);}
      void main(){
        vec3 n=normalize(cross(dFdx(v),dFdy(v)));
        float key=max(0.,dot(n,normalize(vec3(-.61,.87,.32))));
        float rim=pow(max(0.,1.-abs(dot(n,normalize(v)))),2.);
        float scratches=sin(17.*p.y+2.*p.x+sin(p.z*2.)+sin(p.z*8.+p.x*6.)+sin(p.y*4.));
        float grit=noise(floor(p*91.))*.27-.12;
        float shade=.89+grit+.081*scratches;
        vec3 col=c*(.31+.7*key+.091*rim)*shade;
        col+=vec3(.093,.27,.42)*rim*(.27+.38*key);
        if(zone<3.5){
          float caustic=pow(.5+.5*sin(3.*p.y+sin(.72*p.x+phase)+sin(p.x*4.+p.y*3.+phase)),7.);
          col+=.159*caustic*vec3(.9,1.,.86)*key;
          if(zone>1.5)col+=vec3(.39,.21,.043)*key*smoothstep(-9.,-3.,-.78*p.x+p.y+5.);
        }else if(zone<4.5)col+=vec3(.09,.25,.48)*rim;
        else if(zone<5.5)col+=vec3(.42,.22,.074)*max(0.,-n.y)*(.8+.15*sin(phase*3.+p.x));
        else col*=vec3(.56,.71,.91);
        col=mix(col,c*(.91+.13*sin(phase*2.+p.y*.9)),glow);
        float fog=1.-exp(-.00186*dot(v,v));
        gl_FragColor=vec4(mix(col,water,fog*(1.-glow*.4)),1.);
      }`
  });
  const obj=new T.Mesh(b.mesh(),m);obj.frustumCulled=false;return obj;
}

// Keep the centre of the arch empty. Growth is on the outside of each
// rib, leaving clearance for both the turtle's extended tips and the lens.
export function coralArch(){
  const b=meshKit(),r=randomSource(1307);
  const at=a=>[4.89*cos(a),4.63*sin(a),.09*sin(a*4)];
  const arc=span(18,i=>at(i*PI/17));
  b.tube(arc,arc.map((p,i)=>.76+.19*sin(i*7)),0x456880,11);
  for(let i=0;i<19;i++){
    const a=PI*i/18,p=at(a);
    const v=add(p,[(.39+.29*sin(i*2.87))*cos(a),(.49+.168*cos(11*i))*sin(a),.31+.21*sin(i)]);
    b.ball(v,[1.09+.38*r(),.92+.38*r(),.89],i%3===0?0x6c5b59:0x3a627e,0,11,6,0,a+.25*sin(i));
    for(let k=0;k<4;k++)b.ball(add(v,[.62*cos(k*7.81),.62*sin(k*7.81),-.46]),[.63,.54,.62],k%2?0x497788:0x53606b,0,8,5,0,a+k);

    for(let j=0;j<4;j++){
      const q=add(v,[r()*1.63-.68,.78*r(),.54+r()*.22]);
      b.ball(q,[.43,.23,.39],j%2?0x786579:0x56495c,.04,6,3);
      if(j%2)stag(b,r,q,.29+.53*r(),i%2?0xff7352:0xff9e36);
      else sponge(b,r,q,.41+.57*r(),i%3?0x964ab7:0xf98068);
    }
  }
  return contour(b,2);
}

function closeReef(b,r,i){
  const sign=i===3?1:-1;
  if(i===1||i===0){
    for(let n=0;n<(i?31:9);n++){
      const s=n%2?1:-1;
      const x=s*((i?2.5:4.71)+r()*5.11),y=-22-r()*1.82,z=r()*4.55-2;
      kelp(b,r,[x,y,z],(i?14:4)+r()*8.47,[0x66bb26,0x0f9385,0xb2bb26,0x36a454][n%4]);
    }
  }
  if(i===2||i===3){
    for(let n=0;n<13;n++){
      const k=-sign,x=k*(6.93+1.74*cos(n*.81)),y=-3.27-n*1.65;
      const p=[x,y,.7*sin(n*2.54)];
      strata(b,r,x+2.59*k,y,p[2],4.25,6.8,3.7,0x375576,i===2?0xb7785d:0x74634e,11);
      if(n%3===0)fan(b,r,p,3.21+r()*2,.32*sign,0xff5418,0);
      if(n%2===0)plate(b,r,add(p,[.53*sign,0,.74]),1.21,0xe35c49);
      if(n%2)sponge(b,r,p,1.08,i===3?0x876478:0x9550e9);
    }
  }
  if(i===3){
    anchor(b,r,[3.81,-10.4,1.3]);
    net(b,r,[6.28,-7.44,.94],[10,-5.31,-1.4],7.1);
    for(let j=0;j<3;j++){
      const q=[2.91+1.28*j,-12.63+.51*cos(j*1.8),1.47];
      scabs(b,r,q,8,.73);
    }
  }
  if(i===4){
    for(const s of [-1,1]){
      const p=[s*6.06,-17.74,-.85];
      strata(b,r,p[0]+s*3.12,p[1],-.85,5.16,8.3,4.3,0x112048,0x212761);
      for(let n=0;n<8;n++){
        const q=polar(p,n*2.37,r()*1.95);
        quill(b,r,q,r()*5.7+1.42,n%2?0x27cdff:0x925aff,n<3);
      }
    }
  }
  if(i===5){
    for(let n=0;n<13;n++){
      const s=n%2?1:-1,x=s*(2.46+r()*5.94),y=-9.67-7.2*r();
      const q=[x,y,1.03-r()*3.6],R=.43+r()*.93;
      chimney(b,r,q,R,18);
      for(let j=0;j<6;j++){
        const u=polar(q,TAU*j/6,.37*R,.085);
        b.rod(u,add(u,[.18*r(),-.39,.24*r()]),.142,0xffbb59,.11,5,.9);
      }
      if(n%4===0)worms(b,r,q,5);
    }
  }
}

function bones(b,r){
  for(let j=0;j<9;j++){
    const y=-1.8-j*2.46,x=-1.74-.58*sin(j*.79);
    // Vertebrae curve away into the wall rather than forming a straight ladder.
    const z=-1.49-.1*j,c=j%2?0xbab9a6:0xa8a697;
    b.tube([[x,y+.84,z],[x,y+.61,z+.14],[x,y,z],[x+.18,y-.8,z],[x+.16,y-1.24,z]],
      [.56,.82,.5,.69,.58],[0x687276,c,0xa7a191,0xcac2a2,0x6f716c],11);
    for(const side of [-1,1]){
      const broken=(j+side)%4===0||j===3&&side>0;
      const points=span(broken?8:17,k=>{
        const a=k*.112;
        return [x+side*(.42+(4.61+.57*sin(j*.64))*sin(a)),y-.4*a+.18*sin(k*.31+j),z+3.18*(1-cos(a))];
      });
      const tint=points.map(()=>shade(c,.72+.29*r()));
      b.tube(points,points.map((q,k)=>.33-.0141*k+.035*sin(k*1.64)),tint,9);
      if(broken)for(let k=0;k<6;k++){
        const q=points.at(-1),tip=add(q,[side*(.08+r()*.37),r()*.39-.21,r()*.46]);
        b.rod(q,tip,.11,0xd2c6a1,.011);
      }
      if(j%2===1)polyps(b,r,points[4],.81);
    }
    if(j%2===1)polyps(b,r,[x,y,z+.52],.94);
  }
}

function column(i){
  const r=randomSource(5249+i*3727),b=meshKit(),g=new T.Group(),o=new T.Object3D();
  const common={uTime:{value:0},water:{value:vec(colors[i])},depth:{value:i>3?.9:0},dark:{value:0},soft:{value:0}};
  const movers=[];
  const shoal=(name,count,detail,pose)=>{
    const mesh=makeSchool(name,detail,common,count);
    mesh.count=count;
    g.add(mesh);
    movers.push((t,p)=>{
      for(let k=0;k<count;k++){
        const [x,y,z,s,yaw,pitch,roll=0]=pose(k,t,p);
        o.position.set(x,y,z);o.rotation.set(roll,yaw,pitch,'YZX');
        o.scale.setScalar(s);o.updateMatrix();mesh.setMatrixAt(k,o.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
  };
  if(i<6)closeReef(b,r,i);
  if(i===6)bones(b,r);
  if(i>=7){
    for(let k=0;k<21;k++){
      const q=[(k%2?1:-1)*(5.1+3.7*r()),-r()*22,-1.52+1.47*r()];
      strata(b,r,...q,1.77,12.69,1.44,0x11233c,0x22445f,8);
      if(i===7&&k%3===1)crystals(b,r,q,7);
    }
  }
  if(i===0||i===2){
    for(const bank of [-1,1])shoal(i===2?'anthias':bank<0?'chromis':'butterfly',i===2?23:bank===1?20:41,false,(n,t,p)=>{
      const d=bank*(((n*.81+p*10.74)%21)-10.5);
      const a=d*.39+bank*.93,y=-10.39+bank*2.5+2.07*sin(a)+1.3*sin(n*37.29);
      return [d,y,1.6*cos(n*9.61),.52+.11*sin(7.61*n),bank<0?PI:0,bank*.61*cos(a),sin(n)*.17];
    });
  }
  if(i===1){
    shoal('seahorse',6,true,(n,t)=>[(n%2?1:-1)*(2.54+.48*cos(n)),-4.99-n*2.37,1.02+.37*sin(n),.79+.13*cos(n),n%2?PI:0,.1*sin(t*1.6+n)]);
    shoal('banner',13,false,(n,t,p)=>[(p-.56)*9.1+3.5*sin(n*4.36),-10+n*.27+1.4*cos(n*1.34),1.46,.6,.18,-.4]);
  }
  if(i===3)shoal('barracuda',19,false,(n,t,p)=>[(.45-p)*14.66+6.82*sin(n*1.33),-6.92+n*.07+.94*cos(n*7),-.43,.84,PI,-.09]);
  if(i===4){
    shoal('comb',15,true,(n,t,p)=>[(n%2?1:-1)*(1.83+1.6*cos(n*7.4)+.66*sin(n*4.1+t)),-1.54*n-1.1+1.24*p,-.7+1.14*cos(n*4.78),1.31+.41*sin(n*8.84),-.14,.19*sin(n+t*.35)]);
    shoal('squid',6,true,(n,t,p)=>[(p-.45)*7.55+3.93*cos(n*4.17),-14+.79*n-1.27*p,.21+.39*sin(n),.84+.12*sin(n*5.5),.19,-.38]);
  }
  if(i===5){
    const ember=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffce79}),170);
    ember.frustumCulled=false;g.add(ember);
    movers.push((t,p)=>{
      for(let j=0;j<ember.count;j++){
        const a=(j*.724+p*1.53)%1,f=sin(a*PI);
        o.position.set(4.92*sin(j*9.23)+.76*sin(a*6.68+j),-19+a*15.39+sin(j)*2,1.25*cos(j*1.37));
        o.scale.set(.034*f,.12*f,.026*f);o.rotation.set(0,0,.19*sin(2.1*t+j));o.updateMatrix();ember.setMatrixAt(j,o.matrix);
      }
      ember.instanceMatrix.needsUpdate=true;
    });
  }
  if(i===6)shoal('lantern',17,false,(n,t,p)=>[9.66*(.41-p)+2.18*cos(n*2.9),-14+.31*n+.26*sin(t+n),.86+.5*sin(n*5.28),.46,PI,.35]);
  const land=contour(b,i);g.add(land);
  // The final two descents contain only the water column and ledges.
  return {group:g,update(t,p){
    common.uTime.value=land.material.uniforms.phase.value=t;
    for(const fn of movers)fn(t,p);
  }};
}
export function createLandmarks(scene){
  const root=new T.Group(),columns=new Map();scene.add(root);
  function prepare(i){
    if(columns.has(i))return false;
    const item=column(i);item.group.visible=false;columns.set(i,item);root.add(item.group);
    return true;
  }
  function draw(i,t,orbit,sign,run,fall,p,gentle){
    prepare(i);
    root.rotation.y=orbit*sign;
    root.position.set(-sin(orbit)*sign*6,(17-fall)*.5,-run-cos(orbit)*6);
    for(const [k,item] of columns)item.group.visible=k===i;
    columns.get(i).update(t,p,gentle);
  }
  return {prepare,draw};
}

