/* Original stand-alone fictional workshop. Three.js r185, original Blender geometry,
   local CC0 photo surfaces, reused independent virtual water loop. No live plant I/O. */
import * as THREE from 'three';
import {GLTFLoader} from '/vendor/three-r185/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from '/vendor/three-r185/addons/loaders/DRACOLoader.js';
import {loadPhotographicMaterials,loadPhotographicSky} from '../photographic-materials.js';
import {createWaterRig,endpoints,colors} from '../wire-rig-core.mjs';
const $=id=>document.getElementById(id),app=$('app'),canvas=$('world'),rig=createWaterRig();
for(const e of endpoints.filter(e=>e.side==='field'))rig.connect(e.id,endpoints.find(x=>x.side==='controller'&&x.kind===e.kind).id,colors[0]);
rig.command('local','start');rig.advance(4);
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(49,1,.035,130);
scene.background=new THREE.Color(0xb8d0df);scene.fog=new THREE.FogExp2(0xc4d7db,.012);
const target=new THREE.Vector3(),spherical=new THREE.Spherical(),ray=new THREE.Raycaster(),cursor=new THREE.Vector2();
let renderer,root,photo,sky,door,rotor,display,displayContext,displayTexture,frame=0,last=0,elapsed=0,selected='overview',doorOpen=false,dragged=false,ready=false;
let lastDisplay='',pump=false,flow=0,flowPhase=0,flowDots=[];
const views={
 overview:{p:[8.4,5.1,10.8],t:[-.8,1.35,.0],mobile:[10.9,6.5,14.5]},
 level:{p:[2.62,1.99,4.77],t:[2.01,1.46,3.10],mobile:[2.66,2.10,5.13],cat:'LT',tag:'LT-701',name:'Level transmitter'},
 pump:{p:[-1.1,2.17,5.52],t:[-3.2,.99,3.05],mobile:[-.5,2.50,6.45],cat:'PUMP',tag:'P-701',name:'Circulation pump'},
 valve:{p:[.64,2.37,5.65],t:[-.28,1.96,3.25],mobile:[.85,2.56,6.05],cat:'VALVE',tag:'LV-701',name:'Control valve'},
 box:{p:[5.4,1.92,4.35],t:[4.7,1.44,2.78],mobile:[5.6,2.1,4.8],cat:'JB',tag:'JB-701',name:'Field junction box'}
};
const tagP={level:[2,1.99,3.31],pump:[-3.55,1.65,3],valve:[-.28,2.32,3.95],box:[4.7,1.96,2.95]};
const tags={};for(const k of Object.keys(tagP)){const b=document.createElement('button');b.className='tag';b.dataset.tag=k;b.setAttribute('aria-label','Inspect '+views[k].tag);b.innerHTML='<b>'+views[k].tag+'</b><span></span>';b.onclick=()=>select(k);$('tags').appendChild(b);tags[k]=b;}
function applyCamera(){camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(spherical));camera.lookAt(target);camera.updateMatrixWorld();updateTags();}
function select(k,show=true){const v=views[k];if(!v)return;selected=k;const portrait=app.clientWidth/app.clientHeight<.85;target.set(...v.t);const pos=new THREE.Vector3(...(portrait?v.mobile:v.p));spherical.setFromVector3(pos.sub(target));camera.fov=portrait?(k==='overview'?56:51):49;camera.updateProjectionMatrix();applyCamera();
 for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.view===k));
 for(const [id,b] of Object.entries(tags))b.setAttribute('aria-pressed',String(id===k));
 app.dataset.view=k;$('detail').hidden=k==='overview'||!show;$('hint').hidden=k!=='overview'&&show;
 if(k!=='overview'){ $('detailTag').textContent=v.tag;$('detailName').textContent=v.name;createActions();}updateReadouts();}
function updateTags(){for(const [k,p] of Object.entries(tagP)){const b=tags[k];if(!b)continue;const q=new THREE.Vector3(...p).project(camera);const x=(q.x+1)*app.clientWidth/2,y=(1-q.y)*app.clientHeight/2;
 const visible=selected==='overview'?q.z>-1&&q.z<1&&Math.abs(q.x)<.94&&Math.abs(q.y)<.82:false;
 b.hidden=!visible;if(visible){b.style.left=x+'px';b.style.top=y+'px';}}}
