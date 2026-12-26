import {localGlow,makeRadiance} from './radiance.js?v=4.0.0-release';
import * as THREE from './vendor/three.module.js';
import {isFood,VARIANT_COUNT} from './catalog.js?v=4.0.0-release';

const TAU = Math.PI * 2;
const sphere = new THREE.SphereGeometry(1, 32, 24);
const color = value => new THREE.Color(value);
const materials = (value, options = {}) => new THREE.MeshStandardMaterial({color:value, roughness:.68, ...options});
const mix = (a,b,t) => a.clone().lerp(b,THREE.MathUtils.clamp(t,0,1));

function mesh(parent, geometry, material, name) {
  const object=new THREE.Mesh(geometry,material);if(name)object.name=name;parent.add(object);return object;
}
function ellipsoid(parent, material, position, scale, name) {
  const object=mesh(parent,sphere,material,name);object.position.set(...position);object.scale.set(...scale);return object;
}
function curveMesh(parent, points, radius, material, segments=28, radial=6) {
  const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
  return mesh(parent,new THREE.TubeGeometry(curve,segments,radius,radial,false),material);
}
function surface(segments,rings,point,colour) {
  const positions=[],colors=[],uvs=[],indices=[];
  for(let j=0;j<=rings;j++)for(let i=0;i<=segments;i++){
    const u=i/segments,v=j/rings,p=point(u,v);positions.push(...p);uvs.push(u,v);
    if(colour){const c=colour(p,u,v);colors.push(c.r,c.g,c.b);}
  }
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){
    const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));if(colour)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function leatherMaterial(){
  const m=materials('#ffffff',{vertexColors:true,roughness:.54,metalness:0});
  // Fine, irregular pale flecks belong to the skin, rather than raised decorative beads.
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSkin;').replace('#include <begin_vertex>','#include <begin_vertex>\nvSkin=position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vSkin;
      float speck(vec3 p){vec3 cell=floor(p);vec3 f=fract(p)-.5;
        float h=fract(sin(dot(cell,vec3(127.1,311.7,74.7)))*43758.5453);
        vec3 offset=vec3(fract(h*43.7),fract(h*19.3),fract(h*91.1))*.55-.275;
        return (1.-smoothstep(.055,.14,length(f-offset)))*step(.67,h);
      }`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float fleck=speck(vSkin*13.)+.72*speck(vSkin*26.);
      float mottle=sin(vSkin.x*22.+2.*sin(vSkin.z*19.))*cos(vSkin.z*23.+sin(vSkin.y*51.));
      float mantle=.14*speck(vSkin*7.6)+.3*speck(vSkin*9.84+.19);
      float tubercle=sin(vSkin.x*114.+cos(vSkin.z*67.))*sin(vSkin.z*139.+sin(vSkin.x*61.));
      float ridge=sin(vSkin.x*18.+sin(vSkin.z*12.))*sin(vSkin.z*22.);
      diffuseColor.rgb*=.76+.13*ridge+.13*mottle+.11*tubercle+.064*sin(vSkin.x*139.+sin(vSkin.z*161.))*sin(vSkin.y*127.);
      diffuseColor.rgb+=mantle*vec3(.34,.42,.37);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.88,.78),min(.82,fleck*.89));`);
  };
  m.customProgramCacheKey=()=> 'leatherback-skin-v5';return m;
}

function shellShape(u,v){
  const angle=u*TAU,theta=v*Math.PI,r=Math.sin(theta),t=(1-Math.cos(theta))/2;
  const width=r*(1.17-.33*t),z=-1.45+3.12*t;
  let y=.025+Math.sin(angle)*r*(Math.sin(angle)>0?.67:.31);
  if(Math.sin(angle)>0){
    const xratio=Math.cos(angle);
    for(const ridge of [-.82,-.58,-.30,0,.30,.58,.82]){
      const d=(xratio-ridge)/.041;
      y+=.045*Math.exp(-d*d)*Math.pow(r,.7);
    }
  }
  return [Math.cos(angle)*width,y,z];
}
function finGeometry(side,rear=false){
  const n=rear?18:28;
  const g=surface(14,n,(u,t)=>{
    const a=u*TAU,reach=rear?.75:1.93;
    // A substantial shoulder and an asymmetric swept paddle, with a rounded tip.
    const w=rear?.20*Math.pow(Math.sin(Math.PI*t),.65)+.035:.36*Math.pow(Math.sin(Math.PI*(.19+.81*t)),.66)+.008;
    return [side*(t*reach),Math.sin(a)*(.083*Math.pow(1-t,.7)+.006),(.04+Math.cos(a)*w)+(rear?t*.52:t*t*.55-.10*t)];
  },(p,u,v)=>{
    const top=Math.sin(u*TAU)>0;
    const shade=.10*Math.sin(v*16)+.08*Math.cos(u*17);
    return mix(color(top?'#438d88':'#b9cba3'),color(top?'#81b6a0':'#e6dfb2'),shade+.14);
  });
  // The loft runs along X: handedness changes its winding.
  if(side>0){const a=g.index.array;for(let i=0;i<a.length;i+=3){[a[i+1],a[i+2]]=[a[i+2],a[i+1]];}g.computeVertexNormals();}
  g.userData.rest=new Float32Array(g.attributes.position.array);return g;
}

export function createTurtleModel(species='leatherback'){
  if(['green','hawksbill','loggerhead'].includes(species))return createHardTurtle(species);
  const root=new THREE.Group();root.name='leatherback';
  const skin=leatherMaterial(),mouthMat=materials('#245356'),under=materials('#dedbb0',{roughness:.70});
  const carapace=surface(160,64,shellShape,(p,u,v)=>{
    const upper=Math.sin(u*TAU)>0,t=(1-Math.cos(v*Math.PI))/2;
    let c=upper?mix(color('#163c51'),color('#32777e'),.13+.27*Math.sin(u*TAU)+.06*Math.sin(t*16)):mix(color('#a5bba0'),color('#e1dcb0'),.64);
    if(upper){let ridge=0;for(const r of [-.82,-.58,-.30,0,.30,.58,.82])ridge=Math.max(ridge,Math.exp(-Math.pow((Math.cos(u*TAU)-r)/.045,2)));c.lerp(color('#87bfaa'),ridge*.36*Math.sin(v*Math.PI));}
    c.multiplyScalar(.96+.04*Math.sin(p[0]*21+p[2]*19));return c;
  });
  mesh(root,carapace,skin,'carapace');
  // A continuous, tapering neck fits into the shoulders of the shell.
  const neck=surface(36,20,(u,v)=>{
    const a=u*TAU,w=.39+.055*Math.sin(v*Math.PI);return [Math.cos(a)*w,Math.sin(a)*(.27+.025*Math.sin(v*Math.PI))+.005,-1.0-v*.85];
  },(p,u)=>mix(color('#619f91'),color('#d9dcb1'),Math.max(0,-Math.sin(u*TAU))*.8));
  const ni=neck.index.array;for(let i=0;i<ni.length;i+=3)[ni[i+1],ni[i+2]]=[ni[i+2],ni[i+1]];neck.computeVertexNormals();mesh(root,neck,skin,'neck');
  const head=new THREE.Group();head.name='head-rig';head.position.set(0,.05,-1.85);root.add(head);
  const skull=surface(64,38,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,r=Math.pow(Math.sin(t),.70),z=.35-.99*v;
    const w=.445*r*(1-.12*v);const y=.05+Math.sin(a)*r*(Math.sin(a)>0?.345:.245)-.025*v;
    return [Math.cos(a)*w,y,z];
  },(p,u,v)=>mix(color('#72ae9a'),color('#deddb2'),Math.max(0,-Math.sin(u*TAU))*.82+.045*Math.sin(v*13)));
  // The head loft points toward -Z, so reverse its faces.
  const si=skull.index.array;for(let i=0;i<si.length;i+=3)[si[i+1],si[i+2]]=[si[i+2],si[i+1]];skull.computeVertexNormals();mesh(head,skull,skin,'head');
  const jaw=new THREE.Group();jaw.position.set(0,-.12,.10);head.add(jaw);
  ellipsoid(jaw,under,[0,-.035,-.32],[.31,.115,.36],'jaw');
  curveMesh(head,[[-.345,-.055,-.12],[-.29,-.12,-.38],[-.13,-.14,-.56],[0,-.12,-.605],[.13,-.14,-.56],[.29,-.12,-.38],[.345,-.055,-.12]],.012,mouthMat,30).name='smile';
  ellipsoid(head,under,[0,-.085,-.535],[.065,.065,.048]);
  const eyeMaterial=new THREE.MeshPhysicalMaterial({color:'#172a2c',roughness:.1,clearcoat:1,clearcoatRoughness:.05});
  const irisMaterial=materials('#9a8750',{roughness:.42});
  const pupilMaterial=materials('#101f22',{roughness:.15});
  const glint=new THREE.MeshBasicMaterial({color:'#fff7df'});
  const eyes=[];
  for(const side of [-1,1]){
    const eye=new THREE.Group();eye.position.set(side*.349,.17,-.29);eye.scale.setScalar(1.16);eye.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(side*.80,.08,-.6).normalize());head.add(eye);eyes.push(eye);
    ellipsoid(eye,materials('#79ad95'),[0,0,-.016],[.132,.15,.073]);
    ellipsoid(eye,eyeMaterial,[0,0,.025],[.095,.112,.07]);
    ellipsoid(eye,irisMaterial,[.005,0,.087],[.061,.075,.014]);
    ellipsoid(eye,pupilMaterial,[.005,0,.10],[.043,.058,.009]);
    ellipsoid(eye,glint,[-.024,.038,.108],[.015,.020,.006]);
    curveMesh(eye,[[-.105,.02,.03],[-.068,.116,.025],[.025,.13,.02],[.1,.05,.02]],.022,materials('#90bda0'),15);
    ellipsoid(head,mouthMat,[side*.112,.105,-.585],[.024,.014,.013]);
    // A small crease below each eye gives expression without oversized white eyeballs.
    curveMesh(head,[[side*.36,.025,-.17],[side*.34,-.025,-.29],[side*.29,-.045,-.38]],.007,materials('#659883'),12);
  }
  const fins=[],rearFins=[];
  for(const side of [-1,1]){
    const fin=new THREE.Group();fin.position.set(side*.79,-.10,-.73);fin.userData.side=side;root.add(fin);
    const blade=mesh(fin,finGeometry(side),skin,'flipper');fin.userData.blade=blade;fins.push(fin);
    const rear=new THREE.Group();rear.position.set(side*.52,-.095,.91);rear.rotation.y=-side*.35;root.add(rear);mesh(rear,finGeometry(side,true),skin,'rear-flipper');rear.userData.side=side;rearFins.push(rear);
  }
  const tail=ellipsoid(root,skin,[0,-.12,1.62],[.11,.09,.28],'tail');
  // Vertex colours are optional on the few small shared-sphere skin details.
  tail.material=materials('#6ba792');
  root.userData={fins,rearFins,jaw,head,eyes,species:'leatherback'};return root;
}

