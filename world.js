import {makeRadiance,lightTide} from './radiance.js?v=4.0.0-release';
import {makeSpecimen} from './specimens.js?v=4.0.0-release';
import {coursePose,station,anchor,berth} from './course.js?v=4.0.0-release';
import * as THREE from './vendor/three.module.js';
import {ABSORB_RADIUS,MOUTH_Z} from './rules.js?v=4.0.0-release';
import {isFood} from './catalog.js?v=4.0.0-release';
import {createTurtleModel,createTargetModels,createDistantTurtle,createPaddleMaterial,animateTurtle,animateJelly} from './models.js?v=4.0.0-release';
import {makeShallows,makeSeagrassBank,makeCoralGarden,makeSand,makeParticles,makeFish,makeOutcrops,makeReefPassage} from './habitat.js?v=4.0.0-release';
import {VICTORY_SECONDS,SPECIAL_VICTORY_SECONDS,victoryPose,coralVictoryPose,createVictoryBubbles,createVictoryLight,createCoralCelebration,createVictoryStage} from './victory.js?v=4.0.0-release';
export {createTargetModels} from './models.js?v=4.0.0-release';

import {makeWaterSurface,makeLightShafts} from './lighting.js?v=4.0.0-release';
import {createFauna,ROUTE_SPEED} from './fauna.js?v=4.0.0-release';
import {createThermal} from './thermal.js?v=4.0.0-release';
import {createWaterway} from './waterway.js?v=4.0.0-escape';
import {createCurrent} from './current.js?v=4.0.0-release';
import {createWake,createVeilfin,prepareVeilfin} from './veilfin.js?v=4.0.0-release';
import {prepareFace} from './leviathan.js?v=4.0.0-release';
import {ABYSS_SECONDS,DIVE_DURATIONS} from './endless.js?v=4.0.0-escape';
import {createAbyss} from './abyss.js?v=4.0.0-escape';
import {createDescent} from './descent.js?v=4.0.0-release';

const flatPlastic=new Set(['bag','film','mask','glove','wrapper','sixPack']);


const C=THREE;
// Cap oversized mobile drawing buffers independently of CSS viewport size.
// Re-evaluate after rotation and fullscreen, preserving the manual HQ switch.
function drawingRatio(high=true,adaptive=false){
  const mobile=globalThis.matchMedia?.('(pointer:coarse)')?.matches;
  const cap=mobile?1.6e6:5.2e6;
  const scale=Math.sqrt(cap/Math.max(1,innerWidth*innerHeight));
  const base=Math.min(devicePixelRatio,high?1.75:1,Math.max(.75,scale));
  return adaptive?Math.max(.65,.75*base):base;
}
const clamp=C.MathUtils.clamp;
const smooth=(a,b,t)=>C.MathUtils.lerp(a,b,1-Math.exp(-t));
const GAME_LAYER=0,VICTORY_LAYER=1;
const shareWithVictory=object=>object.traverse(child=>child.layers.enable(VICTORY_LAYER));

