/* Original stand-alone fictional workshop. Three.js r185, original Blender geometry,
   local CC0 photo surfaces, reused independent virtual water loop. No live plant I/O. */
import * as THREE from 'three';
import {GLTFLoader} from '/vendor/three-r185/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from '/vendor/three-r185/addons/loaders/DRACOLoader.js';
import {KTX2Loader} from '/vendor/three-r185/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from '/vendor/three-r185/addons/libs/meshopt_decoder.module.js';
import {loadPhotographicMaterials,loadPhotographicSky} from '../photographic-materials.js';
import {makeIndustrialSurfaces} from './surface-detail.js';
import {createWaterRig,endpoints,colors} from '../wire-rig-core.mjs';
import {mountScadaPanel,virtualLevelPercent} from './scada-panel.mjs';
import {compareVirtualPid} from './pid-comparison.mjs';
import {createWaterDiagnosis} from './water-diagnosis.mjs';
import {createProbeLog,probeReading} from './virtual-probe.mjs';
const $=id=>document.getElementById(id),app=$('app'),canvas=$('world'),rig=createWaterRig();
for(const e of endpoints.filter(e=>e.side==='field'))rig.connect(e.id,endpoints.find(x=>x.side==='controller'&&x.kind===e.kind).id,colors[0]);
rig.command('local','start');rig.advance(4);
const scadaDialog=$('waterScadaDialog'),workDialog=$('waterWorkOrder'),work=createWaterDiagnosis(),probeDialog=$('virtualProbe'),probeLog=createProbeLog();
let probePoint='source',probeReceiver=null;
let scadaPanel=null,dirty=true,fallbackTimer=null;
function openScada(){if(!scadaPanel)scadaPanel=mountScadaPanel($('waterScadaHost'),rig,{onChange:updateReadouts,trainingTuning:true,compareTuning:compareVirtualPid,valveExercise:true,virtualIo:true});scadaPanel.paint();if(!scadaDialog.open)scadaDialog.showModal();paintWork();}
$('waterScadaToggle').onclick=openScada;$('fallbackScada').onclick=openScada;
new MutationObserver(paintWork).observe($('waterScadaHost'),{attributes:true,attributeFilter:['data-scada-tab']});
$('waterScadaClose').onclick=()=>scadaDialog.close();
scadaDialog.addEventListener('close',()=>{dirty=true;});
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(49,1,.035,250);
scene.background=new THREE.Color(0xb8d0df);scene.fog=new THREE.FogExp2(0xb9c7d0,.005);
const target=new THREE.Vector3(),spherical=new THREE.Spherical(),ray=new THREE.Raycaster(),cursor=new THREE.Vector2();
let renderer,root,photo,sky,surfaces,door,rotor,display,displayContext,displayTexture,frame=0,last=0,elapsed=0,selected='overview',doorOpen=false,dragged=false,ready=false;
let inventoryGauge=null,travelIndicator=null,flowMeter=null,junctionLink=null,localStation=null;
let lastDisplay='',pump=false,flow=0,flowPhase=0,flowDots=[],doorAnimation=null,software=false,frameDelay=25;
const views={
 overview:{p:[8.4,5.1,10.8],t:[-.8,1.35,.0],mobile:[11.4,6.4,15.0]},
 vessel:{p:[-3.65,2.95,2.25],t:[-4.65,2.35,-.94],mobile:[-3.90,2.75,3.20],mt:[-4.65,1.95,-.94],cat:'VESSEL',tag:'V-701',name:'Virtual water inventory'},
 level:{p:[2.62,1.99,4.77],t:[2.01,1.46,3.10],mobile:[2.72,2.11,5.41],mt:[2.01,1.23,3.10],cat:'LT',tag:'LT-701',name:'Level transmitter'},
 pump:{p:[-1.1,2.17,5.52],t:[-3.2,.99,3.05],mobile:[-.5,2.50,6.65],mt:[-3.2,.73,3.05],cat:'PUMP',tag:'P-701',name:'Circulation pump'},
 flow:{p:[-.92,3.37,3.80],t:[-2.75,2.46,1.25],mobile:[-1.30,3.40,4.15],mt:[-2.75,2.35,1.25],cat:'VIRTUAL_FLOW_METER',tag:'FT-701',name:'Virtual flow indicator'},
 valve:{p:[.64,2.37,5.65],t:[-.28,1.96,3.25],mobile:[.85,2.56,6.30],mt:[-.28,1.62,3.25],cat:'VALVE',tag:'LV-701',name:'Control valve'},
 local:{p:[-4.88,1.78,5.50],t:[-5.25,1.62,3.74],mobile:[-4.90,1.91,6.05],mt:[-5.25,1.43,3.74],cat:'VIRTUAL_LOCAL_STATION',tag:'LCS-701',name:'Virtual local control station'},
 box:{p:[5.4,1.92,4.35],t:[4.7,1.44,2.78],mobile:[5.7,2.08,5.03],mt:[4.7,1.18,2.78],cat:'JB',tag:'JB-701',name:'Field junction box'}
};
const tagP={vessel:[-4.65,3.15,-.91],level:[2,1.99,3.31],pump:[-3.55,1.65,3],flow:[-2.75,3.15,1.25],valve:[-.28,2.32,3.95],box:[4.7,1.96,2.95]};
let tagSignature='';const tags={};for(const k of Object.keys(tagP)){const b=document.createElement('button');b.className='tag';b.dataset.tag=k;b.setAttribute('aria-label','Inspect '+views[k].tag);b.innerHTML='<b>'+views[k].tag+'</b><span></span>';b.onclick=()=>select(k);$('tags').appendChild(b);tags[k]=b;}
function applyCamera(){dirty=true;camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(spherical));camera.lookAt(target);camera.updateMatrixWorld();const g=new THREE.Vector3(-4.65,2.36,-.82).project(camera),r=canvas.getBoundingClientRect();app.dataset.gaugeXY=Math.round(r.left+(g.x+1)*r.width/2)+','+Math.round(r.top+(1-g.y)*r.height/2);const ft=new THREE.Vector3(-2.75,2.81,1.375).project(camera);app.dataset.flowMeterXY=Math.round(r.left+(ft.x+1)*r.width/2)+','+Math.round(r.top+(1-ft.y)*r.height/2);const jl=new THREE.Vector3(4.7,1.765,3.04).project(camera);app.dataset.junctionLinkXY=Math.round(r.left+(jl.x+1)*r.width/2)+','+Math.round(r.top+(1-jl.y)*r.height/2);if(localStation){for(const [key,pos] of Object.entries(localStation.pickPoints)){const q=pos.clone().project(camera);app.dataset[key+'XY']=Math.round(r.left+(q.x+1)*r.width/2)+','+Math.round(r.top+(1-q.y)*r.height/2);}}if(display&&probeReceiver){for(const [key,pos] of [['probeSource',display.position],['probeReceiver',probeReceiver.position]]){const q=pos.clone().project(camera);app.dataset[key+'XY']=Math.round(r.left+(q.x+1)*r.width/2)+','+Math.round(r.top+(1-q.y)*r.height/2);}}app.dataset.orbitYaw=spherical.theta.toFixed(3);app.dataset.orbitRadius=spherical.radius.toFixed(3);updateTags();}
function select(k,show=true){const v=views[k];if(!v)return;selected=k;const portrait=app.clientWidth/app.clientHeight<.85;target.set(...(portrait&&v.mt?v.mt:v.t));const pos=new THREE.Vector3(...(portrait?v.mobile:v.p));spherical.setFromVector3(pos.sub(target));camera.fov=portrait?(k==='overview'?56:51):49;camera.updateProjectionMatrix();applyCamera();
 for(const b of document.querySelectorAll('#app > nav button'))b.setAttribute('aria-pressed',String(b.dataset.view===k));
 for(const [id,b] of Object.entries(tags))b.setAttribute('aria-pressed',String(id===k));
 app.dataset.view=k;$('detail').hidden=k==='overview'||!show;$('hint').hidden=k!=='overview'&&show;
 if(k!=='overview'){ $('detailTag').textContent=v.tag;$('detailName').textContent=v.name;createActions();}updateReadouts();}