// Hard-shelled species use their own dome, individually bevelled scutes and head
// geometry. Static detail is vertex-coloured, avoiding texture downloads and
// hundreds of separate decorative meshes.
const hardPalettes={
  green:{top:'#235540',light:'#89ad56',dark:'#16332c',skin:'#628c61',belly:'#e3d7a0',sideCount:4,width:1.13,height:.65,head:[.36,.30,.88]},
  hawksbill:{top:'#6e3824',light:'#d38131',dark:'#341e1b',skin:'#a68449',belly:'#eed6a0',sideCount:4,width:1.03,height:.63,head:[.32,.29,1.03]},
  loggerhead:{top:'#79362e',light:'#cc753e',dark:'#4a2722',skin:'#ad6240',belly:'#e8cf99',sideCount:5,width:1.15,height:.69,head:[.56,.37,1.03]}
};
function hardWidth(p,z){return p.width*(1+(p===hardPalettes.loggerhead?-.17:p===hardPalettes.hawksbill?.10:0)*z/1.50);}
function shellHeight(p,x,z){return .04+p.height*Math.sqrt(Math.max(.005,1-(x/hardWidth(p,z))**2-(z/1.5)**2));}
// The five central shields and the paired lateral shields share a boundary.
// Project from a square to the elliptical dome so even the rear plates fit.
function hardScute(parent,p,species,side,row,index){
  const centre=!side,rows=centre?5:p.sideCount;
  const points=[],colours=[],indices=[],uvs=[];
  const seam=z=>.309+.048*Math.cos((z+1)*Math.PI*5);
  const mid=-1+(row+.5)*2/rows;
  const edge=species==='hawksbill'?.985:.966;
  const steps=32,rings=[1,.968,.91,.74,.53,.27,.015];
  for(let j=0;j<rings.length;j++)for(let i=0;i<steps;i++){
    const a=i*TAU/steps,r=rings[j],s=Math.sin(a),c=Math.cos(a);
    const l=Math.max(Math.abs(s),Math.abs(c)),v=r*s/l,u=r*c/l;
    const z0=mid+v/rows,cut=seam(z0);
    const x0=centre?u*cut:side*(1+cut)*.5+u*(1-cut)*.5;
    const z=z0*1.50*edge*Math.sqrt(1-.5*x0*x0);
    const x=x0*hardWidth(p,z)*edge*Math.sqrt(1-.5*z0*z0);
    const height=shellHeight(p,x,z)+[.005,.022,.035,.044,.048,.052,.053][j];
    points.push(x,height+(species==='hawksbill'?.025*(v+1):0),z);
    uvs.push(u+index*3,v);
    const tint=j===0?color(p.dark):mix(color(p.top),color(p.light),.10+.09*Math.sin(index*7.51)+.42*r**4);
    colours.push(tint.r,tint.g,tint.b);
    const k=j*steps+i,n=j*steps+(i+1)%steps;
    if(j+1<rings.length)indices.push(k,k+steps,n,n,k+steps,n+steps);
  }
  const start=(rings.length-1)*steps;
  for(let i=1;i<steps-1;i++)indices.push(start,start+i+1,start+i);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.setIndex(indices);g.computeVertexNormals();
  mesh(parent,g,parent.userData.material,`scute-${index}`);
}

