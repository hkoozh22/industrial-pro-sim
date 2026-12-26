/* Original fictional cabinet/skid, shared with the isolated water rig UI. */
import * as THREE from 'three';
import {endpoints} from './wire-rig-core.mjs';
const mat=(color,metal=.15,rough=.52)=>new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough});
export function createRigWorld(scene){
 const group=new THREE.Group();group.position.set(9.5,0,12.55);scene.add(group);
 const pick=[],panels=[],terminals=new Map(),wireMeshes=new Map(),commandMeshes={};
 const steel=mat(0x889da4,.55,.38),dark=mat(0x233b47,.3),gray=mat(0x9eacaa,.45),plate=mat(0x697978,.22),brass=mat(0xb8a37b,.6),rubber=mat(0x14262d,.06),blue=mat(0x3b7087,.25),green=mat(0x3a916d,.25),glass=new THREE.MeshStandardMaterial({color:0x90d1d9,transparent:true,opacity:.25,roughness:.18,metalness:.05,depthWrite:false}),liquid=new THREE.MeshStandardMaterial({color:0x3eacc0,roughness:.2,metalness:.12,transparent:true,opacity:.87});
 function mesh(parent,geo,material,x,y,z,action=null){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);if(action){m.userData.rigAction=action;pick.push(m);}return m;}
 function box(parent,w,h,d,x,y,z,material,action=null){return mesh(parent,new THREE.BoxGeometry(w,h,d),material,x,y,z,action);}
 function cylinder(parent,r1,r2,h,x,y,z,material,action=null){return mesh(parent,new THREE.CylinderGeometry(r1,r2,h,24),material,x,y,z,action);}
 const target={type:'cabinet'},inspect={type:'inspect'};
 box(group,1.65,.15,.85,0,.075,0,dark,target);
 box(group,1.46,2.18,.09,0,1.24,.24,gray,target);
 for(const x of [-.72,.72])box(group,.07,2.22,.5,x,1.24,0,steel,target);
 for(const y of [.15,2.34])box(group,1.5,.07,.5,0,y,0,steel,target);
 box(group,1.32,2.02,.05,0,1.24,.15,plate,target);
 for(const x of [-.64,.64])for(const y of [.30,2.18]){const screw=cylinder(group,.023,.023,.035,x,y,.09,steel);screw.rotation.x=Math.PI/2;}
 for(const x of [-.44,.44]){box(group,.12,1.53,.025,x,1.25,.10,steel);box(group,.16,.045,.04,x,.49,.07,steel);box(group,.16,.045,.04,x,2.02,.07,steel);}
 const door=new THREE.Group();door.position.set(-.72,1.24,-.28);group.add(door);
 box(door,1.43,2.18,.07,.715,0,0,steel,target);
 box(door,.72,.38,.035,.72,.56,-.046,dark,target);
 box(door,.65,.31,.015,.72,.56,-.07,blue,target);
 box(door,.065,.29,.07,1.31,-.12,-.08,rubber,target);
 for(const y of [-.76,.74]){const hinge=cylinder(door,.035,.035,.16,.02,y,-.02,brass,target);hinge.rotation.z=0;}
 const rail=box(group,.96,1.42,.04,0,1.26,.08,gray,inspect);
 for(let i=0;i<5;i++){const y=1.82-i*.28;box(group,1.13,.045,.045,0,y,.065,gray,inspect);}
 const tray=new THREE.Group();group.add(tray);box(tray,.18,1.62,.07,0,1.24,.0,gray,inspect);
 for(let i=0;i<14;i++)box(tray,.19,.026,.02,0,.48+i*.116,-.04,dark,inspect);
 for(const [i,e] of endpoints.entries()){
   const x=e.side==='field'?.44:-.44,y=1.82-Math.floor(i/2)*.28;
   const action={type:'terminal',id:e.id};
   box(group,.22,.19,.1,x,y,.035,dark,action);
   box(group,.205,.155,.065,x,y,-.027,gray,action);
   const sleeve=cylinder(group,.069,.069,.027,x,y,-.067,rubber,action);sleeve.rotation.x=Math.PI/2;
   const material=brass.clone(),front=cylinder(group,.052,.052,.04,x,y,-.08,material,action);front.rotation.x=Math.PI/2;
   box(group,.070,.012,.02,x,y,-.105,steel,action);terminals.set(e.id,{p:new THREE.Vector3(x,y,-.12),material,front});
 }
 function makeTag(text,x,y,z,w,h){
  const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle='#18323c';g.fillRect(0,0,512,128);g.fillStyle='#d7f2ec';g.font='bold 42px Arial';g.textAlign='center';g.fillText(text,256,78);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=mesh(group,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}),x,y,z);m.rotation.y=Math.PI;panels.push(m);return m;
 }
 makeTag('JB-701 / I/O',0,2.49,-.25,1.42,.24);
 makeTag('FIELD',.44,2.1,-.08,.45,.11);makeTag('I/O',-.44,2.1,-.08,.45,.11);
 for(const [i,e] of endpoints.entries()){const num=String(Math.floor(i/2)+1).padStart(2,'0');makeTag((e.side==='field'?'XT-F':'XT-C')+num+' · '+e.label,e.side==='field'?.44:-.44,1.695-Math.floor(i/2)*.28,-.125,.42,.090);}
 // Separate benign water-loop skid, not part of the boiler process.
 const skid=new THREE.Group();skid.position.set(1.94,0,.10);group.add(skid);
 box(skid,1.95,.13,.95,0,.065,0,dark,inspect);
 const tank=cylinder(skid,.39,.39,1.23,.49,.80,.04,glass,inspect);tank.renderOrder=3;
 const water=cylinder(skid,.37,.37,1,.49,.30,.04,liquid,inspect);water.renderOrder=2;
 for(const y of [.20,1.42])cylinder(skid,.42,.42,.055,.49,y,.04,steel,inspect);
 for(const x of [.19,.79])box(skid,.04,1.20,.04,x,.79,-.24,steel,inspect);
 const pump=cylinder(skid,.19,.19,.35,-.55,.42,0,blue,inspect);pump.rotation.z=Math.PI/2;
 const pumpWheel=cylinder(skid,.143,.143,.055,-.55,.42,-.27,green,inspect);pumpWheel.rotation.x=Math.PI/2;
 const rotor=new THREE.Group();rotor.position.set(-.55,.42,-.315);skid.add(rotor);for(let i=0;i<4;i++){const angle=i*Math.PI/2;const b=box(rotor,.10,.027,.02,Math.cos(angle)*.055,Math.sin(angle)*.055,0,steel,inspect);b.rotation.z=angle;}
 function pipe(parent,points,r=.038,material=steel){let curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));return mesh(parent,new THREE.TubeGeometry(curve,32,r,10,false),material,0,0,0,inspect);}
 const pipePoints=[[-.77,.42,0],[-.55,.42,0],[-.30,.42,0],[-.10,.42,0],[.10,.42,0],[.10,1.18,0],[.47,1.18,0]];
 pipe(skid,pipePoints);
 const flowCurve=new THREE.CatmullRomCurve3(pipePoints.map(([x,y,z])=>new THREE.Vector3(x,y,z-.055)));
 const flowBeads=new THREE.InstancedMesh(new THREE.SphereGeometry(.026,8,6),new THREE.MeshBasicMaterial({color:0x83ffcf}),7);flowBeads.visible=false;flowBeads.frustumCulled=false;skid.add(flowBeads);const flowMatrix=new THREE.Matrix4();
 // Original local control station: two physical buttons use the same isolated virtual command path.
 const local=new THREE.Group();local.position.set(-.95,.0,-.10);skid.add(local);box(local,.09,1.05,.09,0,.58,0,steel,inspect);box(local,.36,.47,.13,0,1.22,0,gray,inspect);box(local,.29,.38,.04,0,1.22,-.085,dark,inspect);
 for(const [key,y,color] of [['start',1.30,0x399c75],['stop',1.13,0xb34f41]]){const action={type:'command',command:key};const bezel=cylinder(local,.071,.071,.031,0,y,-.12,steel,action);bezel.rotation.x=Math.PI/2;const cap=cylinder(local,.056,.056,.046,0,y,-.145,mat(color,.13,.4),action);cap.rotation.x=Math.PI/2;commandMeshes[key]=cap;}
 makeTag('LCS-701',.99,1.68,-.18,.37,.12);makeTag('START',.99,1.48,-.19,.25,.08);makeTag('STOP',.99,1.03,-.19,.25,.08);
 const valveBody=box(skid,.18,.17,.16,-.10,.42,0,green,inspect);const valveStem=box(skid,.035,.19,.035,-.10,.56,0,steel,inspect);
 const lamp=cylinder(skid,.05,.05,.027,-.55,.67,-.17,new THREE.MeshStandardMaterial({color:0x657881,emissive:0x000000}),inspect);lamp.rotation.x=Math.PI/2;
 makeTag('V-701',2.43,1.12,-.40,.42,.11);makeTag('P-701 / LV-701',1.62,.23,-.40,.73,.13);
 const readCanvas=document.createElement('canvas');readCanvas.width=512;readCanvas.height=256;const ctx=readCanvas.getContext('2d'),readTex=new THREE.CanvasTexture(readCanvas);readTex.colorSpace=THREE.SRGBColorSpace;const display=mesh(group,new THREE.PlaneGeometry(.81,.40),new THREE.MeshBasicMaterial({map:readTex,side:THREE.DoubleSide}),2.0,1.74,-.24);display.rotation.y=Math.PI;pick.push(display);display.userData.rigAction=inspect;
 let stateKey='',wireKey='',doorTarget=0,latest=null,view=null,phase=0;
 function set(s,v){
  latest=s;view=v;
  const key=JSON.stringify([s.pump,s.valve,s.flow,s.level,s.levelPV,s.reason,v.door,v.wireMode,v.first,v.showWire,v.showTray,v.showTags,s.wires]);
  const nextWire=JSON.stringify(s.wires);
  if(nextWire!==wireKey){wireKey=nextWire;for(const m of wireMeshes.values()){group.remove(m);m.geometry.dispose();m.material.dispose();}wireMeshes.clear();
   for(const w of s.wires){const a=terminals.get(w.a).p,b=terminals.get(w.b).p;
    const curve=new THREE.CubicBezierCurve3(a,new THREE.Vector3(a.x*.34,a.y,-.22),new THREE.Vector3(b.x*.34,b.y,-.22),b);
    const m=mesh(group,new THREE.TubeGeometry(curve,24,.013,8,false),mat(w.color,.05,.55),0,0,0);wireMeshes.set(w.id,m);}
  }
  doorTarget=v.door?2.75:0;tray.visible=v.showTray;for(const m of wireMeshes.values())m.visible=v.door&&v.showWire;for(const m of panels)m.visible=v.showTags;
  for(const [id,t] of terminals){const selected=v.first===id;t.material.color.set(selected?0xeee3a0:0xc2a86e);t.material.emissive.set(selected?0x756120:0x000000);}
  water.scale.y=Math.max(.001,1.17*s.level/100);water.position.y=.215+water.scale.y*.5;valveStem.scale.y=.3+.7*s.valve/100;valveBody.material= s.valve>0?green:gray;
  lamp.material.color.set(s.pump?0x6be6ab:0x60747d);lamp.material.emissive.set(s.pump?0x2c8c57:0x000000);flowBeads.visible=s.flow>0;
  if(key!==stateKey){
   stateKey=key;ctx.fillStyle='#18363e';ctx.fillRect(0,0,512,256);ctx.fillStyle='#c4e5d9';ctx.font='bold 31px Arial';ctx.fillText('WATER LOOP 701',22,44);ctx.font='bold 28px Arial';ctx.fillText('PUMP '+(s.pump?'RUNNING':'STOPPED'),22,103);ctx.fillText('FLOW '+s.flow.toFixed(2)+' u/s',22,151);ctx.fillText('LEVEL '+s.level.toFixed(1)+'%',22,200);ctx.font='19px Arial';ctx.fillStyle=s.latched?'#ffb9a9':'#a7d6d1';ctx.fillText(s.reason,22,239);readTex.needsUpdate=true;return true;
  }return false;
 }
 function tick(dt,inView){
  let dirty=false;if(Math.abs(door.rotation.y-doorTarget)>.008){door.rotation.y+=(doorTarget-door.rotation.y)*(1-Math.exp(-dt*10));if(Math.abs(door.rotation.y-doorTarget)<.008)door.rotation.y=doorTarget;dirty=true;}
  if(latest?.pump&&inView){rotor.rotation.z+=dt*5;dirty=true;}if(latest?.flow>0&&inView){phase=(phase+dt*.16*latest.flow)%1;for(let i=0;i<7;i++){const p=flowCurve.getPointAt((phase+i/7)%1);flowMatrix.makeTranslation(p.x,p.y,p.z);flowBeads.setMatrixAt(i,flowMatrix);}flowBeads.instanceMatrix.needsUpdate=true;dirty=true;}return dirty&&inView;
 }
 function dispose(){group.traverse(o=>{o.geometry?.dispose?.();if(o.material){o.material.map?.dispose?.();o.material.dispose?.();}});scene.remove(group);}
 function screenTargets(camera,width,height){group.updateMatrixWorld(true);const project=p=>{const q=group.localToWorld(p.clone()).project(camera);return [(q.x+1)*width/2,(1-q.y)*height/2].map(Math.round);};const commands=Object.fromEntries(Object.entries(commandMeshes).map(([id,m])=>[id,project(group.worldToLocal(m.getWorldPosition(new THREE.Vector3())))]));return {door:project(new THREE.Vector3(0,1.24,-.325)),terminals:Object.fromEntries([...terminals].map(([id,t])=>[id,project(t.p)])),commands};}
 return {pick,set,tick,dispose,group,door,screenTargets};
}
