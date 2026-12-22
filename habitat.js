import {chartPoint} from './course.js?v=4.0.0';
import * as THREE from './vendor/three.module.js';

const TAU=Math.PI*2;
const rng=seed=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};
const colour=v=>new THREE.Color(v);
const standard=(c,more={})=>new THREE.MeshStandardMaterial({color:c,roughness:.85,...more});

// Merge the authored pieces into one draw call per reef, preserving their colours.
export function mergePieces(pieces){
  const p=[],n=[],c=[],uv=[];const nm=new THREE.Matrix3(),v=new THREE.Vector3(),normal=new THREE.Vector3();
  for(const piece of pieces){
    piece.updateMatrix();const source=piece.geometry.index?piece.geometry.toNonIndexed():piece.geometry;
    const pos=source.attributes.position,nor=source.attributes.normal,cols=source.attributes.color;nm.getNormalMatrix(piece.matrix);
    for(let i=0;i<pos.count;i++){
      v.fromBufferAttribute(pos,i).applyMatrix4(piece.matrix);normal.fromBufferAttribute(nor,i).applyMatrix3(nm).normalize();p.push(v.x,v.y,v.z);n.push(normal.x,normal.y,normal.z);
      if(cols)c.push(cols.getX(i)*piece.material.color.r,cols.getY(i)*piece.material.color.g,cols.getZ(i)*piece.material.color.b);else c.push(piece.material.color.r,piece.material.color.g,piece.material.color.b);
      uv.push(source.attributes.uv?.getX(i)||0,source.attributes.uv?.getY(i)||0);
    }
    if(source!==piece.geometry)source.dispose();
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return g;
}
function piece(list,geometry,color,position=[0,0,0],scale=[1,1,1],rotation=[0,0,0]){const m=new THREE.Mesh(geometry,standard(color));m.position.set(...position);m.scale.set(...scale);m.rotation.set(...rotation);list.push(m);return m;}
function branch(list,a,b,r1,r2,color){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),direction=end.clone().sub(start),geometry=new THREE.CylinderGeometry(r2,r1,direction.length(),7,1);
  const m=piece(list,geometry,color,start.add(end).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());
}
function rockGeometry(random){const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.08*Math.sin(x*9+z*6)+.07*Math.sin(y*11-z*4)+.035*Math.cos(x*17+y*15);p.setXYZ(i,x*f,y*f,z*f);
}g.computeVertexNormals();return g;}
function coralTree(list,random,base,scale,tint,depth=4){
  function grow(start,direction,length,width,level){
    const end=start.map((v,i)=>v+direction[i]*length);branch(list,start,end,width,width*.67,tint);
    if(level<=0){piece(list,new THREE.SphereGeometry(width*.72,7,5),tint,end);return;}
    const spread=.32+random()*.35;
    for(let i=0;i<(level>2?2:2);i++){
      const d=new THREE.Vector3(direction[0]+(i?1:-1)*spread,direction[1]+.1,direction[2]+(random()-.5)*.28).normalize();grow(end,d.toArray(),length*(.65+random()*.12),width*.64,level-1);
    }
  }grow(base,[0,1,0],scale*.55,scale*.07,depth);
}
export function makeReef(seed){
  const random=rng(seed),root=new THREE.Group(),pieces=[],palette=['#698e88','#62887e','#7a9788'];
  const size=1.4+random()*1.2;
  for(let i=0;i<4;i++)piece(pieces,rockGeometry(random),palette[i%3],[(random()-.5)*2.5,-.12+random()*.15,(random()-.5)*2],[(.6+random()*.8)*size,.35+random()*.5,(.5+random()*.7)*size],[random()*.25,random()*TAU,random()*.2]);
  if(seed%3!==1){
    coralTree(pieces,random,[-.8,.1,.1],1+random()*.65,seed%2?'#a77b69':'#b99a7c',4);
    coralTree(pieces,random,[.35,.1,-.5],.7+random()*.5,'#879a87',3);
  }
  // Low, overlapping plate coral makes a different silhouette from the branching coral.
  if(seed%3===1)for(let i=0;i<6;i++){
    const g=new THREE.SphereGeometry(1,24,10),m=piece(pieces,g,i%2?'#9eae91':'#839b86',[(i%3-1)*.4,.3+i*.12,Math.sin(i*2)*.5],[.62,.065,.54],[.05*Math.sin(i),i*.75,.08*Math.cos(i)]);
  }
  const geom=mergePieces(pieces);root.add(new THREE.Mesh(geom,standard('#ffffff',{vertexColors:true})));
  for(const part of pieces){part.geometry.dispose();part.material.dispose();}
  return root;
}
function bladeGeometry(){
  const p=[],idx=[],c=[];
  for(let i=0;i<=12;i++){
    const t=i/12,width=.08*Math.pow(1-t,.65),bend=.28*t*t;
    for(const side of [-1,1]){p.push(side*width+bend,1.5*t,.10*Math.sin(t*4));const col=colour('#365f57').lerp(colour('#96b494'),t*.72);c.push(col.r,col.g,col.b);}
    if(i<12){const n=i*2;idx.push(n,n+1,n+2,n+1,n+3,n+2);}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function addMeadow(root,seed,timeUniform){
  const random=rng(seed),material=standard('#ffffff',{vertexColors:true,side:THREE.DoubleSide});
  material.onBeforeCompile=shader=>{shader.uniforms.uTime=timeUniform;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
    float phase=instanceMatrix[3].x*2.3+instanceMatrix[3].z;
    transformed.x+=sin(uTime*.72+phase+position.y)*.12*position.y*position.y;
    transformed.z+=cos(uTime*.63+phase)*.075*position.y;`);};
  material.customProgramCacheKey=()=> 'meadow-v3';
  const blades=new THREE.InstancedMesh(bladeGeometry(),material,32),o=new THREE.Object3D();
  for(let i=0;i<32;i++){const a=random()*TAU,r=1.1+random()*1.4;o.position.set(Math.cos(a)*r,-.55,Math.sin(a)*r);o.rotation.y=random()*TAU;o.rotation.z=(random()-.5)*.25;o.scale.set(1.12+random()*.67,.62+random()*.66,1);o.updateMatrix();blades.setMatrixAt(i,o.matrix);}root.add(blades);
}

function finishHabitat(root,pieces){
  const material=standard('#ffffff',{vertexColors:true});
  // Continue the mineral flecks and water glints across the hand-placed
  // colonies. Local coordinates keep this pattern attached as the banks move.
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vBank;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBank=position;');
    shader.fragmentShader='varying vec3 vBank;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float strata=sin(vBank.x*8.1+vBank.y*14.8)*cos(vBank.z*12.9-vBank.y*5.8);
      float grain=sin(vBank.x*27.+vBank.z*38.+strata)*cos(vBank.y*42.-vBank.x*16.);
      float pores=cos(79.*vBank.x+65.*vBank.z)*sin(97.*vBank.y+46.*vBank.x+grain);
      diffuseColor.rgb*=.83+.13*strata+.18*grain+.14*pores;
      diffuseColor.rgb+=vec3(.039,.087,.076)*smoothstep(.22,.97,.66*strata+.52*grain+.18*pores);
    `);
  };
  material.customProgramCacheKey=()=> 'reef-banks-v3';
  root.add(new THREE.Mesh(mergePieces(pieces),material));
  for(const part of pieces){part.geometry.dispose();part.material.dispose();}
  return root;
}

// Each biome has its own silhouette. The central five-unit swimming lane stays open.
// Merged rocks/coral and instanced blades keep the scenery inexpensive to render.
export function makeShallows(seed,timeUniform){
  const random=rng(seed),root=new THREE.Group(),pieces=[];root.userData.biome='shallows';
  piece(pieces,new THREE.SphereGeometry(1,24,10),'#b9ab83',[0,-.29,0],[2.6,.42,2.7]);
  for(let i=0;i<3;i++)piece(pieces,new THREE.IcosahedronGeometry(1,1),i%2?'#c7c9a4':'#c7bd91',[(random()-.5)*2.8,-.16,(random()-.5)*3.5],[.8+random()*.6,.32+random()*.24,.65+random()*.65],[0,random()*TAU,.1]);
  for(let i=0;i<5;i++){
    const x=(random()-.5)*2.1,z=(random()-.5)*1.9,shade=i%2?'#f3ddba':'#e8bba0';
    piece(pieces,new THREE.SphereGeometry(1,10,6),shade,[x,.08,z],[.27,.07,.22]);
    for(let rib=0;rib<4;rib++)branch(pieces,[x-.15+rib*.1,.12,z-.12],[x-.11+rib*.075,.15,z+.12],.012,.008,'#fff0d5');
  }
  // A small starfish reads clearly against the warm sand without competing with food.
  const starX=(random()-.5)*2,starZ=(random()-.5)*2;
  piece(pieces,new THREE.SphereGeometry(.16,8,5),'#d89772',[starX,.13,starZ],[1,.35,1]);
  for(let i=0;i<5;i++){const a=i*TAU/5;branch(pieces,[starX,.13,starZ],[starX+Math.cos(a)*.44,.10,starZ+Math.sin(a)*.44],.10,.015,'#d89772');}
  // Small eelgrass beds break up the broad rippled sand without closing
  // the horizon like the tall grass that follows in the second bay.
  if(timeUniform)addMeadow(root,seed+51,timeUniform);
  return finishHabitat(root,pieces);
}

// Raised midrib, gently twisting edges and a rounded tip catch the side light.
// The short eelgrass in the shallows keeps its own simpler blade.
function ribbonBlade(){
  const positions=[],colors=[],indices=[];
  const root=colour('#104642'),green=colour('#47a85b'),tip=colour('#dfec79');
  for(let row=0;row<=10;row++){
    const t=row/10,w=.135*(.72+.28*Math.sin(t*3.6))*(1-.96*t**6);
    const bend=.24*t*t+.13*Math.sin(t*6.8),twist=t*1.63-.55;
    const tone=root.clone().lerp(green,Math.min(1,t*1.55)).lerp(tip,t*t*.84);
    for(const side of [-1,0,1]){
      positions.push(bend+side*w*Math.cos(twist),t*1.5,.085*Math.sin(5*t)+w*(side?side*Math.sin(twist):.36));
      const c=tone.clone().multiplyScalar(side===0?1.16:side<0?.74:.93);
      colors.push(c.r,c.g,c.b);
    }
    if(row<10)for(const i of [row*3,row*3+1])indices.push(i,i+1,i+3,i+1,i+4,i+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

export function makeSeagrassBank(seed,timeUniform){
  const random=rng(seed),root=new THREE.Group(),pieces=[];root.userData.biome='seagrass';
  for(let i=0;i<3;i++)piece(pieces,new THREE.IcosahedronGeometry(1,1),'#728c5b',[(i-1)*1.4,-.10,(random()-.5)*2],[1.3,.35,1.5],[0,random()*TAU,0]);
  finishHabitat(root,pieces);
  const geometry=ribbonBlade();
  const material=standard('#ffffff',{vertexColors:true,side:THREE.DoubleSide,roughness:.72});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=timeUniform;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
      float phase=instanceMatrix[3].x*.66+instanceMatrix[3].z*.49;
      float wave=sin(uTime*.87+phase-position.y*1.2);
      transformed.x+=wave*.105*position.y*position.y;
      transformed.z+=cos(uTime*.74+phase)*.08*position.y;`);
  };material.customProgramCacheKey=()=> 'tall-seagrass-v6';
  const grass=new THREE.InstancedMesh(geometry,material,68),dummy=new THREE.Object3D();grass.name='tall-seagrass';
  // Interleave rosettes so low quality keeps the full footprint at 40 blades.
  const shoots=Array.from({length:17},(_,i)=>{
    const angle=i*2.4+random()*.38,r=Math.sqrt(i/16);
    return {x:Math.cos(angle)*r*2,z:Math.sin(angle)*r*2.28,height:5.25-2.5*r*r+random()*.41,angle};
  });
  for(let i=0;i<68;i++){
    const shoot=shoots[i%17],a=shoot.angle+Math.floor(i/17)*1.57+random()*.54;
    dummy.position.set(shoot.x+.13*Math.cos(a),-.48,shoot.z+.13*Math.sin(a));
    dummy.rotation.set(0,-a,-.025-random()*.075);
    dummy.scale.set(1.28+random()*.72,shoot.height*(.66+random()*.39),1.4);
    dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);
    grass.setColorAt(i,colour('#97dfcb').lerp(colour('#fff1a6'),random()));
  }
  grass.computeBoundingSphere();root.add(grass);return root;
}

// Build a lightly cupped fan as a branching lattice. Adjacent branches share
// junctions, and the entire fan bakes into the garden's existing draw call.
function seaFan(pieces,random,base,scale,warm){
  const positions=[],colors=[],indices=[];
  const stem=colour(warm?'#c43449':'#a03875'),branchColor=colour(warm?'#ff7640':'#ff5175');
  const tip=colour(warm?'#fff2a1':'#ffd2a7');
  const front=new THREE.Vector3(0,0,1);
  function vein(a,b,width,thickness=width*.7){
    const axis=b.point.clone().sub(a.point).normalize();
    const across=axis.clone().cross(front).normalize(),out=axis.clone().cross(across);
    const start=positions.length/3;
    for(const end of [a,b]){
      const radius=end===a?width:thickness;
      for(let i=0;i<4;i++){
        const direction=i%2?out:across;
        const p=end.point.clone().addScaledVector(direction,i<2?radius:-radius);
        p.addScaledVector(axis,end===a?-radius*.48:radius*.48);
        positions.push(p.x,p.y,p.z);colors.push(end.color.r,end.color.g,end.color.b);
      }
    }
    for(let i=0;i<4;i++){
      const j=start+i,k=start+(i+1)%4;
      indices.push(j,k,j+4,k,k+4,j+4);
    }
    if(b.tip)indices.push(start+4,start+5,start+6,start+4,start+6,start+7);
  }
  const root={point:new THREE.Vector3(),color:stem};
  const fork={point:new THREE.Vector3(0,.21,0),color:stem};
  vein(root,fork,.085,.061);
  const tiers=[3,5,9,13,19,27],lean=(random()-.5)*.29;
  let previous=[fork];
  for(let row=0;row<tiers.length;row++){
    const t=(row+1)/tiers.length,count=tiers[row],nodes=[];
    const color=stem.clone().lerp(branchColor,Math.min(1,t*1.5)).lerp(tip,t**6);
    for(let i=0;i<count;i++){
      const angle=(2*(i+(random()-.5)*.45)/(count-1)-1)*1.18+lean;
      const r=t*(.95+.12*random())*(1+.064*Math.sin(angle*7));
      const x=Math.sin(angle)*r,y=.21+Math.cos(angle)*r;
      const node={point:new THREE.Vector3(x,y,.24*x*x+.068*Math.sin(x*7+y*3)*t),color,tip:row===tiers.length-1};
      const parent=previous[Math.round(i*(previous.length-1)/(count-1))];
      vein(parent,node,.043-.027*t);
      if(i>0&&row>0&&row<5&&random()<.72)vein(nodes[i-1],node,.014,.011);
      nodes.push(node);
    }
    previous=nodes;
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  piece(pieces,g,'#ffffff',base,[scale,scale,scale],[.1,(random()-.5)*.85,.05]);
}

export function makeCoralGarden(seed){
  const random=rng(seed),root=new THREE.Group(),pieces=[];root.userData.biome='coral';
  const platform=1.85+(seed%5)*.45;
  // Stack limestone ledges that carry actual rooted colonies. Side branches
  // meet the rock, even on the highest bench.
  piece(pieces,stoneShape(seed),'#b3c0f1',[0,-.2,.04],[2.13,platform*.63,1.95]);
  piece(pieces,stoneShape(seed+5),'#acbdf2',[-.36,platform*.47,.27],[1.56,platform*.54,1.44]);
  seaFan(pieces,random,[-.36,platform-.14,.44],1.88+random()*.31,seed%3);
  const plates=reefAsset(list=>plateColony(list,random,false));
  const fingers=reefAsset(list=>fingerCoral(list,random,['#92213c','#ff5844','#ffbf6c']));
  const sponges=reefAsset(list=>spongeColony(list,random,true));
  piece(pieces,plates,'#ffffff',[-1.24,platform*.53,.07],[.88,.81,.82],[0,-.27,-.13]);
  piece(pieces,fingers,'#ffffff',[.79,platform*.61,.15],[.92,1.06,.85]);
  piece(pieces,sponges,'#ffffff',[.03,platform*.37,-1.16],[.7,.91,.79]);
  return finishHabitat(root,pieces);
}

// A single instanced belt of weathered limestone formations establishes
// scale and a receding blue horizon well beyond the interactive corridor.
export function makeOutcrops(){
  const random=rng(372),g=stoneShape(13),colors=[];
  const v=g.attributes.position;
  for(let i=0;i<v.count;i++){
    const tint=colour('#193957').lerp(colour('#418a89'),.48+.42*v.getY(i));
    colors.push(tint.r,tint.g,tint.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const ridge=new THREE.InstancedMesh(g,standard('#ffffff',{vertexColors:true}),48);
  const o=new THREE.Object3D();
  for(let i=0;i<48;i++){
    const side=i%2?1:-1;
    o.position.set(side*(22+random()*14),-1,14-i*2.35);
    o.scale.set(4+random()*3,3+random()**2*7,4+random()*4);
    o.rotation.set(.05,random()*TAU,.18*(random()-.5));o.updateMatrix();ridge.setMatrixAt(i,o.matrix);
  }
  const base=ridge.instanceMatrix.array.slice();
  ridge.frustumCulled=false;
  // Reuse an instance only when its previous outcrop is behind the camera.
  ridge.userData.advance=(s,brink=-1000)=>{
    for(let i=0;i<48;i++){
      const p=16*i,original=base[p+14];
      const z=original-114*Math.ceil((s+original-24)/114);
      const x=base[p+12]+Math.sin(z*.081)*4;
      chartPoint(0,3-z,x,base[p+13]-41*THREE.MathUtils.smoothstep(brink-z,-5,10),o.position);
      const m=ridge.instanceMatrix.array;
      m[p+12]=o.position.x;m[p+13]=o.position.y;m[p+14]=o.position.z;
    }
    ridge.instanceMatrix.needsUpdate=true;
  };
  return ridge;
}

function shoreHeight(x,z){
  return -.01+.15*Math.sin(x*.24+z*TAU/55)+.1*Math.cos(z*TAU/22)+.45*Math.min(1,Math.abs(x)/16)**2;
}
export function makeSand(timeUniform,scrollUniform){
  const geometry=new THREE.PlaneGeometry(164,1000,92,620);geometry.rotateX(-Math.PI/2);const p=geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    p.setY(i,shoreHeight(x,z-450));
  }geometry.computeVertexNormals();
  const material=standard('#d6d4a6',{roughness:1}),brink={value:-1200};
  material.onBeforeCompile=shader=>{
    shader.uniforms.uTime=timeUniform;shader.uniforms.uScroll=scrollUniform;shader.uniforms.uBrink=brink;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSand; uniform float uScroll,uBrink;').replace('#include <begin_vertex>',`#include <begin_vertex>
      vSand=position;
      float z=vSand.z-450.+uScroll;
      float bank=min(1.,abs(vSand.x)/16.);
      transformed.y=-.01+.15*sin(vSand.x*.24+z*.11423973)+.1*cos(z*.28559933)+.45*bank*bank;
      float rim=uBrink-(vSand.z-450.)+2.1*sin(.37*vSand.x)+.55*sin(1.47*vSand.x)-.31*vSand.x;
      transformed.y-=62.*smoothstep(.0,14.,rim);
      vSand.y=rim;`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vSand;uniform float uTime;uniform float uScroll;
      // Two refracted wave trains shear one another. Fold the moving
      // field before tracing ridges, so pools split and merge in the swell.
      vec2 littoral(vec2 p,float t){
        vec2 q=vec2(sin(1.53*p.y+.6*t)+cos(p.x*1.32+1.47*p.y-.62*t),
                    cos(1.72*p.x-.43*t)+sin(.98*p.y+.63*t-.73*p.x));
        vec2 m=p+.38*q;
        return m+.126*vec2(cos(3.48*m.y+1.66*m.x-.39*t),sin(3.66*m.x-1.31*m.y+.63*t));
      }
      float caustic(vec2 p,float t){
        vec2 q=littoral(p,t);
        float meet=sin(2.87*q.x+q.y+sin(q.y*3.+.49*t)*.53)
                  +.72*cos(2.76*q.y-q.x+sin(q.x*1.93-.32*t));
        vec2 w=littoral(mat2(.82,-.57,.57,.82)*p*1.12,-t*.76);
        float crossLight=cos(2.28*w.x+1.8*w.y)-.64*sin(2.54*w.y-1.21*w.x);
        float d=abs(meet)+.035;
        float e=abs(crossLight)+.045;
        float caustic1=.013/(d*d+.016)*(.54+.41*clamp(crossLight,0.,1.));
        float caustic2=.016/(e*e+.027)*(.42+.38*clamp(meet,0.,1.));
        return caustic1+caustic2;
      }
      float sandHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
      }`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 uv=vSand.xz+vec2(0.,uScroll);
      float ripple=uv.y*6.78+sin(uv.x*.86+sin(uv.y*.74))*1.8+sin(uv.y*1.3+uv.x*.22);
      float dune=.5+.5*sin(ripple+.51*sin(ripple)+.24*sin(uv.x*3.67+uv.y*.52));
      float fleck=sandHash(floor(uv*132.));
      float tiny=sandHash(floor(uv*47.));
      float pool=.73+.23*sin(uv.x*.46+uv.y*.16)*cos(uv.y*.52+sin(uv.x*.6));
      float shore=smoothstep(2.3,7.9,abs(uv.x)+.76*sin(uv.y*.88));
      vec3 sunbeam=mix(vec3(1.11,1.06,.98),vec3(.23,.71,.91),clamp(.95-pool+.57*shore,0.,1.));
      float pockets=.69+.31*sin(.68*ripple+uv.x);
      float sandGrain=(.16*fleck+.053*tiny-.099*step(.947,tiny)*pockets)*(1.-smoothstep(14.,29.,vViewPosition.z));
      diffuseColor.rgb*=(.67+dune*.17+sandGrain)*sunbeam;
      float ca=caustic(uv*.69,uTime);
      diffuseColor.rgb+=vec3(.49,.61,.48)*ca*pool*(.51+.49*pockets);
      diffuseColor.rgb*=1.-.53*shore;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.01,.045,.12),smoothstep(.0,5.,vSand.y));`);
  };material.customProgramCacheKey=()=> 'sand-caustics-v4';
  const sand=new THREE.Mesh(geometry,material);sand.userData.brink=brink;sand.position.set(0,-4.45,-450);return sand;
}
export function makeParticles(){
  const random=rng(3841),p=[],sizes=[];for(let i=0;i<320;i++){p.push((random()-.5)*55,random()*17-4,-random()*95+14);sizes.push(.5+random());}
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('aSize',new THREE.Float32BufferAttribute(sizes,1));
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uPixelRatio:{value:Math.min(globalThis.devicePixelRatio||1,1.75)}},vertexShader:`attribute float aSize;uniform float uPixelRatio;varying float vFade;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(20.*aSize*uPixelRatio/-mv.z,1.,3.5*uPixelRatio);vFade=clamp(1.-(-mv.z)/70.,0.,1.);}`,fragmentShader:`varying float vFade;void main(){float a=(1.-smoothstep(.15,.5,length(gl_PointCoord-.5)))*.28*vFade;gl_FragColor=vec4(.80,.89,.80,a);}`});return new THREE.Points(geometry,material);
}
export function makeFish(timeUniform){
  const parts=[],body=new THREE.SphereGeometry(1,13,7);
  piece(parts,body,'#27738c',[0,0,0],[.32,.119,.075]);
  piece(parts,new THREE.SphereGeometry(1,10,6),'#ecb251',[-.04,.058,0],[.24,.077,.066]);
  piece(parts,new THREE.SphereGeometry(1,10,6),'#ffebba',[.02,-.032,0],[.26,.084,.071]);
  const tail=new THREE.BufferGeometry();tail.setAttribute('position',new THREE.Float32BufferAttribute([-.25,0,0,-.50,.15,0,-.45,0,0,-.25,0,0,-.45,0,0,-.50,-.15,0],3));tail.computeVertexNormals();piece(parts,tail,'#f99f37');
  for(const side of [-1,1]){
    piece(parts,new THREE.SphereGeometry(.021,6,4),'#192f35',[.21,.025,side*.061]);
    piece(parts,new THREE.SphereGeometry(1,6,4),'#efaa3b',[.02,-.03,side*.078],[.08,.029,.013],[0,0,.29]);
  }
  const geometry=mergePieces(parts),material=standard('#ffffff',{vertexColors:true,side:THREE.DoubleSide,roughness:.44});
  material.onBeforeCompile=shader=>{shader.uniforms.uTime=timeUniform;shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',`#include <begin_vertex>
    transformed.z+=sin(uTime*7.+instanceMatrix[3].x*2.+position.x*8.)*.09*smoothstep(.1,.48,-position.x);`);};material.customProgramCacheKey=()=> 'fish-swim-v3';
  for(const part of parts){part.geometry.dispose();part.material.dispose();}
  const shoals=new THREE.InstancedMesh(geometry,material,36);
  shoals.frustumCulled=false;
  return shoals;
}

// Continuous reef ledges parallel the swimming lane. All elevations below
// are relative to the sand. One reusable mesh per colony keeps draw calls
// independent of the number of branches, little sponges and shell ribs.
function reefAsset(build){
  const pieces=[];
  build(pieces);
  const mesh=mergePieces(pieces);
  for(const part of pieces){part.geometry.dispose();part.material.dispose();}
  return mesh;
}

// Surface of revolution with a scalloped lip and optional hollow centre.
// Each profile row describes radius, height and a swatch of pigment.
function turnShell(shape,segments=12,fluting=0,bend=0){
  const vertices=[],indices=[],colors=[];
  for(let row=0;row<shape.length;row++){
    const [r,h,tint]=shape[row],tone=colour(tint);
    for(let j=0;j<segments;j++){
      const angle=TAU*j/segments;
      const groove=1+fluting*(Math.cos(angle*5)+Math.sin(angle*3)*.65);
      vertices.push(Math.cos(angle)*r*groove+h*h*bend,h+r*fluting*Math.sin(3*angle),Math.sin(angle)*r*groove);
      const shade=.94+.06*Math.sin(angle*7);
      colors.push(tone.r*shade,tone.g*shade,tone.b*shade);
      if(row){
        const a=(row-1)*segments+j,b=(row-1)*segments+(j+1)%segments;
        indices.push(a,a+segments,b,b,a+segments,b+segments);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}

function plateColony(list,random,warm){
  const palette=warm?['#6b273f','#e95754','#ffdb73','#f57844','#ff9778']:['#59284d','#cf497f','#ffd38d','#ff627b','#ff9493'];
  const trunk=turnShell([[.52,-.88,palette[0]],[.34,.38,palette[0]],[.22,1.38,palette[3]]],9,.12);
  piece(list,trunk,'#ffffff');
  for(let j=0;j<5;j++){
    const r=(1-j*.075)*(.7+random()*.53),a=j*2.473;
    const sheet=turnShell([[.05,-.52,palette[0]],[.55,-.19,palette[0]],[1,.04,palette[1]],
      [1,.105,palette[2]],[.91,.1,palette[3]],[.62,.035,palette[4]],[0,.014,palette[3]]],16,.077);
    piece(list,sheet,'#ffffff',[Math.cos(a)*.43,.29+j*.29,Math.sin(a)*.43],[r,.9,r*.92],[(random()-.5)*.24,a,.05]);
  }
}
function spongeColony(list,random,warm){
  const [darker,base,pale]=warm?['#b54d17','#ef9022','#fff385']:['#69299a','#be5ee4','#ffe0fe'];
  for(let j=0;j<7;j++){
    const a=j*2.4,r=Math.sqrt(j/6),w=.18+.105*random(),h=.62+r*.15+random()*.51+(1-r)*.65;
    const tube=turnShell([[.79,0,darker],[.88,.34,base],[.75,.61,base],[.86,.82,base],[1,.96,base],[.96,1,pale],
      [.72,.987,pale],[.66,.91,darker],[0,.51,'#1a1032']],9,.019,.75);
    piece(list,tube,'#ffffff',[r*Math.cos(a)*.48,-.22,r*Math.sin(a)*.48],[w,h+.22,w],[0,-a,-r*.31]);
  }
}
function fingerCoral(list,random,palette){
  // Distinct, rounded calyces along the stems avoid angular wire ends.
  function stalk(x,y,z,h,width,tilt,yaw,depth){
    const tube=turnShell([[.98,0,palette[0]],[1,.28,palette[1]],[.77,.75,palette[1]],
      [.62,.93,palette[2]],[0,1,palette[2]]],6,.02,.28);
    piece(list,tube,'#ffffff',[x,y,z],[width,h,width],[0,-yaw,-tilt]);
    if(depth===0)return;
    for(let i=-1;i<=1;i++){
      const along=(.45+.17*random()-(i===0?-.19:0))*h;
      const offset=Math.sin(tilt)*along;
      stalk(x+Math.cos(yaw)*offset,y+Math.cos(tilt)*along,z+Math.sin(yaw)*offset,
        h*(.51+random()*.23),width*.63,tilt*.51+i*.63+(random()-.5)*.45,yaw+(random()-.5)*2.38,depth-1);
    }
  }
  for(let i=0;i<4;i++){
    const a=i*2.4;
    stalk(.23*Math.cos(a),-.18,.23*Math.sin(a),1+random()*.38,.125,random()*.93,a,i%2===0?2:1);
  }
}
function tidePool(list,random){
  const lean=(random()-.5)*.5;
  const center=[.03,.037,.05];
  piece(list,new THREE.SphereGeometry(1,10,6),'#ff7e29',center,[.27,.13,.27]);
  for(let j=0;j<5;j++){
    const a=j*TAU/5+lean,dx=Math.cos(a),dz=Math.sin(a);
    const end=[dx*.73,.013,dz*.73];
    branch(list,center,end,.186,.04,'#fb6721');
    for(let k=1;k<=5;k++){
      const along=k*.106;
      piece(list,new THREE.IcosahedronGeometry(.036-k*.003),'#ffdc7e',[dx*along,.205-k*.026,dz*along]);
    }
  }
  for(let j=0;j<3;j++){
    const a=random()*TAU,r=.72+random()*.27;
    const shell=turnShell([[.5,.04,'#c97455'],[1,.12,'#fff3cb'],[.69,.28,'#ffd6af'],[0,.46,'#f38765']],21,.09);
    piece(list,shell,'#ffffff',[Math.cos(a)*r,-.083,Math.sin(a)*r],[.25,.4,.21],[0,a,.05]);
  }
}

function stoneShape(seed){
  const g=new THREE.SphereGeometry(1,22,14),v=g.attributes.position,c=[];
  const phase=seed*1.51;
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),y=v.getY(i),z=v.getZ(i);
    const steps=.036*Math.sin(19*y+.32*x+phase)+.04*Math.sin(7*y-z*3);
    const cracks=.09*Math.sin(6*x+4*z+phase)*Math.cos(y*5+phase)+.043*Math.sin(x*12-z*8);
    const f=1+steps+cracks;
    v.setXYZ(i,x*f+.09*y,Math.sign(y)*Math.pow(Math.abs(y),.83)+.036*Math.cos(z*7+x*5+phase),z*f);
    const frost=colour('#122037').lerp(colour('#688e7c'),THREE.MathUtils.smoothstep(y+steps+cracks,-.42,1.05));
    frost.multiplyScalar(.93+cracks*1.51+steps*2.1);
    c.push(frost.r,frost.g,frost.b);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  g.computeVertexNormals();return g;
}
function archLine(a){
  const s=Math.sin(a),c=Math.cos(a);
  return [10.6*c,7.75*s+.26*Math.sin(5*a)-.12*Math.sin(8*a)+2.82*s*c*c];
}
function bridgeShape(){
  const v=[],c=[],idx=[];
  const runs=74,sections=16;
  for(let i=0;i<=runs;i++){
    const a=i/runs*Math.PI;
    const [x,y]=archLine(a);
    for(let j=0;j<sections;j++){
      const phi=j*TAU/sections;
      const r=1.25+.12*Math.cos(a*21+phi)+.18*Math.sin(a*37+phi*3)+.07*Math.sin(a*74+phi)+.16*Math.cos(a*9);
      const facing=Math.cos(phi),pore=Math.sin(21*a+Math.sin(phi*5));
      v.push(x+r*facing*Math.cos(a),y+r*facing*Math.sin(a),1.62*r*Math.sin(phi)+Math.cos(a*8)*.4);
      const tone=colour('#123951').lerp(colour('#68b499'),.5+.46*facing).multiplyScalar(.8+pore*.17);
      c.push(tone.r,tone.g,tone.b);
      if(i){
        const here=(i-1)*sections+j,next=(i-1)*sections+(j+1)%sections;
        idx.push(here,here+sections,next,next,here+sections,next+sections);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
  geo.setIndex(idx);geo.computeVertexNormals();return geo;
}

// The surface shader
// shares the same moving highlights on limestone, hard corals and the arch.
function passageMaterial(uniforms,layer){
  const arch=layer==='arch',rock=layer==='rock',detail=layer==='detail';
  const mat=new THREE.MeshLambertMaterial({color:'#ffffff',vertexColors:true,side:arch?THREE.DoubleSide:THREE.FrontSide});
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    const declarations=`
      varying vec3 vCoast;
      varying vec3 vStone;
      uniform float tideClock,travel,forest,reef,celebration,brink;
    `;
    shader.vertexShader=declarations+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vStone=position;
      ${arch?`
        vCoast=(modelMatrix*vec4(transformed,1.)).xyz;
      `:`
        vec3 center=instanceMatrix[3].xyz;
        float dz=0.;
        // Transform only the offset to object space. No inverse needed for
        // orthogonal instance axes with nonuniform scale.
        vec3 worldPoint=(instanceMatrix*vec4(position,1.)).xyz;
        float shoreScale=${detail?'1.':'0.27+.86*reef+.23*forest'};
        vec3 shift=vec3(0.,(worldPoint.y+4.5)*(shoreScale-1.),dz);
        float lip=brink-center.z-dz+2.1*sin(.37*center.x)+.55*sin(1.47*center.x)-.31*center.x;
        shift.y-=62.*smoothstep(0.,14.,lip);
        vec3 lengths=vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
                         dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),
                         dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
        transformed+=vec3(shift*mat3(instanceMatrix))/lengths;
        vCoast=worldPoint+shift;
      `}
    `);
    shader.fragmentShader=declarations+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 here=vCoast;
      vec3 p=vStone;
      float patina=sin(21.*p.x+18.*p.y+25.*p.z)*cos(18.*p.y-9.*p.z);
      float grain=sin(56.*p.z-36.*p.x)*cos(48.*p.y+38.*p.z+patina*2.);
      float glitter=sin(103.*p.z+88.*p.y+patina)*cos(92.*p.x-49.*p.y+grain);
      vec2 q=(here.xz+vec2(here.y*.21,here.y*.36))*.95;
      vec2 flow=q+.45*vec2(sin(q.y*1.7+tideClock*.5),sin(q.x*1.3-tideClock*.47));
      float beam=abs(sin(flow.y*2.2+flow.x*.75)*sin(flow.x*1.56+flow.y*.8));
      float lens=pow(1.-beam,14.);
      float shade=smoothstep(-4.6,1.3,here.y);
      ${rock||arch?`
        diffuseColor.rgb*=.51+shade*.46+patina*.18+grain*.21+glitter*.18;
        float lichen=smoothstep(.24,1.14,patina*.72+grain*.4+glitter*.16+shade*.44);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.14,.33,.041),lichen*(.46+forest*.51));
        diffuseColor.rgb*=mix(vec3(1.),vec3(.55,.67,1.),reef);
        diffuseColor.rgb+=vec3(.053,.146,.16)*lens*(.18+.63*shade);
      `:`
        diffuseColor.rgb*=.91+.1*grain+.044*glitter+.24*lens;
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,1.,.52),forest);
        diffuseColor.rgb*=1.+.2*reef;
      `}
    `).replace('#include <opaque_fragment>',`
      float wave=celebration*15.-26.+vCoast.z;
      float flash=smoothstep(-4.,1.,wave)*(1.-smoothstep(3.,9.,wave));
      float awake=smoothstep(-2.,4.,wave)*step(.01,celebration);
      outgoingLight+=${rock||arch?'vec3(.003,.013,.033)':'diffuseColor.rgb*.12'};
      outgoingLight+=flash*vec3(1.45,.62,.07)*${rock||arch?'(.10+.27*lens)':'(.56+.25*lens)'};
      outgoingLight+=awake*${rock||arch?'vec3(.024,.073,.105)*(.32+lens)':'diffuseColor.rgb*vec3(1.36,.66,1.6)'};
      ${arch?`
        // Two gold wavefronts rise from the feet of the arch to meet at the keystone.
        float sweep=(celebration-2.04)*1.42-atan(max(0.,vStone.y),abs(vStone.x)*.82+.001);
        float crest=smoothstep(-.27,.08,sweep)*(1.-smoothstep(.19,.64,sweep));
        float trail=smoothstep(-.08,.14,sweep)*(1.-smoothstep(3.43,3.92,celebration));
        outgoingLight+=vec3(1.95,.88,.12)*(crest*(.48+lens)+trail*(.2+.39*lens));
      `:''}
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=> 'reef-passage-v3-'+layer;
  return mat;
}