// Growth bands follow each physical scute. The polar coordinates are local
// to the shield, so the markings don't slide as the animal banks or turns.
function plateMaterial(species){
  const mat=materials('#ffffff',{vertexColors:true,roughness:.44});
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uFlame={value:species==='hawksbill'?.72:species==='loggerhead'?.46:.28};
    shader.vertexShader='varying vec2 vPlate;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPlate=uv;');
    shader.fragmentShader='varying vec2 vPlate; uniform float uFlame;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float seed=floor(vPlate.x/3.+.5);
      vec2 xy=vec2(vPlate.x-seed*3.,vPlate.y);
      float theta=atan(xy.y,xy.x+.001)+seed*1.51;
      float r=mix(max(abs(xy.x),abs(xy.y)),length(xy),.33);
      float streak=sin(theta*16.+sin(theta*7.+r*2.)*3.+sin(r*20.)*.32);
      float rings=sin(r*44.+.48*sin(theta*9.)+.16*streak);
      float grain=sin(theta*5.+r*4.)+.42*streak+.28*cos(theta*23.);
      diffuseColor.rgb*=.84+.16*r+.105*rings+.24*streak*r;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.015,.013,.007),uFlame*smoothstep(.25,1.3,grain));
      diffuseColor.rgb+=vec3(.23,.12,.025)*smoothstep(.30,1.48,-grain)*uFlame;
      diffuseColor.rgb+=vec3(.15,.095,.025)*smoothstep(.91,.96,r)*(1.-smoothstep(.96,1.,r));`);
  };
  mat.customProgramCacheKey=()=> 'scute-grain-2';return mat;
}

// Staggered pigmented scales on the crown and paddles. Thickness, spot size
// and hue are independent of the camera and derived from the local mesh.
// The close camera reuses the actual joint and flex, with finer pigmentation
// mapped in unbent skin coordinates. Left and right have different markings.
export function createPaddleMaterial(){
  const mat=materials('#ffffff',{roughness:.47});
  const skin=mat.userData.uniforms={
    paddleKind:{value:0},paddleTime:{value:0},paddleDepth:{value:0}
  };
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,skin);
    shader.vertexShader='varying vec3 vPaddle;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvPaddle=vec3(uv,sign(position.x));');
    shader.fragmentShader=`
      uniform float paddleKind,paddleTime,paddleDepth;
      varying vec3 vPaddle;
      vec2 paddleSeed(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.xx+q.yz)*q.zy);
      }
      // Nearest two pigment centres give bevel width as well as cell colour.
      vec3 paddleCells(vec2 p){
        vec2 cell=floor(p),f=fract(p);vec3 d=vec3(8.,8.,0.);
        for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
          vec2 a=vec2(float(i),float(j)),h=paddleSeed(cell+a);
          vec2 b=a+.14+.72*h-f;
          float k=dot(b,b);
          if(k<d.x)d=vec3(k,d.x,h.x);else d.y=min(d.y,k);
        }
        return vec3(sqrt(d.xy),d.z);
      }
      float paddleFleck(vec2 p){
        vec2 h=paddleSeed(floor(p)),f=fract(p)-.21-.58*h;
        return (1.-smoothstep(.085,.18,length(f*vec2(.81,1.1))))*smoothstep(.38,.94,h.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float reach=vPaddle.y,across=cos(vPaddle.x*6.2831853);
      float taper=.12+.88*pow(max(.0,sin(.597+reach*2.5445)),.63);
      vec2 st=vec2(reach*9.6,across*taper*2.19+1.14*reach*reach);
      float grain=paddleSeed(floor(st*63.)).y-.5;
      st.y+=7.*sign(vPaddle.z);
      vec2 bend=vec2(sin(st.y*3.4+st.x*2.),sin(st.x*3.8-st.y*2.3));
      vec2 warp=st+.038*bend;
      float ink=.5+.28*sin(7.*warp.x+5.*warp.y)*sin(4.6*warp.y-1.7*warp.x)+.18*bend.y+.09*grain;
      float margin=abs(across)+.013*bend.x+.007*grain;
      float border=.83*smoothstep(.943,.995,margin)+.42*smoothstep(.976,1.,reach);
      vec3 pigment;
      if(paddleKind<.5){
        // Smooth blue-black leather, scattered cream islands and tiny freckles.
        float stars=paddleFleck(warp*2.38)+.66*paddleFleck(warp*5.79);
        vec3 blotch=paddleCells(vec2(warp.x*1.6,warp.y*2.1));
        stars+=smoothstep(.52,.89,blotch.z)*(1.-smoothstep(.09,.25,blotch.x+.06*bend.y));
        float fold=sin(3.1*st.x+st.y*5.4+ink);
        pigment=mix(vec3(.012,.036,.054),vec3(.057,.239,.242),.78*ink+.20*fold+.27*abs(across));
        pigment=mix(pigment,vec3(.63,.84,.78),clamp(.91*stars+.3*border,0.,.97));
        pigment+=vec3(.21,.33,.29)*smoothstep(.973,1.,margin);
      }else{
        // Oblong overlapping shields become smaller toward the leading edge.
        vec3 plate=paddleCells(warp*vec2(1.02,1.16)+vec2(.19*across,across*across*across*.54));
        float seam=plate.y-plate.x;
        float edge=(1.-smoothstep(.025,.108,seam+.014*bend.y));
        float line=(1.-smoothstep(.006,.046,seam));
        float horn=clamp(.56*plate.z+.31*ink+.21*plate.x+.085*grain,0.,1.);
        vec3 base=mix(vec3(.027,.056,.034),vec3(.25,.32,.123),horn);
        vec3 ivory=vec3(.86,.84,.52);
        if(paddleKind>1.5){
          base=mix(vec3(.019,.012,.012),vec3(.39,.17,.034),horn*horn+.16*ink);
          ivory=vec3(1.,.70,.30);
          if(paddleKind>2.5){
            base=mix(vec3(.075,.038,.027),vec3(.43,.164,.075),horn);
            ivory=vec3(.93,.71,.47);
          }
        }
        pigment=base*(.65+.51*smoothstep(.09,.32,seam))+.018*grain;
        pigment=mix(pigment,ivory,clamp(.49*edge+.48*line+.73*border,0.,.96));
      }
      float sunstripe=sin(st.x*1.86+st.y*2.+paddleTime*.82+sin(st.y*2.6-paddleTime*.57));
      pigment*=.85+.21*ink+.135*grain+.28*smoothstep(.68,1.,sunstripe)*(1.-smoothstep(2.,4.,paddleDepth));
      diffuseColor.rgb=max(vec3(.002),pigment);
    `);
  };
  mat.customProgramCacheKey=()=> 'paddle-pigment-4.0';return mat;
}

function scaleMaterial(){
  const mat=materials('#ffffff',{vertexColors:true,roughness:.62});
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 vSkin;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkin=position;');
    shader.fragmentShader='varying vec3 vSkin;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 st=vec2(vSkin.x,vSkin.z+vSkin.y*.49)*vec2(5.35,6.85);
      st+=vec2(.17*sin(st.y*1.35+st.x*.33),.14*sin(st.x*.88+st.y*.43));
      st.x+=.5*mod(floor(st.y),2.);
      vec2 tile=floor(st);
      float pigment=fract(sin(dot(tile,vec2(18.513,63.78)))*4375.87);
      vec2 f=abs(fract(st)-.5);
      float distanceToLip=mix(length(f),max(max(f.x,f.y),(f.x+f.y)*.64),.72);
      distanceToLip+=.024*sin(st.y*7.2+st.x*3.3)+pigment*.044;
      float blur=min(.13,.035+fwidth(distanceToLip));
      float spot=1.-smoothstep(.412-blur,.412+blur,distanceToLip);
      float dorsal=smoothstep(-.052,.024,vSkin.y);
      float lip=1.-smoothstep(.018,.082,abs(distanceToLip-.45));
      float grain=sin(vSkin.x*171.+sin(vSkin.z*148.))*sin(vSkin.z*233.);
      diffuseColor.rgb*=1.-dorsal*spot*(.48+pigment*.39+.063*grain);
      diffuseColor.rgb+=vec3(.23,.20,.10)*dorsal*((1.-spot)*.84+lip*.54);`);
  };mat.customProgramCacheKey=()=> 'paddle-scales-2';return mat;
}
function createHardTurtle(species){
  const p=hardPalettes[species],root=new THREE.Group();root.name=species;
  const bodyMat=materials('#ffffff',{vertexColors:true,roughness:.58}),skinMat=scaleMaterial(),belly=materials(p.belly),dark=materials(p.dark);
  const carapace=surface(112,38,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,r=Math.sin(t),z=-Math.cos(t)*1.50;
    const jag=species==='hawksbill'&&z>.05?1+.025*Math.sin(v*25*Math.PI)**6:1;
    return [Math.cos(a)*r*hardWidth(p,z)*jag,.04+Math.sin(a)*r*(Math.sin(a)>0?p.height:.25),z];
  },(pos,u)=>mix(color(p.dark),color(p.belly),Math.max(0,-Math.sin(u*TAU))*.92));
  mesh(root,carapace,bodyMat,'carapace');
  const shields=new THREE.Group();shields.name='shell-scutes';shields.userData.material=plateMaterial(species);root.add(shields);
  for(let i=0;i<5;i++)hardScute(shields,p,species,0,i,i);
  for(const side of [-1,1])for(let i=0;i<p.sideCount;i++){
    hardScute(shields,p,species,side,i,5+(side===1?p.sideCount:0)+i);
  }
  // A scalloped marginal band is a single closed loft around the shell.
  const rim=surface(240,6,(u,v)=>{
    const a=u*TAU,r=.951+v*.062,z=Math.sin(a)*1.50*r;
    const serration=species==='hawksbill'&&z>0?1+.026*Math.pow(Math.max(0,Math.sin(a*24)),3):1;
    const x=Math.cos(a)*hardWidth(p,z)*r*serration;
    return [x,.04+p.height*Math.sqrt(Math.max(.002,1-r*r))+.012+.015*Math.sin(v*Math.PI),z];
  },(pos,u,v)=>mix(color(p.dark),color(p.light),.17+.32*v+.38*Math.pow(Math.abs(Math.sin(u*Math.PI*24)),.42)));
  mesh(root,rim,bodyMat,'marginal-scutes');
  const neck=ellipsoid(root,materials(p.skin),[0,-.01,-1.31],[species==='loggerhead'?.43:.30,.26,.52],'neck');
  const head=new THREE.Group();head.name='head-rig';head.position.set(0,.03,-1.78);root.add(head);
  const skull=surface(56,32,(u,v)=>{
    const a=u*TAU,r=Math.pow(Math.sin(v*Math.PI),.68),taper=species==='hawksbill'?1-.33*v:species==='loggerhead'?1-.05*v:1-.15*v;
    return [Math.cos(a)*p.head[0]*r*taper,.03+Math.sin(a)*p.head[1]*r,.32-p.head[2]*v];
  },(pos,u,v)=>{
    const underside=Math.max(0,-Math.sin(u*TAU)),c=mix(color(p.skin),color(p.belly),underside*.9);
    const scalePattern=Math.sin(u*TAU*10+Math.sin(v*31)) * Math.sin(v*26);
    if(underside<.1)c.lerp(color(p.dark),.1+.18*Math.max(0,scalePattern));return c;
  });
  const si=skull.index.array;for(let i=0;i<si.length;i+=3)[si[i+1],si[i+2]]=[si[i+2],si[i+1]];skull.computeVertexNormals();mesh(head,skull,skinMat,'head');
  const jaw=new THREE.Group();jaw.position.set(0,-.14,.08);head.add(jaw);
  ellipsoid(jaw,belly,[0,-.025,-.35],[species==='loggerhead'?.42:species==='hawksbill'?.23:.27,.13,species==='hawksbill'?.43:.34],'jaw');
  if(species==='hawksbill'){
    const beak=surface(28,16,(u,v)=>{const a=u*TAU,r=(1-v)*(.15+.02*Math.sin(v*Math.PI));return [Math.cos(a)*r,.045-v*v*.16+Math.sin(a)*r*.65,-.42-v*.43];},()=>color('#bfa575'));
    const bi=beak.index.array;for(let i=0;i<bi.length;i+=3)[bi[i+1],bi[i+2]]=[bi[i+2],bi[i+1]];beak.computeVertexNormals();mesh(head,beak,skinMat,'hooked-beak');
  }
  const mouthWidth=species==='loggerhead'?.43:species==='hawksbill'?.26:.29,nose=species==='hawksbill'?-.73:species==='loggerhead'?-.64:-.52;
  curveMesh(head,[[-mouthWidth,-.05,-.10],[-mouthWidth*.8,-.10,-.36],[0,-.11,nose],[mouthWidth*.8,-.10,-.36],[mouthWidth,-.05,-.10]],.009,dark,28).name='smile';
  const eyes=[],eyeSkin=materials(p.skin),eyeMat=new THREE.MeshPhysicalMaterial({color:'#1e261c',roughness:.13,clearcoat:1}),iris=materials(species==='hawksbill'?'#b98d39':'#8d713d'),pupil=materials('#14221f'),glint=new THREE.MeshBasicMaterial({color:'#fff7df'});
  for(const side of [-1,1]){
    const eye=new THREE.Group();eye.position.set(side*p.head[0]*.78,.15,-.28);eye.scale.setScalar(1.16);eye.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(side*.86,.09,-.51).normalize());head.add(eye);eyes.push(eye);
    ellipsoid(eye,eyeSkin,[0,0,-.01],[.12,.13,.06]);ellipsoid(eye,eyeMat,[0,0,.025],[.085,.10,.055]);ellipsoid(eye,iris,[0,0,.074],[.054,.064,.013]);ellipsoid(eye,pupil,[0,0,.086],[.035,.049,.008]);ellipsoid(eye,glint,[-.019,.028,.094],[.013,.016,.005]);
    ellipsoid(eye,glint,[.021,-.020,.094],[.007,.008,.004]);
    curveMesh(eye,[[-.096,.014,.025],[-.048,.101,.03],[.028,.114,.035],[.092,.054,.025]],.015,eyeSkin,14);
    ellipsoid(head,dark,[side*.09,.10,nose+.06],[.019,.013,.013],'nostril');
  }
  const forehead=new THREE.Group();forehead.name='prefrontal-scales';head.add(forehead);
  for(const side of [-1,1])for(let i=0;i<(species==='green'?1:2);i++){
    const scale=ellipsoid(forehead,dark,[side*.09,.29-i*.025,-.23-i*.14],[.068,.015,species==='green'?.13:.068]);scale.rotation.z=-side*.22;
  }
  const fins=[],rearFins=[];
  for(const side of [-1,1])for(const rear of [false,true]){
    const pivot=new THREE.Group();pivot.position.set(side*(rear?.50:.79),rear?-.08:-.1,rear?.95:-.72);pivot.userData.side=side;root.add(pivot);if(rear)pivot.rotation.y=-side*.35;
    const geometry=finGeometry(side,rear),pos=geometry.attributes.position,col=geometry.attributes.color;
    for(let i=0;i<pos.count;i++){
      const t=Math.abs(pos.getX(i))/(rear?.75:1.93),angle=(i%15)/14*TAU;
      // Paler flipper margins and tessellated skin colours are baked in once.
      const edge=Math.pow(Math.abs(Math.cos(angle)),10),c=mix(color(p.skin),color(p.belly),edge*.7+Math.max(0,-Math.sin(angle))*.65);
      c.lerp(color(p.dark),Math.max(0,Math.sin(t*41+Math.sin(angle*6))*Math.sin(angle*9))*.28);
      col.setXYZ(i,c.r,c.g,c.b);
      const reach=species==='green'?1:species==='hawksbill'?.95:.94;pos.setX(i,pos.getX(i)*reach);pos.setZ(i,pos.getZ(i)*(species==='loggerhead'?1.16:.96));
    }
    geometry.userData.rest=new Float32Array(pos.array);geometry.computeVertexNormals();
    const blade=mesh(pivot,geometry,skinMat,rear?'rear-flipper':'flipper');pivot.userData.blade=blade;(rear?rearFins:fins).push(pivot);
  }
  ellipsoid(root,materials(p.skin),[0,-.12,1.55],[.10,.08,.23],'tail');
  root.userData={fins,rearFins,jaw,head,eyes,species};return root;
}