function updateTags(){
 // Keep readable overview labels without stacking them over one another on narrow mobile views.
 const placed=[],w=app.clientWidth,h=app.clientHeight;
 const offsets=[[0,0],[0,-38],[0,38],[48,30],[-48,30],[48,-30],[-48,-30],[64,0],[-64,0],[0,-72],[0,72]];
 for(const [k,p] of Object.entries(tagP)){const b=tags[k],q=new THREE.Vector3(...p).project(camera);const x=(q.x+1)*w/2,y=(1-q.y)*h/2;
  const visible=selected==='overview'&&q.z>-1&&q.z<1&&Math.abs(q.x)<.94&&Math.abs(q.y)<.82;
  b.hidden=!visible;if(!visible)continue;
  const bw=b.offsetWidth+6,bh=b.offsetHeight+6;
  const candidate=offsets.map(([dx,dy])=>({x:Math.max(bw/2,Math.min(w-bw/2,x+dx)),y:y+dy})).find(c=>c.y-bh/2>95&&c.y+bh/2<h-120&&!placed.some(r=>Math.abs(c.x-r.x)<(bw+r.w)/2&&Math.abs(c.y-r.y)<(bh+r.h)/2));
  if(!candidate){b.hidden=true;continue;}placed.push({...candidate,w:bw,h:bh});b.style.left=candidate.x+'px';b.style.top=candidate.y+'px';
 }
}
function paintWork(){
 const w=work.snapshot(),active=!['idle','complete'].includes(w.stage),e=w.evidence,io=$('waterScadaHost').dataset.scadaTab==='io';
 $('workOrderToggle').textContent=w.stage==='idle'?'Tasks':w.stage==='complete'?'Task ✓':'Task '+Object.keys(e).length+'/7';
 app.dataset.workStage=w.stage;app.dataset.workEvidence=String(Object.keys(e).length);
 $('captureIo').hidden=!(active&&io);const field=$('captureField');if(field)field.hidden=!active;
 if(!workDialog.open)return;
 $('workIntro').textContent=w.stage==='idle'?'Investigate why the fictional water loop stopped. Collect evidence from the physical station, Live I/O and the junction box.':'Inspect the same live virtual process. Record observations only while the stated condition is present.';
 const rows=[['station','LCS fault / stopped feedback'],['input','Live I/O source vs received'],['junction','JB physical observation'],['diagnosis','Diagnosis supported by evidence'],['restored','Restored I/O, pump still stopped'],['localStart','Explicit local restart'],['flow','Positive FT-701 flow']];
 $('workProgress').replaceChildren(...rows.map(([key,label])=>{const d=document.createElement('div');d.className='work-row';const b=document.createElement('b');b.textContent=e[key]?'✓':'○';b.className=e[key]?'done':'';const t=document.createElement('span');t.textContent=label;d.append(b,t);if(e[key]){const small=document.createElement('small');small.textContent=e[key];t.append(small);}return d;}));
 $('workMessage').textContent=w.note;$('workDiagnose').hidden=w.stage!=='investigate'||!e.station||!e.input||!e.junction;
 $('workBegin').hidden=w.stage!=='idle';$('workEnd').hidden=w.stage==='idle';$('workResume').hidden=w.stage==='idle';
}
$('workOrderToggle').onclick=()=>{workDialog.showModal();paintWork();};
$('workClose').onclick=$('workResume').onclick=()=>workDialog.close();
$('workEnd').onclick=()=>{work.end();paintWork();workDialog.close();};
$('workBegin').onclick=()=>{const s=rig.snapshot();if(work.begin(s)){rig.disconnect(levelWire(s).id);updateReadouts();workDialog.close();select('overview');}else paintWork();};
for(const b of $('workDiagnose').querySelectorAll('[data-cause]'))b.onclick=()=>{work.diagnose(b.dataset.cause,rig.snapshot());paintWork();};
$('captureIo').onclick=()=>{if($('waterScadaHost').dataset.scadaTab==='io'){work.record('input',rig.snapshot());paintWork();}};
function openProbe(id){if(id==='receiver'&&!doorOpen)return;probePoint=id;app.dataset.probePoint=id;if(!probeDialog.open)probeDialog.showModal();paintProbe();}
function paintProbe(){if(!probeDialog.open)return;const r=probeReading(rig.snapshot(),probePoint);$('probePoint').textContent=r.tag+' · '+r.label;$('probeQuality').textContent=r.quality;$('probeQuality').classList.toggle('bad',r.quality!=='GOOD');$('probeCurrent').textContent=r.quality==='GOOD'?r.current+' mA':'NO DATA';$('probePercent').textContent=r.quality==='GOOD'?r.percent+' % of virtual span':'No simulated reading';$('probeScan').textContent='Scan '+r.scan+' · '+r.time.toFixed(2)+' s';app.dataset.probeCurrent=r.current;app.dataset.probeQuality=r.quality;app.dataset.probeScan=String(r.scan);}
function paintProbeLog(){const s=probeLog.snapshot();$('probeComparison').textContent=s.comparison;$('probeHistory').replaceChildren(...s.items.map(r=>{const el=document.createElement('div');el.className='probe-row';const a=document.createElement('span'),b=document.createElement('b');a.textContent=r.label+' · Scan '+r.scan;b.textContent=r.quality==='GOOD'?r.current+' mA / '+r.percent+'%':'NO DATA';el.append(a,b);return el;}));app.dataset.probeCount=String(s.items.length);}
$('probeClose').onclick=$('probeClose2').onclick=()=>probeDialog.close();
$('probeCapture').onclick=()=>{probeLog.capture(rig.snapshot(),probePoint);paintProbe();paintProbeLog();};
$('probeClear').onclick=()=>{probeLog.clear();paintProbeLog();};paintProbeLog();
function metric(label,value){return '<div class="metric"><span>'+label+'</span><strong>'+value+'</strong></div>'}
function drawLCD(s){const value=s.io['level.source']===null?'BAD':virtualLevelPercent(s.io['level.source'])+' %';if(value===lastDisplay||!displayContext)return;lastDisplay=value;const c=displayContext;c.fillStyle='#adbe99';c.fillRect(0,0,512,216);c.fillStyle='#293d2f';c.font='bold 34px monospace';c.fillText('LT-701  /  PV',24,53);c.font='bold 94px monospace';c.fillText(value,22,156);displayTexture.needsUpdate=true;}
function updateReadouts(){dirty=true;const s=rig.snapshot();pump=s.pump;flow=s.flow;const pv=s.levelPV===null?'BAD':s.levelPV.toFixed(1)+'%',source=s.io['level.source'],sourcePV=source===null?'BAD':virtualLevelPercent(source)+'%',linked=levelWire(s)!==undefined;$('state').textContent=s.latched?'FAULT LATCHED':s.pump?'PUMP RUNNING':'PUMP STOPPED';$('state').classList.toggle('fault',s.latched);
 tags.vessel.querySelector('span').textContent=s.level.toFixed(1)+'% INVENTORY';tags.level.querySelector('span').textContent=sourcePV;tags.pump.querySelector('span').textContent=s.pump?'RUNNING':'STOPPED';tags.flow.querySelector('span').textContent=s.flow.toFixed(1)+' u/s';tags.valve.querySelector('span').textContent=s.valve.toFixed(0)+'% OPEN';tags.box.querySelector('span').textContent=s.quality==='GOOD'?'SIGNAL GOOD':'PV BAD';const signature=Object.values(tags).map(b=>b.textContent.length).join(',')+'|'+s.pump+'|'+s.quality;if(ready&&selected==='overview'&&signature!==tagSignature)updateTags();tagSignature=signature;
 let r='';if(selected==='vessel')r=metric('Virtual inventory',s.level.toFixed(1)+' %')+metric('Measured PV',pv)+metric('Inlet / load',s.flow.toFixed(2)+' / '+s.demand.toFixed(1)+' u/s');if(selected==='level'){r=metric('Indicated level',sourcePV)+metric('Virtual signal',source===null?'BAD':(4+16*source).toFixed(2)+' mA');if(sourcePV!==pv)r+=metric('PLC measured PV',pv);}
 if(selected==='pump')r=metric('Feedback',s.pump?'RUNNING':'STOPPED')+metric('Flow',s.flow.toFixed(2)+' u/s');
 if(selected==='flow')r=metric('Virtual inlet flow',s.flow.toFixed(2)+' u/s')+metric('Pump feedback',s.pump?'RUNNING':'STOPPED')+metric('Valve travel',s.valve.toFixed(1)+' %');
 if(selected==='valve')r=metric('Travel',s.valve.toFixed(1)+' %')+metric('Command',s.controllerOutput.toFixed(1)+' %')+metric('Deviation',(s.travelError).toFixed(1)+' pp');
 if(selected==='local')r=metric('Command source',s.mode.toUpperCase())+metric('Pump feedback',s.pump?'RUNNING':'STOPPED')+metric('Virtual station',s.latched?'FAULT LATCHED':s.mode==='remote'?'REMOTE SELECTED':s.pump?'LOCAL RUNNING':'LOCAL READY');
 if(selected==='box')r=metric('Virtual cover',doorOpen?'OPEN':'CLOSED')+metric('Virtual level link',linked?'CONNECTED':'OPEN')+metric('LT source',sourcePV)+metric('PLC measured PV',pv);
 $('readout').innerHTML=r;drawLCD(s);updateInventoryGauge(s);updateTravelIndicator(s);updateFlowMeter(s);updateJunctionLink(s);updateLocalStation(s);
 app.dataset.pump=String(s.pump);app.dataset.valve=String(s.valve);app.dataset.level=s.levelPV===null?'BAD':s.levelPV.toFixed(1);app.dataset.flow=s.flow.toFixed(2);app.dataset.fault=String(s.latched);app.dataset.door=String(doorOpen);app.dataset.controlMode=s.controlMode;app.dataset.commandSource=s.mode;app.dataset.setpoint=String(s.setpoint);app.dataset.demand=String(s.demand);if(scadaDialog.open)scadaPanel?.paint();paintWork();paintProbe();
}
function btn(label,fn,danger=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(danger)b.className='danger';b.onclick=()=>{fn();updateReadouts();};return b;}
function createActions(){const box=$('detailActions');box.replaceChildren();const row=document.createElement('div');row.className='buttons';box.appendChild(row);
 if(selected==='vessel'){row.append(btn('Open SCADA',()=>{$('waterScadaToggle').click();}),btn('Inspect level instrument',()=>select('level')));}
 if(selected==='pump'){row.append(btn('Select local control',()=>rig.selectMode('local')),btn('Start virtual pump',()=>rig.command('local','start')),btn('Stop',()=>rig.command('local','stop'),true));}
 if(selected==='level'){row.append(btn('Simulate bad signal',()=>rig.setLevelValid(false),true),btn('Restore signal',()=>rig.setLevelValid(true)),btn('Reset virtual fault',()=>rig.resetFault()),btn('Read virtual probe',()=>openProbe('source')));}
 if(selected==='flow'){row.append(btn('Inspect pump',()=>select('pump')),btn('Valve lab',()=>{openScada();scadaPanel.setTab('valve');}));}
 if(selected==='valve'){row.append(btn('Close virtual valve',()=>{rig.selectControlMode('manual');rig.setManualOutput(0);rig.advance(2);}),btn('Open 72%',()=>{rig.selectControlMode('manual');rig.setManualOutput(72);rig.advance(3);}),btn('Valve lab',()=>{openScada();scadaPanel.setTab('valve');}));}
 if(selected==='local'){row.append(btn('Select local',()=>{rig.selectMode('local');localResult='LOCAL SELECTED';}),btn('Local START',()=>localCommand('start')),btn('Local STOP',()=>localCommand('stop'),true),btn('Live I/O',()=>{openScada();scadaPanel.setTab('io');}));const msg=document.createElement('div');msg.id='localFeedback';msg.setAttribute('role','status');msg.className='local-feedback';box.appendChild(msg);}
 if(selected==='box'){const link=btn('Lift virtual level link',toggleJunctionLink);link.dataset.junctionAction='true';row.append(btn('Open / close cover',()=>{doorOpen=!doorOpen;if(door)doorAnimation={from:door.rotation.y,to:doorOpen?-1.62:0,start:performance.now()};}),link,btn('Open SCADA',openScada));const observe=btn('Read received probe',()=>openProbe('receiver'));observe.id='receiverProbeAction';row.append(observe);}
 if(['local','box','flow'].includes(selected)){const b=btn('Record observation',()=>{work.record(({local:'station',box:'junction',flow:'flow'})[selected],rig.snapshot(),{coverOpen:doorOpen});paintWork();},false);b.id='captureField';row.append(b);}
}
function physicalLabel(text,p,w,h,colors=['#e4e8df','#274047']){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle=colors[0];x.fillRect(0,0,512,128);x.strokeStyle=colors[1];x.lineWidth=5;x.strokeRect(3,3,506,122);x.fillStyle=colors[1];x.font='bold 43px Arial';x.textAlign='center';x.fillText(text,256,81);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}));m.position.set(...p);scene.add(m);return m;}