export function makeReefPassage(scene,timeUniform,scrollUniform){
  const random=rng(24571),dummy=new THREE.Object3D();
  const uniforms={tideClock:timeUniform,travel:scrollUniform,forest:{value:0},reef:{value:0},celebration:{value:-1},brink:{value:-220}};
  const rock=passageMaterial(uniforms,'rock'),coral=passageMaterial(uniforms,'coral'),detail=passageMaterial(uniforms,'detail');
  const batches=[];
  function batch(name,geometry,material,count,place,min=count){
    const mesh=new THREE.InstancedMesh(geometry,material,count);
    mesh.name=name;mesh.frustumCulled=false;
    for(let i=0;i<count;i++){
      dummy.scale.setScalar(1);dummy.rotation.set(0,0,0);dummy.position.set(0,0,0);
      place(i,dummy);
      dummy.updateMatrix();
      mesh.setMatrixAt(i,dummy.matrix);
    }
    const tracked=name==='gravel'||name==='reef-pinnacles';
    batches.push({mesh,min,count,base:tracked?mesh.instanceMatrix.array.slice():null});scene.add(mesh);
  }
  const ledgeCount=48;
  const islands=Array.from({length:ledgeCount},(_,i)=>{
    const side=i%2?1:-1,z=21-i*110/ledgeCount+(random()-.5)*1.62;
    const foot=7.34+1.5*random()+1.6*Math.cos(z*.22+side)+.52*Math.sin(z*.72);
    const height=4.82+2.65*Math.sin(z*.18+side*2)+2.5*random();
    return {x:side*(Math.max(7.23,foot)+3.85),z,side,height};
  });
  // The highest pinnacles sit outside the view of the nearest water.
  batch('reef-pinnacles',stoneShape(2),rock,32,(i,o)=>{
    const side=i%2?1:-1;
    o.position.set(side*(18+random()*9),-5.4,22-i*3.44);
    o.scale.set(4.3+random()*3.2,6+random()**.82*10,5.6);
    o.rotation.set(0,random()*TAU,0);
  });
  batch('reef-walls',stoneShape(4),rock,ledgeCount,(i,o)=>{
    const {x,z,height}=islands[i];
    o.position.set(x,-4.48,z);
    o.scale.set(3.54,height,4.1+random()*.76);
    o.rotation.set(.04,random()*.41,.03);
  });
  batch('reef-boulders',stoneShape(9),rock,ledgeCount*2,(i,o)=>{
    const {x,z,height,side}=islands[i%ledgeCount];
    const upper=i<ledgeCount;
    o.position.set(x-side*(upper?1.04:2.96),-4.49+(upper?height*.53:0),z+1.65);
    o.scale.set(upper?2.43:1.56,upper?height*.44:1.7+random(),upper?2.49:1.89);
    o.rotation.set(.07,random(),-.09);
  });
  // Flat rosettes and soft fingers cluster on the sunny side of ledges.
  // Sample with a coprime stride to keep the low detail subset distributed.
  function onLedge(i,o,slot){
    const {x,z,side,height}=islands[(i*17+slot*5)%ledgeCount];
    const tier=slot%4;
    const offset=[3.06,2.37,3.84,1.26][tier];
    const y=[height*.34,height*.76,1.28,height*.87][tier];
    o.position.set(x-side*offset,-4.53+y,z+[-.4,.8,1.58,-.13][tier]+random()*.61);
    o.rotation.y=side*.44+(random()-.5)*1.8;
    o.scale.setScalar(.62+.67*random());
  }
  const fan=reefAsset(list=>seaFan(list,random,[0,-.13,0],1.98,true));
  const rose=reefAsset(list=>plateColony(list,random,true));
  const sponge=reefAsset(list=>spongeColony(list,random,false));
  const citrus=reefAsset(list=>fingerCoral(list,random,['#854820','#ffa62e','#fff088']));
  batch('reef-fans',fan,coral,30,(i,o)=>onLedge(i,o,1),18);
  batch('reef-tables',rose,coral,44,(i,o)=>onLedge(i,o,0),31);
  batch('reef-sponges',sponge,coral,36,(i,o)=>onLedge(i,o,2),21);
  batch('reef-crowns',citrus,coral,28,(i,o)=>onLedge(i,o,3),16);
  // Small sandstone perches protrude through the rippled sand. Their tops
  // anchor the starfish and scallop shells even as the terrain scrolls.
  const pools=Array.from({length:24},(_,i)=>({side:i%2?1:-1,x:4.1+random()*2.27,z:21-i*4.58+random()*2.27,y:-4.04+random()*.38}));
  batch('cay-steps',stoneShape(7),detail,pools.length,(i,o)=>{
    const {x,z,y,side}=pools[i];
    o.position.set(side*x,-4.62,z);
    o.scale.set(1.6+random()*.57,y+4.61,1.51+random()*.49);
    o.rotation.y=random()*TAU;
  });
  const life=reefAsset(list=>tidePool(list,random));
  const sprouts=reefAsset(list=>{
    const leaves=rng(742);
    for(let i=0;i<14;i++){
      const a=i*2.4;
      piece(list,ribbonBlade(),'#b6f7c4',[.32*Math.cos(a),-.46,.32*Math.sin(a)],
        [.72,.56+.44*leaves(),.72],[0,-a,-.12-.43*leaves()]);
    }
  });
  batch('cay-eelgrass',sprouts,detail,14,(i,o)=>{
    const {x,z,y,side}=pools[(i*5+3)%pools.length];
    o.position.set(side*(x+.89),y-.08,z+.31);
    o.rotation.y=i*2.41;
  },9);
  batch('starfish-and-shells',life,detail,10,(i,o)=>{
    const {x,z,y,side}=pools[(i*7)%pools.length];
    o.position.set(side*x,y-.057,z);
    o.scale.setScalar(.82+.25*random());
    o.rotation.set(.05,random()*TAU,0);
  });
  const grit=new THREE.IcosahedronGeometry(1,0),grains=[];
  for(let i=0;i<grit.attributes.position.count;i++){
    const c=colour('#37555b').lerp(colour('#dcaf78'),grit.attributes.position.getY(i)*.38+.52);
    grains.push(c.r,c.g,c.b);
  }
  grit.setAttribute('color',new THREE.Float32BufferAttribute(grains,3));
  batch('gravel',grit,detail,840,(i,o)=>{
    const side=i%2?1:-1;
    const x=side*(3.51+random()*4),z=19-random()*108;
    o.position.set(x,-4.455+shoreHeight(x,z),z);
    const s=.04+random()**3*.22;
    o.scale.set(s,s*.57,s*.91);
    o.rotation.set(.1,random()*TAU,-.16);
  },320);
  // A true pass-through stone vault, with encrusting colonies on the crown.
  const archGeo=reefAsset(list=>{
    piece(list,bridgeShape(),'#ffffff');
    for(let i=0;i<17;i++){
      const a=TAU*i/32,[x,y]=archLine(a);
      const s=.47+.55*random();
      piece(list,i%3===0?fan:i%3===1?citrus:sponge,'#ffffff',[x,y+.56,.41+random()*.66],[s,s*.8,s],[.12,random()*TAU,.19]);
    }
  });
  const archMaterial=passageMaterial(uniforms,'arch');
  const arches=[0,1].map(i=>{
    const obj=new THREE.Mesh(archGeo,archMaterial);obj.name='tidal-bridge';
    obj.position.set(0,-4.48,-22-i*55);scene.add(obj);return obj;
  });
  return {
    meshes:[...batches.map(({mesh})=>mesh),...arches],arches,uniforms,
    update(weights,high,elapsed,distance=0){
      uniforms.forest.value=weights[1];
      uniforms.reef.value=weights[2];
      uniforms.celebration.value=elapsed;
      for(const {mesh,count,min,base} of batches){
        if(base){
          const m=mesh.instanceMatrix.array;
          for(let i=0;i<count;i++){
            const j=i*16,z0=base[j+14],z=z0-110*Math.ceil((z0+distance-23)/110);
            chartPoint(0,3-z,base[j+12],base[j+13],dummy.position);
            m[j+12]=dummy.position.x;m[j+14]=dummy.position.z;
          }
          mesh.instanceMatrix.needsUpdate=true;
        }
        mesh.count=high?count:min;
        mesh.visible=mesh.material!==coral||weights[2]>.035;
      }
      for(let i=0;i<arches.length;i++){
        const arch=arches[i],z=(68-i*55-scrollUniform.value)%110-90;
        // Never grow a new arch through the player as the forest falls away.
        // A skipped bridge comes back after it wraps into the distance.
        if(weights[2]<.015)arch.userData.ready=false;
        else if(z< -15)arch.userData.ready=true;
        arch.visible=arch.userData.ready;
        arch.scale.y=Math.min(1,weights[2]*1.34)*1.63;
        arch.position.z=z;
      }
    }
  };
}