export function animateTurtle(root,time,{slow=false,vx=0,vy=0,bite=0,happy=0}={}){
  const {species,head}=root.userData;
  const cadence=species==='leatherback'?2.35:species==='hawksbill'?3.28:species==='green'?2.82:2.52;
  const reach=species==='leatherback'?.30:species==='hawksbill'?.23:species==='green'?.26:.22;
  const phase=time*cadence,stroke=Math.sin(phase);
  for(const fin of root.userData.fins){
    const side=fin.userData.side;
    const pull=Math.sin(phase+.18*Math.sin(phase)+(slow?side*.35:0));
    fin.rotation.z=side*(-.095+pull*(slow?.14:reach))-vx*.009;
    fin.rotation.y=side*(.05+Math.cos(phase)*(species==='green'?.15:.10));
    fin.rotation.x=.11*Math.sin(phase+.6);
    const geometry=fin.userData.blade.geometry,p=geometry.attributes.position,rest=geometry.userData.rest;
    for(let i=0;i<p.count;i++){const x=rest[i*3],u=Math.abs(x)/1.93;p.setY(i,rest[i*3+1]+Math.sin(phase-.8)*.16*u*u);}
    p.needsUpdate=true;geometry.computeVertexNormals();
  }
  for(const rear of root.userData.rearFins){rear.rotation.z=rear.userData.side*(.05+Math.sin(phase-.9)*.08);rear.rotation.x=vy*.025;}
  const swallow=bite>0?Math.sin(bite/.48*Math.PI):0;
  head.rotation.set(Math.sin(time*.72)*.032-vy*.008-Math.sin(happy*Math.PI)*.085+(slow?.065:0)+swallow*.08,
    -vx*.018+.085*Math.sin(time*.74)+.032*Math.sin(time*1.8),Math.sin(time*.57)*.025);
  head.position.y=(species==='leatherback'?.05:.03)+stroke*.014+swallow*.02;
  root.userData.jaw.rotation.x=-.48*swallow-.018*(1+Math.sin(time*1.6));
  const blink=happy>0?Math.sin(Math.min(1,happy)*Math.PI)*.55:Math.pow(Math.max(0,Math.cos(time*1.21+3)),92)*.91;
  for(const eye of root.userData.eyes)eye.scale.y=1.16*(1-blink);
}

