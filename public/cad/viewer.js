import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const $=id=>document.getElementById(id), stage=$('stage');
const parts=[];
let renderer,scene,camera,orbit,resize,frame=0,selected=null,isolated=false,section=false,wire=false,disposed=false;
const hidden=new Set(),plane=new T.Plane(new T.Vector3(0,0,-1),0);
const metal=(color,metalness=.72,roughness=.31)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide,clippingPlanes:[plane]});
const cast=0x607f94,steel=0xb7c4cb,bronze=0xc49b51,blue=0x345d79,rubber=0x36434b;
function part(id,name,info,spread){const group=new T.Group();group.name=name;scene.add(group);const p={id,name,info,group,spread:new T.Vector3(...spread),meshes:[]};parts.push(p);return p}
function mesh(p,geo,color,x=0,y=0,z=0,rx=0,ry=0,rz=0,m=.72){const obj=new T.Mesh(geo,metal(color,m));obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.userData.part=p.id;p.group.add(obj);p.meshes.push(obj);return obj}
const cyl=(p,r,h,color,x,y,z=0,rz=0,r2=r)=>mesh(p,new T.CylinderGeometry(r,r2,h,64),color,x,y,z,0,0,rz);
function ring(p,outer,inner,h,color,x,y,z=0,rz=0){const pts=[[inner,-h/2],[outer,-h/2],[outer,h/2],[inner,h/2],[inner,-h/2]].map(a=>new T.Vector2(...a));return mesh(p,new T.LatheGeometry(pts,64),color,x,y,z,0,0,rz)}
function box(p,x,y,z,a,b,c,color){return mesh(p,new T.BoxGeometry(a,b,c),color,x,y,z)}
function build(){
 const body=part('body','01 · Valve body','Cast body and pipe connections. Internal flow path is simplified.',[0,-.5,0]);
 // Hollow body shell and bore rings; illustrative geometry, not a pressure-rated casting.
 const profile=[[.30,-.52],[.68,-.52],[.88,-.22],[.93,.18],[.74,.50],[.40,.63],[.32,.63],[.60,.40],[.72,.12],[.65,-.20],[.42,-.37],[.30,-.37],[.30,-.52]].map(v=>new T.Vector2(...v));
 mesh(body,new T.LatheGeometry(profile,72),cast);
 for(const sign of [-1,1]){ring(body,.39,.25,.82,cast,sign*1.0,-.10,0,Math.PI/2);ring(body,.58,.25,.18,steel,sign*1.50,-.10,0,Math.PI/2);for(let i=0;i<8;i++){const a=i*Math.PI/4;ring(body,.055,.022,.21,steel,sign*1.50,-.10+.46*Math.cos(a),.46*Math.sin(a),Math.PI/2)}}
 const seat=part('seat','02 · Seat ring','Seating surface for the moving plug.',[-.75,-.35,.1]);ring(seat,.40,.19,.13,bronze,0,.08);
 const plug=part('plug','03 · Plug','Moves with the stem away from the seat as opening increases.',[.8,.45,0]);cyl(plug,.14,.22,bronze,0,.255,0,0,.23);
 const bonnet=part('bonnet','04 · Bonnet','Supports stem guidance and seals the body opening.',[0,.65,0]);ring(bonnet,.58,.13,.18,cast,0,.63);ring(bonnet,.26,.12,.58,steel,0,.98);ring(bonnet,.35,.12,.10,steel,0,1.26);
 const stem=part('stem','05 · Stem','Transmits actuator movement to the plug.',[.65,.7,0]);cyl(stem,.075,2.65,steel,0,1.68);
 const yoke=part('yoke','06 · Yoke','Supports the actuator above the bonnet.',[-.8,.55,0]);for(const x of [-.43,.43])box(yoke,x,1.68,0,.15,.89,.22,cast);ring(yoke,.57,.18,.16,cast,0,2.13);
 const housing=part('housing','07 · Actuator casing','Illustrative diaphragm housing and spring chamber.',[0,1.45,0]);const dome=[[.12,2.26],[.76,2.26],[1.04,2.44],[1.06,2.56],[.96,2.78],[.72,3.05],[.18,3.17],[.12,3.14],[.68,2.98],[.88,2.75],[.97,2.53],[.94,2.48],[.73,2.33],[.12,2.33],[.12,2.26]].map(v=>new T.Vector2(...v));mesh(housing,new T.LatheGeometry(dome,72),blue);ring(housing,1.12,.88,.10,steel,0,2.50);for(let i=0;i<12;i++){let a=i*Math.PI/6;cyl(housing,.045,.16,steel,1.02*Math.cos(a),2.50,1.02*Math.sin(a))}
 const diaphragm=part('diaphragm','08 · Diaphragm and plate','Idealized pressure-to-travel assembly. Membrane deformation is not solved.',[.95,1.05,0]);cyl(diaphragm,.87,.055,rubber,0,2.49);cyl(diaphragm,.43,.09,steel,0,2.54);
 const spring=part('spring','09 · Spring','Opposes diaphragm travel; pitch changes with the illustrative motion.',[-.85,1.35,0]);spring.coil=null;
 const mount=part('mount','10 · Positioner bracket','Generic mounting bracket, not a manufacturer positioner model.',[1.1,.4,.1]);box(mount,.68,1.75,0,.14,.55,.36,steel);box(mount,.89,1.52,0,.45,.13,.36,steel);
}
function springGeometry(t){const points=[],height=.50-.20*t;for(let i=0;i<=192;i++){let a=2*Math.PI*6*i/192;points.push(new T.Vector3(.29*Math.cos(a),2.64+height*i/192+.20*t,.29*Math.sin(a)))}return new T.TubeGeometry(new T.CatmullRomCurve3(points),192,.045,10,false)}
function setView(x,y,z){camera.position.set(x,y,z);orbit.target.set(0,1.25,0);orbit.update()}
function fit(){setView(5.8,4.6,7.5)}
function apply(){const exp=Number($('explode').value)/100,t=Number($('stroke').value)/100;const sp=parts.find(p=>p.id==='spring');if(!sp.coil){sp.coil=mesh(sp,springGeometry(t),steel);sp.last=t}else if(sp.last!==t){sp.coil.geometry.dispose();sp.coil.geometry=springGeometry(t);sp.last=t}
 plane.constant=Number($('cut').value);renderer.localClippingEnabled=section;$('cut').disabled=!section;
 for(const p of parts){p.group.position.copy(p.spread).multiplyScalar(exp);if(['stem','plug','diaphragm'].includes(p.id))p.group.position.y+=.20*t;p.group.visible=!hidden.has(p.id)&&(!isolated||selected===p.id);for(const m of p.meshes){m.material.wireframe=wire;m.material.emissive.setHex(p.id===selected?0x57340d:0);m.material.emissiveIntensity=p.id===selected?.36:0}
 const b=$('part-'+p.id);b.setAttribute('aria-pressed',String(p.id===selected));b.querySelector('span').textContent=hidden.has(p.id)?'Hidden':''}
 $('explode-value').textContent=Math.round(exp*100)+'%';$('stroke-value').textContent=Math.round(t*100)+'%';$('cut-value').textContent=plane.constant.toFixed(2);
 $('detail').textContent=parts.find(p=>p.id===selected)?.info||'Select an assembly part.';
 $('isolate').disabled=!selected;$('hide').disabled=!selected;$('isolate').setAttribute('aria-pressed',String(isolated));$('section').setAttribute('aria-pressed',String(section));$('wire').setAttribute('aria-pressed',String(wire));$('hide').textContent=selected&&hidden.has(selected)?'Show part':'Hide part';
 stage.dataset.selected=selected||'';stage.dataset.visible=String(parts.filter(p=>p.group.visible).length);stage.dataset.section=String(section);stage.dataset.wire=String(wire);stage.dataset.plugTravel=String(.20*t);stage.dataset.plugOffset=String(parts.find(p=>p.id==='plug').group.position.y);
}
function select(id){selected=id;apply()}
function init(){
 renderer=new T.WebGLRenderer({antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0xdce5ec);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;stage.prepend(renderer.domElement);
 scene=new T.Scene();camera=new T.PerspectiveCamera(39,1,.05,100);orbit=new OrbitControls(camera,renderer.domElement);orbit.enableDamping=true;orbit.minDistance=2;orbit.maxDistance=22;fit();
 scene.add(new T.HemisphereLight(0xf6fbff,0x526376,2.4));for(const [x,y,z,i] of [[5,8,5,3],[-5,3,-3,2],[0,6,-5,2]]){const l=new T.DirectionalLight(0xffffff,i);l.position.set(x,y,z);scene.add(l)}
 build();for(const p of parts){const b=document.createElement('button');b.id='part-'+p.id;b.type='button';b.textContent=p.name;const label=document.createElement('span');b.append(label);b.onclick=()=>select(p.id);$('parts').append(b)}
 const pointer=new T.Vector2(),ray=new T.Raycaster();let down;renderer.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});renderer.domElement.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const rect=renderer.domElement.getBoundingClientRect();pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(parts.filter(p=>p.group.visible).flatMap(p=>p.meshes)).find(h=>!section||plane.distanceToPoint(h.point)>=0);if(hit)select(hit.object.userData.part)});
 for(const id of ['explode','stroke','cut'])$(id).oninput=apply;$('iso').onclick=fit;$('fit').onclick=fit;$('front').onclick=()=>setView(0,1.25,9);$('side').onclick=()=>setView(9,1.25,0);$('wire').onclick=()=>{wire=!wire;apply()};$('section').onclick=()=>{section=!section;apply()};$('isolate').onclick=()=>{if(selected){hidden.delete(selected);isolated=!isolated;apply()}};$('hide').onclick=()=>{if(selected){if(hidden.has(selected))hidden.delete(selected);else hidden.add(selected);isolated=false;apply()}};$('show').onclick=()=>{hidden.clear();isolated=false;apply()};$('reset').onclick=()=>{selected=null;isolated=section=wire=false;hidden.clear();$('explode').value=$('stroke').value=$('cut').value=0;fit();apply()};$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.parentElement.requestFullscreen()}catch{ $('status').textContent='Full screen unavailable on this device.'}};
 resize=new ResizeObserver(()=>{const w=stage.clientWidth,h=stage.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}});resize.observe(stage);apply();$('status').textContent='3D viewer ready';stage.dataset.ready='true';
 function render(){if(disposed)return;orbit.update();renderer.render(scene,camera);frame=requestAnimationFrame(render)}render();
}
function dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(frame);resize?.disconnect();orbit?.dispose();for(const p of parts)for(const m of p.meshes){m.geometry.dispose();m.material.dispose()}renderer?.dispose()}
try{init();window.addEventListener('pagehide',e=>{if(!e.persisted)dispose()});renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();$('status').textContent='3D context lost.';$('fallback').hidden=false;cancelAnimationFrame(frame)})}catch(e){dispose();$('status').textContent='3D viewer unavailable.';$('fallback').hidden=false;console.error(e)}
