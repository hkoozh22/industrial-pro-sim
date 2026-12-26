/* Original virtual signal-path bay; all terminals and cables derive from the same graph. */
import * as THREE from 'three';
import {stages,channels,loopTerminals,loopInternal} from './loop-network.mjs';
const mat=(color,metal=.15,rough=.62)=>new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough});
export function createLoopWorld(canvas,{onPick,onWire}={}){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xaec6ce);scene.fog=new THREE.Fog(0xaec6ce,26,56);
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.4));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 const camera=new THREE.PerspectiveCamera(57,1,.07,80);
 scene.add(new THREE.HemisphereLight(0xe6f5ff,0x657571,3.1));const sun=new THREE.DirectionalLight(0xffecd0,3.1);sun.position.set(-7,12,10);scene.add(sun);
 const steel=mat(0x81979f,.5,.37),dark=mat(0x233b47,.25,.54),panel=mat(0x586d75,.25,.46),rail=mat(0xa7b1ad,.48,.35),rubber=mat(0x29363b,.05),brass=mat(0xb9a36b,.45,.4),green=mat(0x4ea281,.15),yellow=mat(0xd7b34d,.18);
 const root=new THREE.Group();scene.add(root);const pick=[],wirePick=[],terminals=new Map(),wires=new Map();const stagePos=new Map(stages.map((s,i)=>[s.id,(i-2)*3.25]));
 function mesh(parent,geo,material,x,y,z,action){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);if(action){m.userData.action=action;pick.push(m);}return m;}
 const box=(p,w,h,d,x,y,z,m,a)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z,a);
 const cyl=(p,r,h,x,y,z,m,a)=>mesh(p,new THREE.CylinderGeometry(r,r,h,20),m,x,y,z,a);
 function label(parent,text,x,y,z,width,height,color='#d9ece8',bg='#203743'){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,512,128);g.fillStyle=color;g.font='bold 37px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(text,256,64,486);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return mesh(parent,new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:t}),x,y,z);}
 const texCanvas=document.createElement('canvas');texCanvas.width=128;texCanvas.height=128;const paint=texCanvas.getContext('2d'),pixels=paint.createImageData(128,128);let seed=329;for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=127+(seed>>>27);pixels.data[i]=n;pixels.data[i+1]=n+5;pixels.data[i+2]=n+3;pixels.data[i+3]=255;}paint.putImageData(pixels,0,0);paint.strokeStyle='#828b88';paint.lineWidth=2;paint.strokeRect(1,1,126,126);const tex=new THREE.CanvasTexture(texCanvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(16,8);const floorMat=mat(0xb0b6af,.03,.92);floorMat.map=tex;
 const ground=mesh(root,new THREE.PlaneGeometry(32,15),floorMat,0,-.015,0);ground.rotation.x=-Math.PI/2;
 const back=mat(0x6f8289,.35,.58);box(root,18.6,3.05,.10,0,1.525,-1.32,back);
 const ribs=new THREE.InstancedMesh(new THREE.BoxGeometry(.045,3.05,.06),rail,94);const mm=new THREE.Matrix4();for(let i=0;i<94;i++)ribs.setMatrixAt(i,mm.makeTranslation(-9.25+i*.20,1.525,-1.23));root.add(ribs);
 for(const x of [-9.3,-4.65,0,4.65,9.3])box(root,.12,3.35,.15,x,1.67,-1.16,steel);
 for(const y of [.28,2.78])box(root,18.6,.08,.12,0,y,-1.14,steel);
 for(const x of [-9.2,9.2]){cyl(root,.055,.68,x,.34,1.4,yellow);box(root,.24,.07,.24,x,.035,1.4,steel);}
 box(root,16.7,.06,.35,0,.16,.48,rail);for(let i=0;i<5;i++)box(root,.08,.05,.35,stagePos.get(stages[i].id),.19,.48,dark);
 for(const x of [-11,11]){box(root,.06,.025,12,x,.008,0,yellow);}
 box(root,16.7,.13,.95,0,.065,0,dark);box(root,16.7,.08,.48,0,2.73,-.45,steel);
 for(let i=0;i<stages.length;i++){
  const st=stages[i],x=stagePos.get(st.id),frame=new THREE.Group();frame.position.x=x;root.add(frame);const a={type:'stage',id:st.id};
  box(frame,2.02,.11,.82,0,.12,0,dark,a);box(frame,1.82,2.38,.09,0,1.36,-.30,steel,a);
  for(const xx of [-.89,.89])box(frame,.06,2.40,.40,xx,1.36,-.13,rail,a);
  for(const yy of [.18,2.54])box(frame,1.85,.065,.40,0,yy,-.13,rail,a);
  box(frame,1.65,2.16,.04,0,1.36,-.23,panel,a);
  label(frame,st.label.toUpperCase(),0,2.66,.06,1.74,.23);
  for(const yy of [.48,2.26])box(frame,1.57,.045,.05,0,yy,-.12,rail,a);
  for(let n=0;n<5;n++){const y=2.05-n*.36;box(frame,1.55,.06,.04,0,y,-.10,rail,a);box(frame,.23,.25,.06,0,y,-.06,dark,a);label(frame,channels[n].tag,0,y+.10,.03,.27,.09,'#e6e7ca','#34434a');}
  if(st.id==='field'){const stem=box(frame,.09,.52,.09,-.65,.47,.05,steel,a);const head=cyl(frame,.20,.18,-.65,.82,.05,green,a);head.rotation.x=Math.PI/2;label(frame,'LT / LCS',-.55,.25,.10,.62,.10);}
  if(st.id==='plc'){box(frame,.33,1.58,.21,-.59,1.36,-.055,dark,a);for(let n=0;n<5;n++)box(frame,.075,.052,.025,-.61,2.04-n*.30,.079,green,a);label(frame,'PLC I/O',-.59,2.23,.09,.33,.11);}
 }
 for(const t of loopTerminals){const c=channels.findIndex(c=>c.id===t.channel),x=stagePos.get(t.stage)+(t.side==='L'?-.52:t.side==='R'?.52:0),y=2.05-c*.36,z=.10;
  const a={type:'terminal',id:t.id};box(root,.30,.245,.15,x,y,z-.10,dark,a);box(root,.26,.205,.08,x,y,z-.025,rail,a);
  const sleeve=cyl(root,.088,.035,x,y,z+.02,rubber,a);sleeve.rotation.x=Math.PI/2;
  const terminalMat=brass.clone();const screw=cyl(root,.065,.055,x,y,z+.05,terminalMat,a);screw.rotation.x=Math.PI/2;box(root,.085,.014,.016,x,y,z+.083,dark,a);
  label(root,t.stage==='field'||t.stage==='plc'?t.type+' '+channels[c].tag:t.label,x,y-.147,z+.018,.37,.10);
  terminals.set(t.id,{p:new THREE.Vector3(x,y,z+.09),material:terminalMat,object:screw});
 }
 for(const [a,b] of loopInternal){const p=terminals.get(a).p,q=terminals.get(b).p;const path=new THREE.LineCurve3(p.clone().setZ(.045),q.clone().setZ(.045));mesh(root,new THREE.TubeGeometry(path,2,.013,5,false),rail,0,0,0);}
 let focusStage='overview',focusId=null,signature='',activeChannel='level',selected=null,first=null,dirty=true,raf=0,disposed=false;
 function resize(){const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;if(focusStage==='overview')place('overview');}
 const ro=new ResizeObserver(resize);ro.observe(canvas);resize();
 function place(stage,id=null){focusStage=stage;focusId=id;if(stage==='overview'){const aspect=Math.max(.45,canvas.clientWidth/Math.max(1,canvas.clientHeight)),distance=Math.max(10.6,8.3/(Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*aspect)*1.08);camera.position.set(0,4.5+(distance-10.6)*.20,distance);camera.lookAt(0,1.3,0);}else{const x=stagePos.get(stage),p=id?terminals.get(id)?.p:null;if(x==null)return;camera.position.set(x+(p?(p.x-x)*.27:0),p?Math.max(1.38,p.y+.18):1.64,p?2.65:3.35);camera.lookAt(x,p?Math.min(1.7,Math.max(1.15,p.y)):1.36,0);}
  camera.updateMatrixWorld();canvas.dataset.focusStage=stage;canvas.dataset.focusTerminal=id??'';dirty=true;projectTargets();}
 function projectTargets(){const w=canvas.clientWidth,h=canvas.clientHeight,targets={};for(const [id,t] of terminals){const q=t.p.clone().project(camera);if(q.z>=-1&&q.z<=1&&Math.abs(q.x)<1&&Math.abs(q.y)<1)targets[id]=[(q.x+1)*w/2,(1-q.y)*h/2].map(Math.round);}canvas.dataset.terminalTargets=JSON.stringify(targets);}
 function focusTerminal(id){const t=loopTerminals.find(t=>t.id===id);if(t)place(t.stage,id);}
 function sync(snapshot,view){
  const k=JSON.stringify(snapshot.wires);if(k!==signature){signature=k;for(const m of wires.values()){root.remove(m);m.geometry.dispose();m.material.dispose();}wires.clear();wirePick.length=0;
   for(const w of snapshot.wires){const a=terminals.get(w.a).p,b=terminals.get(w.b).p;
    const path=new THREE.CubicBezierCurve3(a,new THREE.Vector3(a.x+.33*(b.x-a.x),a.y,.62),new THREE.Vector3(a.x+.67*(b.x-a.x),b.y,.62),b);
    const m=mesh(root,new THREE.TubeGeometry(path,24,.019,8,false),mat(w.color,.04,.49),0,0,0);m.userData.action={type:'wire',id:w.id};wirePick.push(m);wires.set(w.id,m);}
  }
  activeChannel=view.channel;selected=view.selected;first=view.first;
  for(const t of loopTerminals){const m=terminals.get(t.id).material;if(t.id===first){m.color.set(0xf7d86f);m.emissive.set(0x6e5312);}else if(t.id===selected){m.color.set(0x6bd9db);m.emissive.set(0x1c6c70);}else if(t.channel===activeChannel){m.color.set(0xd8c08a);m.emissive.set(0x29210d);}else{m.color.set(0x93805b);m.emissive.set(0x000000);}}
  dirty=true;
 }
 const ray=new THREE.Raycaster(),v=new THREE.Vector2();let down=null;
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture?.(e.pointerId);down=[e.clientX,e.clientY];});
 canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>8){down=null;return;}down=null;const b=canvas.getBoundingClientRect();v.set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2);ray.setFromCamera(v,camera);const hit=ray.intersectObjects([...pick,...wirePick],false)[0];const a=hit?.object.userData.action;canvas.dataset.lastRay=a?String(a.type)+':'+String(a.id??''):'miss';if(a?.type==='terminal'){canvas.dataset.pickedTerminal=a.id;onPick?.(a.id);}else if(a?.type==='stage')place(a.id);else if(a?.type==='wire')onWire?.(a.id);});
 function frame(){if(disposed)return;raf=requestAnimationFrame(frame);if(dirty){dirty=false;renderer.render(scene,camera);canvas.dataset.rendered='true';projectTargets();}}
 place('overview');frame();canvas.dataset.renderer='webgl2';
 function dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();root.traverse(o=>{o.geometry?.dispose?.();if(o.material){o.material.map?.dispose?.();o.material.dispose?.();}});renderer.dispose();}
 return {focusTerminal,focusStage:stage=>place(stage),sync,dispose};
}