function translucent(value,opacity,extra={}){
  return new THREE.MeshPhysicalMaterial({color:value,transparent:true,opacity,roughness:.24,metalness:0,side:THREE.DoubleSide,depthWrite:false,clearcoat:.8,clearcoatRoughness:.18,...extra});
}
// A soft luminous lip follows the viewing angle. Canals and the four
// horseshoes remain visible through the thin centre of the bell.
function bellSkin(tint,rim){
  const m=translucent(tint,.35,{roughness:.21});
  m.onBeforeCompile=shader=>{
    shader.uniforms.uRim={value:color(rim)};
    shader.vertexShader='varying vec2 vBell;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBell=uv;');
    shader.fragmentShader='varying vec2 vBell; uniform vec3 uRim;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),1.72);
      float vein=pow(.5+.5*cos(vBell.x*100.531+.21*sin(vBell.y*15.)),21.);
      float pearl=pow(.5+.5*cos(vBell.x*201.062),6.)*exp(-1600.*pow(abs(vBell.y-.877),2.));
      float hem=smoothstep(.91,.996,vBell.y)+.31*vein*smoothstep(.16,.61,vBell.y)+.45*pearl;
      outgoingLight=outgoingLight*.54+uRim*(.31+1.77*edge+1.19*hem);
      outgoingLight+=vec3(.16,.29,.47)*smoothstep(.64,.97,vBell.y);
      diffuseColor.a=min(.94,diffuseColor.a*(.68+1.52*edge+1.33*hem));
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=> 'bell-membrane-v3';return m;
}
// The sheet catches hard, narrow highlights in intersecting creases.
// Use model UVs to keep the creases fixed to each drifting piece.
function plasticSheet(){
  const m=translucent('#c6e0ee',.37,{roughness:.28,clearcoat:1});
  // Flickering highlights move across the sheet, without animating
  // its silhouette like a contracting bell. All clones share this light.
  m.userData.tidal=makeRadiance();
  const reflection=m.userData.reflection={value:new THREE.Vector4(0,0,0,0)};
  m.onBeforeCompile=shader=>{
    shader.uniforms.uPassingLight=reflection;Object.assign(shader.uniforms,m.userData.tidal);
    shader.vertexShader='varying vec2 vSheet;varying vec3 vPlastic;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSheet=uv;vPlastic=(modelMatrix*vec4(position,1.)).xyz;');
    shader.fragmentShader=localGlow+'varying vec2 vSheet;varying vec3 vPlastic;uniform vec4 uPassingLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 p=vSheet*vec2(6.283185,1.);
      float lines=sin(6.*p.x+3.*p.y+1.35*sin(3.*p.x+8.*p.y));
      float seam=sin(9.*p.x-13.*p.y+.7*cos(4.*p.x-7.*p.y));
      float fold=abs(lines+.12*seam);
      float aa=.032+min(.62,fwidth(fold));
      float crease=(1.-smoothstep(.012,aa,fold))+.31*(1.-smoothstep(.012,aa,abs(seam)));
      float edge=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
      outgoingLight=outgoingLight*(.71+.15*lines+.09*seam)+vec3(.62,.81,.93)*(.8*edge+.71*crease);
      vec3 reflectDir=reflect(-normalize(vViewPosition),normal);
      float spec=.5+.5*sin(3.5*reflectDir.y+4.7*reflectDir.x+.9*lines+uPassingLight.w*1.42);
      float arc=pow(spec,9.)*(.14+.87*edge+.31*crease);
      outgoingLight+=(uPassingLight.rgb*.52+seaLight(vPlastic)*1.9)*(arc+.16*edge);
      outgoingLight*=1.-.63*bodyShade(vPlastic);
      diffuseColor.a=min(.78,diffuseColor.a*(.84+.77*crease+edge));
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=> 'thin-plastic-v4';return m;
}
function mergeStaticChildren(group){
  const bins=new Map();
  for(const object of group.children){if(!object.isMesh||object.name)continue;if(!bins.has(object.material))bins.set(object.material,[]);bins.get(object.material).push(object);}
  // Keep indexed geometry when combining the many fine tubes and bulbs.
  // Named clues and moving arms must retain their own transforms.
  const p=new THREE.Vector3(),n=new THREE.Vector3(),normal=new THREE.Matrix3();
  for(const [material,objects] of bins){
    if(objects.length<2)continue;
    const positions=[],normals=[],uvs=[],indices=[];
    for(const object of objects){
      object.updateMatrix();normal.getNormalMatrix(object.matrix);
      const g=object.geometry,a=g.attributes,base=positions.length/3;
      for(let i=0;i<a.position.count;i++){
        p.fromBufferAttribute(a.position,i).applyMatrix4(object.matrix);
        n.fromBufferAttribute(a.normal,i).applyMatrix3(normal).normalize();
        positions.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
        uvs.push(a.uv?.getX(i)??0,a.uv?.getY(i)??0);
      }
      if(g.index)for(const i of g.index.array)indices.push(base+i);
      else for(let i=0;i<a.position.count;i++)indices.push(base+i);
      group.remove(object);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    g.setIndex(indices);mesh(group,g,material);
  }
}
const bulbGeometry=new THREE.SphereGeometry(1,9,6);
function bulb(parent,mat,point,r,stretch=1){
  const b=mesh(parent,bulbGeometry,mat);
  b.position.set(...point);b.scale.set(r,r*stretch,r);return b;
}
function organ(parent,name){
  const group=new THREE.Group();group.name=name;parent.add(group);return group;
}
function softLight(tint,opacity=.84){
  return translucent(tint,opacity,{emissive:tint,emissiveIntensity:.29,clearcoat:.4,roughness:.37});
}
// A folded ribbon with fluted edges gives the oral arms a different motion
// and silhouette from the surrounding threads.
function oralRuffle(group,angle,length,width,mat,phase=0){
  const arm=surface(6,30,(u,t)=>{
    const side=2*u-1,a=angle+t*5.8+phase+.55*Math.sin(7*t);
    const radius=.132*t,fold=Math.sin(t*36+phase)*side*side;
    const offset=side*width*(.55+.52*Math.sin(Math.PI*t))*(1-.52*t*t)+.026*fold;
    return [radius*Math.cos(angle+t*4)+offset*Math.cos(a),-t*length+.034*fold,
      radius*Math.sin(angle+t*4)+offset*Math.sin(a)];
  });
  return mesh(group,arm,mat);
}
export function createJellyModel(variant=0){
  const root=new THREE.Group();root.name='jelly';
  const bell=new THREE.Group();bell.name='bell';root.add(bell);
  const jellySurface=(u,v)=>{
    const a=u*TAU,b=v*Math.PI*.54,fold=Math.cos(a*[16,12,20][variant]);
    const r=.67*Math.sin(b)**.86*(1+.043*fold*v**5);
    return [Math.cos(a)*r,.532*Math.cos(b)+.034-.044*fold*v**7,Math.sin(a)*r];
  };
  const membrane=bellSkin(['#61c3f9','#84d5ed','#6c9def'][variant],['#76efff','#72f6da','#9eafff'][variant]);
  const tissue=softLight(['#fca5c1','#ffcc8d','#d5b0ff'][variant],.72);
  const thread=translucent('#dbf6ff',.72,{emissive:'#afdfff',emissiveIntensity:.32});
  mesh(bell,surface(96,28,jellySurface),membrane,'outer-membrane');
  const inner=mesh(bell,surface(56,15,jellySurface),translucent('#cceafb',.19));inner.scale.set(.9,.83,.9);inner.position.y=.015;
  const edge=[];for(let i=0;i<=120;i++){const p=jellySurface(i/120,1);edge.push(p);}curveMesh(bell,edge,.016,thread,120,5);
  for(let i=0;i<8;i++){
    const a=i*TAU/8;
    bulb(bell,tissue,[Math.cos(a)*.164,.245,Math.sin(a)*.164],.093,1.47);
  }
  for(let i=0;i<16;i++){
    const pts=[];for(let j=0;j<=20;j++){const v=.22+j/20*.78,p=jellySurface(i/16+.004*Math.sin(v*8),v);p[1]-=.018;pts.push(p);}curveMesh(bell,pts,i%2?.0035:.005,thread,22,4);
  }
  for(let i=0;i<24;i++){
    const rootlet=new THREE.Group();rootlet.name='tendril';rootlet.userData.phase=i*.7;rootlet.position.set(...jellySurface(i/24,1));root.add(rootlet);
    const pts=[];const length=.72+.36*(.5+.5*Math.sin(i*2.3));
    for(let j=0;j<=14;j++){const t=j/14;pts.push([Math.sin(t*5+i)*.065*t,-t*length,Math.cos(t*6+i)*.075*t]);}
    curveMesh(rootlet,pts,i%4===0?.012:.006,thread,16,4);
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+.4,arm=new THREE.Group();arm.name='tendril';arm.userData.phase=i*1.5;arm.position.set(Math.cos(a)*.12,.10,Math.sin(a)*.12);root.add(arm);
    const pts=[];for(let j=0;j<=14;j++){const t=j/14;pts.push([Math.cos(a+t*3)*.13*t,-t*(1.35+i%2*.13),Math.sin(a+t*4)*.15*t]);}
    const tissueStrip=oralRuffle(arm,a,1.35+i%2*.13,.113,tissue,i);if(i===0)tissueStrip.name='oral-arms';curveMesh(arm,pts,.013,thread,22,5);
  }
  mergeStaticChildren(bell);return root;
}
export function createMoonModel(variant=0){
  const root=new THREE.Group();root.name='moon';root.userData.pulseSpeed=1.65;
  const bell=new THREE.Group();bell.name='bell';root.add(bell);
  const skin=bellSkin(['#a89afa','#f696c4','#a2aee5'][variant],['#d1aaff','#ffa3d8','#96e0ff'][variant]);
  const tissue=softLight(['#df69d9','#ff8490','#b66adf'][variant],.93);
  const thread=softLight('#ffe1ff',.76);
  const point=(u,v)=>{
    const a=u*TAU,b=v*Math.PI*.52,r=.76*Math.sin(b)*(1+.024*Math.cos(a*8)*v);
    return [Math.cos(a)*r,.284*Math.cos(b)-.026*Math.cos(a*[24,16,32][variant])*v**8,Math.sin(a)*r];
  };
  mesh(bell,surface(80,24,point),skin,'moon-disc');
  const inner=mesh(bell,surface(56,18,point),translucent('#c9cee8',.19));inner.scale.set(.92,.80,.92);
  const organs=new THREE.Group();organs.name='four-horseshoes';bell.add(organs);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+Math.PI/4,pts=[];
    for(let j=0;j<=25;j++){
      const b=a+.52+j/25*Math.PI*1.67;
      pts.push([Math.cos(a)*.237+Math.cos(b)*.13,.147+Math.sin(b)*.025,Math.sin(a)*.237+Math.sin(b)*.13]);
    }
    curveMesh(organs,pts,.039,tissue,24,7);
  }
  mergeStaticChildren(organs);
  for(let i=0;i<24;i++){
    const pts=[];for(let j=0;j<=7;j++)pts.push(point(i/24+.01*Math.sin((j+i)*1.3),.38+j*.082));
    curveMesh(bell,pts,.006,thread,9,4);
  }
  const rim=[];for(let i=0;i<=96;i++)rim.push(point(i/96,1));curveMesh(bell,rim,.013,thread,96,5).name='moon-fringe';
  for(let i=0;i<16;i++){
    const a=i/16*TAU,arm=flutterGroup(root,point(i/16,1),i*.7);arm.name='tendril';
    curveMesh(arm,[[0,0,0],[Math.cos(a)*.035,-.10,Math.sin(a)*.035],[Math.cos(a+.5)*.06,-.22-(i%3)*.035,Math.sin(a+.5)*.06]],.011,thread,10,4);
  }
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,arm=flutterGroup(root,[Math.cos(a)*.15,.04,Math.sin(a)*.15],i);arm.name='tendril';
    oralRuffle(arm,a,.58+.07*Math.cos(a),.089,thread,i);
  }
  mergeStaticChildren(bell);return root;
}
export function createCompassModel(variant=0){
  const root=new THREE.Group();root.name='compass';root.userData.pulseSpeed=2.45;
  const bell=new THREE.Group();bell.name='bell';root.add(bell);
  const skin=bellSkin('#ffd8ac','#ffcd80');
  const stripe=translucent(['#b44f34','#9d4538','#d65c37'][variant],.94,{roughness:.42});
  const tissue=softLight('#ffbc84',.78),thread=softLight('#ffdfa2',.72);
  const point=(u,v)=>{const a=u*TAU,b=v*Math.PI*.52,r=.654*Math.sin(b)*(1+.04*Math.cos(a*16)*v**5);return [Math.cos(a)*r,.56*Math.cos(b)-.043*Math.cos(a*16)*v**8,Math.sin(a)*r];};
  mesh(bell,surface(80,28,point),skin,'compass-bell');
  const spokes=new THREE.Group();spokes.name='compass-stripes';bell.add(spokes);
  for(let i=0;i<16;i++){
    const ribbon=surface(4,18,(u,v)=>{
      const offset=(u-.5)*(.006+.031*v)+.005*Math.sin(v*7+variant);
      const p=point(i/16+offset,.13+v*.82);
      return p.map(s=>s*1.006);
    });mesh(spokes,ribbon,stripe);
  }
  mergeStaticChildren(spokes);
  const edge=[];for(let i=0;i<=80;i++)edge.push(point(i/80,1));curveMesh(bell,edge,.012,tissue,80,5);
  const veil=new THREE.Group();veil.name='compass-oral-arms';root.add(veil);
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2,arm=flutterGroup(veil,[Math.cos(a)*.12,.06,Math.sin(a)*.12],i*.9);arm.name='tendril';
    oralRuffle(arm,a,1.29+.095*Math.sin(i*2+variant),.163,tissue,i);
  }
  for(let i=0;i<16;i++){
    const a=i/16*TAU,arm=flutterGroup(root,point(i/16,1),i*.73);arm.name='tendril';
    const length=.85+.38*(.5+.5*Math.sin(i*2.1));
    curveMesh(arm,[[0,0,0],[Math.sin(a)*.04,-length*.3,Math.cos(a)*.04],[Math.sin(a+1)*.09,-length*.7,Math.cos(a+1)*.09],[Math.sin(a+2)*.12,-length,Math.cos(a+2)*.12]],.012,thread,16,4);
  }
  mergeStaticChildren(bell);return root;
}
export function createFlowerHatModel(variant=0){
  const root=new THREE.Group();root.name='flowerHat';root.userData.pulseSpeed=1.89;
  const bell=organ(root,'bell');
  const petals=[12,10,14][variant],twist=[.14,-.31,.34][variant];
  const magenta=softLight(['#ef4a93','#a375ff','#ff6967'][variant]);
  const mint=softLight(['#bafa71','#74fddd','#fded62'][variant]);
  const thread=softLight('#b8f8eb',.69);
  const point=(u,t)=>{
    const a=u*TAU,theta=t*Math.PI*.554,petal=Math.cos(petals*(a-t*twist));
    const r=.623*Math.sin(theta)**.89*(1+.051*petal*t);
    return [Math.cos(a)*r,.56*Math.cos(theta)+.064-.059*petal*t**6,Math.sin(a)*r];
  };
  mesh(bell,surface(112,26,point),bellSkin('#95eac3','#b5ffe6'),'flower-crown');
  const canals=organ(bell,'floral-canals'),tips=organ(bell,'curled-tips');
  for(let i=0;i<petals;i++){
    const u=i/petals,a=u*TAU+twist;
    mesh(canals,surface(4,18,(q,v)=>{
      const t=.055+v*.91,r=.002+.007*Math.sin(v*Math.PI)**2;
      return point(u+t*twist/TAU+(2*q-1)*r,t);
    }),magenta);
    const path=[];
    for(let j=0;j<=13;j++){
      const t=.21+.67*j/13,p=point(u+.5/petals+t*twist/TAU,t);
      path.push(p);
    }
    curveMesh(canals,path,.008,mint,13,4);
    bulb(canals,mint,path[0],.021,1.32);
    // The short tips coil back over the outside of the bell.
    const curl=[],h=.12+.045*Math.cos(i*2.5);
    const start=point(u+twist/TAU,1);
    for(let j=0;j<=15;j++){
      const b=j/15*4.44,r=h*(1-Math.cos(b));
      curl.push([start[0]+r*Math.cos(a),start[1]-.084*Math.sin(b)+.19*j/15,start[2]+r*Math.sin(a)]);
    }
    curveMesh(tips,curl,.017,magenta,15,5);
    bulb(tips,mint,curl[15],.037,1.29);
    const length=.58+.34*(.5+.5*Math.cos(i*2.71+variant));
    const g=organ(root,'tendril');g.position.set(...start);g.userData.phase=i*.94;
    const tail=[];
    for(let j=0;j<=16;j++){
      const t=j/16,r=.083*Math.sin(6.2*t+i)*t;
      tail.push([Math.cos(a)*r,-length*t,Math.sin(a)*r+.062*t*t]);
    }
    curveMesh(g,tail,.012,thread,16,4);
    bulb(g,mint,tail[16],.027,1.68);
  }
  const edge=[];for(let j=0;j<=112;j++)edge.push(point(j/112,1));
  curveMesh(bell,edge,.017,mint,112,5);
  for(let i=0;i<6;i++){
    const a=TAU*i/6;
    bulb(bell,magenta,[.11*Math.cos(a),.31,.11*Math.sin(a)],.074,1.55);
    const arm=organ(root,'tendril');arm.position.set(.1*Math.cos(a),.23,.1*Math.sin(a));arm.userData.phase=i*.68;
    oralRuffle(arm,a,.82+.15*Math.sin(i*2.2),.097,i%2?thread:magenta,i);
  }
  mergeStaticChildren(canals);mergeStaticChildren(tips);mergeStaticChildren(bell);
  return root;
}