function decoratePipework(pipeKit,powerKit){
 // CC0 authored props are scene dressings only; virtual process logic stays in the original water trainer.
 const decor=new THREE.Group();decor.name='LICENSED_VISUAL_PROPS';scene.add(decor);
 const steel=new THREE.MeshStandardMaterial({color:0x72828a,metalness:.65,roughness:.42}),paint=new THREE.MeshStandardMaterial({color:0x414d50,metalness:.32,roughness:.65}),rubber=new THREE.MeshStandardMaterial({color:0x192224,roughness:.84}),zinc=new THREE.MeshStandardMaterial({color:0x8b999a,metalness:.48,roughness:.55});
 const base=new THREE.MeshStandardMaterial({color:0x777d74,roughness:.88});surfaces.apply(base,'concrete',[1,1],.008);if(software){base.bumpMap=null;base.needsUpdate=true;}
 function object(mesh,p){mesh.position.set(...p);mesh.castShadow=mesh.receiveShadow=true;decor.add(mesh);return mesh;}
 function box(p,size,mat){return object(new THREE.Mesh(new THREE.BoxGeometry(...size),mat),p);}
 function curved(points,radius,mat){const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal');return object(new THREE.Mesh(new THREE.TubeGeometry(curve,36,radius,16,false),mat),[0,0,0]);}
 function exactPipe(name,a,b,radial){const template=pipeKit.getObjectByName('modular_industrial_pipes_01_'+name);if(!template)return false;const mesh=template.clone(true),A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A);const span=name==='pipe02'?1.95464:.85906;
 mesh.position.copy(A.clone().add(B).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());mesh.scale.set(radial,v.length()/span,radial);mesh.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});decor.add(mesh);return true;}
 function pedestal(x,z,h){box([x,.08,z],[.42,.16,.42],base);box([x,h/2+.12,z],[.12,h,.12],paint);box([x,h+.10,z],[.32,.10,.30],zinc);}
 // Replace the generic look of long upper sections with genuinely authored flanged pipes.
 for(const [a,b] of [[[-1.75,4.85,-2.25],[1.73,4.85,-2.25]],[[1.75,4.85,-2.25],[5.15,4.85,-2.25]]])exactPipe('pipe02',a,b,1.82);
 // A closed visual route on a supported service branch, avoiding floating cut-off geometry.
 curved([[5.08,4.85,-2.25],[5.35,4.82,-2.25],[5.55,4.55,-2.25],[5.55,3.9,-2.25]],.15,steel);
 exactPipe('pipe02',[5.55,3.90,-2.25],[5.55,1.1,-2.25],1.55);curved([[5.55,1.12,-2.25],[5.55,.92,-2.25],[5.8,.82,-2.25],[7.68,.82,-2.25]],.143,steel);
 pedestal(5.55,-2.25,.96);pedestal(7.3,-2.25,.67);
 // Finish the fictional skid's visual return segments so they no longer terminate mid-air.
 curved([[-1.02,2.22,-.15],[-.75,2.22,-.18],[-.55,2.22,-.45],[-.55,2.22,-1.13],[-.58,2.25,-1.45]],.164,steel);
 curved([[-.28,2.2,-.84],[-.42,2.10,-.96],[-.53,1.93,-1.16],[-.58,1.93,-1.51]],.177,steel);
 // Supported rack at the back; paired real-model flanges add scale and visual depth.
 for(const x of [-7.6,-2.6,2.6,7.6]){pedestal(x,-6.65,3.15);box([x,3.17,-6.65],[.28,.16,1.45],paint);}
 for(const z of [-6.25,-7.05])for(let x=-8;x<7.9;x+=3.16)exactPipe('pipe02',[x,3.35,z],[Math.min(x+3.15,8),3.35,z],1.32);

 // Original visual-only manifold tubing routes continue to mock vessel ports;
 // do not treat this as a real impulse-line or field wiring installation design.
 const stainless=new THREE.MeshStandardMaterial({color:0xa4b0b4,metalness:.78,roughness:.31});
 function bolt(p,r,len,mat,axis='z',segments=6){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,segments),mat);if(axis==='z')m.rotation.x=Math.PI/2;else if(axis==='x')m.rotation.z=Math.PI/2;return object(m,p);}
 curved([[1.405,.75,2.55],[1.13,.75,2.41],[.8,.79,1.74],[.63,.92,.80],[.3,1.16,-.20],[-.51,1.26,-1.03],[-.81,1.35,-1.20]],.010,stainless);
 curved([[1.635,.75,2.55],[1.42,.78,2.40],[1.08,.82,1.70],[.91,1.12,.56],[.75,1.55,-.26],[-.22,2.45,-.78],[-.70,2.86,-1.22]],.010,stainless);
 for(const [p,y] of [[[ -.81,1.35,-1.20],1.35],[[-.70,2.86,-1.22],2.86]]){bolt([p[0],y,p[2]],.035,.08,steel,'z',12);bolt([p[0],y,p[2]+.055],.021,.046,stainless);}
 // Visible compression fittings and small clamp handles on the fictional manifold.
 for(const x of [1.86,2,2.14]){bolt([x,1.125,3.31],.027,.053,stainless);bolt([x,1.125,3.347],.015,.04,paint,'z',12);box([x,1.125,3.372],[.066,.013,.015],stainless);}
 // More legible and individually modelled terminal strip insert, no real conductor map.
 // It is visually attached to the existing opening virtual JB.
 const ivory=new THREE.MeshStandardMaterial({color:0xaab4a9,roughness:.65}),blueTerm=new THREE.MeshStandardMaterial({color:0x365c8e,roughness:.56}),orangeTerm=new THREE.MeshStandardMaterial({color:0xc58539,roughness:.57});
 box([4.7,1.44,2.928],[.37,.57,.006],paint);
 for(let i=0;i<12;i++){const y=1.184+i*.0465,mat=i===0?orangeTerm:i===11?blueTerm:ivory;
  box([4.7,y,2.940],[.30,.039,.016],mat);
  for(const x of [4.615,4.785]){box([x,y,2.951],[.071,.027,.010],zinc);bolt([x,y,2.956],.012,.006,stainless,'z',12);box([x,y,2.960],[.018,.002,.001],rubber);}
 }
 const labels=document.createElement('canvas');labels.width=128;labels.height=768;const lc=labels.getContext('2d');lc.fillStyle='#e6e5d9';lc.fillRect(0,0,128,768);lc.font='bold 42px monospace';lc.textAlign='center';lc.fillStyle='#21343b';for(let i=0;i<12;i++){lc.fillText(String(12-i).padStart(2,'0'),64,47+i*64);lc.fillRect(0,i*64,128,2);}
 const labelTex=new THREE.CanvasTexture(labels);labelTex.colorSpace=THREE.SRGBColorSpace;const strip=new THREE.Mesh(new THREE.PlaneGeometry(.05,.558),new THREE.MeshBasicMaterial({map:labelTex}));strip.position.set(4.7,1.44,2.958);decor.add(strip);

 // Dress the instrument cable inside a supported raceway, not over the walking area.
 const loose=root.getObjectByName('CABLE');if(loose)loose.visible=false;
 for(const x of [2.77,3.72,4.5])pedestal(x,2.63,.47);
 box([3.64,.61,2.63],[2.12,.035,.29],zinc);for(const z of [2.49,2.77])box([3.64,.665,z],[2.12,.11,.025],zinc);
 for(let i=0;i<16;i++)box([2.64+i*.13,.641,2.63],[.022,.03,.27],paint);
 curved([[2.31,1.61,3.085],[2.46,1.48,3.03],[2.57,.85,2.73],[2.67,.675,2.63],[4.40,.675,2.63],[4.52,.88,2.68],[4.52,1.02,2.68]],.017,rubber);
 // Distinct decorative power distribution prop, not the instrument JB.
 const pdb=powerKit.clone(true);pdb.position.set(6.78,1.52,1.38);pdb.scale.setScalar(1.12);const cover=pdb.getObjectByName('power_box_01_door');if(cover)cover.quaternion.identity();pdb.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});decor.add(pdb);pedestal(6.78,1.30,1.23);
 physicalLabel('POWER / VISUAL',[6.78,1.86,1.442],.37,.075);
 app.dataset.props=String(decor.children.length);
}
async function installLicensedProps(){
 const loader=new GLTFLoader();const results=await Promise.allSettled([loader.loadAsync('./props/modular_industrial_pipes_01.glb'),loader.loadAsync('./props/power_box_01.glb')]);
 if(results.every(r=>r.status==='fulfilled')){decoratePipework(results[0].value.scene,results[1].value.scene);app.dataset.propsStatus='ready';}else app.dataset.propsStatus='fallback';
}