function metric(label,value){return '<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>'}
function drawLCD(s){const value=s.levelPV===null?'BAD':s.levelPV.toFixed(1)+' %';if(value===lastDisplay||!displayContext)return;lastDisplay=value;const c=displayContext;c.fillStyle='#adbe99';c.fillRect(0,0,512,216);c.fillStyle='#293d2f';c.font='bold 34px monospace';c.fillText('LT-701  /  PV',24,53);c.font='bold 94px monospace';c.fillText(value,22,156);displayTexture.needsUpdate=true;}
function updateReadouts(){const s=rig.snapshot();pump=s.pump;flow=s.flow;const pv=s.levelPV===null?'BAD':s.levelPV.toFixed(1)+'%';$('state').textContent=s.latched?'FAULT LATCHED':s.pump?'PUMP RUNNING':'PUMP STOPPED';$('state').classList.toggle('fault',s.latched);
 tags.level.querySelector('span').textContent=pv;tags.pump.querySelector('span').textContent=s.pump?'RUNNING':'STOPPED';tags.valve.querySelector('span').textContent=s.valve.toFixed(0)+'% OPEN';tags.box.querySelector('span').textContent=s.quality==='GOOD'?'SIGNAL GOOD':'PV BAD';
 let r='';if(selected==='level')r=metric('Indicated level',pv)+metric('Virtual signal',s.levelPV===null?'BAD':(4+16*s.levelPV/100).toFixed(2)+' mA');
 if(selected==='pump')r=metric('Feedback',s.pump?'RUNNING':'STOPPED')+metric('Flow',s.flow.toFixed(2)+' u/s');
 if(selected==='valve')r=metric('Travel',s.valve.toFixed(1)+' %')+metric('Command',s.controllerOutput.toFixed(1)+' %');
 if(selected==='box')r=metric('Signal quality',s.quality)+metric('Virtual cover',doorOpen?'OPEN':'CLOSED');
 $('readout').innerHTML=r;drawLCD(s);
 app.dataset.pump=String(s.pump);app.dataset.valve=String(s.valve);app.dataset.level=s.levelPV===null?'BAD':s.levelPV.toFixed(1);app.dataset.flow=s.flow.toFixed(2);app.dataset.fault=String(s.latched);app.dataset.door=String(doorOpen);
}
function btn(label,fn,danger=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(danger)b.className='danger';b.onclick=()=>{fn();updateReadouts();};return b;}
function createActions(){const box=$('detailActions');box.replaceChildren();const row=document.createElement('div');row.className='buttons';box.appendChild(row);
 if(selected==='pump'){row.append(btn('Start virtual pump',()=>rig.command('local','start')),btn('Stop',()=>rig.command('local','stop'),true));}
 if(selected==='level'){row.append(btn('Simulate bad signal',()=>rig.setLevelValid(false),true),btn('Restore signal',()=>rig.setLevelValid(true)),btn('Reset virtual fault',()=>rig.resetFault()));}
 if(selected==='valve'){row.append(btn('Close virtual valve',()=>{rig.selectControlMode('manual');rig.setManualOutput(0);rig.advance(2);}),btn('Open 72%',()=>{rig.selectControlMode('manual');rig.setManualOutput(72);rig.advance(3);}));}
 if(selected==='box'){row.append(btn('Open / close cover',()=>{doorOpen=!doorOpen;}));}
}
function physicalLabel(text,p,w,h,colors=['#e4e8df','#274047']){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle=colors[0];x.fillRect(0,0,512,128);x.strokeStyle=colors[1];x.lineWidth=5;x.strokeRect(3,3,506,122);x.fillStyle=colors[1];x.font='bold 43px Arial';x.textAlign='center';x.fillText(text,256,81);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));m.position.set(...p);scene.add(m);return m;}
function installFlowMarkers(){
 // Visible on the outside of the illustrative pipe rather than a hidden physical fluid.
 // Motion reflects only the shared isolated virtual loop's current synthetic flow.
 const geom=new THREE.SphereGeometry(.035,12,8),mat=new THREE.MeshBasicMaterial({color:0x84f0df});
 for(let i=0;i<7;i++){const m=new THREE.Mesh(geom,mat);m.visible=false;scene.add(m);flowDots.push(m);}
}
function animateFlow(dt){flowPhase=(flowPhase+dt*flow*.12)%1;for(let i=0;i<flowDots.length;i++){const m=flowDots[i],u=(flowPhase+i/flowDots.length)%1;m.visible=flow>.05;m.position.set(-2.75,2.43,2.52-2.05*u);}}
function installLabels(){physicalLabel('V-701  /  WATER',[-3.65,2.74,-1.113],.67,.16);physicalLabel('P-701',[-4.14,1.18,3.43],.35,.087);physicalLabel('TRAINING ONLY',[2,1.26,3.215],.22,.055);
 // Device LCD is generated from shared virtual process state, not baked text.
 const c=document.createElement('canvas');c.width=512;c.height=216;displayContext=c.getContext('2d');displayTexture=new THREE.CanvasTexture(c);displayTexture.colorSpace=THREE.SRGBColorSpace;display=new THREE.Mesh(new THREE.PlaneGeometry(.21,.089),new THREE.MeshBasicMaterial({map:displayTexture}));display.position.set(2,1.615,3.331);scene.add(display);drawLCD(rig.snapshot());
 if(door){const tag=physicalLabel('JB-701',[4.7,1.65,2.971],.39,.097);door.attach(tag);}
}
function resize(){if(!renderer)return;const w=app.clientWidth,h=app.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();updateTags();}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>select(b.dataset.view);
$('close').onclick=()=>{$('detail').hidden=true;$('hint').hidden=false;};
const fingers=new Map();let start={x:0,y:0},lastDist=0;
canvas.addEventListener('pointerdown',e=>{if(!ready)return;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===1){start={x:e.clientX,y:e.clientY};dragged=false;}if(fingers.size===2){const [a,b]=[...fingers.values()];lastDist=Math.hypot(a.x-b.x,a.y-b.y);dragged=true;}});
canvas.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const old=fingers.get(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===2){const [a,b]=[...fingers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);spherical.radius=THREE.MathUtils.clamp(spherical.radius*lastDist/Math.max(1,d),.65,32);lastDist=d;applyCamera();return;}if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)dragged=true;if(dragged){spherical.theta-=(e.clientX-old.x)*.007;spherical.phi=THREE.MathUtils.clamp(spherical.phi+(e.clientY-old.y)*.006,.17,1.47);applyCamera();}});
function finish(e){if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(!dragged&&e.type==='pointerup'&&root){const r=canvas.getBoundingClientRect();cursor.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(cursor,camera);const hits=ray.intersectObject(root,true);if(hits.length){let o=hits[0].object;while(o&&o!==root){const k=Object.keys(views).find(x=>views[x].cat===o.name||x==='box'&&o.name==='DOOR');if(k){select(k);break;}o=o.parent;}}}if(!fingers.size)lastDist=0;}
canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('wheel',e=>{if(!ready)return;e.preventDefault();spherical.radius=THREE.MathUtils.clamp(spherical.radius*Math.exp(e.deltaY*.001),.65,32);applyCamera();},{passive:false});
function tick(now){if(!ready)return;const dt=last?Math.min(.05,(now-last)/1000):0;last=now;elapsed+=dt;if(elapsed>=.25){rig.advance(.25);elapsed=0;updateReadouts();}if(door)door.rotation.y=THREE.MathUtils.lerp(door.rotation.y,doorOpen?-1.48:0,.13);if(rotor&&pump)rotor.rotation.x+=dt*5.4;animateFlow(dt);renderer.render(scene,camera);frame++;app.dataset.frame=String(frame);requestAnimationFrame(tick);}
async function begin(){try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<700?1.15:1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.10;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const hemi=new THREE.HemisphereLight(0xdcefff,0x888b80,1.25);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffefd7,3.15);sun.position.set(5.5,10,7);sun.castShadow=true;sun.shadow.mapSize.set(innerWidth<700?1024:2048,innerWidth<700?1024:2048);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:35});sun.shadow.normalBias=.018;sun.shadow.bias=-.00015;scene.add(sun);
 const fill=new THREE.DirectionalLight(0xc1d9f3,.40);fill.position.set(-7,4,-6);scene.add(fill);
 const draco=new DRACOLoader().setDecoderPath('/vendor/three-r185/addons/libs/draco/gltf/');const gltf=await new GLTFLoader().setDRACOLoader(draco).loadAsync('./field.glb');draco.dispose();root=gltf.scene;scene.add(root);door=root.getObjectByName('DOOR');rotor=root.getObjectByName('ROTOR');let meshes=0;root.traverse(o=>{if(o.isMesh){o.castShadow=!/GROUND|ROAD|YARD GRAVEL/.test(o.name);o.receiveShadow=true;meshes++;}});
 const results=await Promise.allSettled([loadPhotographicMaterials(renderer),loadPhotographicSky(renderer)]);
 if(results[0].status==='fulfilled'){photo=results[0].value;const mats=new Set();root.traverse(o=>{if(o.isMesh&&!mats.has(o.material)){mats.add(o.material);const n=o.material.name;if(n==='CONCRETE_FLOOR')photo.apply(o.material,'floor',[4.5,4.1],.57);else if(n==='CONCRETE_BASE')photo.apply(o.material,'base',[1,1],.45);else if(n==='ROAD ASPHALT')photo.apply(o.material,'road',[7,2],.65);}});app.dataset.photo='ready';}else app.dataset.photo='fallback';
 if(results[1].status==='fulfilled'){sky=results[1].value;scene.background=sky.sky;scene.backgroundIntensity=1.5;scene.environment=sky.environment.texture;scene.environmentIntensity=.82;app.dataset.sky='ready';}else app.dataset.sky='fallback';
 installLabels();installFlowMarkers();resize();window.addEventListener('resize',()=>{resize();select(selected,!$('detail').hidden);});app.dataset.meshes=String(meshes);app.dataset.ready='true';app.dataset.model='original-glb';ready=true;$('loader').hidden=true;select('overview');requestAnimationFrame(tick);
 }catch(e){console.error('Field preview could not render',e);$('loading').textContent='The original 3D sample requires hardware-accelerated WebGL.';$('fallback').hidden=false;app.dataset.ready='false';}}
begin();
