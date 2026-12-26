import * as T from '../vendor/three.module.js';
import {createTurtleModel,animateTurtle,createMoonModel,animateJelly} from '../models.js?v=4.0.0-release';
import {createPenguinFactory} from './penguin.js?v=4.0.0-release';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
function portrait(canvas,polar){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
 const camera=new T.OrthographicCamera(-4,4,3,-3,.1,50),scene=new T.Scene();
 camera.position.set(0,0,10);
 const key=new T.DirectionalLight(0xfff1d8,2.18),edge=new T.DirectionalLight(0xb1fcff,2.38);
 key.position.set(-4,7,5);edge.position.set(2,4,-5);
 scene.add(new T.HemisphereLight(0xf0ffff,0x6791a1,1.82),key,edge);
 let animate;
 if(polar){
  const birds=createPenguinFactory(),adult=birds.createPenguin({quality:'high'}),baby=birds.createPenguin({chick:true,scale:.55});
  scene.add(adult.root,baby.root);
  adult.root.position.set(-.43,-1.36,0);baby.root.position.set(.89,-1.46,.6);
  adult.root.rotation.y=.35;baby.root.rotation.y=-.78;
  animate=time=>{
   adult.blink(Math.max(0,Math.sin(time*1.2))**180);
   adult.torso.rotation.z=-.04+.032*Math.sin(1.3*time);
   adult.right.rotation.z=.65+.21*Math.sin(2.5*time);
   baby.torso.rotation.x=-.12;baby.left.rotation.z=-.48-.25*Math.sin(time*4);
   baby.right.rotation.z=-baby.left.rotation.z;
   baby.setBillOpen(.25+.24*Math.cos(time*2));
  };
 }else{
  const turtle=createTurtleModel('green'),moon=createMoonModel();
  scene.add(turtle,moon);turtle.rotation.set(.37,2.45,-.19);
  moon.position.set(-2.18,.66,-1);moon.scale.setScalar(.65);
  animate=time=>{
   turtle.position.y=.14+.09*Math.sin(1.8*time);
   turtle.rotation.z=-.16+.045*Math.sin(time);
   animateTurtle(turtle,time,{happy:.5});animateJelly(moon,time);
   moon.position.y=.65+.12*Math.sin(2*time);
  };
 }
 function draw(time){animate(time);renderer.render(scene,camera)}
 const resize=()=>{
  const w=canvas.clientWidth,h=canvas.clientHeight;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);
  const aspect=w/h,y=polar?2.02:Math.max(1.86,3.11/aspect);
  camera.top=y;camera.bottom=-y;camera.left=-y*aspect;camera.right=y*aspect;camera.updateProjectionMatrix();draw(0);
 };
 new ResizeObserver(resize).observe(canvas);resize();
 return draw;
}
const draw=[...document.querySelectorAll('canvas')].map((el,i)=>portrait(el,i===1));
let last=0;
function frame(now){
 if(now-last>=40&&!motion.matches&&!document.hidden){last=now;for(const render of draw)render(now*.001);}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