async function installIndustrialContext(){
 // CC0 pinned tevy background set, downloaded locally. Decorative only; no live process I/O.
 // A low-detail distant context preserves field-device focus and mobile performance.
 try{
  const ktx=new KTX2Loader().setTranscoderPath('/vendor/three-r185/addons/libs/basis/').setWorkerLimit(1).detectSupport(renderer);
  const loader=new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder);
  const model=await loader.loadAsync('./props/refinery-context-v2-lod1.glb');ktx.dispose();
  const art=model.scene;
  for(const name of ['flare_flame','flare_flame_card','flare_lights']){const n=art.getObjectByName(name);if(n)n.visible=false;}
  const set=new THREE.Group();set.name='DISTANT_CC0_INDUSTRIAL_CONTEXT';scene.add(set);
  function place(x,z,yaw,scale){const o=art.clone(true);o.scale.setScalar(scale);o.rotation.y=yaw;o.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o);const center=b.getCenter(new THREE.Vector3());o.position.set(x-center.x,-.18-b.min.y,z-center.z);o.traverse(m=>{if(m.isMesh){m.castShadow=false;m.receiveShadow=true;}});set.add(o);}
  place(-25,-35,.22,.77);place(29,-43,-1.15,.86);
  app.dataset.contextStatus='ready';app.dataset.contextUnits='2';dirty=true;
 }catch(e){console.warn('Optional industrial context unavailable',e);app.dataset.contextStatus='fallback';}
}