export class OceanWorld {
  constructor(container){
    this.renderer=new C.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(drawingRatio());this.renderer.setSize(innerWidth,innerHeight);
    this.renderer.outputColorSpace=C.SRGBColorSpace;this.renderer.toneMapping=C.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.08;
    container.appendChild(this.renderer.domElement);
    this.scene=new C.Scene();this.scene.background=new C.Color('#449caa');this.scene.fog=new C.FogExp2('#449caa',.017);
    this.camera=new C.PerspectiveCamera(48,innerWidth/innerHeight,.1,320);this.camera.position.set(0,3.8,13);
    const ambient=new C.HemisphereLight('#e4f5ff','#5e7880',1.75);this.scene.add(ambient);this.ambient=ambient;
    const sun=new C.DirectionalLight('#fff0d3',2.7);sun.position.set(-7,14,3);this.scene.add(sun);this.sun=sun;
    const rim=new C.DirectionalLight('#b5e7ff',2.05);rim.position.set(6,5,-12);this.scene.add(rim);this.rim=rim;
    // Keep the light count stable. A new light mid-swim changes every lit
    // material's shader, which used to hitch on the first volcanic warning.
    this.ventLight=new C.PointLight(0xff5420,0,12,1.62);this.scene.add(this.ventLight);
    const bounce=new C.DirectionalLight('#e3f5e3',.8);bounce.position.set(0,-3,6);this.scene.add(bounce);this.bounce=bounce;
    this.turtle=createTurtleModel('leatherback');this.turtleSpecies='leatherback';this.turtleCache=new Map([['leatherback',this.turtle]]);this.scene.add(this.turtle);
    this.meshPool=new Map();this.guideCache=new Map();this.specimens=new Map();this._mouthVector=new C.Vector3();this.mainFrameValid=false;this.lastFrozen=false;this.adaptiveQuality=false;
    this.mode='home';this.time=0;this.homeBlend=1;this.targets=[];this.nextId=1;this.biteTime=0;
    this.timeUniform={value:0};this.scrollUniform={value:0};
    this.radiance=makeRadiance();
    this.variants=[createTargetModels(0),createTargetModels(1),createTargetModels(2)];this.targetModels=this.variants[0];this.reflections=new Set();
    for(const list of this.variants)for(const name of ['bag','film','glove'])list[name].traverse(m=>{
      const light=m.material?.userData.reflection?.value;
      if(light){this.reflections.add(light);m.material.userData.tidal=this.radiance;}
    });
    this.decor=[];this.clusters=[];
    this.palette=['#1083ad','#0c6166','#124688'].map(c=>new C.Color(c));this.waterColour=this.palette[0].clone();this.happyTime=0;
    this.sand=makeSand(this.timeUniform,this.scrollUniform);this.scene.add(this.sand);
    this.sandPalette=['#ead095','#648257','#8288ae'].map(c=>new C.Color(c));
    this.surface=makeWaterSurface(this.timeUniform,this.scrollUniform);this.scene.add(this.surface);
    this.rays=makeLightShafts(this.timeUniform);this.scene.add(this.rays);
    this.biomes=[];this.biomeWeights=[1,0,0];
    const builders=[makeShallows,makeSeagrassBank,makeCoralGarden];
    for(let stage=0;stage<3;stage++){
      const biome=new C.Group();biome.name=['warm-shallows','seagrass-corridor','coral-garden'][stage];biome.userData.stage=stage;biome.position.y=-4.22;
      for(let i=0;i<14;i++){
        const bank=builders[stage](130+stage*79+i*17,this.timeUniform),side=i%2?1:-1;
        bank.position.set(side*([9.6,9.2,9.1][stage]+(i%3)*.65),0,14-i*7.8+Math.sin(i*3.1)*1.5);
        bank.userData.z0=bank.position.z;bank.userData.x0=bank.position.x;
        bank.rotation.y=bank.userData.spin=i*1.371;bank.scale.setScalar(stage===0?1:1+(i%3)*.08);bank.userData.stage=stage;
        biome.add(bank);this.clusters.push(bank);
      }
      biome.visible=stage===0;this.scene.add(biome);this.biomes.push(biome);
    }
    this.ridge=makeOutcrops();this.scene.add(this.ridge);
    this.passage=makeReefPassage(this.scene,this.timeUniform,this.scrollUniform);
    this.particles=makeParticles();this.scene.add(this.particles);
    this.victoryBubbles=createVictoryBubbles();this.scene.add(this.victoryBubbles.mesh);
    this.coralCelebration=createCoralCelebration();this.scene.add(this.coralCelebration.mesh);
    this.victoryGlow=createVictoryLight();this.scene.add(this.victoryGlow);
    this.victoryFill=new C.DirectionalLight('#fff0d3',0);
    this.victoryFill.position.set(8,11,6);this.scene.add(this.victoryFill);
    this.coralRim=new C.DirectionalLight('#f1a0ad',0);
    this.coralRim.position.set(-6,12,-7);this.scene.add(this.coralRim);
    // Only the player and lights cross over. Even an object spawned in the
    // last simulation tick is excluded from the entire orbit and portrait.
    this.victoryStage=createVictoryStage(this.passage.arches[0]);
    this.scene.add(this.victoryStage.mesh);
    for(const object of [ambient,sun,rim,bounce,this.victoryFill,this.coralRim,this.turtle])shareWithVictory(object);
    for(const object of [this.victoryStage.mesh,this.coralCelebration.mesh,this.victoryBubbles.mesh,this.victoryGlow]){
      object.traverse(child=>child.layers.set(VICTORY_LAYER));
    }
    this.coralWater=new C.Color('#073775');
    this.coralHighlight=new C.Color('#186383');
    this.victoryStart=null;this.victoryEnd=null;
    this.fish=makeFish(this.timeUniform);this.scene.add(this.fish);this.fishDummy=new C.Object3D();
    this.distantTurtles=[createDistantTurtle(),createDistantTurtle()];this.distantTurtles.forEach(t=>this.scene.add(t));
    for(let i=0;i<5;i++){
      const j=this.targetModels.jelly.clone(true);j.position.set(i%2?6.7+i*.65:-7.5-i*.5,1.4+(i%3)*1.2,-9-i*7);j.scale.setScalar(.5+(i%2)*.16);this.scene.add(j);this.decor.push(j);
    }
    this.createCaptureEffect();this.createShadow();this.createGuide();this.createSwimmerView();
    this.frame=new C.Group();this.frame.name='traveller';this.scene.add(this.frame);
    this.frame.add(this.turtle,this.camera,this.ring,this.bitePulse,this.mealSpark,this.shadow,...this.alerts);
    this.routeRotation=new C.Quaternion();this.routeAxis=new C.Vector3(0,1,0);
    window.addEventListener('resize',()=>this.resize());this.resize();
  }
  createSwimmerView(){
    // Reuse the selected animal's flexing paddle meshes, with a near camera
    // rig so even the narrow portrait layout keeps the centre unobstructed.
    this.scene.add(this.camera);
    const rig=this.swimmerView=new C.Group();rig.visible=false;this.camera.add(rig);
    this.paddleSkin=createPaddleMaterial();
    this.paddles=this.turtle.userData.fins.map(fin=>{
      const pivot=new C.Group(),blade=fin.userData.blade.clone();
      blade.material=this.paddleSkin;blade.scale.z=1.28;
      pivot.add(blade);rig.add(pivot);return {pivot,blade};
    });
    const g=new C.BufferGeometry(),p=new C.BufferAttribute(new Float32Array(36*3),3);
    g.setAttribute('position',p);
    const mat=new C.ShaderMaterial({
      uniforms:{uSize:{value:1}},transparent:true,depthWrite:false,
      vertexShader:`uniform float uSize;varying float fade;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          gl_PointSize=(5.+.19*float(gl_VertexID%29))*uSize;
          fade=smoothstep(.25,.76,abs(position.x))*(1.-smoothstep(.96,1.2,abs(position.x)));
        }`,
      fragmentShader:`varying float fade;
        void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);
          float rim=smoothstep(.58,.87,r)*(1.-smoothstep(.87,1.,r));
          float light=1.-smoothstep(.10,.48,length(q+vec2(.37,.36)));
          gl_FragColor=vec4(.80,1.,1.,fade*(.26*rim+.6*light));}`});
    const bubbles=this.wake=new C.Points(g,mat);bubbles.frustumCulled=false;rig.add(bubbles);
    this.wakeTime=0;
    // The amber alert is deliberately independent of the target mesh:
    // pooled replicas and specimens in the field guide stay unmodified.
    const alertGeometry=new C.PlaneGeometry(1,1);
    const alertMaterial=new C.ShaderMaterial({
      transparent:true,depthWrite:false,depthTest:false,
      vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 st;void main(){
        vec2 q=2.*st-1.;float r=length(q);
        float mark=min(length(vec2(q.x,max(0.,abs(q.y-.16)-.24))),length(q+vec2(0.,.39)));
        float dark=max(smoothstep(.75,.82,r),1.-smoothstep(.105,.155,mark));
        gl_FragColor=vec4(mix(vec3(1.,.75,.16),vec3(.21,.105,.035),dark),1.-smoothstep(.92,1.,r));}`});
    this.alerts=Array.from({length:6},()=>{
      const marker=new C.Mesh(alertGeometry,alertMaterial);
      marker.visible=false;marker.renderOrder=12;this.scene.add(marker);return marker;
    });
  }
  updatePaddles(enabled,model,dt){
    this.swimmerView.visible=enabled;
    this.swimmerView.rotation.z=0;
    if(!enabled)return;
    const pigment=this.paddleSkin.userData.uniforms;
    pigment.paddleKind.value=this.turtleSpecies==='leatherback'?0:this.turtleSpecies==='green'?1:this.turtleSpecies==='hawksbill'?2:3;
    pigment.paddleTime.value=this.time; pigment.paddleDepth.value=model.stage??0;
    const halfHeight=.48*Math.tan(C.MathUtils.degToRad(this.camera.fov*.5));
    const aspect=this.camera.aspect;
    this.swimmerView.position.set(0,0,-.48);
    this.swimmerView.scale.set(halfHeight*aspect,halfHeight,.48);
    const bite=Math.sin(Math.PI*this.biteTime/.48);
    this.turtle.userData.fins.forEach((fin,i)=>{
      const {pivot,blade}=this.paddles[i],side=fin.userData.side;
      blade.geometry=fin.userData.blade.geometry;
      const lift=fin.rotation.z*side;
      const compact=aspect<1;
      // The wrists start below and outside the frame. Roll inward at
      // the top of a stroke so we see the tips instead of a cut shoulder.
      pivot.position.set(side*1.1,-1.095+.035*bite,.014);
      pivot.rotation.set(0,Math.PI,-side*(.55+lift*.56+.085*bite),'ZXY');
      blade.rotation.x=-1.24+fin.rotation.x;
      blade.rotation.y=fin.rotation.y*.34;
      pivot.scale.set(compact?.329:.374,compact?.202:.278,.171);
    });
    this.wake.visible=this.highQuality&&(model.moving||this.biteTime>0);
    if(!this.wake.visible)return;
    const p=this.wake.geometry.attributes.position;
    this.wakeTime+=dt*(.5+model.speed*.048+Math.hypot(model.vx,model.vy)*.06+bite);
    this.wake.material.uniforms.uSize.value=Math.min(1.7,innerHeight/760*devicePixelRatio);
    for(let i=0;i<p.count;i++){
      const age=(i*.397+this.wakeTime*(.62+(i%5)*.045))%1;
      p.setXYZ(i,(i%2?1:-1)*(.4+.73*age+.05*Math.sin(i*2.52)),.73*Math.cos(i*2.2)+.24*age,0);
    }
    p.needsUpdate=true;
  }
  createCaptureEffect(){
    const material=new C.MeshBasicMaterial({color:'#dcfff0',transparent:true,opacity:.18,depthWrite:false});
    // Four quiet arcs suggest a collection zone without an aiming reticle over the animal.
    this.ring=new C.Group();for(let i=0;i<4;i++){
      const arc=new C.Mesh(new C.TorusGeometry(ABSORB_RADIUS,.015,5,22,Math.PI*.30),material);arc.rotation.z=i*Math.PI/2+.17;this.ring.add(arc);
    }this.ringMaterial=material;this.ring.visible=false;this.scene.add(this.ring);
    this.bitePulse=new C.Mesh(new C.TorusGeometry(.35,.011,6,66),new C.MeshBasicMaterial({color:'#f7f2bc',transparent:true,opacity:.8,depthWrite:false}));this.bitePulse.visible=false;this.scene.add(this.bitePulse);
    const particles=new C.BufferGeometry(),positions=new Float32Array(18*3);particles.setAttribute('position',new C.BufferAttribute(positions,3));
    const spark=new C.PointsMaterial({color:'#f4efd4',size:.045,transparent:true,opacity:0,depthWrite:false});
    spark.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 q=gl_PointCoord*2.-1.;
        float r=length(q);
        if(r>1.)discard;
        float glint=1.-smoothstep(.0,.57,r);
        diffuseColor.a*=max(glint,(1.-smoothstep(.52,.98,r))*smoothstep(.27,.63,r)*.84);
        outgoingLight+=.52*glint;
        #include <opaque_fragment>
      `);
    };
    this.mealSpark=new C.Points(particles,spark);this.mealSpark.frustumCulled=false;this.scene.add(this.mealSpark);
  }
  createShadow(){
    const material=new C.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uOpacity:{value:.12}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 vUv;uniform float uOpacity;void main(){float d=length((vUv-.5)*2.);gl_FragColor=vec4(.08,.20,.23,pow(max(0.,1.-d),2.)*uOpacity);}'});
    this.shadow=new C.Mesh(new C.PlaneGeometry(6,7),material);this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=-4.0;this.scene.add(this.shadow);
  }
  createGuide(){
    this.guideScene=new C.Scene();this.guideScene.background=new C.Color('#173f49');
    this.guideScene.add(new C.HemisphereLight('#eef7ff','#32434b',2.2));
    const key=new C.DirectionalLight('#fff0d3',3.2);key.position.set(-3,5,4);this.guideScene.add(key);
    const rim=new C.DirectionalLight('#bedfff',1.8);rim.position.set(4,1,-2);this.guideScene.add(rim);
    this.guideCamera=new C.PerspectiveCamera(39,1,.1,30);this.guideCamera.position.set(0,.1,4.9);this.guideCamera.lookAt(0,0,0);
    this.guideRig=new C.Group();this.guideScene.add(this.guideRig);this.guideEnabled=false;this.guideTime=0;this.guideDragging=false;this.guideStill=0;this.guideBounds=new C.Box3();
  }
  setGuide(type,variant=0){
    this.mainFrameValid=false;this.guideRig.clear();const key=`${type}/${variant}`;
    if(!this.guideCache.has(key)){const object=this.variants[variant][type].clone(true),box=new C.Box3().setFromObject(object);object.position.sub(box.getCenter(new C.Vector3()));this.guideCache.set(key,object);}
    this.guideObject=this.guideCache.get(key);this.guideType=type;
    this.guideRig.add(this.guideObject);this.guideRig.rotation.set(.08,-.35,0);this.guideStill=2;
  }
  setSpecimen(id,still=false){
    this.mainFrameValid=false;this.guideRig.clear();
    this.guideType=null;this.guideStill=still?Infinity:3;
    this.guideRig.rotation.set(.08,-.34,0);
    this.guideObject=null;
    if(!id)return;
    const cache=this.specimens,item=cache.get(id)??makeSpecimen(id);
    cache.delete(id);cache.set(id,item);
    this.guideObject=item;this.guideRig.add(item);
    if(cache.size>8){
      for(const [key,old] of cache){
        if(old.userData.keep)continue;
        cache.delete(key);old.userData.release();break;
      }
    }
  }
  rotateGuide(dx,dy){this.guideRig.rotation.y+=dx*.009;this.guideRig.rotation.x=clamp(this.guideRig.rotation.x+dy*.007,-.65,.65);if(this.guideStill!==Infinity)this.guideStill=5;}
  renderGuide(rect,dt,overlay=false){
    if(!rect||rect.width<1||rect.height<1)return;
    for(const light of this.reflections)light.set(0,0,0,0);
    this.mainFrameValid=false;
    this.radiance.poolA.value.w=this.radiance.poolB.value.w=this.radiance.shadeBody.value.w=0;
    this.guideTime+=dt;this.guideStill=Math.max(0,this.guideStill-dt);
    if(!this.guideDragging&&!this.guideStill)this.guideRig.rotation.y+=dt*.14;
    if(!this.guideObject){
      this.renderer.setScissorTest(false);this.renderer.setViewport(0,0,innerWidth,innerHeight);
      this.renderer.setClearColor('#173f49');this.renderer.clear();return;
    }
    this.guideObject.userData.tick?.(this.guideTime);
    if(isFood(this.guideType))animateJelly(this.guideObject,this.guideTime,0);
    this.guideCamera.aspect=rect.width/rect.height;this.guideCamera.updateProjectionMatrix();
    // Fit the current rotated specimen, including long tentacles and ear loops, in any viewport.
    // The same calculation serves the full guide, narrow phones and the smaller mistake review.
    this.guideRig.updateWorldMatrix(true,true);this.guideBounds.setFromObject(this.guideRig);
    const bounds=this.guideBounds,tanV=Math.tan(C.MathUtils.degToRad(this.guideCamera.fov/2)),tanH=tanV*this.guideCamera.aspect;
    const fit=Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))/tanH;
    const fitY=Math.max(Math.abs(bounds.min.y),Math.abs(bounds.max.y))/tanV;
    this.guideCamera.position.set(0,0,Math.max(2,Math.max(fit,fitY)*1.15+bounds.max.z));this.guideCamera.lookAt(0,0,0);
    if(!overlay){this.renderer.setScissorTest(false);this.renderer.setViewport(0,0,innerWidth,innerHeight);this.renderer.setClearColor('#173f49');this.renderer.clear();}
    const left=Math.max(0,rect.left,rect.clip?.left??0),right=Math.min(innerWidth,rect.right,rect.clip?.right??innerWidth),top=Math.max(0,rect.top,rect.clip?.top??0),bottom=Math.min(innerHeight,rect.bottom,rect.clip?.bottom??innerHeight);
    if(right<=left||bottom<=top)return;
    const y=innerHeight-rect.bottom;this.renderer.setViewport(rect.left,y,rect.width,rect.height);this.renderer.setScissor(left,innerHeight-bottom,right-left,bottom-top);this.renderer.setScissorTest(true);
    this.renderer.render(this.guideScene,this.guideCamera);this.renderer.setScissorTest(false);this.renderer.setViewport(0,0,innerWidth,innerHeight);
  }
  guidePins(rect){
    const anchors=this.guideObject.userData.guidePins??{
      jelly:[[.40,.25,.40],[.12,-.83,.12]],moon:[[.25,.22,.26],[.48,-.16,.16]],compass:[[.30,.20,.25],[.10,-1,.12]],
      bag:[[.29,-.56,.04],[-.55,.10,.10]],balloon:[[0,-.49,0],[.53,.05,0]],film:[[.52,-.48,0],[-.3,.22,.45]],glove:[[.11,-.64,.02],[0,.51,.05]],
      bottle:[[0,.62,0],[.31,-.10,.12]],cup:[[.36,.38,0],[.23,-.32,.12]],mask:[[.64,0,0],[.10,.1,.16]]
    }[this.guideType]??[[0,.2,0],[0,-.2,0]];
    this.guideObject.updateWorldMatrix(true,false);this.guideCamera.updateMatrixWorld();
    return anchors.map(a=>{const p=new C.Vector3(...a).applyMatrix4(this.guideObject.matrixWorld).project(this.guideCamera);return {x:(p.x+1)*rect.width/2,y:(1-p.y)*rect.height/2};});
  }
  resize(){
    this.mainFrameValid=false;this.camera.aspect=innerWidth/Math.max(1,innerHeight);this.camera.updateProjectionMatrix();
    const ratio=drawingRatio(this.highQuality!==false,this.adaptiveQuality);
    if(this.renderer.getPixelRatio?.()!==ratio)this.renderer.setPixelRatio(ratio);
    this.particles.material.uniforms.uPixelRatio.value=ratio;
    this.renderer.setSize(innerWidth,innerHeight);
  }
  quality(high){
    this.highQuality=high;this.adaptiveQuality=false;this.mainFrameValid=false;
    const ratio=drawingRatio(high);this.renderer.setPixelRatio(ratio);this.renderer.setSize(innerWidth,innerHeight);
    this.particles.visible=high;this.particles.material.uniforms.uPixelRatio.value=ratio;this.surface.visible=high;
    // Keep both sides of the grass corridor on lower quality; reduce blade density instead.
    for(const bank of this.clusters){const grass=bank.getObjectByName('tall-seagrass');if(grass)grass.count=high?68:40;}
    this.rays.children.forEach((ray,i)=>{ray.visible=high||i%2===0;});this.fish.count=high?36:20;
  }
  // One temporary resolution reduction per manual quality choice; preferences stay intact.
  applyAdaptiveQuality(){
    if(this.adaptiveQuality||!this.highQuality)return false;
    this.adaptiveQuality=true;this.mainFrameValid=false;
    const ratio=drawingRatio(true,true);
    this.renderer.setPixelRatio(ratio);this.renderer.setSize(innerWidth,innerHeight);
    this.particles.material.uniforms.uPixelRatio.value=ratio;return true;
  }
  setTurtle(species='leatherback'){
    const id=['leatherback','green','hawksbill','loggerhead'].includes(species)?species:'leatherback';
    if(id===this.turtleSpecies)return this.turtle;
    if(!this.turtleCache.has(id))this.turtleCache.set(id,createTurtleModel(id));
    const previous=this.turtle,next=this.turtleCache.get(id);
    shareWithVictory(next);
    next.position.copy(previous.position);next.rotation.copy(previous.rotation);next.scale.copy(previous.scale);
    this.frame.remove(previous);this.frame.add(next);this.turtle=next;this.turtleSpecies=id;this.mainFrameValid=false;return next;
  }
  setMode(mode,victory){
    if(this.mode===mode)return;
    if(mode==='victory'){
      const {x:pitch,y:yaw,z:roll}=this.turtle.rotation;
      this.victoryStart={pitch,yaw,roll,scale:this.turtle.scale.x};
    }else if(mode==='results'&&victory){
      this.holdVictory(victory);
    }else if(mode!=='results'){
      this.victoryStart=null;this.victoryEnd=null;
    }
    this.mainFrameValid=false;this.mode=mode;
  }
  holdVictory({special=false,reduced=false,abyss=false,soft=false}){
    if(abyss){this.victoryEnd={elapsed:ABYSS_SECONDS,abyss,soft,reduced};return;}
    this.victoryEnd={elapsed:special?SPECIAL_VICTORY_SECONDS:VICTORY_SECONDS,special,reduced};
  }
  releaseTarget(target){
    this.scene.remove(target.mesh);const key=`${target.type}/${target.variant}`,pool=this.meshPool.get(key)??[];
    // Geometry/materials belong to the templates and are shared: never dispose them here.
    if(pool.length<2){pool.push(target.mesh);this.meshPool.set(key,pool);}
  }
  spawn(type,x,y,z,scale=.8,variant=Math.floor(Math.random()*3)){
    const proto=this.variants[variant][type];if(!proto)throw new Error(`Unknown target: ${type}`);
    const mesh=this.meshPool.get(`${type}/${variant}`)?.pop()??proto.clone(true);mesh.rotation.set(0,0,0);mesh.scale.setScalar(scale);this.scene.add(mesh);this.mainFrameValid=false;
    const obj={id:this.nextId++,type,variant,x,y,z,scale,mesh,phase:Math.random()*6.28,eaten:false,eatTime:0,pulling:false,pullTime:0};mesh.position.set(x,y,z);this.targets.push(obj);return obj;
  }
  clearTargets(){for(const target of this.targets)this.releaseTarget(target);this.targets=[];this.ring.visible=false;this.biteTime=0;this.happyTime=0;this.mainFrameValid=false;}
  consume(target){
    target.eaten=true;target.eatTime=.48;target.start=new C.Vector3(target.x,target.y,target.z);this.biteTime=.48;this.lastMealType=target.type;
    this.mealLevel=isFood(target.type)?({normal:1,combo:1.4,goal:1.8}[target.feedback]??1):1;
    if(isFood(target.type))this.happyTime=this.mealLevel;this.mainFrameValid=false;
  }
  mouth(player){return {x:player.x,y:player.y+.05,z:MOUTH_Z};}
  aim(target){this.aimed=target;}
  updateVictory(victory,player,pose){
    this.camera.layers.set(pose?VICTORY_LAYER:GAME_LAYER);
    if(!pose){
      this.victoryStage.mesh.visible=false;
      this.victoryGlow.visible=false;
      this.victoryFill.intensity=0;
      this.coralRim.intensity=0;
      this.victoryBubbles.update(0,null);
      this.coralCelebration.update(0,null);
      return;
    }
    const {elapsed,reduced,special}=victory;
    const banner=special&&this.mode==='results'&&innerHeight>600;
    const bannerScale=banner?(innerWidth>760?.205:.35):1;
    this.turtle.visible=true;this.shadow.visible=false;
    this.turtle.position.set(pose.x,pose.y,pose.z);
    this.turtle.rotation.set(pose.pitch,pose.yaw,pose.roll);
    this.turtle.scale.setScalar(pose.scale*bannerScale);

    const {head,jaw,fins,eyes,species}=this.turtle.userData;
    const stroke=special&&!reduced?C.MathUtils.smoothstep(elapsed,4.9,5.48)*(1-C.MathUtils.smoothstep(elapsed,7.15,7.95)):0;
    const beat=Math.sin((elapsed-5.4)*Math.PI-.41);
    const bow=special&&!reduced?C.MathUtils.smoothstep(elapsed,6.32,6.98)*(1-C.MathUtils.smoothstep(elapsed,7.01,7.45)):0;
    head.rotation.x+=.18*bow;
    head.rotation.y+=(special?.07:.14)*pose.gesture;
    head.rotation.x-=(special?.205:.08)*pose.gesture;
    jaw.rotation.x=-(special?.055:.12)*pose.gesture;
    const blink=special&&!reduced?C.MathUtils.smoothstep(elapsed,9.43,9.55)*(1-C.MathUtils.smoothstep(elapsed,9.55,9.72)):0;
    for(const eye of eyes)eye.scale.y=C.MathUtils.lerp(eye.scale.y,1.16-.99*blink,pose.gesture);
    // A two-second stroke answers the school. Each turtle has its own final salute.
    if(special){
      const bank=species==='green'?.09:species==='hawksbill'?-.083:species==='loggerhead'?.04:0;
      this.turtle.rotation.z+=bank*pose.gesture;
      if(species==='loggerhead')head.rotation.y+=.126*pose.gesture;
    }
    for(const fin of fins){
      const side=fin.userData.side;
      const accent=special&&species==='hawksbill'&&side===1?.26:special&&species==='green'&&side===-1?.22:special&&species==='leatherback'?.09:0;
      const raise=special?(side<0?.73:.69)+accent:(side<0?.38+.30*pose.wave:.13);
      if(stroke)fin.rotation.z=C.MathUtils.lerp(fin.rotation.z,side*(-.04+.32*beat),stroke);
      const spread=special?-.18:side<0?-.14:.06;
      fin.rotation.z=C.MathUtils.lerp(fin.rotation.z+(special?side*.13*pose.wave:0),side*raise,pose.gesture);
      fin.rotation.y=C.MathUtils.lerp(fin.rotation.y,side*spread,pose.gesture);
    }

    this.camera.position.set(pose.cameraX,pose.cameraY,pose.cameraZ);
    let focusY=pose.focusY;
    if(banner){
      const gap=Math.max(112,innerHeight*.14);
      const framing=Math.atan((1-gap/innerHeight)*Math.tan(C.MathUtils.degToRad(pose.fov/2)));
      const distance=Math.hypot(pose.cameraX-pose.x,pose.cameraZ-pose.z);
      const tilt=Math.atan2(pose.y-pose.cameraY,distance)-framing;
      focusY=pose.cameraY+distance*Math.tan(tilt);
    }
    this.camera.lookAt(pose.x,focusY,pose.z);
    this.victoryStage.update(victory,this.camera,this.turtle,this.highQuality&&!this.adaptiveQuality);
    this.victoryGlow.visible=pose.light>0;
    this.victoryGlow.position.set(pose.x-3,11.95,pose.z-(special?1.2:4));
    this.victoryGlow.material.uniforms.uLight.value=pose.light;
    this.victoryGlow.material.uniforms.uTime.value=reduced?0:elapsed;
    this.victoryGlow.material.uniforms.uCoral.value=special?1:0;
    this.victoryFill.intensity=(special?1.6:1.35)*pose.light;
    this.coralRim.intensity=special?1.8*pose.light:0;
    if(special){
      this.scene.background.lerp(this.coralWater,pose.light*.45).lerp(this.coralHighlight,pose.gesture*.35);
      this.scene.fog.color.copy(this.scene.background);
    }
    this.victoryBubbles.update(elapsed,special||reduced||elapsed>=VICTORY_SECONDS?null:player);
    this.coralCelebration.update(elapsed,special?player:null,reduced,bannerScale,this.camera,this.turtle,this.highQuality&&!this.adaptiveQuality);
  }
  warmPrograms(key,...objects){
    if(!this.renderer.compileAsync)return false;
    this.warmed??=new Set();
    if(this.warmed.has(key))return false;
    this.warmed.add(key);
    for(const obj of objects)this.renderer.compileAsync(obj,this.camera,this.scene);
    return true;
  }
  prepareRoute(stage,dive){
    const high=this.highQuality&&!this.adaptiveQuality;
    this.waterway??=createWaterway(this.scene,this.radiance,this.sand.userData.canopy);
    if(this.waterway.prepare(stage,high))return;
    if(this.warmPrograms('coast',this.waterway.root,this.ring,this.swimmerView,this.bitePulse,this.mealSpark))return;
    // Stage two has an instanced kelp shader that doesn't exist in the
    // shallow banks. Compile it during the countdown / preceding dive,
    // including a sprint where there is no cut before the kelp forest.
    if(stage<2&&this.warmPrograms('kelp',this.biomes[1]))return;
    this.fauna??=createFauna(this.scene,this.radiance);
    if(this.fauna.warm(stage,high))return;
    if(this.warmPrograms('school-'+stage,this.fauna.root))return;
    if(stage===0&&this.warmPrograms('targets',...Object.values(this.targetModels)))return;
    if(!dive)return;
    if(!this.drawDive){this.drawDive=createDescent();return;}
    if(stage<9&&this.drawDive.prepare(stage))return;
    if(!this.drawDive.ready){
      this.drawDive.compile(this.renderer,this.turtle);this.drawDive.ready=true;
      return;
    }
    if(stage>=3&&!this.current){
      this.current=createCurrent(this.scene);this.current.hide();this.warmPrograms('nets',this.current.root);return;
    }
    if(stage>=6&&!this.thermal){
      this.thermal=createThermal(this.scene,this.ventLight);this.thermal.hide();this.warmPrograms('plumes',this.thermal.root);return;
    }
    // Each strip of the side and jaw rig is assembled once, well
    // before its shot. Seeking directly to a shot finishes it on demand.
    if(stage>=6&&prepareVeilfin())return;
    if(stage>=7){
      this.veilfin??=createVeilfin(this.frame);
      if(this.warmPrograms('fin',this.veilfin.prepare().group))return;
    }
    if(stage>=7&&prepareFace())return;
    // Build the final model one descent early. Split geometry and
    // shader preflight over distinct frames, outside the player's route.
    if(stage>=8){
      this.drawAbyss??=createAbyss(this.camera);
      this.warmPrograms('abyss',this.drawAbyss.root);
    }
  }
  update(dt,model){
    if(this.guideEnabled){this.renderGuide(model.guideRect,dt);return;}
    const heldVictory=this.mode==='results'?this.victoryEnd:null;
    const victory=model.victory??heldVictory;
    // Only an actual ending can be held on the results screen. A live
    // escape borrows the same camera and animal without recording a loss.
    const escape=victory?null:model.dive?.escape;
    const encounter=escape??victory;
    const film=!!encounter?.abyss;
    const ocean=!!model.dive?.ocean&&!film;
    if(film){
      this.drawAbyss??=createAbyss(this.camera);
      // A screening-room seek can start here without a live round.
      // The paddle wake still needs a finite cruise speed on frame zero.
      model={...model,stage:9,view:'first',autoActive:false,moving:true,speed:model.speed??ROUTE_SPEED,
        dive:{time:DIVE_DURATIONS[9]+encounter.elapsed,quiet:true,soft:encounter.soft,flow:{}}};
    }else this.drawAbyss?.hide();
    // Ease the visual lean and eye offset to rest before control passes to
    // the ending, even when the swimmer is holding a direction at the cut.
    // Only the pose changes here. Steering and collision stay on the clock.
    if(!film&&!ocean&&model.stage===9&&model.dive?.quiet){
      const end=DIVE_DURATIONS[9];
      const lean=1-C.MathUtils.smoothstep(model.dive.time,end-.85,end);
      if(lean<1)model={...model,vx:model.vx*lean,vy:model.vy*lean};
    }
    const freeze=model.paused||(!film&&!!victory?.reduced)||!!heldVictory;
    // Paused/board overlays are HTML; retain their unchanged ocean framebuffer.
    if(freeze&&this.lastFrozen&&this.mainFrameValid&&!model.reviewRect)return;
    const tdt=freeze?0:dt;this.time+=tdt;const t=this.time;this.timeUniform.value=t;
    if(model.cut){
      if(!freeze)this.prepareRoute(Math.min(9,model.cut.from+1),true);
      this.drawDive??=createDescent();
      this.drawDive(this.renderer,this.turtle,model.cut,innerWidth/innerHeight,t);
      this.mainFrameValid=true;this.lastFrozen=!!freeze;
      return;
    }
    const home=this.mode==='home';
    // Set the camera in the swim frame, then carry this frame (and only
    // the swimmer and its local effects) through the fixed terrain.
    this.frame.position.set(0,0,0);this.frame.rotation.set(0,0,0);
    this.frame.updateWorldMatrix(false,false);
    this.homeBlend=smooth(this.homeBlend,home?1:0,tdt*2.2);const h=this.homeBlend;
    const aspect=innerWidth/innerHeight,shortHome=innerHeight<=530&&innerWidth>=561&&aspect>1,
      portraitHome=innerWidth<=760&&!shortHome,compactHome=innerHeight<715&&innerWidth<=1080,
      homeX=portraitHome?aspect*1.18:aspect*(shortHome?2.55:2.43),
      homeY=portraitHome?(innerHeight<=748?4.79:innerHeight<=810?4.54:4.29):shortHome?3.26:compactHome?2.91:2.21,
      homeScale=portraitHome?clamp(aspect*1.44,.46,innerHeight<=668?.69:innerHeight<=810?.74:.86):shortHome?1.04:clamp(aspect*.84,.65,compactHome?1.19:1.4);
    const pose=victory&&!film?(victory.special?coralVictoryPose:victoryPose)(victory.elapsed,model.player,aspect,victory.reduced,this.victoryStart??{}):null;
    this.turtle.position.set(C.MathUtils.lerp(model.player.x,homeX,h),C.MathUtils.lerp(model.player.y,homeY+Math.sin(t*.65)*.11,h),C.MathUtils.lerp(4.1,.7,h));
    this.turtle.scale.setScalar(C.MathUtils.lerp(.77,homeScale,h));
    this.turtle.rotation.y=smooth(this.turtle.rotation.y,C.MathUtils.lerp(-model.vx*.035,2.30,h),tdt*5);
    this.turtle.rotation.z=smooth(this.turtle.rotation.z-(this.previousBank||0),-model.vx*.05*(1-h)+Math.sin(t*.55)*.025*h,tdt*5);
    this.turtle.rotation.x=smooth(this.turtle.rotation.x,model.vy*.038*(1-h)+.47*h,tdt*5);
    this.biteTime=Math.max(0,this.biteTime-tdt);this.happyTime=Math.max(0,this.happyTime-tdt);animateTurtle(this.turtle,t,{slow:model.slow,vx:model.vx,vy:model.vy,bite:this.biteTime,happy:this.happyTime});
    const seaTime=model.dive?.time??0;
    // Clear the shell from above before lowering to eye height. There is
    // no camera cut, even if the player used chase view the whole way.
    const approach=!ocean&&model.stage===9&&model.dive?.quiet&&model.view!=='first'?
      C.MathUtils.smoothstep(seaTime,70.2,74.48):0;
    const atEye=film||this.mode==='play'&&model.view==='first';
    const firstPerson=atEye||approach>.84;
    const chaseFov=(model.reel||model.dive)&&aspect<1?clamp(2*Math.atan(.30/aspect)*180/Math.PI,48,74):48;
    const eyeFov=aspect<1?clamp(2*Math.atan(.49/aspect)*180/Math.PI,78,96):63;
    const dodge=escape?.evade??0,side=escape?.side??1;
    const rush=escape&&!escape.soft?Math.sin(Math.PI*dodge):0;
    const fov=pose?.fov??(C.MathUtils.lerp(chaseFov,eyeFov,atEye?1:approach)+rush*9);
    if(this.camera.fov!==fov){
      this.camera.fov=fov;
      this.camera.updateProjectionMatrix();
    }
    this.updatePaddles(firstPerson,model,tdt);
    if(firstPerson&&approach>0){
      this.swimmerView.position.y=-.43*(1-C.MathUtils.smoothstep(approach,.84,1));
    }
    const nearPass=!ocean&&model.stage===9?C.MathUtils.smoothstep(seaTime,19.9,25.7)*(1-C.MathUtils.smoothstep(seaTime,42.6,47.65)):0;
    const dipping=nearPass*(model.dive?.soft?.13:aspect<1?.29:.253);
    this.turtle.visible=!firstPerson;
    this.shadow.visible=!firstPerson;
    if(atEye||approach===1){
      const mouth=this.mouth(model.player);
      const pitch=-.08-dipping;
      const eye=this.camera.position;
      const inertial=model.dive?.soft?0:1;
      eye.set(mouth.x-.009*model.vx*inertial,mouth.y+.14-.007*model.vy*inertial,mouth.z+.72);
      this.camera.lookAt(eye.x,eye.y+Math.sin(pitch),eye.z-Math.cos(pitch));
    }else{
      const camY=C.MathUtils.lerp(4.5+model.player.y*.6,3.6,h);
      this.camera.position.set(model.player.x*.25*(1-h),camY,C.MathUtils.lerp(12,13.5,h));this.camera.lookAt(C.MathUtils.lerp(model.player.x*.25,0,h),C.MathUtils.lerp(-2.4+model.player.y*.6-10*dipping,1.1,h),C.MathUtils.lerp(-8,-5,h));
      if(approach>0){
        const eye=this.camera.position,m=this.mouth(model.player);
        const rise=C.MathUtils.smoothstep(approach,0,.54),lower=C.MathUtils.smoothstep(approach,.53,1);
        const inertial=model.dive?.soft?0:1;
        eye.x=C.MathUtils.lerp(eye.x,m.x-.009*model.vx*inertial,approach);
        eye.y=C.MathUtils.lerp(C.MathUtils.lerp(camY,m.y+3.92,rise),m.y+.14-.007*model.vy*inertial,lower);
        eye.z=C.MathUtils.lerp(12,m.z+.72,C.MathUtils.smoothstep(approach,0,.73));
        this.camera.rotation.x=C.MathUtils.lerp(this.camera.rotation.x,-.08,rise);
      }
    }
    // Let the last stroke settle into a missed escape without snapping
    // the camera or jaw back to centre when control passes to the ending.
    const steering=film&&!encounter.soft&&!encounter.reduced&&
      (escape||Math.abs(this.dodgeX)>.001||Math.abs(this.dodgeY)>.001);
    if(steering){
      this.dodgeX=smooth(this.dodgeX??0,escape?.x??0,tdt*14);
      this.dodgeY=smooth(this.dodgeY??0,escape?.y??0,tdt*14);
      this.camera.position.x+=this.dodgeX*.34+side*rush*.92;
      this.camera.position.y+=this.dodgeY*.28+.29*rush;
      this.camera.rotateZ(-.036*this.dodgeX-.18*side*rush);
    }else this.dodgeX=this.dodgeY=0;
    this.shadow.position.x=this.turtle.position.x+.8;this.shadow.position.z=this.turtle.position.z-.5;
    this.shadow.material.uniforms.uOpacity.value=.1+(1-h)*.035;
    const routeClock=Number.isFinite(model.dive?.time)?model.dive.time:Number.isFinite(model.routeTime)?model.routeTime:t;
    const active=!home&&!pose&&!model.countdown&&(film||this.mode==='play')&&(model.moving||model.dive||model.autoActive||model.paused);
    const tracked=active&&!!(model.dive||Number.isFinite(model.routeTime));
    const zone=model.stage??0;
    const travel=tracked?ROUTE_SPEED*(routeClock+[0,30,75][Math.min(zone,2)]):0;
    const bankAngle=tracked?coursePose(this.frame,zone,routeClock):0;
    if(tracked){
      if(!model.dive?.soft)this.camera.rotateZ(bankAngle*.24);
      this.turtle.rotation.z+=bankAngle*.85;
      for(const fin of this.turtle.userData.fins)fin.rotation.y+=bankAngle*fin.userData.side*1.2;
      this.frame.updateWorldMatrix(false,false);
    }
    this.previousBank=bankAngle*.85;
    const scroll=tracked?ROUTE_SPEED:0;
    this.passageField=null;
    if(model.stage!==9||ocean)this.eddies?.hide();
    const deep=model.dive&&model.stage>=3&&!home&&!pose&&!model.countdown;
    if(deep){
      this.current??=createCurrent(this.scene);
      if(model.stage>=7&&!ocean)this.veilfin??=createVeilfin(this.frame);
      for(const mesh of [this.shadow,this.sand,this.surface,this.rays,this.ridge,this.particles,this.fish,...this.biomes,...this.passage.meshes,...this.distantTurtles,...this.decor])mesh.visible=false;
      const info={...model.dive,camera:this.camera,stage:model.stage,speed:scroll,high:this.highQuality&&!this.adaptiveQuality};
      const depth=clamp((model.stage-3)/6,0,1);
      this.ambient.color.setHex([0xffdebc,0xa6e7de,0xadc5ff,0xcdc6c9,0xaebdd4,0x9dbdef,0x91beec][model.stage-3]);
      this.ambient.intensity=(info.soft?1.75:1.32)-.47*depth;
      this.rim.color.setHex([0xffdc9d,0x9aebff,0x589dff,0xff8455,0x7bc5ff,0x5c96fd,0x549bdb][model.stage-3]);
      this.rim.intensity=2.1-.73*depth;
      this.bounce.color.setHex(model.stage===6?0xff9063:0x93c3ed);this.bounce.intensity=.72-.39*depth;
      this.sun.intensity=info.soft?2.15:1.6;
      this.sun.color.set(model.stage===3?0xffdab3:0xc6e6ff);
      
      this.current.update(info);
      if(info.stage===9&&(info.time<13||info.time>=48&&info.time<68)){
        const after=info.time>40;
        for(let i=0;i<this.decor.length;i++){
          const jelly=this.decor[i],f=info.time-(after?51:2.8)-i*(after?2.4:1.43);
          if(f< -9||f>1.3)continue;
          const x=(i%2?1:-1)*(5.9+i*.46+Math.sin(f*.54+i)*1.26),y=-1.8+(i%4)*1.15+.37*f;
          jelly.position.set(x,y,3+f*ROUTE_SPEED);jelly.visible=true;
          jelly.scale.setScalar(.37+i*.078);
          anchor(zone,routeClock,jelly.position);animateJelly(jelly,t,i);
        }
      }
      if(info.stage>=7&&!ocean)this.passageField=this.veilfin.update(tdt,model,info);
      else this.veilfin?.hide();
      if(info.stage===9&&!ocean){
        this.eddies??=createWake(this.scene);
        this.eddies.update(9,routeClock,info.soft,info.high);
      }
      this.inDeep=true;
    }else{
    this.eddies?.hide();
    if(this.inDeep){
      this.inDeep=false;
      this.current.hide();this.veilfin?.hide();
      this.sun.color.set(0xfff0d3);
      this.ambient.color.setHex(0xe4f5ff);this.rim.color.setHex(0xb5e7ff);this.rim.intensity=2.05;
      this.bounce.color.setHex(0xe3f5e3);this.bounce.intensity=.8;
      this.sand.visible=this.rays.visible=this.ridge.visible=true;
      this.particles.visible=this.highQuality;
      this.scene.fog.density=.017;
    }
    const stage=home?0:clamp(model.stage??0,0,2),blend=1-Math.exp(-tdt*1.95);
    this.waterColour.lerp(this.palette[stage],blend);this.scene.background.copy(this.waterColour);this.scene.fog.color.copy(this.waterColour);this.scene.fog.density=smooth(this.scene.fog.density,[.017,.023,.019][stage],tdt*1.95);
    const edge=active&&stage===2&&model.dive;
    const drop=edge?C.MathUtils.smoothstep(routeClock,37.2,42.8):0;
    // The scalloped rim travels with the reef. Above the drop the turtle
    // leaves the sand behind instead of seeing an entire seabed sink.
    const brink=edge?3-(40.45+75)*ROUTE_SPEED:-1200;
    const relativeEdge=brink+travel;
    this.sand.userData.brink.value=brink;
    this.shadow.material.uniforms.uOpacity.value*=1-C.MathUtils.smoothstep(relativeEdge,-1,4.21);
    this.ridge.visible=relativeEdge< -13;
    this.sand.visible=relativeEdge<26;
    this.sand.material.color.lerp(this.sandPalette[stage],blend);this.sun.position.x=-7;this.sun.intensity=smooth(this.sun.intensity,[2.7,1.8,2.5][stage],tdt*1.95);
    this.ambient.intensity=smooth(this.ambient.intensity,[1.75,1.5,1.85][stage],tdt*1.95);
    for(let i=0;i<this.biomes.length;i++){
      const biome=this.biomes[i],weight=this.biomeWeights[i]=smooth(this.biomeWeights[i],i===stage?1:0,tdt*1.95);
      biome.visible=weight>.015;biome.position.y=-4.22;
      biome.scale.y=[1,1.44,1.28][i];
      for(const bank of biome.children){
        const z0=bank.userData.z0,z=z0-109.2*Math.ceil((travel+z0-22)/109.2);
        const along=(3-z)/ROUTE_SPEED-[0,30,75][i];
        const field=i===1?C.MathUtils.smoothstep(along,1,9)*(1-C.MathUtils.smoothstep(along,25,32)):0;
        bank.scale.y=i===1?.26+field*(.73+.21*Math.sin(along*.88)):i===0?.75:.9;
        const opening=i===2&&along>29.1&&along<34?4:3;
        const x=bank.userData.x0*(1+.11*(1+Math.sin(.65*along+i)))+Math.sign(bank.userData.x0)*(i===1?1.3-field:i===0?opening:1);
        berth(bank,0,3-z,x);
        bank.rotateY(bank.userData.spin);
        bank.visible=!active||z>brink+3.1&&(i===1||Math.sin(along*.73+i+Math.sign(x))>-.24);
      }
    }
    this.ridge.scale.y=.74;
    this.ridge.position.y=-4.22;
    this.scrollUniform.value=0;
    this.ridge.userData.advance(travel,brink);
    const canopy=stage===1?C.MathUtils.smoothstep(routeClock,4,13)*(1-C.MathUtils.smoothstep(routeClock,26,32)):0;
    this.rays.userData.advance(-travel,stage,canopy,tracked?travel/ROUTE_SPEED:undefined);
    this.surface.material.uniforms.level.value=stage;
    this.surface.material.uniforms.canopy.value=canopy;
    this.sand.userData.shade.value=active&&stage===1?.64+.36*canopy:0;
    this.surface.position.y=12+4*this.biomeWeights[1]+11*this.biomeWeights[2];
    this.sun.intensity*=1-canopy*tdt*1.73;
    this.passage.uniforms.brink.value=brink;
    this.passage.update(this.biomeWeights,this.highQuality&&!this.adaptiveQuality,victory?.special?(victory.reduced?SPECIAL_VICTORY_SECONDS:victory.elapsed):-1,travel);
    if(active){
      for(const mesh of this.passage.meshes){
        if((drop>.21&&mesh.name==='reef-pinnacles')||mesh.name==='tidal-bridge'||mesh.name==='starfish-and-shells'||mesh.name.startsWith('cay-')||mesh.name==='reef-walls'||mesh.name==='reef-boulders'||mesh.name==='reef-fans'||mesh.name==='reef-crowns'||mesh.name==='reef-sponges'||mesh.name==='reef-tables')mesh.visible=false;
      }
    }
    const current=model.player.current??0;
    const particles=this.particles.geometry.attributes.position;
    this.particles.visible=this.highQuality&&!tracked;
    for(let i=0;this.particles.visible&&i<particles.count;i++){
      let z=particles.getZ(i)+scroll*tdt,y=particles.getY(i)+tdt*.028;
      const x=particles.getX(i)+current*tdt*3;
      particles.setX(i,x>27?-27:x< -27?27:x);
      if(z>15)z=-88;if(y>13)y=-4;particles.setZ(i,z);particles.setY(i,y);
    }if(this.particles.visible)particles.needsUpdate=true;
    const dummy=this.fishDummy;
    this.fish.visible=!pose&&!active;
    this.surface.visible=this.highQuality&&!pose;
    for(let i=0;this.fish.visible&&i<this.fish.count;i++){
      const side=i%2?1:-1;
      const school=Math.floor(i/2)%3,member=Math.floor(i/6),phase=school*2.51+side*1.4+t*.53;
      const z=(25+school*19+member*.96+side*6.6+Math.sin(i*2.32)-this.scrollUniform.value*.67)%57-44;
      // Tight schools peel around the animal, outside the feeding lane.
      const split=C.MathUtils.smoothstep(z,-17,-2);
      const x=side*(3.44+Math.sin(phase)*.87+Math.cos(i*1.72)*.56+split*1.76);
      const flight=1-C.MathUtils.smoothstep(Math.hypot(x-model.player.x,z-1),2,8);
      dummy.position.set(x+side*flight*.62,1.55+.48*Math.sin(i*.89)+Math.sin(phase*.75)*.73+.39*school+flight, z);
      dummy.rotation.y=(side===1?0:Math.PI)+side*(.47+Math.sin(phase)*.28-.36*flight);
      dummy.rotation.z=.07*Math.sin(t*2+i)+flight*.27;
      dummy.scale.setScalar(.8+(i%3)*.12);dummy.updateMatrix();this.fish.setMatrixAt(i,dummy.matrix);
    }this.fish.instanceMatrix.needsUpdate=true;
    this.distantTurtles.forEach((turtle,i)=>{
      const phase=t*.045+i*2.5;turtle.visible=!pose&&(this.highQuality||i===0);
      const encounter=routeClock-(i?24:8);
      if(active){
        turtle.visible=turtle.visible&&stage!==2&&encounter> -8&&encounter<3;
        turtle.position.set((i?1:-1)*(encounter+2.3)*2.41,4.74+.55*Math.sin(phase*7),encounter*ROUTE_SPEED-2.3);
        anchor(stage,routeClock,turtle.position);
      }else turtle.position.set(Math.sin(phase)*(13+i*2),4.5+i*.8,-42-i*15+Math.cos(phase)*5);turtle.scale.setScalar(.72+i*.12);turtle.rotation.y=active?(i?-2.55:2.55):-Math.PI/2+Math.cos(phase)*.25;
      for(const fin of turtle.userData.fins)fin.rotation.z=fin.userData.side*Math.sin(t*1.65+i)*.24;
    });
    for(let i=0;i<this.decor.length;i++){
      const jelly=this.decor[i];jelly.scale.setScalar(.5+(i%2)*.16);jelly.visible=home||this.mode==='results';if(!model.endlessHome){jelly.position.x=i%2?6.7+i*.65:-7.5-i*.5;jelly.position.z=-9-i*7;jelly.rotation.z=0;}jelly.position.y=1.4+(i%3)*1.2+Math.sin(t*.5+i)*.2;if(jelly.visible)animateJelly(jelly,t,i);
    }
    if(home&&model.endlessHome)for(const [i,jelly] of this.decor.entries()){
      const f=(t*.106+i*.211)%1;
      jelly.position.set(homeX+2.8+Math.sin(t*.53+i)*1.32,5.7-9*f,-3-f*7);
      jelly.rotation.z=.54;
    }
    }
    const jets=active&&deep&&(model.stage===6||model.stage===9);
    let pulse=0;
    if(jets){this.ventLight.color.setHex(0xff5420);this.ventLight.distance=12;}
    if(jets)this.thermal??=createThermal(this.scene,this.ventLight);
    if(jets)pulse=this.thermal.update({...model.dive,stage:model.stage,high:this.highQuality&&!this.adaptiveQuality},this.camera);
    else this.thermal?.hide();
    if(active){
      this.waterway??=createWaterway(this.scene,this.radiance,this.sand.userData.canopy);
      const sky=this.waterway.update(tdt,model,{...model.dive,pulse,time:routeClock,stage:model.stage,high:this.highQuality&&!this.adaptiveQuality});
      if(model.stage===3)this.sun.intensity=1.14+1.47*sky.sun;
      if(model.stage>=4){
        this.sun.color.setHex([0x8ef7cc,0x65c3ff,0xff9960,0x85bfdc,0x8da2ff,0x42c7f8][model.stage-4]);
        this.sun.intensity=1.74+1.28*pulse;
        if(model.stage>=7){
          // A cyan reflection slides along the swimmer when the animal passes.
          const glint=this.passageField?.reach?.17*this.passageField.intensity:0;
          this.rim.intensity+=glint*1.26;
          this.sun.intensity=1.36+.66*glint+pulse*1.24;
        }
      }
    }else if(model.countdown||model.endlessHome)this.prepareRoute(0,model.endlessHome||model.expedition||!!model.dive);
    else this.waterway?.hide();
    if(active){
      this.fauna??=createFauna(this.scene,this.radiance);
      this.fauna.update(model.stage??0,routeClock,model.player,this.highQuality&&!this.adaptiveQuality,model.dive?.soft,this.passageField);
    }else this.fauna?.hide();
    lightTide(this,zone,routeClock,active,model.player,pulse,model.dive?.flow,this.passageField);
    if(this.targets.length){
      const stage=model.stage,dark=stage===5?1-C.MathUtils.smoothstep(routeClock,31,36):
        stage===8?1-C.MathUtils.smoothstep(routeClock,49,58):stage===9&&!ocean?1-C.MathUtils.smoothstep(routeClock,66,72):1;
      const energy=deep?(.31+.135*Math.sin(routeClock*1.32+.8))*dark:0;
      const warm=stage===3||stage===6||pulse>.6;
      for(const light of this.reflections){
        if(warm)light.set(energy*(1.1+pulse),energy*.49,energy*.16,t);
        else light.set(energy*.14,energy*(stage===5?.68:.85),energy*1.54,t);
      }
    }
    const gone=[];let alerts=0;
    for(const target of this.targets){
      if(target.eaten){
        target.eatTime-=tdt;const k=clamp(1-target.eatTime/.48,0,1),pull=firstPerson?1-(1-k)**2:k*k,mouth=this.mouth(model.player);
        target.mesh.position.copy(target.start).lerp(this._mouthVector.set(mouth.x,mouth.y,mouth.z),pull);
        target.mesh.position.x+=Math.sin(k*Math.PI)*Math.sin(k*7)*.10;target.mesh.position.y+=Math.sin(k*Math.PI)*.12;
        target.mesh.rotation.y+=tdt*2;target.mesh.scale.setScalar(target.scale*(1-pull));if(tracked)anchor(zone,routeClock,target.mesh.position);if(k>=1)gone.push(target);continue;
      }
      const yy=target.y+Math.sin(t*.9+target.phase)*(target.pulling?.025:.07);target.mesh.position.set(target.x,yy,target.z);
      if(isFood(target.type)){
        animateJelly(target.mesh,t,target.phase);target.mesh.rotation.set(0,0,Math.sin(t*.7+target.phase)*.09);
        let fringe=0;for(const child of target.mesh.children)if(child.name==='tendril'){child.visible=fringe>=24||target.z>(this.highQuality?-22:-10)||fringe%2===0;fringe++;}
      }
      else{
        // Keep thin silhouettes readable even when their initial drift is edge-on.
        const yaw=flatPlastic.has(target.type)?Math.sin(target.phase)*.42:target.phase;
        target.mesh.rotation.set(Math.sin(t*.6+target.phase)*.10,Math.sin(t*.48+target.phase)*.35+yaw,Math.sin(t*.68+target.phase)*.15);
        if(this.turtleSpecies==='hawksbill'&&model.autoActive&&target.z>=-9&&target.z<2.2&&alerts<this.alerts.length){
          const alert=this.alerts[alerts++];
          alert.quaternion.copy(this.camera.quaternion);
          alert.position.set(target.x,yy+.69*target.scale,target.z);
          alert.scale.setScalar(clamp(this.camera.position.distanceTo(alert.position)*.059,.15,.64));
        }
        // Litter drifts and its loose ribbons sway; only living bells actively pulse.
        target.mesh.scale.setScalar(target.scale);
        for(const child of target.mesh.children)if(child.name==='ribbon'){child.rotation.z=Math.sin(t*1.5+child.userData.phase+target.phase)*.13;child.rotation.x=Math.sin(t*1.27+child.userData.phase)*.10;}
      }
      if(tracked){
        // Rules store longitudinal separation in approach units. Convert
        // to metres before placing the body, preserving the grab radius.
        const p=target.mesh.position;
        target.metresPerUnit??=ROUTE_SPEED/Math.max(4,model.speed/(model.slow?.48:1)||ROUTE_SPEED);
        const ratio=target.metresPerUnit;
        const gap=Math.max(0,-p.z-1.55);
        p.z-=gap*(ratio-1)*C.MathUtils.smoothstep(gap,0,6);
        const normal=station(zone,ROUTE_SPEED*routeClock+3-p.z);
        anchor(zone,routeClock,p);
        target.mesh.quaternion.premultiply(this.routeRotation.setFromAxisAngle(this.routeAxis,-normal.heading));
      }
      if(target.z>9)gone.push(target);
    }
    for(let i=0;i<this.alerts.length;i++)this.alerts[i].visible=i<alerts;
    for(const target of gone){this.releaseTarget(target);this.targets.splice(this.targets.indexOf(target),1);}
    this.ring.visible=!!(this.mode==='play'&&model.autoActive&&!freeze&&!model.dive?.quiet);
    if(this.ring.visible){
      const mouth=this.mouth(model.player),pulling=this.targets.some(x=>x.pulling&&!x.eaten);
      this.ring.position.set(mouth.x,mouth.y,mouth.z-(firstPerson?1:.65));
      this.ring.quaternion.copy(this.camera.quaternion);
      this.ring.scale.setScalar((this.turtleSpecies==='leatherback'?1.12:1)*(firstPerson?.15:1)*(pulling?.94+Math.sin(t*5)*.04:1));
      this.ringMaterial.opacity=pulling?.56:firstPerson?.30:.16;
      if(pulling)this.ring.rotateZ(t*.5);
    }
    this.bitePulse.visible=this.biteTime>0&&!freeze;this.mealSpark.visible=this.bitePulse.visible;
    if(this.bitePulse.visible){
      const m=this.mouth(model.player),progress=1-this.biteTime/.48,level=this.mealLevel??1;
      const mealColor=isFood(this.lastMealType)?(level>1.5?'#9fffe4':level>1?'#ffe37a':'#fff1a8'):'#ff946e';
      this.bitePulse.position.set(m.x,m.y,m.z-(firstPerson?.35:0));this.bitePulse.quaternion.copy(this.camera.quaternion);this.bitePulse.scale.setScalar((firstPerson?.40:1)*(.9+progress*2.3)*level);this.bitePulse.material.opacity=(1-progress)**2*(firstPerson?.39:.71);this.bitePulse.material.color.set(mealColor);
      const p=this.mealSpark.geometry.attributes.position;
      for(let i=0;i<p.count;i++){const a=i/p.count*Math.PI*2,r=.15+progress*(.55+(i%3)*.12)*level;p.setXYZ(i,m.x+Math.cos(a)*r,m.y+Math.sin(a)*r+progress*.15,m.z+Math.sin(i)*r*.5);}p.needsUpdate=true;
      this.mealSpark.material.size=(firstPerson?.027:.074)*level;this.mealSpark.material.color.set(mealColor);this.mealSpark.material.opacity=(1-progress)*.85;
    }
    if(model.victory)this.holdVictory(model.victory);
    this.updateVictory(victory,model.player,pose);
    if(film){
      this.drawAbyss.update(this.renderer,steering?{...encounter,x:this.dodgeX,y:this.dodgeY}:encounter);
      if(!encounter.reduced&&!encounter.soft){
        const tt=encounter.elapsed,drag=C.MathUtils.smoothstep(tt,2.16,2.68)*(1-dodge);
        // Pull at the tips while the wrists remain outside the frame.
        for(const {pivot,blade} of this.paddles){
          pivot.rotation.z+=Math.sign(pivot.position.x)*drag*.23;
          blade.rotation.x-=drag*.19;
          pivot.position.y-=drag*.12;
          pivot.rotation.z+=side*rush*.28;
          blade.rotation.x+=rush*(Math.sign(pivot.position.x)===side?.29:-.24);
        }
        this.swimmerView.rotation.z=.017*drag*Math.sin(26*tt)+.073*side*rush+.026*this.dodgeX;
      }
    }
    this.renderer.render(this.scene,this.camera);this.mainFrameValid=true;this.lastFrozen=!!freeze;
    if(model.reviewRect)this.renderGuide(model.reviewRect,dt,true);
  }
}