export function createFriedEggModel(variant=0){
  const root=new THREE.Group();root.name='friedEgg';root.userData.pulseSpeed=1.48;
  const bell=organ(root,'bell'),lobes=[16,20,12][variant];
  const cream=softLight('#fff5d6',.68),gold=softLight('#ffc157',.8);
  const violet=softLight(['#9152dc','#4342c5','#c153ba'][variant],.99);
  const point=(u,t)=>{
    const a=u*TAU,ruffle=Math.sin(a*lobes+.36*Math.cos(4*a));
    const radius=.778*Math.sin(t*1.61)*(1+.056*ruffle*t**4);
    const y=.194*(1-t**1.55)+(.06*ruffle+.024*Math.sin(a*4))*t**6;
    return [Math.cos(a)*radius,y,Math.sin(a)*radius];
  };
  mesh(bell,surface(104,22,point),bellSkin('#fff3bb','#fff1c1'),'scalloped-disc');
  const yolk=materials(['#f59618','#ffba12','#fa761d'][variant],{
    roughness:.23,emissive:'#ff7e08',emissiveIntensity:.21,vertexColors:true
  });
  const dome=surface(48,20,(u,t)=>{
    const r=[.357,.319,.392][variant]*Math.sin(t*2.08);
    return [Math.cos(u*TAU)*r,.16+.348*Math.cos(t*2.08),Math.sin(u*TAU)*r];
  },(p,u,t)=>mix(color('#fff4b6'),color('#ff763a'),t**1.8));
  mesh(bell,dome,yolk,'yolk-dome');
  const rim=[];for(let j=0;j<=124;j++)rim.push(point(j/124,1));
  curveMesh(bell,rim,.024,cream,124,6);
  for(let i=0;i<lobes;i++){
    const path=[];
    for(let j=0;j<=10;j++)path.push(point((i+.25)/lobes,.3+j*.063));
    curveMesh(bell,path,.011,gold,10,4);
  }
  const clubs=organ(root,'violet-clubs');
  for(let i=0;i<10;i++){
    const a=i/10*TAU,r=.256+.12*(i%2),g=organ(clubs,'tendril');
    g.position.set(Math.cos(a)*r,.1,Math.sin(a)*r);g.userData.phase=i*1.8;
    oralRuffle(g,a,.54+.1*Math.cos(2*a),.135,cream,i);
    for(let k=0;k<3;k++){
      const b=a+k*2.4,length=.37+.37*(.5+.5*Math.cos(i*3.43+k*2.4+variant));
      const end=[.14*Math.cos(b),-length,.14*Math.sin(b)];
      curveMesh(g,[[0,0,0],[.012,-.21,.03],[end[0]*.61,-length*.84,end[2]],end],.023,cream,9,5);
      bulb(g,k===2?gold:violet,end,k===2?.043:.061,1.22);
    }
    mergeStaticChildren(g);
  }
  mergeStaticChildren(bell);return root;
}
function plasticPalette(){return {sheet:plasticSheet(),fold:translucent('#e3ede0',.67,{roughness:.38}),ink:translucent('#769c95',.55,{roughness:.8})};}
function flutterGroup(root,position,phase){const g=new THREE.Group();g.position.set(...position);g.name='ribbon';g.userData.phase=phase;root.add(g);return g;}
export function createBagModel(variant=0){
  const root=new THREE.Group(),p=plasticPalette();root.name='bag';
  p.sheet.color.set(['#bfdcf1','#f9e2c3','#c3e5e4'][variant]);
  p.ink.color.set(['#39678d','#a44555','#2d7873'][variant]);
  const point=(u,v)=>{
    const a=u*TAU,b=v*Math.PI*.55,r=.65*Math.pow(Math.sin(b),.39);
    const fold=Math.pow(v,.75)*(.042*Math.sin(a*9+v*6+variant)+.021*Math.sin(a*17-v*8));
    const x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.63)*(r+fold);
    const y=.53*Math.cos(b)+.048*Math.cos(a*7+v*3)*v+.04*Math.sin(3*a)*Math.sin(b);
    const z=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.58)*(r+fold)*.6;
    return [x,y,z];
  };
  mesh(root,surface(72,32,point),p.sheet);
  const rim=[];for(let i=0;i<=100;i++)rim.push(point(i/100,1));curveMesh(root,rim,.009,p.fold,100,4);
  for(const side of [-1,1]){
    const loop=flutterGroup(root,[side*.31,-.06,0],side);
    const handle=surface(5,36,(u,t)=>{
      const a=t*Math.PI,w=(u-.5)*.115*(.88+.16*Math.sin(t*27));
      return [(.184+w)*Math.cos(a)+side*.034*Math.sin(a*3),-(.81+w)*Math.sin(a),
        .35*Math.cos(a)*Math.cos(a*2)+.045*Math.sin(4*a)+w*Math.sin(7*a)];
    });
    mesh(loop,handle,p.fold,side<0?'flat-handle-left':'flat-handle-right');
    const seam=[];for(let j=0;j<=26;j++)seam.push(point(side>0?.02:.52,.10+j/26*.90));const sealed=curveMesh(root,seam,.014,p.fold,28,4);if(side<0)sealed.name='sealed-edge';
  }
  for(let i=0;i<5;i++){
    const points=[];for(let j=0;j<=16;j++)points.push(point(.08+i*.18,.30+j/16*.65));curveMesh(root,points,.0035,p.fold,18,3);
  }
  const print=organ(root,'printed-mark');
  for(const face of [.25,.75])for(let i=0;i<3;i++){
    const pts=[];
    for(let j=0;j<=12;j++){
      const a=(i+j/16)*TAU/3;
      const [x,y,z]=point(face+.032*Math.cos(a),.64+.131*Math.sin(a));
      pts.push([x,y,z*1.01]);
    }
    curveMesh(print,pts,.016,p.ink,12,4);
  }
  mergeStaticChildren(root);mergeStaticChildren(print);return root;
}
export function createBalloonModel(variant=0){
  const root=new THREE.Group(),p=plasticPalette();root.name='balloon';
  const latex=translucent(['#ff8690','#ffbd6e','#93b8f4'][variant],.69,{roughness:.25,clearcoat:1});
  p.fold.color.set(['#ffe3dc','#fff4bf','#dae7ff'][variant]);
  const point=(u,v)=>{
    const a=u*TAU,b=v*Math.PI,r=Math.sin(b)*(.751-.388*v),wrinkle=.023*Math.sin(a*13+v*7)*v**4*Math.sin(b);
    return [Math.cos(a)*(r+wrinkle),.571*Math.cos(b)+.064,Math.sin(a)*(r+wrinkle)*.84];
  };
  mesh(root,surface(64,36,point),latex);
  const seam=[];for(let j=0;j<=50;j++)seam.push(point(.25,j/50));for(let j=50;j>=0;j--)seam.push(point(.75,j/50));curveMesh(root,seam,.009,p.fold,100,4).name='balloon-seam';
  const knot=mesh(root,new THREE.ConeGeometry(.089,.158,15),latex,'tied-knot');knot.position.y=-.533;
  const loop=mesh(root,new THREE.TorusGeometry(.071,.019,6,18),p.fold);loop.rotation.x=1.54;loop.position.y=-.502;
  for(let i=0;i<8;i++){
    const pts=[];for(let j=0;j<=7;j++)pts.push(point(i/8,.78+.176*j/7));
    curveMesh(root,pts,.006,p.fold,8,4);
  }
  const ribbon=flutterGroup(root,[0,-.54,0],1.8);
  mesh(ribbon,surface(4,48,(u,t)=>{
    const a=t*TAU*(1.45+.34*variant),r=(.112+.06*(u-.5))*Math.min(1,t*9);
    return [r*Math.sin(a),-.935*t+.049*(u-.5)*Math.sin(a*1.4),r*Math.cos(a)];
  }),p.fold,'balloon-ribbon');
  curveMesh(ribbon,[[0,0,0],[-.08,-.3,-.06],[.12,-.66,-.08],[.02,-1.02,.06]],.009,p.fold,26,4);
  mergeStaticChildren(root);return root;
}
export function createFilmModel(variant=0){
  const root=new THREE.Group(),p=plasticPalette();root.name='film';
  p.sheet.color.set(['#e1f4e8','#f8dfc5','#d9e6ff'][variant]);
  const point=(u,v)=>{
    const x=(u-.5)*1.4+.11*Math.sin(v*4+u*2),fold=Math.abs(Math.sin(x*6-v*2+variant));
    const y=.55-.78*v+.13*Math.sin(5*u+1.5*v)+.043*Math.sin(37*u)*v**6;
    const z=.16*fold+.083*Math.sin(11*u+4*v)-.26*x*x+.05*Math.sin(26*u-7*v);
    return [x,y,z];
  };mesh(root,surface(56,24,point),p.sheet);
  for(let i=0;i<5;i++){
    const s=.91-i*.197,ribbon=flutterGroup(root,point(s,1),i*.8);
    const length=.364+.315*(.5+.5*Math.sin(1.84*i+variant));
    const torn=surface(8,22,(u,v)=>{
      const edge=(u-.5)*(.258-.13*v)+.021*Math.sin(12*v+i);
      return [edge*Math.cos(v*2.3)+.095*Math.sin(v*6+i)*v,-v*length+.082*v**7*(Math.sin(11*u)-u),
        edge*Math.sin(v*2.3)+.071*Math.sin(v*5)];
    });
    mesh(ribbon,torn,p.sheet,i===0?'torn-edge':'');
  }
  for(let i=0;i<5;i++){const pts=[];for(let j=0;j<=16;j++)pts.push(point(.26+((i*2)%5-1)*.18+.03*Math.sin(j*.4),j/16));const fold=curveMesh(root,pts,.009,p.fold,22,4);if(i===0)fold.name='film-crease';}
  mergeStaticChildren(root);return root;
}
export function createGloveModel(variant=0){
  const root=new THREE.Group(),p=plasticPalette();root.name='glove';
  p.sheet.color.set(['#b8ddff','#fff2d6','#e3d2ff'][variant]);p.sheet.opacity=.55;
  p.fold.color.set(['#89b3ed','#f4c895','#b799df'][variant]);
  // Flattened rectangular palm and a lateral thumb read as a hand up close.
  const palm=surface(64,32,(u,v)=>{
    const a=u*TAU,b=v*Math.PI,r=Math.pow(Math.sin(b),.36),x=Math.cos(a);
    return [Math.sign(x)*Math.pow(Math.abs(x),.48)*.37*r,.20+.36*Math.cos(b),Math.sin(a)*r*.115+.008*Math.sin(v*19)*r];
  });mesh(root,palm,p.sheet,'flat-palm');
  const cuff=new THREE.Mesh(new THREE.TorusGeometry(.274,.027,6,48),p.fold);cuff.name='rolled-cuff';cuff.rotation.x=Math.PI/2;cuff.position.y=.599;cuff.scale.set(1,.52,1);root.add(cuff);
  mesh(root,surface(40,8,(u,t)=>{
    const a=TAU*u,w=.28-.036*Math.sin(Math.PI*t)+.017*Math.cos(a*6+t*2);
    return [w*Math.cos(a),.41+.18*t,.51*w*Math.sin(a)];
  }),p.sheet,'glove-wrist');
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.19,finger=flutterGroup(root,[x,-.09,.01],i*.9),length=[.56,.77,.73,.57][i];
    const geom=surface(18,22,(u,v)=>{
      const a=u*TAU,r=.088*Math.pow(Math.sin(Math.PI*(.32+v*.68)),.31);
      const curl=.027*Math.sin(7*v+variant+i)*v;
      return [Math.cos(a)*r+x*.37*v+curl,-length*v,.044*Math.sin(v*4)+Math.sin(a)*r*.68];
    });mesh(finger,geom,p.sheet,`glove-finger-${i+1}`);
    curveMesh(finger,[[.055,0,.03],[.065,-length*.5,.05],[.025,-length*.96,.01]],.004,p.fold,16,4);
  }
  const thumb=flutterGroup(root,[-.32,.24,.01],3.2);curveMesh(thumb,[[0,0,0],[-.18,-.06,.01],[-.31,-.20,.035],[-.29,-.36,.045]],.083,p.sheet,22,10).name='side-thumb';
  ellipsoid(thumb,p.sheet,[-.29,-.36,.045],[.082,.082,.065]);
  curveMesh(root,[[-.29,.19,.11],[-.15,.13,.123],[.03,.12,.125],[.24,.17,.11]],.006,p.fold,20,4).name='palm-crease';
  for(let i=0;i<3;i++)curveMesh(root,[[-.22+i*.19,.36,.10],[-.20+i*.19,.24,.12],[-.24+i*.19,.02,.11]],.0035,p.fold,14,4);
  mergeStaticChildren(root);return root;
}
export function createBottleModel(variant=0){
  const root=new THREE.Group();root.name='bottle';
  const plastic=translucent('#b1ebfb',.45,{roughness:.18}),edge=translucent('#e1eee4',.74);
  const tone=['#227ccb','#1a9c82','#e76048'][variant],ink=translucent(tone,.88,{roughness:.45});
  const point=(u,v)=>{
    const a=u*TAU,r=.13+.223*THREE.MathUtils.smoothstep(v,.127,.337)-.059*THREE.MathUtils.smoothstep(v,.906,1.);
    const dent=v>.30&&v<.89?.018*Math.sin(a*5+v*13+variant):0;
    const flutes=THREE.MathUtils.smoothstep(v,.8,1.)*.031*Math.cos(5*a);
    const w=r+dent+flutes;
    return [Math.cos(a)*w,.68-1.30*v+flutes,Math.sin(a)*w*.94];
  };
  mesh(root,surface(48,40,point),plastic,'bottle-body');
  const cap=mesh(root,new THREE.CylinderGeometry(.156,.156,.153,32),materials(tone,{roughness:.44}),'screw-cap');cap.position.y=.70;
  const ridges=materials(tone);ridges.color.multiplyScalar(1.5);
  for(let i=0;i<22;i++){
    const a=i/22*TAU;
    curveMesh(cap,[[Math.cos(a)*.155,-.059,Math.sin(a)*.155],[Math.cos(a)*.155,.063,Math.sin(a)*.155]],.006,ridges,2,4);
  }
  for(const v of [.088,.109,.36,.405,.75,.8,.85,.9]){
    const pts=[];for(let i=0;i<=48;i++)pts.push(point(i/48,v));
    curveMesh(root,pts,v<.12?.015:.009,v<.12?ink:edge,48,4);
  }
  mesh(root,surface(48,10,(u,v)=>{const p=point(u,.446+v*.26);p[0]*=1.012;p[2]*=1.012;return p;}),ink,'bottle-label');
  mesh(root,surface(48,3,(u,t)=>{
    const p=point(u,.538+.037*Math.sin(TAU*u*3+variant)+.046*t);
    return [p[0]*1.033,p[1],p[2]*1.033];
  }),edge,'bottle-print');
  mesh(root,surface(48,8,(u,t)=>{
    const p=point(u,1);return [p[0]*(1-t),p[1]+.08*t,p[2]*(1-t)];
  }),plastic,'bottle-base');
  mergeStaticChildren(cap);mergeStaticChildren(root);return root;
}
export function createCupModel(variant=0){
  const root=new THREE.Group();root.name='cup';
  const plastic=translucent('#d9eef1',.47,{roughness:.24}),rimMat=translucent('#f7f2df',.87);
  const printMat=materials(['#e85059','#2f9f98','#8e6fd1'][variant],{roughness:.43,side:THREE.DoubleSide});
  const point=(u,v)=>{const a=u*TAU,r=.29+.194*v+.006*Math.sin(a*24);return [Math.cos(a)*r,.46-.82*v,Math.sin(a)*r];};
  mesh(root,surface(48,16,point),plastic,'rigid-cup');
  const base=mesh(root,new THREE.CircleGeometry(.29,40),plastic,'cup-base');base.rotation.x=-Math.PI/2;base.position.y=.46;
  const rim=mesh(root,new THREE.TorusGeometry(.482,.036,8,56),rimMat,'rolled-rim');rim.rotation.x=Math.PI/2;rim.position.y=-.36;
  const lidHeight=[.142,.21,.094][variant];
  mesh(root,surface(48,14,(u,v)=>{
    const a=u*TAU,r=.484*Math.cos(v*1.571);
    return [Math.cos(a)*r,-.364-lidHeight*Math.sin(v*1.571),Math.sin(a)*r];
  }),rimMat,'snap-on-lid');
  for(const [r,y] of [[.29,.44],[.454,-.322],[.487,-.402]]){
    const rib=mesh(root,new THREE.TorusGeometry(r,.012,5,44),rimMat);
    rib.position.y=y;rib.rotation.x=Math.PI/2;
  }
  mesh(root,surface(48,6,(u,v)=>{
    const p=point(u,.356+v*.25+.019*Math.sin(u*TAU*4));return [p[0]*1.018,p[1],p[2]*1.018];
  }),printMat,'printed-band');
  for(let i=0;i<12;i++){
    const p=point(i/12,.48);bulb(root,rimMat,[p[0]*1.033,p[1],p[2]*1.033],.031);
  }
  const tip=[.43,-.91+.033*variant,.06];
  curveMesh(root,[[.12,.28,.06],[.12,-.62,.06],[.153,-.777,.06],tip],.044,printMat,30,9).name='bent-straw';
  for(let i=0;i<5;i++){
    const ring=mesh(root,new THREE.TorusGeometry(.045,.006,4,12),rimMat);
    ring.position.set(.11+.002*i,-.643-i*.019,.06);ring.rotation.x=Math.PI/2;
  }
  mergeStaticChildren(root);return root;
}
export function createMaskModel(variant=0){
  const root=new THREE.Group();root.name='mask';
  const cloth=translucent(['#83c9ea','#89d5cb','#e4bde0'][variant],.91,{roughness:.86,clearcoat:0});
  const seam=translucent('#e4efec',.94,{roughness:.75,clearcoat:0});
  const point=(u,v)=>{
    const x=(u-.5)*1.04,y=(v-.5)*.62+.037*Math.sin(u*Math.PI)*Math.sin(v*TAU-.83);
    const z=.162*Math.cos(x*2.78)+.048*Math.sin(v*Math.PI*6+.82*Math.sin(v*Math.PI*6))+.018*Math.sin(u*8+v*3);
    return [x,y,z];
  };
  mesh(root,surface(32,42,point),cloth,'pleated-panel');
  for(let i=0;i<3;i++){
    const pts=[];for(let j=0;j<=24;j++)pts.push(point(j/24,.19+i*.27));curveMesh(root,pts,.008,seam,24,4).name=`mask-pleat-${i+1}`;
  }
  for(const v of [0,1]){
    const pts=[];for(let i=0;i<=24;i++)pts.push(point(i/24,v));curveMesh(root,pts,.017,seam,24,5);
    for(let i=0;i<21;i++)bulb(root,seam,point((i+.5)/21,.062+.876*v),.009,.61);
  }
  for(const side of [-1,1]){
    const seamEdge=[];for(let i=0;i<=30;i++)seamEdge.push(point(side>0?1:0,i/30));
    curveMesh(root,seamEdge,.02,seam,30,5);
    const loop=flutterGroup(root,[side*.51,.16,.025],side);
    curveMesh(loop,[[0,.097,0],[side*.25,.08,.015],[side*.34,-.17,.035],[side*.26,-.41,.055],[side*.13,-.48,.025],[0,-.41,0]],.021,seam,28,6).name=side<0?'ear-loop-left':'ear-loop-right';
  }
  curveMesh(root,[point(.21,.99),point(.5,.99),point(.79,.99)],.024,translucent('#b8c6c5',.86),18,5).name='nose-wire';
  mergeStaticChildren(root);return root;
}
export function createWrapperModel(variant=0){
  const root=new THREE.Group();root.name='wrapper';
  const bright=['#fe5357','#39c9d5','#9e54e3'][variant];
  const dark=['#981e63','#1477ae','#602287'][variant];
  const stripe=['#ffeb80','#f6fdc8','#ffbd63'][variant];
  const foil=new THREE.MeshPhysicalMaterial({roughness:.31,metalness:.18,clearcoat:.74,clearcoatRoughness:.26,side:THREE.DoubleSide,vertexColors:true});
  const gold=materials(stripe,{roughness:.28,metalness:.17,side:THREE.DoubleSide});
  const pinch=[.101,.083,.115][variant],turn=[1.36,-1.66,1.95][variant];
  const stamp=organ(root,'crimped-seal');
  const tone=(p,u,t)=>mix(color(dark),color(bright),.74+.23*Math.sin(u*TAU*8+t*4));
  const body=(u,t)=>{
    const a=u*TAU+.31*Math.cos(t*Math.PI);
    const r=pinch+.233*Math.sin(t*Math.PI)**.65+.008*Math.cos(a*8+t*4);
    return [.93*(t-.5),r*Math.cos(a),.84*r*Math.sin(a)];
  };
  mesh(root,surface(48,30,body,tone),foil,'foil-body');
  // Stripes are wrapped over the actual crumpled centre, in the same UV space.
  for(let i=0;i<5;i++){
    mesh(root,surface(36,3,(u,v)=>{
      const p=body(u,.079+.19*i+.031*v+.037*Math.cos(u*TAU-variant));
      return [p[0],p[1]*1.018,p[2]*1.018];
    }),gold);
  }
  const ends=organ(root,'twisted-ends');
  for(const side of [-1,1]){
    const flare=(u,t)=>{
      const a=TAU*u,crease=Math.sin(a*8+side*variant*.46),spin=a+side*t*turn;
      const r=pinch+.212*t**1.4+(.013+.035*t)*crease;
      const jagged=.026*Math.cos(16*a)*t**7;
      return [side*(.448+t*.455+jagged),r*Math.cos(spin)+.04*Math.sin(t*3.2)*side,.66*r*Math.sin(spin)];
    };
    mesh(ends,surface(64,19,flare,tone),foil);
    mesh(stamp,surface(64,4,(u,t)=>{
      const p=flare(u,.88+.106*t);
      return [p[0],p[1]*1.019,p[2]*1.019];
    }),gold);
    const crimp=mesh(root,new THREE.TorusGeometry(pinch+.012,.017,5,28),gold);
    crimp.rotation.y=Math.PI/2;crimp.position.x=side*.471;
  }
  mergeStaticChildren(root);mergeStaticChildren(stamp);
  return root;
}
export function createSixPackModel(variant=0){
  const root=new THREE.Group();root.name='sixPack';
  const loops=organ(root,'six-loops');
  const plastic=translucent(['#c2edee','#dadeff','#f1e5ca'][variant],.69,{roughness:.23});
  const edge=translucent('#ecfcff',.81,{roughness:.34});
  const bend=[.13,-.24,.2][variant],curl=[.06,.12,-.106][variant];
  const warp=(x,y,z=0)=>[x+.041*Math.sin(5*y),y+.069*Math.sin(x*4.6+variant),z+bend*Math.sin(x*3.9)+curl*Math.sin(y*4.9)];
  for(const row of [-1,1])for(let col=-1;col<=1;col++){
    const ring=(u,v)=>{
      const a=TAU*u,r=.227+.052*v;
      return warp(.518*col+Math.cos(a)*r,.247*row+.95*Math.sin(a)*r,.014*Math.sin(v*Math.PI));
    };
    mesh(loops,surface(36,5,ring),plastic);
    const outline=[];for(let j=0;j<=32;j++)outline.push(ring(j/32,0));
    curveMesh(loops,outline,.009,edge,32,4);
  }
  // Rounded joins and a torn pull tab keep the six openings legible.
  for(const x of [-.258,.258])for(const y of [-.25,.25]){
    bulb(loops,edge,warp(x,y),.04,1.42);
  }
  const ribbon=flutterGroup(root,warp(.616,-.449),1+variant);
  mesh(ribbon,surface(7,12,(u,v)=>{
    const w=(u-.5)*(.106-.033*v);
    return [w+.128*Math.sin(4.28*v),-.33*v+.034*Math.sin(17*u)*v**5,.079*Math.sin(v*4.5)+w*v];
  }),plastic,'torn-link');
  mergeStaticChildren(loops);return root;
}
function varyTarget(root,type,variant){
  root.userData.variant=variant;if(!variant)return root;
  const dimensions={
    jelly:[[1.09,.83,.94],[.91,1.12,1.06]],moon:[[1.10,.86,.96],[.91,1.10,1.05]],
    compass:[[1.08,.89,.95],[.92,1.09,1.06]],flowerHat:[[1.04,.9,.88],[.91,1.14,1.1]],
    friedEgg:[[1.13,.83,.97],[.92,1.14,1.07]],bag:[[.88,1.16,1.06],[1.11,.88,.87]],
    balloon:[[.91,1.15,.93],[1.09,.89,1.06]],film:[[1.08,.92,.91],[.92,1.13,1.07]],
    glove:[[1.06,.93,.9],[.92,1.12,1.08]],bottle:[[1.10,.87,.83],[.91,1.08,1.04]],
    cup:[[1.09,.88,.94],[.91,1.13,1.05]],mask:[[1.08,.88,.90],[.91,1.12,1.08]],
    wrapper:[[.9,1.23,1.16],[1.05,.92,1.18]],sixPack:[[.95,1.15,1.08],[1.07,.9,.87]]
  }[type][variant-1];
  const [sx,sy,sz]=dimensions;
  if(root.userData.guidePins)root.userData.guidePins=root.userData.guidePins.map(([x,y,z])=>[x*sx+(variant===1?.055:-.045)*y*y,y*sy,z*sz+Math.sin(y*3+x*2)*.025*variant]);
  root.traverse(o=>{
    if(o!==root)o.position.multiply(new THREE.Vector3(sx,sy,sz));
    if(!o.isMesh)return;
    o.geometry=o.geometry.clone();const p=o.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x*sx+(variant===1?.055:-.045)*y*y,y*sy,z*sz+Math.sin(y*3+x*2)*.025*variant);
    }
    p.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();
  });
  // Different lengths and curls retain the defining handles, knot, torn edge or fingers.
  let index=0;root.traverse(child=>{if(['ribbon','tendril'].includes(child.name)){
    child.scale.y=.88+.20*(.5+.5*Math.sin(index*2.3+variant));child.userData.phase+=variant*.73;index++;
  }});
  return root;
}
export function createTargetModels(variant=0){
  const selected=Number.isInteger(variant)&&variant>=0&&variant<VARIANT_COUNT?variant:0;
  const models={
    jelly:createJellyModel(selected),moon:createMoonModel(selected),compass:createCompassModel(selected),
    flowerHat:createFlowerHatModel(selected),friedEgg:createFriedEggModel(selected),
    bag:createBagModel(selected),balloon:createBalloonModel(selected),film:createFilmModel(selected),
    glove:createGloveModel(selected),bottle:createBottleModel(selected),cup:createCupModel(selected),
    mask:createMaskModel(selected),wrapper:createWrapperModel(selected),sixPack:createSixPackModel(selected)
  };
  const clues={
    jelly:['outer-membrane','oral-arms'],moon:['four-horseshoes','moon-fringe'],
    compass:['compass-stripes','compass-oral-arms'],
    flowerHat:['floral-canals','curled-tips'],friedEgg:['yolk-dome','violet-clubs'],
    bag:['flat-handle-right','sealed-edge'],balloon:['tied-knot','balloon-seam'],
    film:['torn-edge','film-crease'],glove:['glove-finger-2','rolled-cuff'],
    bottle:['screw-cap','bottle-label'],cup:['rolled-rim','bent-straw'],
    mask:['mask-pleat-2','ear-loop-right'],
    wrapper:['twisted-ends','crimped-seal'],sixPack:['six-loops','torn-link']
  };
  const pins={
    jelly:[[.40,.25,.40],[.12,-.83,.12]],moon:[[.22,.17,.18],[.69,-.09,.20]],
    compass:[[.30,.35,.36],[.12,-.70,.12]],
    flowerHat:[[.23,.44,.38],[.63,.13,.38]],friedEgg:[[.03,.46,.15],[.23,-.47,.19]],
    bag:[[.44,-.54,.04],[-.55,.10,.10]],balloon:[[0,-.49,0],[0,.12,.46]],
    film:[[.52,-.48,0],[-.37,.22,.07]],glove:[[-.11,-.48,.04],[0,.595,.05]],
    bottle:[[0,.70,.12],[.10,-.06,.32]],cup:[[.40,-.36,.15],[.17,-.78,.06]],
    mask:[[0,-.02,.10],[.81,-.08,.04]],
    wrapper:[[-.49,.07,.08],[.86,.12,.1]],sixPack:[[-.3,.28,.04],[.68,-.59,.07]]
  };
  for(const [type,model] of Object.entries(models)){
    model.userData.kind=isFood(type)?'food':'trash';model.userData.clueNames=clues[type];model.userData.guidePins=pins[type];
    varyTarget(model,type,selected);
  }return models;
}