function installFlowMarkers(){
 // Visible on the outside of the illustrative pipe rather than a hidden physical fluid.
 // Motion reflects only the shared isolated virtual loop's current synthetic flow.
 const geom=new THREE.ConeGeometry(.036,.105,12),mat=new THREE.MeshBasicMaterial({color:0x84f0df});
 for(let i=0;i<7;i++){const m=new THREE.Mesh(geom,mat);m.visible=false;m.rotation.x=-Math.PI/2;scene.add(m);flowDots.push(m);}
}
function animateFlow(dt){flowPhase=(flowPhase+dt*flow*.12)%1;for(let i=0;i<flowDots.length;i++){const m=flowDots[i],u=(flowPhase+i/flowDots.length)%1;const z=2.52-2.05*u;m.visible=flow>.05&&Math.abs(z-1.25)>.36;m.position.set(-2.75,2.43,z);}app.dataset.flowArrowCount=String(flowDots.filter(m=>m.visible).length);}
function installInventoryGauge(){
 // Original visual training indicator positioned on the fictional water vessel. No real gauge connections.
 const group=new THREE.Group();group.name='VIRTUAL_INVENTORY_GAUGE';group.position.set(-4.65,2.36,-.91);scene.add(group);
 const steel=new THREE.MeshStandardMaterial({color:0x879499,metalness:.75,roughness:.36}),dark=new THREE.MeshStandardMaterial({color:0x233943,roughness:.46}),blue=new THREE.MeshBasicMaterial({color:0x38b8d2});
 const add=(w,h,d,x,y,z,m)=>{const g=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);g.position.set(x,y,z);group.add(g);return g;};
 // Two structural standoffs and a steel-framed sight window, all original geometry.
 for(const y of [-.56,.56]){add(.24,.12,.32,0,y,-.16,steel);add(.34,.12,.09,0,y,.01,steel);}
 add(.36,1.35,.08,0,0,0,steel);add(.245,1.08,.045,-.028,-.02,.05,dark);
 const fill=add(.15,1,.025,-.028,-.52,.078,blue);
 for(let i=0;i<=4;i++)add(.045,.014,.015,.09,-.52+i*.25,.082,steel);
 for(const y of [-.64,.64])for(const x of [-.14,.14]){const fastener=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.026,8),steel);fastener.rotation.x=Math.PI/2;fastener.position.set(x,y,.061);group.add(fastener);}
 const c=document.createElement('canvas');c.width=512;c.height=164;const ctx=c.getContext('2d');const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const label=new THREE.Mesh(new THREE.PlaneGeometry(.52,.16),new THREE.MeshBasicMaterial({map:tex}));label.position.set(0,.81,.075);group.add(label);
 inventoryGauge={fill,ctx,tex,last:null};updateInventoryGauge(rig.snapshot());
}
function updateInventoryGauge(s){if(!inventoryGauge)return;const value=s.level.toFixed(1);if(inventoryGauge.last===value)return;
 const {fill,ctx,tex}=inventoryGauge;inventoryGauge.last=value;const height=Math.max(.001,s.level/100);fill.scale.y=height;fill.position.y=-.52+height/2;fill.visible=s.level>0;ctx.fillStyle='#143540';ctx.fillRect(0,0,512,164);ctx.fillStyle='#b6e8ee';ctx.font='bold 29px monospace';ctx.fillText('SIM INVENTORY',18,42);ctx.font='bold 82px monospace';ctx.fillText(value+' %',18,132);tex.needsUpdate=true;app.dataset.gaugeLevel=value;app.dataset.gaugeFill=height.toFixed(4);dirty=true;
}
function installTravelIndicator(){
 // Original scene-mounted virtual travel indicator. Purely illustrative feedback of the water trainer,
 // not a real actuator mechanism, positioner setup, or an instrument calibration specification.
 const parent=root.getObjectByName('VALVE');if(!parent)return;
 const group=new THREE.Group();group.name='VIRTUAL_VALVE_TRAVEL_INDICATOR';group.position.set(.275,1.93,3.99);parent.add(group);
 const steel=new THREE.MeshStandardMaterial({color:0x8c9ba1,metalness:.7,roughness:.34}),dark=new THREE.MeshStandardMaterial({color:0x28383b,metalness:.25,roughness:.62}),plate=new THREE.MeshStandardMaterial({color:0xd5dcd9,metalness:.3,roughness:.52}),accent=new THREE.MeshStandardMaterial({color:0xf5b03b,metalness:.22,roughness:.54});
 const box=(size,pos,mat)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(...pos);m.castShadow=m.receiveShadow=true;group.add(m);return m;};
 // Side standoff and sealed enclosure with fasteners. The scale sits on the forward face.
 box([.22,.055,.24],[-.10,-.15,-.10],steel);box([.065,.30,.13],[-.15,0,-.09],steel);
 box([.24,.48,.10],[0,0,0],dark);box([.22,.46,.025],[0,0,.055],steel);
 box([.19,.30,.012],[0,-.015,.074],plate);box([.025,.25,.012],[.038,-.015,.084],dark);
 for(const y of [-.202,.202])for(const x of [-.09,.09]){const m=new THREE.Mesh(new THREE.CylinderGeometry(.012,.012,.014,8),steel);m.rotation.x=Math.PI/2;m.position.set(x,y,.075);group.add(m);}
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=396;const c=canvas.getContext('2d'),tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const scale=new THREE.Mesh(new THREE.PlaneGeometry(.14,.29),new THREE.MeshBasicMaterial({map:tex}));scale.position.set(-.023,-.015,.092);group.add(scale);
 c.fillStyle='#e1e6df';c.fillRect(0,0,256,396);c.fillStyle='#26393d';c.font='bold 31px Arial';c.fillText('TRAVEL %',11,34);c.font='bold 25px monospace';for(let i=0;i<=4;i++){const y=358-i*74;c.fillText(String(i*25),13,y+8);c.fillRect(96,y,58,4);}tex.needsUpdate=true;
 // Actual-travel marker translates with the shared simulated feedback (never the requested command).
 const pointer=box([.055,.015,.016],[.044,-.135,.106],accent);
 const read=document.createElement('canvas');read.width=384;read.height=100;const ctx=read.getContext('2d'),rt=new THREE.CanvasTexture(read);rt.colorSpace=THREE.SRGBColorSpace;
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(.190,.058),new THREE.MeshBasicMaterial({map:rt}));screen.position.set(0,.172,.084);group.add(screen);
 travelIndicator={pointer,ctx,tex:rt,last:null};updateTravelIndicator(rig.snapshot());
}
function updateTravelIndicator(s){
 if(!travelIndicator)return;const {pointer,ctx,tex}=travelIndicator,value=s.valve.toFixed(1);if(travelIndicator.last===value)return;
 travelIndicator.last=value;const position=-.135+.222*s.valve/100;pointer.position.y=position;
 ctx.fillStyle='#193735';ctx.fillRect(0,0,384,100);ctx.fillStyle='#d5f4e3';ctx.font='bold 55px monospace';ctx.fillText(value+'%',12,69);ctx.font='bold 23px monospace';ctx.fillText('SIM',294,67);tex.needsUpdate=true;
 app.dataset.valveIndicatorTravel=value;app.dataset.valveIndicatorY=position.toFixed(4);dirty=true;
}
function installFlowMeter(){
 // Original illustrative flow instrument attached to the virtual water pipe. Geometry is a scene
 // specimen, not an approved real installation or measurement device; value is calculated by the trainer.
 const g=new THREE.Group();g.name='VIRTUAL_FLOW_METER';g.position.set(-2.75,2.22,1.25);root.add(g);
 const steel=new THREE.MeshStandardMaterial({color:0x87969c,metalness:.72,roughness:.34}),blue=new THREE.MeshStandardMaterial({color:0x24618a,metalness:.32,roughness:.46}),dark=new THREE.MeshStandardMaterial({color:0x263c45,metalness:.28,roughness:.6});
 function cyl(r,len,x,y,z,mat,axis='z',segments=32){const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,len,segments),mat);if(axis==='z')m.rotation.x=Math.PI/2;m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;g.add(m);return m;}
 cyl(.228,.37,0,0,0,blue);for(const z of [-.215,.215]){cyl(.281,.06,0,0,z,steel);for(let i=0;i<8;i++){const a=i*Math.PI/4;cyl(.025,.085,.246*Math.cos(a),.246*Math.sin(a),z,steel,'z',6);}}
 cyl(.067,.22,0,.30,0,steel,'y');cyl(.105,.06,0,.43,0,steel,'y');
 cyl(.184,.18,0,.59,0,blue);cyl(.156,.035,0,.59,.103,dark);
 const rim=new THREE.Mesh(new THREE.TorusGeometry(.158,.015,10,40),steel);rim.position.set(0,.59,.119);g.add(rim);
 const cv=document.createElement('canvas');cv.width=512;cv.height=256;const ctx=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(.233,.117),new THREE.MeshBasicMaterial({map:tex}));screen.position.set(0,.59,.125);g.add(screen);

 flowMeter={ctx,tex,last:null};updateFlowMeter(rig.snapshot());
}
function updateFlowMeter(s){
 if(!flowMeter)return;const {ctx,tex}=flowMeter,value=s.flow.toFixed(2);if(value===flowMeter.last)return;flowMeter.last=value;
 ctx.fillStyle='#b7c6a9';ctx.fillRect(0,0,512,256);ctx.fillStyle='#25382f';ctx.font='bold 40px monospace';ctx.fillText('FT-701 SIM',20,50);ctx.font='bold 106px monospace';ctx.fillText(value,15,163);ctx.font='bold 36px monospace';ctx.fillText('u/s',380,230);tex.needsUpdate=true;
 app.dataset.flowMeterValue=value;dirty=true;
}
function levelWire(s=rig.snapshot()){return s.wires.find(w=>w.a==='level.source'&&w.b==='input.level');}
function toggleJunctionLink(){if(!doorOpen||!junctionLink)return false;const w=levelWire();if(w)rig.disconnect(w.id);else rig.connect('level.source','input.level',colors[0]);updateReadouts();return true;}
function installJunctionLink(){
 // Explicitly abstract training module, distinct from the visual terminal strip. No real terminal
 // assignments, industrial electrical procedure or actual control connection are represented.
 const g=new THREE.Group();g.name='VIRTUAL_LEVEL_LINK';g.position.set(4.7,1.765,3.015);scene.add(g);
 const dark=new THREE.MeshStandardMaterial({color:0x273e45,metalness:.22,roughness:.57}),metal=new THREE.MeshStandardMaterial({color:0x9aa7aa,metalness:.55,roughness:.45}),leadMat=new THREE.MeshStandardMaterial({color:0x3e9cd4,roughness:.46});
 const back=new THREE.Mesh(new THREE.BoxGeometry(.45,.105,.04),dark);back.position.z=-.025;g.add(back);
 const c=document.createElement('canvas');c.width=512;c.height=116;const ctx=c.getContext('2d'),tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const face=new THREE.Mesh(new THREE.PlaneGeometry(.40,.09),new THREE.MeshBasicMaterial({map:tex}));face.position.z=.002;g.add(face);
 for(const x of [-.188,.188]){const a=new THREE.Mesh(new THREE.CylinderGeometry(.022,.022,.016,12),metal);a.rotation.x=Math.PI/2;a.position.set(x,-.018,.019);g.add(a);}
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(-.188,-.018,.033),new THREE.Vector3(-.10,-.052,.049),new THREE.Vector3(.10,-.052,.049),new THREE.Vector3(.188,-.018,.033)]);
 const lead=new THREE.Mesh(new THREE.TubeGeometry(curve,24,.009,10,false),leadMat);g.add(lead);
 junctionLink={group:g,lead,ctx,tex,last:null};updateJunctionLink(rig.snapshot());
}
function updateJunctionLink(s){
 const connected=!!levelWire(s),b=$('detailActions').querySelector('[data-junction-action]');if(probeReceiver)probeReceiver.visible=doorOpen;const observe=$('receiverProbeAction');if(observe)observe.disabled=!doorOpen;if(b){b.disabled=!doorOpen;b.textContent=connected?'Lift virtual level link':'Restore virtual level link';}
 if(!junctionLink)return;const {group,lead,ctx,tex}=junctionLink;
 group.visible=doorOpen;lead.visible=connected;app.dataset.junctionLink=connected?'connected':'open';app.dataset.junctionSource=s.io['level.source']===null?'BAD':virtualLevelPercent(s.io['level.source']);app.dataset.junctionPlc=s.levelPV===null?'BAD':s.levelPV.toFixed(1);
 if(junctionLink.last===connected)return;junctionLink.last=connected;ctx.fillStyle=connected?'#1d6757':'#a76a27';ctx.fillRect(0,0,512,116);ctx.fillStyle='#fff';ctx.font='bold 34px Arial';ctx.fillText('SIM LEVEL LINK',28,42);ctx.font='bold 30px Arial';ctx.fillText(connected?'CONNECTED':'OPEN',28,91);tex.needsUpdate=true;dirty=true;
}
// Original fictional local station: physical buttons manipulate only the existing virtual water rig.
let localResult='Tap the physical START or STOP button.';
function localCommand(action){
 const r=rig.command('local',action);
 localResult=r.ok?'VIRTUAL '+action.toUpperCase()+' ACCEPTED':'BLOCKED · '+r.reason;
 app.dataset.localResult=r.ok?'accepted':r.reason;if(action==='start'&&r.ok)work.localStart(rig.snapshot());updateReadouts();return r.ok;
}
function installLocalStation(){
 const g=new THREE.Group();g.name='VIRTUAL_LOCAL_STATION';g.position.set(-5.25,0,3.74);root.add(g);
 const steel=new THREE.MeshStandardMaterial({color:0x788891,metalness:.62,roughness:.4}),dark=new THREE.MeshStandardMaterial({color:0x24383e,metalness:.15,roughness:.65}),blue=new THREE.MeshStandardMaterial({color:0x28647d,metalness:.25,roughness:.43}),rubber=new THREE.MeshStandardMaterial({color:0x20282b,roughness:.82}),silver=new THREE.MeshStandardMaterial({color:0xbac4c5,metalness:.7,roughness:.35});
 function mesh(geometry,mat,p,name=''){const m=new THREE.Mesh(geometry,mat);m.position.set(...p);m.name=name;m.castShadow=m.receiveShadow=true;g.add(m);return m;}
 function box(size,mat,p,name=''){return mesh(new THREE.BoxGeometry(...size),mat,p,name);}
 function cyl(r,len,mat,p,name='',n=32){const m=mesh(new THREE.CylinderGeometry(r,r,len,n),mat,p,name);m.rotation.x=Math.PI/2;return m;}
 const footing=new THREE.MeshStandardMaterial({color:0x83867e,roughness:.93});surfaces.apply(footing,'concrete',[1,1],.008);if(software)footing.bumpMap=null;
 box([.38,.12,.34],footing,[0,.06,0]);box([.105,1.42,.10],steel,[0,.83,0]);box([.28,.025,.22],steel,[0,.135,0]);for(const x of [-.105,.105])for(const z of [-.08,.08]){const b=mesh(new THREE.CylinderGeometry(.014,.014,.016,6),silver,[x,.155,z]);}
 box([.38,.63,.18],steel,[0,1.65,0]);box([.344,.588,.04],blue,[0,1.65,.105]);box([.302,.49,.017],dark,[0,1.64,.135]);
 for(const x of [-.146,.146])for(const y of [1.39,1.91])cyl(.012,.008,silver,[x,y,.13],'',6);
 const startMat=new THREE.MeshStandardMaterial({color:0x2b925d,roughness:.36}),stopMat=new THREE.MeshStandardMaterial({color:0xb43c36,roughness:.36});
 for(const [x,mat,name] of [[-.082,startMat,'LOCAL_START_BUTTON'],[.082,stopMat,'LOCAL_STOP_BUTTON']]){cyl(.073,.026,silver,[x,1.60,.154]);cyl(.054,.035,mat,[x,1.60,.18],name);}
 const green=new THREE.MeshStandardMaterial({color:0x30513e,emissive:0x2aff85,emissiveIntensity:0,roughness:.33}),amber=new THREE.MeshStandardMaterial({color:0x715522,emissive:0xffae42,emissiveIntensity:0,roughness:.33});
 for(const [x,mat] of [[-.082,green],[.082,amber]]){cyl(.033,.019,silver,[x,1.82,.154]);cyl(.024,.025,mat,[x,1.82,.175]);}
 const cv=document.createElement('canvas');cv.width=768;cv.height=110;const ctx=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
 const status=mesh(new THREE.PlaneGeometry(.282,.041),new THREE.MeshBasicMaterial({map:tex}),[0,1.708,.147]);
 const labels=document.createElement('canvas');labels.width=768;labels.height=300;const lc=labels.getContext('2d');lc.fillStyle='#e6ebe4';lc.fillRect(0,0,768,300);lc.fillStyle='#233b40';lc.font='bold 82px Arial';lc.textAlign='center';lc.fillText('LCS-701',384,109);lc.font='bold 43px Arial';lc.fillText('VIRTUAL WATER LOOP',384,187);
 box([.315,.137,.027],steel,[0,2.014,.096]);box([.065,.08,.04],steel,[0,1.982,.055]);const lt=new THREE.CanvasTexture(labels);lt.colorSpace=THREE.SRGBColorSpace;mesh(new THREE.PlaneGeometry(.304,.119),new THREE.MeshBasicMaterial({map:lt}),[0,2.014,.116]);
 // Small readable button captions on panel face.
 for(const [caption,x,y] of [['RUN',-.082,1.765],['FAULT',.082,1.765],['START',-.082,1.51],['STOP',.082,1.51]]){const c=document.createElement('canvas');c.width=256;c.height=88;const q=c.getContext('2d');q.fillStyle='#263c42';q.fillRect(0,0,256,88);q.font='bold 51px Arial';q.textAlign='center';q.fillStyle='#eef2ed';q.fillText(caption,128,62);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;mesh(new THREE.PlaneGeometry(.125,.043),new THREE.MeshBasicMaterial({map:t}),[x,y,.148]);}
 // Visual short conduit ends at its own mock support; no physical circuit map.
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(0,1.33,-.01),new THREE.Vector3(.12,1.21,.02),new THREE.Vector3(.13,.63,.02),new THREE.Vector3(.06,.25,.02)]);mesh(new THREE.TubeGeometry(curve,24,.017,10,false),rubber,[0,0,0]);
 g.updateMatrixWorld(true);
 localStation={green,amber,ctx,tex,last:null,pickPoints:{localStart:new THREE.Vector3(-5.332,1.60,3.94),localStop:new THREE.Vector3(-5.168,1.60,3.94)}};
 updateLocalStation(rig.snapshot());
}
function updateLocalStation(s){
 const message=$('localFeedback');if(message)message.textContent=localResult;
 if(!localStation)return;const {green,amber,ctx,tex}=localStation,key=[s.mode,s.pump,s.latched].join('|');if(localStation.last===key)return;localStation.last=key;
 green.emissiveIntensity=s.pump?1.6:0;green.color.set(s.pump?0x45d58c:0x30513e);amber.emissiveIntensity=s.latched?1.6:0;amber.color.set(s.latched?0xe3a23c:0x715522);
 ctx.fillStyle=s.latched?'#8e591d':'#173735';ctx.fillRect(0,0,768,110);ctx.fillStyle='#f2f5ec';ctx.font='bold 59px monospace';ctx.textAlign='center';ctx.fillText(s.latched?'FAULT LATCHED':s.mode==='remote'?'REMOTE SELECTED':s.pump?'LOCAL RUNNING':'LOCAL STOPPED',384,78);tex.needsUpdate=true;
 app.dataset.localLampRun=String(s.pump);app.dataset.localLampFault=String(s.latched);app.dataset.localMode=s.mode;dirty=true;
}
function installLabels(){physicalLabel('V-701  /  WATER',[-3.65,2.74,-1.113],.67,.16);physicalLabel('P-701',[-4.14,1.18,3.43],.35,.087);physicalLabel('TRAINING ONLY',[2,1.26,3.215],.22,.055);
 // Device LCD is generated from shared virtual process state, not baked text.
 const c=document.createElement('canvas');c.width=512;c.height=216;displayContext=c.getContext('2d');displayTexture=new THREE.CanvasTexture(c);displayTexture.colorSpace=THREE.SRGBColorSpace;display=new THREE.Mesh(new THREE.PlaneGeometry(.21,.089),new THREE.MeshBasicMaterial({map:displayTexture}));display.position.set(2,1.615,3.331);display.name='VIRTUAL_PROBE_SOURCE';scene.add(display);drawLCD(rig.snapshot());
 installInventoryGauge();installTravelIndicator();installFlowMeter();installJunctionLink();installLocalStation();
 probeReceiver=physicalLabel('SIM INPUT',[4.96,1.68,3.052],.18,.065,['#155b61','#e6faf4']);probeReceiver.name='VIRTUAL_PROBE_RECEIVER';probeReceiver.visible=doorOpen;
 if(door){const tag=physicalLabel('JB-701',[4.7,1.65,2.971],.39,.097);door.attach(tag);}
}
function resize(){dirty=true;if(!renderer)return;const w=app.clientWidth,h=app.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();updateTags();}
for(const b of document.querySelectorAll('#app > nav button'))b.onclick=()=>select(b.dataset.view);
$('close').onclick=()=>{$('detail').hidden=true;$('hint').hidden=false;};
const fingers=new Map();let start={x:0,y:0},lastDist=0;
canvas.addEventListener('pointerdown',e=>{if(!ready)return;canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===1){start={x:e.clientX,y:e.clientY};dragged=false;}if(fingers.size===2){const [a,b]=[...fingers.values()];lastDist=Math.hypot(a.x-b.x,a.y-b.y);dragged=true;}});
canvas.addEventListener('pointermove',e=>{if(!fingers.has(e.pointerId))return;const old=fingers.get(e.pointerId);fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(fingers.size===2){const [a,b]=[...fingers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);spherical.radius=THREE.MathUtils.clamp(spherical.radius*lastDist/Math.max(1,d),.65,32);lastDist=d;applyCamera();return;}if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)dragged=true;if(dragged){spherical.theta-=(e.clientX-old.x)*.007;spherical.phi=THREE.MathUtils.clamp(spherical.phi+(e.clientY-old.y)*.006,.17,1.47);applyCamera();}});
function finish(e){if(!fingers.has(e.pointerId))return;fingers.delete(e.pointerId);if(!dragged&&e.type==='pointerup'&&root){const r=canvas.getBoundingClientRect();cursor.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(cursor,camera);const gauge=scene.getObjectByName('VIRTUAL_INVENTORY_GAUGE');const targets=gauge?[root,gauge]:[root];if(doorOpen&&junctionLink?.group.visible)targets.push(junctionLink.group);if(selected==='level'&&display)targets.push(display);if(selected==='box'&&doorOpen&&probeReceiver)targets.push(probeReceiver);const hits=ray.intersectObjects(targets,true);if(hits.length){let o=hits[0].object;while(o&&o!==root){if(o.name==='VIRTUAL_PROBE_SOURCE'||o.name==='VIRTUAL_PROBE_RECEIVER'){openProbe(o.name==='VIRTUAL_PROBE_SOURCE'?'source':'receiver');app.dataset.probePickCount=String(Number(app.dataset.probePickCount||0)+1);break;}if(o.name==='LOCAL_START_BUTTON'||o.name==='LOCAL_STOP_BUTTON'){if(selected==='local'){const action=o.name==='LOCAL_START_BUTTON'?'start':'stop';localCommand(action);app.dataset.localPickCount=String(Number(app.dataset.localPickCount||0)+1);}else select('local');break;}if(o.name==='VIRTUAL_LEVEL_LINK'){if(toggleJunctionLink()){app.dataset.junctionLinkPickCount=String(Number(app.dataset.junctionLinkPickCount||0)+1);select('box');}break;}if(o.name==='VIRTUAL_INVENTORY_GAUGE'){app.dataset.gaugePickCount=String(Number(app.dataset.gaugePickCount||0)+1);select('vessel');break;}const k=Object.keys(views).find(x=>views[x].cat===o.name||x==='box'&&o.name==='DOOR');if(k){if(k==='flow')app.dataset.flowMeterPickCount=String(Number(app.dataset.flowMeterPickCount||0)+1);select(k);break;}o=o.parent;}}}if(!fingers.size)lastDist=0;}
canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);canvas.addEventListener('wheel',e=>{if(!ready)return;e.preventDefault();spherical.radius=THREE.MathUtils.clamp(spherical.radius*Math.exp(e.deltaY*.001),.65,32);applyCamera();},{passive:false});
function tick(now){
 if(!ready)return;
 const dt=last?Math.min(.25,(now-last)/1000):0;last=now;elapsed+=dt;
 const running=!scadaPanel||scadaPanel.clockEnabled();
 if(elapsed>=.25){if(running){rig.advance(.25);updateReadouts();}elapsed=0;}
 if(scadaDialog.open||probeDialog.open){setTimeout(()=>requestAnimationFrame(tick),100);return;}
 if(door&&doorAnimation){const t=THREE.MathUtils.clamp((now-doorAnimation.start)/400,0,1);door.rotation.y=THREE.MathUtils.lerp(doorAnimation.from,doorAnimation.to,t*t*(3-2*t));renderer.shadowMap.needsUpdate=true;dirty=true;if(t===1)doorAnimation=null;}
 if(door)app.dataset.doorAngle=door.rotation.y.toFixed(3);
 // Paused process is visually stationary, but camera, cover, and explicit step changes still render.
 if(running&&rotor&&pump)rotor.rotation.x+=dt*5.4;
 if(running||dirty){animateFlow(running?dt:0);renderer.render(scene,camera);frame++;app.dataset.frame=String(frame);app.dataset.renderedView=selected;app.dataset.renderedGaugeLevel=app.dataset.gaugeLevel||'';app.dataset.renderedValveTravel=app.dataset.valveIndicatorTravel||'';app.dataset.renderedFlowMeter=app.dataset.flowMeterValue||'';app.dataset.renderedJunctionLink=app.dataset.junctionLink||'';app.dataset.renderedLocalRun=app.dataset.localLampRun||'';app.dataset.renderedLocalFault=app.dataset.localLampFault||'';app.dataset.renderedQuality=app.dataset.level==='BAD'?'bad':'good';dirty=false;}
 app.dataset.clockRunning=String(running);app.dataset.rotorAngle=rotor?rotor.rotation.x.toFixed(4):'0';
 setTimeout(()=>requestAnimationFrame(tick),document.hidden?250:frameDelay);
}
function enableScadaFallback(message){
 if(fallbackTimer!==null)return;
 ready=false;$('workOrderToggle').hidden=true;workDialog.close();probeDialog.close();work.end();app.dataset.ready='false';app.dataset.scadaFallback='true';app.dataset.renderMode='2d-only';
 $('loader').hidden=false;$('loader').classList.add('fallback-active');$('loading').textContent=message;
 $('fallbackScada').hidden=false;$('fallback').hidden=false;
 $('waterScadaClose').textContent='Back to workshop ×';$('waterScadaClose').setAttribute('aria-label','Return to workshop');
 updateReadouts();
 fallbackTimer=setInterval(()=>{if(scadaDialog.open&&scadaPanel?.clockEnabled()){rig.advance(.25);updateReadouts();}},250);
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(ready)enableScadaFallback('3D rendering was interrupted. Continue the same virtual water loop in the 2D SCADA simulator.');});
async function begin(){try{
 renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});const context=renderer.getContext(),info=context.getExtension('WEBGL_debug_renderer_info');software=Boolean(info&&/swiftshader|llvmpipe|software/i.test(String(context.getParameter(info.UNMASKED_RENDERER_WEBGL))));frameDelay=software?120:25;app.dataset.renderCadence=software?'software-balanced':'hardware';renderer.setPixelRatio(software?1:Math.min(devicePixelRatio,innerWidth<700?1.15:1.5));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.91;renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 const hemi=new THREE.HemisphereLight(0xdbe6ef,0x8b8374,.58);scene.add(hemi);const sun=new THREE.DirectionalLight(0xffedda,2.65);sun.position.set(-7.5,12,7);sun.castShadow=true;sun.shadow.mapSize.set(innerWidth<700?1024:2048,innerWidth<700?1024:2048);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:1,far:35});sun.shadow.normalBias=.018;sun.shadow.bias=-.00015;scene.add(sun);
 const fill=new THREE.DirectionalLight(0xc1d9f3,.24);fill.position.set(-7,4,-6);scene.add(fill);
 const draco=new DRACOLoader().setDecoderPath('/vendor/three-r185/addons/libs/draco/gltf/');const gltf=await new GLTFLoader().setDRACOLoader(draco).loadAsync('./field.glb');draco.dispose();root=gltf.scene;scene.add(root);door=root.getObjectByName('DOOR');rotor=root.getObjectByName('ROTOR');let meshes=0;root.traverse(o=>{if(o.isMesh){o.castShadow=!/GROUND|ROAD|YARD GRAVEL/.test(o.name);o.receiveShadow=true;meshes++;}});
 // Blender stored source palette as linear RGB. Apply intentional sRGB industrial finishes
 // in the real-time renderer, maintaining physically distinct paint, stainless and rubber.
 surfaces=makeIndustrialSurfaces(renderer);
 const palette={
 'BRUSHED STEEL':[0x78848b,'metal',.004,.64],'MACHINED STAINLESS':[0xa6b2b5,'metal',.003,.36],
 'STRUCTURAL STEEL':[0x435059,'cast',.010,.68],'BLUE CAST PAINT':[0x235b87,'cast',.009,.68],
 'PUMP PAINT':[0x20674e,'cast',.010,.70],'CABINET PAINT':[0x9ea8a5,'paint',.003,.56],
 'RUBBER':[0x141b1d,'rubber',.003,.86],'LCD GLASS':[0x23383a,null,0,.27],
 'SAFETY YELLOW':[0xd7a027,'paint',.003,.52],'SIGNAL RED':[0xac3128,'paint',.003,.44],
 'LABEL WHITE':[0xe3e2d4,null,0,.6],'BRASS':[0xa47a3c,'metal',.003,.38],
 'YARD GRAVEL':[0x8d8c7f,'gravel',.02,.98],'LAMP GREEN':[0x268146,null,0,.45]
 };
 const distinct=new Set();root.traverse(o=>{if(!o.isMesh||distinct.has(o.material))return;const mat=o.material;distinct.add(mat);const p=palette[mat.name];if(!p)return;mat.color.set(p[0]);if(p[1])surfaces.apply(mat,p[1],mat.name==='YARD GRAVEL'?[24,24]:[2,2],p[2]);mat.roughness=p[3];if(software)mat.bumpMap=null;mat.needsUpdate=true;});
 // Extends the ground below the remote equipment; avoid a white clipped horizon.
 const yard=new THREE.MeshStandardMaterial({color:0x8a897e,roughness:.98});surfaces.apply(yard,'gravel',[31,31],.022);
 const grade=new THREE.Mesh(new THREE.PlaneGeometry(350,350),yard);grade.rotation.x=-Math.PI/2;grade.position.y=-.32;grade.receiveShadow=true;scene.add(grade);
 const foundationMat=new THREE.MeshStandardMaterial({color:0x777c75,roughness:.9});surfaces.apply(foundationMat,'concrete',[2,2],.012);
 for(const [x,z,r] of [[-10,-15,1.25],[-4,-15.5,1.05],[1.6,-17,1.32],[7,-17,.92],[13,-15,1.2]]){const f=new THREE.Mesh(new THREE.CylinderGeometry(r+.25,r+.32,.36,40),foundationMat);f.position.set(x,-.125,z);f.receiveShadow=true;scene.add(f);}
 surfaces.contactDecals(scene,[[-5.1,-2.25,2.2,3.1],[-1.5,-2.25,2.2,3.1],[-3.05,3,4.4,2.1],[2,3.05,.85,.8],[4.7,2.55,.85,.8],[5.7,4,.65,.65]]);
 const results=await Promise.allSettled([loadPhotographicMaterials(renderer),loadPhotographicSky(renderer)]);
 if(results[0].status==='fulfilled'){photo=results[0].value;const mats=new Set();root.traverse(o=>{if(o.isMesh&&!mats.has(o.material)){mats.add(o.material);const n=o.material.name;if(n==='CONCRETE_FLOOR')photo.apply(o.material,'floor',[4.5,4.1],.57);else if(n==='CONCRETE_BASE')photo.apply(o.material,'base',[1,1],.45);else if(n==='ROAD ASPHALT')photo.apply(o.material,'road',[7,2],.65);}});app.dataset.photo='ready';}else app.dataset.photo='fallback';
 if(results[1].status==='fulfilled'){sky=results[1].value;scene.background=sky.sky;scene.backgroundIntensity=1.08;scene.environment=sky.environment.texture;scene.environmentIntensity=.74;app.dataset.sky='ready';}else app.dataset.sky='fallback';
 await installLicensedProps();installLabels();installFlowMarkers();resize();window.addEventListener('resize',()=>{resize();select(selected,!$('detail').hidden);});app.dataset.meshes=String(meshes);app.dataset.ready='true';app.dataset.model='original-glb';app.dataset.finish='industrial-pbr';renderer.shadowMap.needsUpdate=true;ready=true;app.dataset.renderMode='3d';app.dataset.scadaFallback='false';$('loader').hidden=true;$('workOrderToggle').hidden=false;select('overview');requestAnimationFrame(tick);installIndustrialContext();
 }catch(e){console.warn('Field preview 3D unavailable',e);enableScadaFallback('3D rendering is unavailable on this device. Continue the same virtual water loop in the 2D SCADA simulator.');}}
begin();