export function createDistantTurtle(){
  const root=new THREE.Group(),skin=materials('#486e71'),fins=[];
  mesh(root,surface(48,20,shellShape),skin);ellipsoid(root,skin,[0,0,-1.8],[.29,.23,.52]);
  for(const side of [-1,1]){
    const fin=new THREE.Group();fin.position.set(side*.85,-.1,-.7);fin.userData.side=side;mesh(fin,finGeometry(side),skin);root.add(fin);fins.push(fin);
    const rear=mesh(root,finGeometry(side,true),skin);rear.position.set(side*.65,-.15,1.1);
  }
  root.userData.fins=fins;return root;
}

export function animateJelly(root,time,phase=0){
  const pulse=time*(root.userData.pulseSpeed||2.15)+phase;
  const bell=root.getObjectByName('bell'),contract=.5+.5*Math.sin(pulse);
  const force=root.name==='friedEgg'?.065:root.name==='compass'?.124:.094;
  const edgeScale=1-contract*force,lift=1+contract*force*1.23;
  if(bell)bell.scale.set(edgeScale,lift,edgeScale);
  root.traverse(child=>{
    if(child.name!=='tendril')return;
    child.userData.baseX??=child.position.x;child.userData.baseZ??=child.position.z;child.position.x=child.userData.baseX*edgeScale;child.position.z=child.userData.baseZ*edgeScale;
    const a=child.userData.phase+phase;
    const splay=.18*Math.sin(pulse-.71);
    child.rotation.z=Math.sin(time*1.65+a)*.12+splay*child.userData.baseX;
    child.rotation.x=Math.cos(time*1.43+a)*.10-splay*child.userData.baseZ;
    child.userData.baseY??=child.position.y;
    child.position.y=child.userData.baseY*lift;
  });
}
