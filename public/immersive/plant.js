/* SA Engineering original immersive plant engine. Three.js r185 MIT, original Blender asset. */
import * as THREE from 'three';
import { GLTFLoader } from '/vendor/three-r185/addons/loaders/GLTFLoader.js';
import {createEquipmentInspector,equipmentVariant,equipmentCatalog} from './equipment-inspect.js';
import {makeIndustrialSurfaces} from './plant-surfaces.js';
import {loadPhotographicMaterials,loadPhotographicSky} from './photographic-materials.js';
import {addInstrumentInstallation} from './hero-installation.js';
import {createWaterRig} from './wire-rig-core.mjs';
import {createRigWorkbench} from './wire-rig-ui.mjs';
import {createRigWorld} from './wire-rig-world.js';

const $=id=>document.getElementById(id);
const app=$('app'),canvas=$('world'),model=window.SA_BOILER_SCENE;
const make=(p,t,cl,txt)=>{const e=document.createElement(t);if(cl)e.className=cl;if(txt!==undefined)e.textContent=txt;p.append(e);return e;};
const button=(p,txt,aria,fn)=>{const b=make(p,'button','',txt);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(v,u,d=1)=>Number.isFinite(v)?v.toFixed(d)+' '+u:'Not observed';
const initial={...model.initial};
let reading={...initial},lesson='cycle',run=false,timeLog=[],history=[{...reading}],simAccumulator=0,night=false,tool='field',activePoint=null,tagsVisible=true;
let scene,renderer,camera,worldMeshes=[],lookYaw=0,lookPitch=.055,ready=false,entered=false,lastTime=0,lastHud=0,areaName='MAIN AISLE',pathDistance=0,collisions=0;
let environment,photographicPack=null,photographicSky=null,heroInstallation=null,roadMaterial=null,lights={},fanRotor,skyDome,raf=0,dirty=true,lastRendered=0,renderCount=0,lowFrameCount=0,lastScaleAdjust=0,hmiSurface=null;
const instrumentDisplays=[];
let equipmentSource=null, equipmentLoadSerial=0, industrialSurfaces=null;
let trainingWorld=null,trainingWorkbench=null,rigPanelRead=null,rigPanelDoor=null,rigPanelWire=null,rigElapsed=0;
const trainingRig=createWaterRig();
function currentTrainingStation(){return !overviewMode&&['rig','rigProcess'].includes($('station').value);}
function refreshUnitHud(s=trainingRig.snapshot()){
 const training=currentTrainingStation();app.dataset.activeUnit=training?'water-loop-701':'steam-plant';$('unitTitle').textContent=training?'Water Loop & Virtual I/O':'Boiler & Steam Turbine';
 const labels=training?['WATER LEVEL','FLOW','PUMP','VALVE TRAVEL']:['DRUM INVENTORY','MAIN STEAM','TURBINE SPEED','SIM TIME'];
 const values=training?[s.level.toFixed(1)+' %',s.flow.toFixed(2)+' u/s',s.pump?'RUNNING':'STOPPED',s.valve.toFixed(0)+' %']:[fmt(model.level(reading),'%'),fmt(reading.steam,'kg/s'),fmt(reading.speed,'rpm',0),fmt(reading.time,'s',0)];
 for(const [i,id] of ['Level','Steam','Speed','Time'].entries()){$('hudLabel'+id).textContent=labels[i];$('hud'+id).textContent=values[i];}
}

const trainingVisible=()=>camera&&Math.hypot(camera.position.x-9.5,camera.position.z-12.55)<8;
const rigOverlayOpen=()=>!$('rigOverlay').hidden;
function syncRig(s,v){if(currentTrainingStation())refreshUnitHud(s);app.dataset.trainingDoor=String(v.door);app.dataset.trainingWireMode=String(v.wireMode);app.dataset.trainingWires=String(s.wires.length);app.dataset.trainingPump=String(s.pump);app.dataset.trainingFlow=String(s.flow);app.dataset.trainingLevel=String(s.level);app.dataset.trainingFault=String(s.latched);if(registryReady()&&trainingWorld.set(s,v)&&trainingVisible()&&!rigOverlayOpen())dirty=true;if(rigPanelRead?.isConnected)rigPanelRead.textContent=s.reason+' · '+s.wires.length+'/5 paths';if(rigPanelDoor?.isConnected)rigPanelDoor.textContent=v.door?'Close cabinet':'Open cabinet';if(rigPanelWire?.isConnected){rigPanelWire.setAttribute('aria-pressed',String(v.wireMode));rigPanelWire.disabled=!v.door;}}
function registryReady(){return trainingWorld!==null;}
function showRigWorkbench(mode='wiring'){stopMotion();$('rigOverlay').hidden=false;$('rigBack').focus();if(mode==='scada')requestAnimationFrame(()=>$('rigScadaPanel')?.scrollIntoView({block:'start'}));else $('rigOverlay').scrollTop=0;}
function hideRigWorkbench(){$('rigOverlay').hidden=true;dirty=true;canvas.focus();}

let renderQuality='auto',qualityBase=1.25,stableFrameCount=0,lastFanFrame=0;
function chooseQuality(mode){renderQuality=mode;qualityBase=Math.min(innerWidth<700?1.2:1.45,devicePixelRatio||1);const ratio=mode==='eco'?Math.min(.8,qualityBase):mode==='detail'?Math.min(1.6,Math.max(1.2,devicePixelRatio||1)):qualityBase;renderer?.setPixelRatio(ratio);app.dataset.renderQuality=mode;app.dataset.pixelRatio=ratio.toFixed(2);$('rendererState').textContent=mode==='eco'?'PBR / ECO':mode==='detail'?'PBR / DETAIL':'PBR / AUTO';$('rendererState').title='Rendering quality: '+mode+' (tap to change)';$('rendererState').setAttribute('aria-label','Cycle rendering quality');lowFrameCount=stableFrameCount=0;lastScaleAdjust=performance.now();dirty=true;}
function cycleQuality(){chooseQuality(renderQuality==='auto'?'detail':renderQuality==='detail'?'eco':'auto');}
const equipmentModuleCache=new Map();
function releaseEquipmentRoot(root){const seen=new Set();root?.traverse(o=>{for(const item of [o.geometry,...(Array.isArray(o.material)?o.material:[o.material])])if(item&&!seen.has(item)){seen.add(item);item.dispose?.();}});}
function rememberEquipment(id,root){if(equipmentModuleCache.has(id))equipmentModuleCache.delete(id);equipmentModuleCache.set(id,root);while(equipmentModuleCache.size>6){const [k,v]=equipmentModuleCache.entries().next().value;equipmentModuleCache.delete(k);releaseEquipmentRoot(v);}}
const equipment=createEquipmentInspector({app,onDirty:()=>{dirty=true;},onExit:()=>{$('toolPanel').hidden=false;dirty=true;updateMarkers();}});
const equipmentFiles=new Set(['localLT','lt','pt','feed','steam','cond','lube','lv','tv','pump','speed','vib','bearing','fd','turbine']);
const equipmentReading=id=>(id==='turbine'?fmt(reading.speed,'rpm',0):POINTS.find(p=>p.id===id)?.read(reading))??'—';
async function openEquipment(id){if(!equipmentVariant(id)||!equipmentSource||equipment.active())return;const token=++equipmentLoadSerial;stopMotion();app.dataset.equipmentLoading='true';let root=equipmentSource,origin='plant-embedded';
 try{if(equipmentFiles.has(id)){if(equipmentModuleCache.has(id)){root=equipmentModuleCache.get(id);rememberEquipment(id,root);}else{const gltf=await new GLTFLoader().loadAsync('/immersive/equipment/'+id+'.glb');root=gltf.scene;rememberEquipment(id,root);}origin='module';}}catch(err){console.warn('Local component module unavailable; embedded original geometry retained');}
 if(token!==equipmentLoadSerial)return;app.dataset.equipmentLoading='false';if(equipment.open(root,id,equipmentReading,scene.environment)){app.dataset.equipmentSource=origin;equipment.resize(app.clientWidth,app.clientHeight);$('toolPanel').hidden=true;dirty=true;canvas.focus();}}
const pos=new THREE.Vector3(0,1.68,12.3);
const keys=new Set(),held=new Set();
const velocity=new THREE.Vector3(),stick={x:0,y:0,id:null};let walkMode='walk',viewFov=69,targetFov=69;
const smoothStep=(current,target,dt,rate)=>current+(target-current)*(1-Math.exp(-Math.max(0,dt)*rate));
let targetYaw=lookYaw,targetPitch=lookPitch;
let overviewMode=false,overviewAzimuth=.54,overviewElevation=.55,overviewRadius=40;const overviewCenter=new THREE.Vector3(0,3.2,-1.6);
function placeOverview(){refreshUnitHud();const c=Math.cos(overviewElevation),portrait=app.clientWidth/app.clientHeight<.9,range=overviewRadius*(portrait?1.48:1);viewFov=targetFov=portrait?65:56;if(scene?.fog){scene.fog.near=portrait?78:50;scene.fog.far=portrait?150:125;}if(camera){camera.fov=viewFov;camera.updateProjectionMatrix();}pos.copy(overviewCenter).add(new THREE.Vector3(Math.sin(overviewAzimuth)*c,Math.sin(overviewElevation),Math.cos(overviewAzimuth)*c).multiplyScalar(range));const d=overviewCenter.clone().sub(pos);lookYaw=targetYaw=Math.atan2(-d.x,-d.z);lookPitch=targetPitch=Math.atan2(d.y,Math.hypot(d.x,d.z));updateCamera();updateDataset();$('locationText').textContent='UNIT OVERVIEW';dirty=true;updateMarkers();}
function toggleOverview(){if(overviewMode){goStation('entry');return;}clearSelectionOutline();stopMotion();overviewMode=true;app.dataset.cameraMode='overview';$('overviewView').setAttribute('aria-pressed','true');$('overviewView').textContent='Walk view';$('toolPanel').hidden=true;viewFov=targetFov=56;if(camera){camera.fov=viewFov;camera.updateProjectionMatrix();}placeOverview();}

function stopMotion(){keys.clear();held.clear();velocity.set(0,0,0);stick.x=stick.y=0;stick.id=null;const knob=$('walkStickKnob');if(knob)knob.style.transform='translate(0,0)';}
function setWalkMode(){walkMode=walkMode==='walk'?'inspect':'walk';$('walkMode').textContent=walkMode==='walk'?'Walk':'Inspect';$('walkMode').setAttribute('aria-pressed',String(walkMode==='inspect'));app.dataset.walkMode=walkMode;}
function setZoom(zoom){targetFov=zoom?(app.clientWidth/app.clientHeight<.85?44:42):69;$('zoomView').textContent=zoom?'1×':'Zoom';$('zoomView').setAttribute('aria-pressed',String(zoom));app.dataset.zoom=String(zoom);}
const STATIONS={
 entry:{p:[0,12.3],yaw:0,pitch:.10,label:'MAIN AISLE'},
 boiler:{p:[-2.4,1.4],yaw:.70,pitch:.25,label:'BOILER / BURNER'},
 feedwater:{p:[-2.5,7.0],yaw:1.1,pitch:.035,label:'FEEDWATER'},
 instruments:{p:[-2.75,7.50],yaw:.68,pitch:-.11,label:'INSTRUMENT STAND'},
 turbine:{p:[6.8,-1.8],yaw:-.31,pitch:.035,label:'STEAM TURBINE'},
 condenser:{p:[3.1,8.7],yaw:-.78,pitch:.015,label:'CONDENSER'},
 dcs:{p:[5.9,10.45],yaw:Math.PI,pitch:.02,label:'CONTROL CABINET'},
 rig:{p:[9.5,10.05],yaw:Math.PI,pitch:.00,label:'WIRING TRAINING SKID'},
 rigProcess:{p:[11.35,10.13],yaw:Math.PI,pitch:-.18,label:'WATER LOOP / LOCAL STATION'}
};
// Fictional metre-scale collision boxes, ground-floor only. No actual plant operating pathways.
const OBSTACLES=[
 {n:'Boiler island',x0:-12.2,x1:-4.01,z0:-9.3,z1:-.98},
 {n:'Burner projection',x0:-5.5,x1:-3.78,z0:-3.1,z1:-2.1},
 {n:'FD fan',x0:-10.7,x1:-7.1,z0:-1.1,z1:1.65},
 {n:'Feedwater platform',x0:-11.9,x1:-6.0,z0:4.35,z1:5.68},
 {n:'Feedwater riser',x0:-5.0,x1:-4.4,z0:2.1,z1:5.3},
 {n:'Instrument stand',x0:-3.90,x1:-3.34,z0:6.02,z1:6.59},
 {n:'Deaerator supports',x0:-11.1,x1:-5.0,z0:7.2,z1:9.5},
 {n:'Turbine island',x0:3.55,x1:12.5,z0:-7.8,z1:-3.4},
 {n:'Lube skid',x0:8.1,x1:11.9,z0:-3.0,z1:-1.5},
 {n:'Condenser',x0:4.9,x1:11.7,z0:2.0,z1:5.4},
 {n:'Condensate pump',x0:4.3,x1:7.0,z0:7.0,z1:8.4},
 {n:'Return stand',x0:-3.45,x1:-2.95,z0:8.0,z1:8.5},
 {n:'Return stand',x0:2.95,x1:3.45,z0:8.0,z1:8.5},
 {n:'Control desk',x0:4.45,x1:7.98,z0:11.0,z1:11.85},
 {n:'Control cabinets',x0:4.45,x1:8.0,z0:12.45,z1:13.42},
 {n:'Isolated wiring skid',x0:8.6,x1:12.4,z0:12.04,z1:13.06}
];
for(const x of [-3.8,3.8])for(const z of [-13,-8,-2,4,10,16])OBSTACLES.push({n:'Pipe rack column',x0:x-.24,x1:x+.24,z0:z-.24,z1:z+.24});
const blockedAt=(x,z)=>{
 if(x< -14.82||x>14.82||z< -19.4||z>19.4)return true;
 const r=.26;
 return OBSTACLES.some(b=>x>b.x0-r&&x<b.x1+r&&z>b.z0-r&&z<b.z1+r);
};
const POINTS=[
 {id:'boiler',tag:'B-501',name:'Water-tube boiler',p:[-5.10,3.55,-4.8],read:r=>fmt(model.level(r),'% inventory'),desc:'Inspect the boiler and steam drum in the original metre-scale virtual hall. The inventory reference is a fictional mass balance, not real geometric drum level.'},
 {id:'lt',tag:'LT-501',name:'Drum level transmitter',p:[-4.61,9.39,-5.97],read:r=>fmt(model.measured(r),'%'),desc:'Compare indicated level with the model reference. Missing observation is not zero. The Meter tool shows a fictional 4–20 mA channel, independent of real wiring.'},
 {id:'localLT',tag:'LT-501-L',name:'Local level observation',p:[-3.62,1.92,6.53],read:r=>fmt(model.measured(r),'%'),desc:'A local simulated level display, on the same fictional instrument channel as LT-501. Inspect the body, lens and manifold; it is not an installed OEM device.'},
 {id:'pt',tag:'PT-501',name:'Drum pressure transmitter',p:[-6.39,11.14,-5.55],read:r=>fmt(r.drumPressure,'bar g'),desc:'Independent fictional gauge-pressure reading. Actual boiler limits and actions depend on approved plant documentation.'},
 {id:'flame',tag:'FS-501',name:'Flame scanner observation',p:[-4.46,2.85,-2.3],read:r=>r.flame==='UNAVAILABLE'?'Not observed':r.flame,desc:'Distinguish an explicit NOT DETECTED sample from unavailable data. No BMS logic, permissives, ignition or trip action is simulated.'},
 {id:'fd',tag:'F-501',name:'Forced draft fan',p:[-8.35,2.02,1.18],read:r=>r.fdFan?'RUNNING':'STOPPED',desc:'Recorded sample state; fan rotation is a visual aid only, not a safety or startup command.'},
 {id:'o2',tag:'AT-501',name:'Stack oxygen analyzer',p:[-11.90,5.58,-8.45],read:r=>fmt(r.oxygen,'% vol'),desc:'Fictional independent flue oxygen reading, never an operating target.'},
 {id:'pump',tag:'P-501',name:'Boiler feedwater pump',p:[-6.84,1.75,5.25],read:r=>r.pump?'RUNNING':'STOPPED',desc:'Recorded pump status and feedwater flow are independently observable. Select the stopped-pump lesson to compare the model inventory response.'},
 {id:'feed',tag:'FT-501',name:'Feedwater mass flow',p:[-4.72,2.77,4.3],read:r=>fmt(r.feed,'kg/s'),desc:'Fictional measured mass flow used by the simplified drum inventory model.'},
 {id:'lv',tag:'LV-501',name:'Feedwater valve travel',p:[-4.72,2.85,2.9],read:r=>fmt(r.feedValve,'%'),desc:'Recorded position is separate from flow. No valve characteristic or real operating instruction is inferred.'},
 {id:'steam',tag:'FT-502',name:'Main steam mass flow',p:[-1.48,8.72,-5.55],read:r=>fmt(r.steam,'kg/s'),desc:'Independent steam-flow observation in the mass-balance model.'},
 {id:'tv',tag:'TV-501',name:'Main steam valve travel',p:[4.05,5.91,-5.55],read:r=>fmt(r.steamValve,'%'),desc:'Recorded valve travel only; it does not represent a real turbine admission command.'},
 {id:'turbine',tag:'T-501',name:'Steam turbine and generator',p:[7.55,2.68,-5.55],read:r=>fmt(r.speed,'rpm',0),desc:'Original fictional turbine casing, shaft support and generator assembly. Speed is a training observation; no real protection or operation logic is represented.'},
 {id:'speed',tag:'ST-501',name:'Turbine speed sensor',p:[4.96,2.85,-5.16],read:r=>fmt(r.speed,'rpm',0),desc:'Independent fictional rotational speed observation. No speed protection or trip criterion is modeled.'},
 {id:'vib',tag:'VT-501',name:'Bearing vibration sensor',p:[8.95,2.87,-5.08],read:r=>fmt(r.vibration,'mm/s'),desc:'Independent vibration amplitude sample. Compare sensor position, measured quantity, and machinery-specific criteria.'},
 {id:'bearing',tag:'TT-503',name:'Bearing metal temperature',p:[8.95,2.55,-4.70],read:r=>fmt(r.bearingTemp,'°C'),desc:'Independent metal temperature sample; no alarm or trip limits are inferred.'},
 {id:'lube',tag:'PT-504',name:'Lube oil supply pressure',p:[9.05,1.75,-2.05],read:r=>fmt(r.lubePressure,'bar g'),desc:'Fictional lubrication pressure observation, distinct from speed and temperature.'},
 {id:'cond',tag:'PT-502',name:'Condenser absolute pressure',p:[5.38,2.40,3.7],read:r=>fmt(r.condenserPressure,'bar abs',2),desc:'Absolute pressure is referenced to vacuum, not atmosphere; no equipment diagnosis is asserted.'},
 {id:'rigProcess',tag:'LCS-701',name:'Water loop local control station',p:[10.49,1.68,12.37],read:()=>trainingRig.snapshot().pump?'RUNNING':'STOPPED',desc:'Direct virtual start and stop buttons, pump and valve model, with shared isolated controller and workbench state.'},
 {id:'rig',tag:'JB-701',name:'Isolated wiring training cabinet',p:[9.5,2.49,12.32],read:()=>trainingRig.snapshot().reason,desc:'Open an original virtual cabinet and connect the isolated water-loop controller; no real plant I/O.'},
 {id:'dcs',tag:'HMI-01',name:'Local control cabinet',p:[6.22,1.62,12.28],read:()=> 'OPEN SCADA',desc:'Open the linked training HMI. All displayed observations use the same fictional model state, not a real PLC or DCS.'}
];
const pointNodes=new Map();
for(const p of POINTS){let b=button($('markers'),p.tag,'Inspect '+p.tag+' '+p.name,()=>inspect(p));b.className='marker';make(b,'small','',p.read(reading));b.hidden=true;pointNodes.set(p.id,b);}
const updateDataset=()=>{
 app.dataset.position=pos.toArray().map(n=>n.toFixed(2)).join(',');
 app.dataset.yaw=lookYaw.toFixed(3);app.dataset.pitch=lookPitch.toFixed(3);app.dataset.distance=pathDistance.toFixed(2);
 app.dataset.collisions=String(collisions);app.dataset.speed=velocity.length().toFixed(2);app.dataset.fov=viewFov.toFixed(1);app.dataset.lesson=lesson;app.dataset.inventory=String(reading.inventory);
 app.dataset.simTime=String(reading.time);
 if(trainingWorld&&trainingVisible()&&camera){const t=trainingWorld.screenTargets(camera,app.clientWidth,app.clientHeight);app.dataset.trainingDoorTarget=t.door.join(',');app.dataset.trainingTerminalTargets=JSON.stringify(t.terminals);app.dataset.trainingCommandTargets=JSON.stringify(t.commands);}
};
function locationText(){const station=Object.values(STATIONS).map(s=>({s,d:Math.hypot(pos.x-s.p[0],pos.z-s.p[1])})).filter(x=>x.d<1.3).sort((a,b)=>a.d-b.d)[0]?.s;let name=areaName;if(pos.x< -3&&pos.z<1)name='BOILER ISLAND';else if(pos.x< -3&&pos.z>=1)name='FEEDWATER AREA';else if(pos.x>3&&pos.z<0)name='TURBINE ISLAND';else if(pos.x>3&&pos.z<10)name='CONDENSER AREA';else if(pos.x>3&&pos.z>=10)name='CONTROL CABINET AREA';else if(Math.abs(pos.x)<3)name='MAIN AISLE';$('locationText').textContent=station?.label??name;const q=((lookYaw%(2*Math.PI))+2*Math.PI)%(2*Math.PI);$('compass').textContent=['N','W','S','E'][Math.round(q/(Math.PI/2))%4];}
function goStation(id){const station=STATIONS[id];if(!station)return;clearSelectionOutline();overviewMode=false;if(scene?.fog){scene.fog.near=36;scene.fog.far=105;}app.dataset.cameraMode='walk';$('overviewView').setAttribute('aria-pressed','false');$('overviewView').textContent='Overview';let [x,z]=station.p;if(id==='instruments'&&app.clientWidth/app.clientHeight<.85){x+=.24;z+=.32;}if(blockedAt(x,z))return;stopMotion();pos.set(x,1.68,z);lookYaw=targetYaw=station.yaw;lookPitch=targetPitch=station.pitch;viewFov=targetFov=69;if(camera){camera.fov=viewFov;camera.updateProjectionMatrix();}if($('zoomView'))setZoom(false);areaName=station.label;$('station').value=id;refreshUnitHud();updateDataset();locationText();if(camera){updateCamera();updateMarkers();lastHud=0;}dirty=true;}
function updateCamera(){camera.position.copy(pos);camera.rotation.order='YXZ';camera.rotation.set(lookPitch,lookYaw,0,'YXZ');camera.updateMatrixWorld();if(skyDome)skyDome.position.copy(camera.position);}
function move(direction,dt){
 const maxSpeed=walkMode==='inspect'?1.15:2.8,forward=new THREE.Vector3(-Math.sin(lookYaw),0,-Math.cos(lookYaw)),right=new THREE.Vector3(Math.cos(lookYaw),0,-Math.sin(lookYaw));
 let z=(direction.has('forward')?1:0)-(direction.has('back')?1:0)-stick.y,x=(direction.has('right')?1:0)-(direction.has('left')?1:0)+stick.x;
 const mag=Math.hypot(x,z);if(mag>1){x/=mag;z/=mag;}
 const desired=forward.multiplyScalar(z).addScaledVector(right,x).multiplyScalar(maxSpeed);
 const active=desired.lengthSq()>1e-6,rate=active?13:20;
 velocity.x=smoothStep(velocity.x,desired.x,dt,rate);velocity.z=smoothStep(velocity.z,desired.z,dt,rate);
 if(!active&&velocity.length()<.025)velocity.set(0,0,0);
 if(velocity.lengthSq()<1e-7||dt<=0)return false;
 let d=velocity.clone().multiplyScalar(dt),before=pos.clone();const steps=Math.max(1,Math.ceil(d.length()/.065));d.divideScalar(steps);
 for(let i=0;i<steps;i++){
  if(!blockedAt(pos.x+d.x,pos.z))pos.x+=d.x;else if(Math.abs(d.x)>.001){collisions++;velocity.x=0;}
  if(!blockedAt(pos.x,pos.z+d.z))pos.z+=d.z;else if(Math.abs(d.z)>.001){collisions++;velocity.z=0;}
 }
 pos.y=1.68;const moved=before.distanceTo(pos);pathDistance+=moved;if(moved>.0001)dirty=true;updateDataset();locationText();return moved>.0001;
}
function updateMarkers(){if(!camera)return;let w=app.clientWidth,h=app.clientHeight,v=new THREE.Vector3();
 const candidates=[];for(const p of POINTS){const node=pointNodes.get(p.id);node.hidden=true;if(!tagsVisible||!entered||overviewMode&&!['boiler','turbine','pump','dcs','rig'].includes(p.id))continue;v.set(...p.p);const distance=v.distanceTo(camera.position);v.project(camera);
 if(v.z>1||v.z<-1||Math.abs(v.x)>.95||Math.abs(v.y)>.91||distance>(overviewMode?52:viewFov<50?7:22))continue;
 const sx=(v.x+1)*w*.5,sy=(1-v.y)*h*.5;
 if(sx<(w<600?12:94)||sy<(w<600?130:125)||sy>h-(w<600?170:88)||(!$('toolPanel').hidden&&(w<600?sy>h-Math.min(440,h*.54):sx>w-345)))continue;
 candidates.push({p,node,x:sx,y:sy,distance});}
 const placed=[];for(const item of candidates.sort((a,b)=>(a.p===activePoint?-100: a.distance)-(b.p===activePoint?-100:b.distance)).slice(0,w<600?5:8)){
  if(placed.some(q=>Math.abs(q.x-item.x)<(w<600?58:91)&&Math.abs(q.y-item.y)<35))continue;placed.push(item);const n=item.node;n.hidden=false;n.style.left=item.x+'px';n.style.top=item.y+'px';n.classList.toggle('selected',activePoint===item.p);n.querySelector('small').textContent=item.p.read(reading);
 }
}
// Direct physical selection: only our own visible instanced geometry, not a hidden
// overlay or a real plant connection. The nearest solid object occludes behind it.
const pickRay=new THREE.Raycaster(),pickNdc=new THREE.Vector2();let selectionOutline=null;
function clearSelectionOutline(){if(selectionOutline){scene?.remove(selectionOutline);selectionOutline.geometry.dispose();selectionOutline.material.dispose();selectionOutline=null;}app.dataset.selectedHighlight='none';}
function highlightField(id){
 clearSelectionOutline();if(!scene)return;const prefixes=pickPrefixes.filter(x=>x[1]===id).map(x=>x[0]);if(!prefixes.length)return;
 const box=new THREE.Box3(),local=new THREE.Matrix4(),world=new THREE.Matrix4(),v=new THREE.Vector3(),edges=new Map(),coords=[];let n=0,overflow=false;
 for(const mesh of worldMeshes){if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();const names=mesh.userData.instanceNames??[];for(let i=0;i<names.length;i++){
  const name=names[i]||'';if(!prefixes.some(k=>name===k||name.startsWith(k+'_')||name.startsWith(k+'.')))continue;
  mesh.getMatrixAt(i,local);world.multiplyMatrices(mesh.matrixWorld,local);box.union(mesh.geometry.boundingBox.clone().applyMatrix4(world));n++;
  if(overflow)continue;let ed=edges.get(mesh.geometry.uuid);if(!ed){ed=new THREE.EdgesGeometry(mesh.geometry,27);edges.set(mesh.geometry.uuid,ed);}const attr=ed.attributes.position;
  if(coords.length+attr.count*3>180000){overflow=true;continue;}for(let k=0;k<attr.count;k++){v.fromBufferAttribute(attr,k).applyMatrix4(world);coords.push(v.x,v.y,v.z);}
 }}
 for(const e of edges.values())e.dispose();if(!n||box.isEmpty())return;
 if(!overflow&&coords.length){const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(coords,3));selectionOutline=new THREE.LineSegments(geo,new THREE.LineBasicMaterial({color:0x70f5e9,transparent:true,opacity:.75,depthTest:true,depthWrite:false}));}
 else{box.expandByScalar(.035);selectionOutline=new THREE.Box3Helper(box,0x65e7e0);selectionOutline.material.transparent=true;selectionOutline.material.opacity=.7;}
 selectionOutline.renderOrder=12;scene.add(selectionOutline);app.dataset.selectedHighlight=id;dirty=true;
}
const pickPrefixes=[
 ['LOCAL_LT_DISPLAY','localLT'],['LT501_DRUM','lt'],['PT501_DRUM','pt'],
 ['BFW_FT501','feed'],['BFW_LV501','lv'],['BFW_P501','pump'],
 ['MAIN_STEAM_FT502','steam'],['STEAM_TV501','tv'],
 ['TURBINE_ST501','speed'],['TURBINE_VT501','vib'],['TURBINE_TT503','bearing'],
 ['CONDENSER_PT502','cond'],['LUBE_PT504','lube'],
 ['FD_FAN_MOTOR','fd'],['FAN_VOLUTE','fd'],['FAN_SUCTION','fd'],['FLAME_SCANNER','flame'],
 ['SURFACE_CONDENSER','cond'],['TURBINE_CASING','turbine'],['TURBINE_CAST_TRANSITION','turbine'],
 ['TURBINE_SPLIT','turbine'],['TURBINE_CASTING','turbine'],['BEARING_HOUSING','turbine'],['GENERATOR','turbine']
];
function pickField(clientX,clientY){
 if(!entered||equipment.active()||!camera)return false;
 const bounds=canvas.getBoundingClientRect();if(bounds.width<=0||bounds.height<=0)return false;
 pickNdc.set((clientX-bounds.left)/bounds.width*2-1,1-(clientY-bounds.top)/bounds.height*2);
 pickRay.setFromCamera(pickNdc,camera);
 const candidates=trainingWorld?[...worldMeshes,...trainingWorld.pick.filter(m=>m.visible)]:worldMeshes;
 const hit=pickRay.intersectObjects(candidates,false)[0];
 if(!hit||hit.distance>18)return false;
 const action=hit.object.userData.rigAction;
 if(action&&trainingWorkbench){
   app.dataset.pickedEquipment='rig';app.dataset.pickCount=String((Number(app.dataset.pickCount)||0)+1);
   if(action.type==='cabinet'){trainingWorkbench.toggleDoor();setTool('rig');}
   else if(action.type==='command'){const result=trainingRig.command('local',action.command);trainingWorkbench.paint();app.dataset.trainingLastCommand=action.command;app.dataset.trainingCommandAccepted=String(result.ok);app.dataset.trainingLastCommandReason=result.ok?'ACCEPTED':result.reason;if(!result.ok){setTool('rig');if(rigPanelRead?.isConnected)rigPanelRead.textContent='LOCAL '+action.command.toUpperCase()+' BLOCKED · '+result.reason;}}
   else if(action.type==='terminal'){if(trainingWorkbench.view().wireMode){trainingWorkbench.pickTerminal(action.id);app.dataset.trainingPickedTerminal=action.id;}else setTool('rig');}
   else setTool('rig');
   return true;
 }
 if(typeof hit.instanceId!=='number')return false;
 const name=hit.object.userData.instanceNames?.[hit.instanceId]||'';
 const id=pickPrefixes.find(([prefix])=>name===prefix||name.startsWith(prefix+'_')||name.startsWith(prefix+'.'))?.[1];
 if(!id)return false;
 const point=POINTS.find(p=>p.id===id);if(!point)return false;
 app.dataset.pickedEquipment=id;app.dataset.pickCount=String((Number(app.dataset.pickCount)||0)+1);inspect(point);return true;
}
function inspect(p){activePoint=p;highlightField(p.id);if(p.id==='dcs')setTool('dcs');else if(p.id==='rig'||p.id==='rigProcess')setTool('rig');else setTool('field');updateMarkers();}
function focusFieldPoint(p){const map={boiler:'boiler',localLT:'instruments',lt:'boiler',pt:'boiler',flame:'boiler',fd:'boiler',o2:'boiler',pump:'feedwater',feed:'feedwater',lv:'feedwater',steam:'boiler',tv:'turbine',turbine:'turbine',speed:'turbine',vib:'turbine',bearing:'turbine',lube:'turbine',cond:'condenser',dcs:'dcs',rig:'rig',rigProcess:'rigProcess'};goStation(map[p.id]||'entry');const d=new THREE.Vector3(...p.p).sub(pos);lookYaw=targetYaw=Math.atan2(-d.x,-d.z);lookPitch=targetPitch=clamp(Math.atan2(d.y,Math.hypot(d.x,d.z)),-.95,1.0);updateCamera();highlightField(p.id);dirty=true;updateDataset();updateMarkers();}
function setTool(name){tool=name;app.dataset.activeTool=name;$('toolPanel').classList.toggle('scada-panel',tool==='dcs');$('toolPanel').classList.remove('maximized');$('expandPanel').textContent='⤢';$('expandPanel').setAttribute('aria-label','Expand tool panel');$('toolPanel').hidden=false;for(const b of document.querySelectorAll('[data-tool]')){let on=b.dataset.tool===tool;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}renderPanel();}
let eventSerial=0;const log=(message,kind='MODEL')=>{timeLog.push({id:++eventSerial,t:reading.time,message,kind,ack:false});if(timeLog.length>30)timeLog.shift();};
function selectLesson(id){const l=model.lessons.find(x=>x.id===id)||model.lessons[0];run=false;lesson=l.id;reading={...initial,...l.r};history=[{...reading}];timeLog=[];log('Scenario selected: '+l.title);if(!Number.isFinite(model.measured(reading)))log('LT-501 indication unavailable','SIGNAL');if(reading.flame==='UNAVAILABLE')log('FS-501 flame observation unavailable','SIGNAL');else if(reading.flame==='NOT DETECTED')log('FS-501 explicitly recorded NOT DETECTED','OBSERVATION');if(!Number.isFinite(reading.oxygen))log('AT-501 oxygen observation unavailable','SIGNAL');if(!reading.pump)log('P-501 recorded STOPPED','OBSERVATION');if(!reading.fdFan)log('F-501 recorded STOPPED','OBSERVATION');refresh();renderPanel();}
function step(dt){let old=reading.time;reading=model.advance(reading,dt);history.push({...reading});if(history.length>90)history.shift();if(Math.floor(old/60)!==Math.floor(reading.time/60))log('Inventory sample: '+fmt(reading.inventory,'kg',0));refresh();}
function refresh(){dirty=true;drawHMI();drawInstrumentDisplays();if(equipment.active())equipment.redraw();updateDataset();refreshUnitHud();
 for(const [key,e] of Object.entries(panelValues))if(e?.isConnected){let f=readingValue(key);e.textContent=f;}
 if(activePoint&&panelBig?.isConnected&&tool==='field')panelBig.textContent=activePoint.read(reading);
 if(meterScreen?.isConnected)updateMeter();if(mimicSvg?.isConnected)refreshMimic();if(trendCanvas?.isConnected)plotTrend();if(logList?.isConnected)paintEvents();
}
let panelValues={},panelBig=null,meterScreen=null,meterMode='mA',meterLead='LT',meterProbes={red:false,black:false},trendCanvas=null,flowTrendCanvas=null,logList=null,mimicSvg=null,dcsTab='overview';
function readingValue(key){let r=reading;return ({level:fmt(model.level(r),'%'),indicated:fmt(model.measured(r),'%'),feed:fmt(r.feed,'kg/s'),steam:fmt(r.steam,'kg/s'),balance:fmt(model.balance(r),'kg/s'),inventory:fmt(r.inventory,'kg',0),pressure:fmt(r.drumPressure,'bar g'),temp:fmt(r.steamTemp,'°C',0),speed:fmt(r.speed,'rpm',0),vib:fmt(r.vibration,'mm/s'),cond:fmt(r.condenserPressure,'bar abs',2),pump:r.pump?'RUNNING':'STOPPED',fan:r.fdFan?'RUNNING':'STOPPED',flame:r.flame==='UNAVAILABLE'?'Not observed':r.flame,oxygen:fmt(r.oxygen,'% vol'),valve:fmt(r.feedValve,'%'),steamValve:fmt(r.steamValve,'%'),bearing:fmt(r.bearingTemp,'°C'),axial:fmt(r.axial,'mm',2),lube:fmt(r.lubePressure,'bar g'),blowdown:fmt(r.blowdown,'kg/s'),air:fmt(r.airFlow,'kg/s'),draft:fmt(r.draftPa,'Pa g',0)})[key]||'—';}
function row(p,label,key){let d=make(p,'div','row');make(d,'span','',label);panelValues[key]=make(d,'b','',readingValue(key));}
function buildMimic(host){
 const d=make(host,'div','scada-mimic');
 // Original training synoptic. Values are DOM text updates, not an operating HMI.
 d.innerHTML='<svg viewBox="0 0 660 380" role="group" aria-label="Interactive steam cycle synoptic" xmlns="http://www.w3.org/2000/svg">'+
 '<defs><pattern id="synGrid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#42616b" stroke-opacity=".22"/></pattern><clipPath id="drumClip"><rect x="266" y="67" width="142" height="83" rx="36"/></clipPath><marker id="flowArrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="#bddfd9"/></marker></defs>'+
 '<rect x="1" y="1" width="658" height="378" rx="8" fill="#0f2630" stroke="#46626b"/><rect x="1" y="1" width="658" height="378" rx="8" fill="url(#synGrid)"/>'+
 '<text x="14" y="20" class="mimicTitle">UNIT 01 / STEAM CYCLE · FIELD OBSERVATIONS</text>'+
 '<path class="mimicBase" d="M92 222H130M180 222H211M249 222H266V150M408 104H470M506 104H535M569 145V220M568 282V317H93V264"/>'+
 '<path class="mimicFlow water" data-flow="feed" d="M92 222H130M180 222H211M249 222H266V150"/><path class="mimicFlow steam" data-flow="steam" d="M408 104H470M506 104H535M569 145V220"/>'+
 '<path d="M568 282V317H93V264" fill="none" stroke="#86a8ac" stroke-width="3" stroke-dasharray="5 6" marker-end="url(#flowArrow)"/>'+
 '<rect x="25" y="172" width="69" height="92" rx="22" class="mimicMachine"/><path d="M33 225H86V250Q83 256 76 256H43Q33 254 33 250Z" fill="#318c8a" opacity=".7"/><text x="59" y="199" text-anchor="middle" class="mimicName">DEAERATOR</text><text x="59" y="211" text-anchor="middle" class="mimicSmall">RETURN</text>'+
 '<circle cx="155" cy="222" r="25" class="mimicMachine"/><path d="M142 208L171 222L142 235Z" data-pump="true" fill="#7dd9c1"/><text x="155" y="263" class="mimicName" text-anchor="middle">P-501</text>'+
 '<path d="M211 211L249 233V211L211 233Z" class="mimicValve"/><circle cx="230" cy="203" r="7" fill="#9ebccc"/><path d="M230 210V222" stroke="#cde3e6" stroke-width="2"/>'+
 '<rect x="266" y="66" width="142" height="85" rx="36" class="mimicMachine"/><rect data-drum-fill="true" clip-path="url(#drumClip)" x="266" y="105" width="142" height="44" fill="#3fa8a5" opacity=".66"/><path d="M274 105H400" stroke="#aecfce" stroke-width="1" stroke-dasharray="4 3"/><text x="337" y="90" class="mimicName" text-anchor="middle">STEAM DRUM</text><text x="337" y="122" class="mimicPV" text-anchor="middle" data-read="level"></text>'+
 '<rect x="278" y="164" width="121" height="113" rx="5" class="mimicMachine"/><path d="M291 258V178M309 258V178M327 258V178M345 258V178M363 258V178M381 258V178" stroke="#b1c5c9" stroke-width="4"/><rect x="293" y="233" width="92" height="22" fill="#bc7c42" opacity=".7"/><text x="337" y="288" class="mimicName" text-anchor="middle">WATER-TUBE BOILER</text>'+
 '<path d="M470 92L506 116V92L470 116Z" class="mimicValve"/><circle cx="488" cy="85" r="7" fill="#9ebccc"/><path d="M488 92V104" stroke="#cde3e6" stroke-width="2"/>'+
 '<path d="M535 81L559 76L589 63V145L559 132L535 127Z" class="mimicMachine"/><rect x="589" y="84" width="48" height="40" rx="6" fill="#335869" stroke="#8fadb8" stroke-width="2"/><path d="M600 88V120M609 88V120M618 88V120" stroke="#a7c4cf" stroke-width="2"/><text x="580" y="163" class="mimicName" text-anchor="middle">TURBINE / GEN</text>'+
 '<rect x="528" y="220" width="82" height="62" rx="24" class="mimicMachine"/><path d="M534 241H604M534 253H604M534 265H604" stroke="#a5bec5" stroke-width="2"/><text x="570" y="299" class="mimicName" text-anchor="middle">CONDENSER</text>'+
 '<g class="mimicTag" data-point="feed" tabindex="0" role="button" aria-label="Inspect FT-501 on synoptic"><rect x="102" y="150" width="102" height="44" rx="6"/><text x="110" y="164" class="mimicTagName">FT-501 / FEED</text><text x="110" y="184" class="mimicPV" data-read="feed"></text></g>'+
 '<g class="mimicTag" data-point="pump" tabindex="0" role="button" aria-label="Inspect P-501 on synoptic"><rect x="105" y="270" width="102" height="42" rx="6"/><text x="113" y="284" class="mimicTagName">P-501 / STATE</text><text x="113" y="302" class="mimicPV" data-read="pump"></text></g>'+
 '<g class="mimicTag" data-point="lv" tabindex="0" role="button" aria-label="Inspect LV-501 on synoptic"><rect x="208" y="151" width="97" height="42" rx="6"/><text x="216" y="165" class="mimicTagName">LV-501</text><text x="216" y="183" class="mimicPV" data-read="valve"></text></g>'+
 '<g class="mimicTag" data-point="lt" tabindex="0" role="button" aria-label="Inspect LT-501 on synoptic"><rect x="273" y="25" width="112" height="38" rx="6"/><text x="281" y="38" class="mimicTagName">LT-501 / INDIC.</text><text x="281" y="56" class="mimicPV" data-read="indicated"></text></g>'+
 '<g class="mimicTag" data-point="pt" tabindex="0" role="button" aria-label="Inspect PT-501 on synoptic"><rect x="390" y="25" width="99" height="38" rx="6"/><text x="398" y="38" class="mimicTagName">PT-501</text><text x="398" y="56" class="mimicPV" data-read="pressure"></text></g>'+
 '<g class="mimicTag" data-point="steam" tabindex="0" role="button" aria-label="Inspect FT-502 on synoptic"><rect x="408" y="119" width="105" height="42" rx="6"/><text x="416" y="133" class="mimicTagName">FT-502 / STEAM</text><text x="416" y="152" class="mimicPV" data-read="steam"></text></g>'+
 '<g class="mimicTag" data-point="speed" tabindex="0" role="button" aria-label="Inspect ST-501 on synoptic"><rect x="525" y="25" width="117" height="38" rx="6"/><text x="533" y="38" class="mimicTagName">ST-501 / SPEED</text><text x="533" y="56" class="mimicPV" data-read="speed"></text></g>'+
 '<g class="mimicTag" data-point="cond" tabindex="0" role="button" aria-label="Inspect PT-502 on synoptic"><rect x="516" y="171" width="128" height="44" rx="6"/><text x="524" y="185" class="mimicTagName">PT-502 / ABS.</text><text x="524" y="204" class="mimicPV" data-read="cond"></text></g>'+
 '<g class="mimicTag" data-point="flame" tabindex="0" role="button" aria-label="Inspect FS-501 on synoptic"><rect x="286" y="296" width="111" height="43" rx="6"/><text x="294" y="310" class="mimicTagName">FS-501 / SIGNAL</text><text x="294" y="329" class="mimicPV" data-read="flame"></text></g>'+
 '<g class="mimicTag" data-point="o2" tabindex="0" role="button" aria-label="Inspect AT-501 on synoptic"><rect x="404" y="296" width="104" height="43" rx="6"/><text x="412" y="310" class="mimicTagName">AT-501 / O₂</text><text x="412" y="329" class="mimicPV" data-read="oxygen"></text></g>'+
 '<text x="14" y="358" class="mimicSmall">● Fictional measurements | Dashed return: unmeasured | Positive recorded flow animates | Tap tags to inspect</text></svg>';
 mimicSvg=d.querySelector('svg');
 for(const g of mimicSvg.querySelectorAll('[data-point]')){let f=()=>{const p=POINTS.find(v=>v.id===g.dataset.point);if(p){focusFieldPoint(p);inspect(p);}};g.addEventListener('click',f);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f();}});}
 refreshMimic();
}
function refreshMimic(){if(!mimicSvg)return;for(const e of mimicSvg.querySelectorAll('[data-read]'))e.textContent=readingValue(e.dataset.read);for(const e of mimicSvg.querySelectorAll('[data-flow]'))e.classList.toggle('flowing',Number.isFinite(reading[e.dataset.flow])&&reading[e.dataset.flow]>0);const fill=mimicSvg.querySelector('[data-drum-fill]');if(fill){const n=clamp(model.level(reading),0,100),h=85*n/100;fill.setAttribute('y',151-h);fill.setAttribute('height',h);}const pump=mimicSvg.querySelector('[data-pump]');if(pump)pump.setAttribute('fill',reading.pump?'#7dd9c1':'#647b83');}
function renderPanel(){let host=$('panelContent');host.replaceChildren();panelBig=meterScreen=trendCanvas=flowTrendCanvas=logList=mimicSvg=null;panelValues={};
 if(tool==='field'){
  $('panelKicker').textContent='FIELD INSPECTION';$('panelTitle').textContent=activePoint?activePoint.name:'Explore the plant';
  if(activePoint){make(host,'div','tag',activePoint.tag);panelBig=make(host,'div','bigreading',activePoint.read(reading));make(host,'p','',activePoint.desc);
   button(host,'View instrument in plant','Focus field instrument',()=>focusFieldPoint(activePoint));if(equipmentVariant(activePoint.id))button(host,'Inspect 3D equipment','Inspect selected field equipment',()=>openEquipment(activePoint.id));if(['lt','localLT','lv','tv'].includes(activePoint.id))button(host,'Open virtual meter','Open meter for field signal',()=>{meterLead=({lt:'LT',localLT:'LT',lv:'LV',tv:'TV'})[activePoint.id];meterProbes={red:false,black:false};setTool('meter');});
   if(activePoint.id==='dcs')button(host,'Open SCADA','Open plant SCADA',()=>setTool('dcs'));
  }else{make(host,'p','','Walk through the actual 3D scene. Drag to look around. Tap a physical device or its floating tag to inspect the simulated observation.');make(host,'p','notice','Ground-floor exploration using an original fictional industrial plant. No connection to live equipment.');}
  make(host,'p','label','Equipment modules');const selector=make(host,'select','');selector.id='equipmentCatalog';selector.setAttribute('aria-label','Select original equipment module');for(const [id,v] of equipmentCatalog()){const option=make(selector,'option','',v.name);option.value=id;}button(host,'Open 3D component','Open selected 3D equipment',()=>openEquipment(selector.value));
  make(host,'p','label','Current training model');row(host,'Drum inventory','inventory');row(host,'Feedwater flow','feed');row(host,'Main steam flow','steam');let a=make(host,'div','actions');button(a,'Open SCADA','Open SCADA overview',()=>setTool('dcs'));button(a,'Virtual meter','Open virtual meter',()=>setTool('meter'));
 }else if(tool==='rig'){
  $('panelKicker').textContent='FIELD / CONTROLLER / PROCESS';$('panelTitle').textContent='Water-loop wiring trainer';
  rigPanelRead=make(host,'div','bigreading','—');make(host,'p','','Tap the actual cabinet door or its terminals in the 3D yard, or open the interactive wiring bench. Its I/O, virtual meter, pump skid and water inventory share one synthetic state.');
  button(host,'Go to wiring skid','Focus wiring training skid',()=>goStation('rig'));
  button(host,'Go to water loop','Focus water loop and local controls',()=>goStation('rigProcess'));
  make(host,'p','label','Tap the physical green START or red STOP on LCS-701.');
  rigPanelDoor=button(host,'Open cabinet','Toggle 3D training cabinet door',()=>trainingWorkbench.toggleDoor());
  rigPanelWire=button(host,'Wire mode','Toggle 3D wire mode',()=>trainingWorkbench.toggleWireMode());
  button(host,'Open wiring workbench','Open integrated wiring workbench',()=>showRigWorkbench());button(host,'Open water-loop SCADA','Open integrated water-loop SCADA',()=>showRigWorkbench('scada'));
  const loopLink=make(host,'a','loop-workshop-link','Open full signal path ↗');loopLink.href='/immersive/loop-lab.html';loopLink.target='_blank';loopLink.rel='noopener';loopLink.setAttribute('aria-label','Open multi-stage loop workshop');
  make(host,'p','notice','Isolated fictional water loop; not an operating boiler or real electrical diagram.');if(trainingWorkbench)syncRig(trainingRig.snapshot(),trainingWorkbench.view());
 }else if(tool==='dcs'){
  $('panelKicker').textContent='LOCAL HMI / TRAINING';$('panelTitle').textContent='Steam plant SCADA';
  const tabs=make(host,'div','actions');for(const [id,label] of [['overview','Overview'],['trends','Trends'],['events','Events']]){let b=button(tabs,label,'SCADA '+label,()=>{dcsTab=id;renderPanel();});b.setAttribute('aria-pressed',String(dcsTab===id));}
  make(host,'label','label','Fictional scenario');const sel=make(host,'select');sel.setAttribute('aria-label','Select immersive training lesson');for(const l of model.lessons){const o=make(sel,'option','',l.title);o.value=l.id;}sel.value=lesson;sel.onchange=()=>selectLesson(sel.value);
  const action=make(host,'div','actions');button(action,'+10 s','Advance immersive simulation 10 seconds',()=>step(10));button(action,'+60 s','Advance immersive simulation 60 seconds',()=>step(60));const rb=button(action,run?'Pause':'Run','Run or pause immersive model',()=>{run=!run;log(run?'Model running':'Model paused');rb.textContent=run?'Pause':'Run';rb.setAttribute('aria-pressed',String(run));});rb.setAttribute('aria-pressed',String(run));button(action,'Reset','Reset immersive simulation',()=>selectLesson('cycle'));
  if(dcsTab==='overview'){make(host,'p','label','Steam cycle synoptic · fictional observations');buildMimic(host);const detail=make(host,'details','scada-detail');make(detail,'summary','','All process readings');row(detail,'Feedwater','feed');row(detail,'Feedwater valve travel','valve');row(detail,'Drum reference','level');row(detail,'LT indicated','indicated');row(detail,'Net inventory flow','balance');row(detail,'Drum pressure','pressure');row(detail,'Steam temperature','temp');row(detail,'Steam valve travel','steamValve');row(detail,'Turbine speed','speed');row(detail,'Bearing vibration','vib');row(detail,'Bearing temperature','bearing');row(detail,'Signed axial position','axial');row(detail,'Lube oil pressure','lube');row(detail,'Condenser absolute','cond');row(detail,'Fan observation','fan');row(detail,'Flame observation','flame');row(detail,'Flue O₂','oxygen');row(detail,'Furnace draft','draft');}
  if(dcsTab==='trends'){make(host,'p','label','Inventory reference and LT indication (%)');trendCanvas=make(host,'canvas');trendCanvas.setAttribute('aria-label','Live fictional inventory and indicated level trend');make(host,'p','','Green: inventory reference. Gold: indicated LT. Missing samples leave a gap.');make(host,'p','label','Feedwater and steam mass flow (kg/s)');flowTrendCanvas=make(host,'canvas');flowTrendCanvas.setAttribute('aria-label','Live fictional feedwater and steam mass flow trend');make(host,'p','','Green: feedwater mass flow. Gold: main steam mass flow. Both use the same unit; no inferred return-flow measurement.');plotTrend();}
  if(dcsTab==='events'){make(host,'p','label','Fictional sequence of observations');make(host,'p','notice','Acknowledging an observation does not alter the model, resolve a signal or actuate any equipment.');logList=make(host,'div');paintEvents();}
  make(host,'p','notice','Training only. No plant startup, shutdown, burner management or real protection settings.');
 }else{
  $('panelKicker').textContent='FIELD / SIGNAL TRAINING';$('panelTitle').textContent='Virtual process meter';
  make(host,'p','','Choose a fictional normalized signal channel. Connect both virtual probes to its isolated training receiver; no plant wiring or live procedure is represented.');make(host,'label','label','Virtual 0–100% signal channel');const channel=make(host,'select');channel.setAttribute('aria-label','Virtual meter channel');for(const [id,label] of [['LT','LT-501 · Drum level indication'],['LV','LV-501 · Feedwater valve travel'],['TV','TV-501 · Steam valve travel']]){let o=make(channel,'option','',label);o.value=id;}channel.value=meterLead;channel.onchange=()=>{meterLead=channel.value;meterProbes={red:false,black:false};renderPanel();};
  const a=make(host,'div','actions');for(const mode of ['mA','V']){let b=button(a,mode,'Meter '+mode,()=>{meterMode=mode;renderPanel();});b.setAttribute('aria-pressed',String(mode===meterMode));}
  const face=make(host,'div','meter-face');make(face,'small','','SA PROCESS METER / TRAINING');meterScreen=make(face,'div','screen','—');const term=make(face,'div','terminals');for(const [key,label] of [['red','Red'],['black','Black']]){const t=button(term,label,'Connect '+key+' virtual probe',()=>{meterProbes[key]=!meterProbes[key];t.setAttribute('aria-pressed',String(meterProbes[key]));t.classList.toggle('connected',meterProbes[key]);updateMeter();});t.className='probe '+key+(meterProbes[key]?' connected':'');t.setAttribute('aria-pressed',String(meterProbes[key]));}make(face,'small','probeNote','Tap both virtual probes to connect or disconnect.');button(host,'Clear leads','Disconnect both virtual probes',()=>{meterProbes={red:false,black:false};renderPanel();});updateMeter();
  make(host,'p','label','Simulated channel observations');row(host,'LT indication','indicated');row(host,'LV valve travel','valve');row(host,'TV valve travel','steamValve');
  const buttons=make(host,'div','actions');button(buttons,'Healthy sample','Set healthy level signal',()=>{selectLesson('cycle');setTool('meter');});button(buttons,'Biased sample','Set biased level signal',()=>{selectLesson('bias');setTool('meter');});button(buttons,'Missing signal','Set missing level signal',()=>{selectLesson('missing');setTool('meter');});
  make(host,'p','notice','Model: 4 mA + 16 mA × normalized valid indication / 100; voltage = current × 250 Ω. No actual equipment connection or live circuit procedure.');
 }
}
function updateMeter(){if(!meterScreen)return;const l=meterLead==='LT'?model.measured(reading):meterLead==='LV'?reading.feedValve:reading.steamValve;meterScreen.textContent=!meterProbes.red||!meterProbes.black?'OPEN / LEADS':Number.isFinite(l)&&l>=0&&l<=100?(meterMode==='mA'?fmt(4+16*l/100,'mA',3):fmt((4+16*l/100)*.250,'V',3)):'— / NO DATA';}
function drawTrend(target,series,low,high,ticks){if(!target)return;const rect=target.getBoundingClientRect(),w=Math.round(rect.width),h=Math.round(rect.height);if(w<10||h<10)return;target.width=w;target.height=h;const c=target.getContext('2d');c.fillStyle='#102730';c.fillRect(0,0,w,h);c.font='10px system-ui';c.fillStyle='#b3cdd3';const L=31,R=w-8,T=9,B=h-18,Y=v=>B-(B-T)*(v-low)/(high-low);for(const k of ticks){let y=Y(k);c.strokeStyle='#45657166';c.beginPath();c.moveTo(L,y);c.lineTo(R,y);c.stroke();c.fillText(k,2,y+3);}const minT=history[0].time,maxT=Math.max(minT+60,history.at(-1).time);for(const [f,color] of series){c.strokeStyle=color;c.lineWidth=2;c.beginPath();let open=false;for(const r of history){const val=f(r);if(!Number.isFinite(val)){open=false;continue;}const x=L+(r.time-minT)*(R-L)/(maxT-minT),y=Y(val);if(open)c.lineTo(x,y);else c.moveTo(x,y);open=true;}c.stroke();for(const r of history){const val=f(r);if(Number.isFinite(val)){c.beginPath();c.arc(L+(r.time-minT)*(R-L)/(maxT-minT),Y(val),2,0,Math.PI*2);c.fillStyle=color;c.fill();}}}c.fillStyle='#a9c7cf';c.fillText(minT+'s',L,h-4);c.fillText(maxT+'s',Math.max(L,R-27),h-4);}
function plotTrend(){if(!trendCanvas)return;const values=history.map(model.measured).filter(Number.isFinite),lo=Math.min(0,Math.floor(Math.min(0,...values)/25)*25),hi=Math.max(100,Math.ceil(Math.max(100,...values)/25)*25);let ticks=[];for(let n=lo;n<=hi;n+=25)ticks.push(n);drawTrend(trendCanvas,[[model.level,'#7cdec1'],[model.measured,'#e7be68']],lo,hi,ticks);const flowMax=Math.max(20,Math.ceil(Math.max(0,...history.map(r=>r.feed),...history.map(r=>r.steam))/10)*10),fTicks=[];for(let n=0;n<=flowMax;n+=10)fTicks.push(n);drawTrend(flowTrendCanvas,[[r=>r.feed,'#7cdec1'],[r=>r.steam,'#e7be68']],0,flowMax,fTicks);}
function paintEvents(){if(!logList)return;logList.replaceChildren();if(!timeLog.length)make(logList,'p','','No fictional scenario events yet.');const first=timeLog.find(e=>e.kind!=='MODEL');if(first)make(logList,'p','notice','First observed change: '+first.message+' @ '+first.t+' s');for(const item of [...timeLog].reverse()){let r=make(logList,'div','scada-event');let meta=make(r,'div','scada-event-meta');make(meta,'span','',item.kind);make(meta,'b','',item.t+' s');make(r,'p','',item.message);if(item.kind!=='MODEL'){let b=button(r,item.ack?'Acknowledged':'Acknowledge','Acknowledge training observation '+item.id,()=>{item.ack=true;paintEvents();});b.disabled=item.ack;}}}
function drawMap(){const c=$('minimap').getContext('2d'),w=160,h=180,px=x=>(x+16)*w/32,pz=z=>(z+20)*h/40;c.fillStyle='#122833';c.fillRect(0,0,w,h);c.strokeStyle='#547884';c.lineWidth=1;c.strokeRect(1,1,w-2,h-2);c.fillStyle='#26434b';for(const b of OBSTACLES)c.fillRect(px(b.x0),pz(b.z0),px(b.x1)-px(b.x0),pz(b.z1)-pz(b.z0));c.strokeStyle='#ad974d';for(const x of [-2.65,2.65]){c.beginPath();c.moveTo(px(x),5);c.lineTo(px(x),h-5);c.stroke();}
 c.fillStyle='#76e7c1';c.beginPath();c.arc(px(pos.x),pz(pos.z),4,0,Math.PI*2);c.fill();c.strokeStyle='#d6fff2';c.lineWidth=2;c.beginPath();c.moveTo(px(pos.x),pz(pos.z));c.lineTo(px(pos.x)-Math.sin(lookYaw)*12,pz(pos.z)-Math.cos(lookYaw)*12);c.stroke();}
function textPlane(text,sub,p,width,height,rotation,accent='#c6a768'){
 const c=document.createElement('canvas');c.width=512;c.height=160;let g=c.getContext('2d');g.fillStyle='#17323c';g.fillRect(0,0,512,160);g.fillStyle=accent;g.fillRect(0,0,11,160);g.strokeStyle='#6d929d';g.lineWidth=3;g.strokeRect(2,2,508,156);g.font='bold 43px Arial';g.fillStyle='#edf5ee';g.fillText(text,28,70);g.font='22px Arial';g.fillStyle='#c0dde0';g.fillText(sub,28,115);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));mesh.position.set(...p);mesh.rotation.y=rotation;scene.add(mesh);return mesh;
}
function installSigns(){textPlane('BOILER  B-501','STEAM GENERATION',[-3.96,3.35,-1.24],1.5,.47,Math.PI/2);textPlane('TURBINE  T-501','ROTATING MACHINERY',[3.6,2.7,-4.0],1.6,.50,-Math.PI/2);textPlane('FEEDWATER','PUMPS & CONTROL',[-4.06,2.65,5.4],1.3,.41,Math.PI/2);textPlane('CONTROL STATION','UNIT 01 / HMI',[6.22,2.56,12.43],1.64,.51,Math.PI);textPlane('SA ENGINEERING','UNIT 01 / OPEN PROCESS YARD',[-7.0,2.05,-19.38],3.2,1.0,0);
 textPlane('LT-501-L','LOCAL DRUM LEVEL',[-3.62,1.77,6.32],.34,.102,0,'#8cb9cb');
 installInstrumentDisplays();
 const c=document.createElement('canvas');c.width=600;c.height=410;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const plane=new THREE.Mesh(new THREE.PlaneGeometry(.58,.39),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));plane.position.set(6.22,1.62,12.303);plane.rotation.y=Math.PI;scene.add(plane);hmiSurface={c,t};drawHMI();}
function installInstrumentDisplays(){
 const list=[
  {p:[-3.62,1.53,6.584],tag:'LT-501-L',read:()=>model.measured(reading),unit:'%',digits:1},
  {p:[-4.73,9.23,-5.786],tag:'LT-501',read:()=>model.measured(reading),unit:'%',digits:1},
  {p:[-6.4,11.07,-5.366],tag:'PT-501',read:()=>reading.drumPressure,unit:'bar',digits:1},
  {p:[-4.75,2.66,4.484],tag:'FT-501',read:()=>reading.feed,unit:'kg/s',digits:1},
  {p:[-1.5,8.66,-5.366],tag:'FT-502',read:()=>reading.steam,unit:'kg/s',digits:1},
  {p:[5.4,2.31,3.884],tag:'PT-502',read:()=>reading.condenserPressure,unit:'bar',digits:2}
 ];
 for(const item of list){
  const c=document.createElement('canvas');c.width=256;c.height=116;
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(.148,.068),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));plane.position.set(...item.p);plane.position.y+=.005;plane.position.z+=.010;scene.add(plane);
  instrumentDisplays.push({...item,c,t});
 }
 drawInstrumentDisplays();
}
function drawInstrumentDisplays(){
 for(const item of instrumentDisplays){const g=item.c.getContext('2d'),v=item.read(),ok=Number.isFinite(v);g.fillStyle=ok?'#c9d9b1':'#c6bda4';g.fillRect(0,0,256,116);g.fillStyle='#0c2424';g.font='bold 19px monospace';g.fillText(item.tag,9,23);g.font='bold 46px monospace';g.fillText(ok?v.toFixed(item.digits):'—',9,73);g.font='bold 24px monospace';g.fillText(ok?item.unit:'NO DATA',9,103);item.t.needsUpdate=true;
  if(item.tag==='LT-501-L')app.dataset.localDisplay=ok?v.toFixed(item.digits):'NO DATA';
 }
}
function drawHMI(){if(!hmiSurface)return;const {c,t}=hmiSurface,g=c.getContext('2d');g.fillStyle='#142e37';g.fillRect(0,0,600,410);g.fillStyle='#d5f2e8';g.font='bold 29px Arial';g.fillText('SA ENGINEERING / STEAM UNIT',20,41);g.font='19px Arial';g.fillStyle='#9ebfc8';g.fillText('Fictional field observations',20,73);g.strokeStyle='#82cdb7';g.lineWidth=6;g.beginPath();g.moveTo(40,172);g.lineTo(170,172);g.lineTo(170,135);g.lineTo(360,135);g.lineTo(360,172);g.lineTo(545,172);g.stroke();g.fillStyle='#42796d';g.fillRect(170,105,190,145);g.fillStyle='#7ae1bd';g.fillRect(182,235-120*model.level(reading)/100,166,120*model.level(reading)/100);g.fillStyle='#dff4f0';g.font='21px Arial';g.fillText('DRUM',224,163);g.fillText(fmt(model.level(reading),'%'),222,196);g.font='18px Arial';g.fillText('FEED '+fmt(reading.feed,'kg/s'),23,286);g.fillText('STEAM '+fmt(reading.steam,'kg/s'),23,319);g.fillText('TURBINE '+fmt(reading.speed,'rpm',0),23,352);g.fillStyle='#dbbc70';g.fillText('SIM TIME '+reading.time+'s',23,385);t.needsUpdate=true;}
function makeSky(){
 const geometry=new THREE.SphereGeometry(108,48,24);
 const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{
  daylight:{value:1.0},sunDir:{value:new THREE.Vector3(.36,.86,.34).normalize()},
  dayHorizon:{value:new THREE.Color(0xdce8e9)},dayZenith:{value:new THREE.Color(0x4b92c4)},nightHorizon:{value:new THREE.Color(0x283a57)},nightZenith:{value:new THREE.Color(0x071123)}
 },vertexShader:`varying vec3 vDirection;void main(){vDirection=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`
 varying vec3 vDirection;
 uniform float daylight;uniform vec3 sunDir,dayHorizon,dayZenith,nightHorizon,nightZenith;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x),u.y);}
 float cloud(vec2 p){return .56*noise(p)+.26*noise(p*2.13)+.12*noise(p*4.41)+.06*noise(p*9.1);}
 void main(){vec3 d=normalize(vDirection);float h=pow(clamp(d.y,0.,1.),.68);vec3 day=mix(dayHorizon,dayZenith,h);vec3 ngt=mix(nightHorizon,nightZenith,h);
  float above=smoothstep(.02,.20,d.y);vec2 coords=d.xz/(max(.21,d.y)+.22)*3.0;float clouds=smoothstep(.60,.80,cloud(coords))*.44*above;
  day=mix(day,vec3(.87,.92,.94),clouds);
  float sd=max(dot(d,sunDir),0.0);day+=vec3(.58,.41,.24)*pow(sd,32.0)+vec3(.8,.7,.53)*pow(sd,500.0);
  float star=step(.998,hash(floor(d.xz*700.0+vec2(d.y*318.0))))*smoothstep(.18,.85,d.y);ngt+=vec3(.45,.54,.78)*star;
  gl_FragColor=vec4(mix(ngt,day,daylight),1.);
  #include <colorspace_fragment>
 }`});
 const sky=new THREE.Mesh(geometry,material);sky.frustumCulled=false;sky.renderOrder=-100;scene.add(sky);skyDome=sky;app.dataset.openSky='true';
}
function addContextYard(){
 // Original low-detail off-plot industrial context: visual background only, never a navigable equipment model.
 const g=new THREE.Group();scene.add(g);
 const asphalt=new THREE.MeshStandardMaterial({color:0x3f494c,roughness:.95,metalness:.02}),curb=new THREE.MeshStandardMaterial({color:0x889195,roughness:.86}),stripe=new THREE.MeshBasicMaterial({color:0xd8dbcf}),towerMat=new THREE.MeshStandardMaterial({color:0x798c92,metalness:.18,roughness:.72}),bandMat=new THREE.MeshStandardMaterial({color:0x9caaa7,metalness:.12,roughness:.72}),platformMat=new THREE.MeshStandardMaterial({color:0x6e7778,metalness:.25,roughness:.63});
 const put=(geo,mat,p,rotation=null)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...p);if(rotation)m.rotation.set(...rotation);g.add(m);m.receiveShadow=true;return m;};
 roadMaterial=asphalt;const road=put(new THREE.PlaneGeometry(75,6.3),asphalt,[0,-.310,24],[-Math.PI/2,0,0]);for(const z of [20.75,27.25])put(new THREE.BoxGeometry(75,.11,.12),curb,[0,-.255,z]);put(new THREE.BoxGeometry(39,.15,.96),curb,[0,-.24,20.28]);
 const dashes=new THREE.InstancedMesh(new THREE.BoxGeometry(1.55,.015,.075),stripe,24);const m=new THREE.Matrix4();for(let i=0;i<24;i++){m.makeTranslation(-35+i*3.0,-.300,24);dashes.setMatrixAt(i,m);}g.add(dashes);
 for(const [x,z,h,r] of [[-29,-31,14,1.15],[-23,-36,20,1.05],[-16,-34,11,1.5],[15,-33,16,1.35],[22,-37,22,1.1],[29,-33,12,1.45]]){
   put(new THREE.CylinderGeometry(r*.92,r,h,18),towerMat,[x,h/2,z]);put(new THREE.CylinderGeometry(r*1.03,r*1.03,.14,18),bandMat,[x,h-.10,z]);
   for(const y of [h*.42,h*.76]){put(new THREE.CylinderGeometry(r*1.28,r*1.28,.13,18),platformMat,[x,y,z]);put(new THREE.TorusGeometry(r*1.21,.045,6,24),bandMat,[x,y+.65,z],[Math.PI/2,0,0]);for(let k=0;k<10;k++){let angle=k*Math.PI*2/10;put(new THREE.CylinderGeometry(.022,.022,.68,6),platformMat,[x+r*1.21*Math.cos(angle),y+.35,z+r*1.21*Math.sin(angle)]);}}
 }
 const support=new THREE.InstancedMesh(new THREE.BoxGeometry(.20,5.1,.20),platformMat,16);for(let i=0;i<16;i++)support.setMatrixAt(i,m.makeTranslation(-30+i*4,2.55,-26));g.add(support);
 for(let y=4.6;y<5.7;y+=.45)put(new THREE.BoxGeometry(61,.12,.18),towerMat,[0,y,-26]);
 const pipe=new THREE.CylinderGeometry(.16,.16,60,16);put(pipe,bandMat,[0,5.35,-25.72],[0,0,Math.PI/2]);
 for(const [x,z,rr,len] of [[-25,-23,1.45,5.2],[23,-25,1.25,5.5]]){put(new THREE.CylinderGeometry(rr,rr,len,24),towerMat,[x,1.7,z],[0,0,Math.PI/2]);for(const side of [-1,1]){const s=put(new THREE.SphereGeometry(rr,24,16),bandMat,[x+side*len/2,1.7,z]);s.scale.x=.46;put(new THREE.BoxGeometry(.32,.69,rr*1.5),platformMat,[x+side*len*.28,.35,z]);}}
 app.dataset.contextYard='original road + distant plant';return g;
}
function makeYardGround(){
 const m=new THREE.MeshStandardMaterial({color:0x989789,roughness:.98,metalness:0});industrialSurfaces.apply(m,'gravel',[36,36],.035);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(500,500),m);ground.rotation.x=-Math.PI/2;ground.position.y=-.32;ground.receiveShadow=true;scene.add(ground);
}
function reflection(){
 const w=256,h=128,data=new Uint16Array(w*h*4),sun=new THREE.Vector3(.36,.86,.34).normalize();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const theta=y/(h-1)*Math.PI,phi=x/(w-1)*Math.PI*2,sy=Math.cos(theta),d=new THREE.Vector3(Math.sin(theta)*Math.cos(phi),sy,Math.sin(theta)*Math.sin(phi));
  const horizon=Math.exp(-Math.abs(sy)*5),up=Math.max(0,sy),glow=Math.pow(Math.max(0,d.dot(sun)),85)*2.2;
  const sunCore=Math.max(0,d.dot(sun))>.9991?9.0:0;
  const r=sy<0?.12+.10*horizon:.28+.55*horizon+.13*up;
  const g=sy<0?.13+.11*horizon:.41+.45*horizon+.20*up;
  const b=sy<0?.13+.13*horizon:.64+.23*horizon+.23*up;
  const i=(y*w+x)*4;data[i]=THREE.DataUtils.toHalfFloat(r+glow+sunCore);data[i+1]=THREE.DataUtils.toHalfFloat(g+glow*.94+sunCore*.91);data[i+2]=THREE.DataUtils.toHalfFloat(b+glow*.82+sunCore*.77);data[i+3]=THREE.DataUtils.toHalfFloat(1);
 }
 const t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat,THREE.HalfFloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.needsUpdate=true;
 const pm=new THREE.PMREMGenerator(renderer);const result=pm.fromEquirectangular(t);pm.dispose();t.dispose();return result;
}
function lighting(){scene.background=new THREE.Color(0xb6c9d0);scene.fog=new THREE.Fog(0xc5d5d9,36,105);makeSky();makeYardGround();lights.hemi=new THREE.HemisphereLight(0xcfe6fa,0x727a72,.86);scene.add(lights.hemi);lights.sun=new THREE.DirectionalLight(0xffebd4,3.0);lights.sun.position.set(10,23,10);lights.sun.target.position.set(0,0,-1);lights.sun.castShadow=true;lights.sun.shadow.mapSize.set(innerWidth<700?1024:2048,innerWidth<700?1024:2048);Object.assign(lights.sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:65});lights.sun.shadow.normalBias=.035;lights.sun.shadow.bias=-.0002;lights.sun.shadow.radius=2;scene.add(lights.sun,lights.sun.target);
 lights.fill=new THREE.DirectionalLight(0xa4cde5,.48);lights.fill.position.set(-12,10,-10);scene.add(lights.fill);
 lights.fixtures=[];for(const x of [-14.4,14.4])for(const z of [-14,5,15]){let l=new THREE.PointLight(0xe6f1f6,0,34,2);l.position.set(x-(x>0?1.0:-1.0),10.2,z);scene.add(l);lights.fixtures.push(l);}
 try{environment=reflection();scene.environment=environment.texture;scene.environmentIntensity=.76;app.dataset.environmentMap='procedural-hdr';}catch(e){app.dataset.environmentMap='unavailable';console.warn('Reflection environment unavailable');}}
function applyDayNightVisuals(){
 const photoDay=!night&&photographicSky;
 if(photoDay){scene.background=photographicSky.sky;scene.backgroundIntensity=1.24;scene.environment=photographicSky.environment.texture;scene.environmentIntensity=.72;if(skyDome)skyDome.visible=false;lights.sun.position.set(6.6,28.8,4.8);lights.sun.intensity=2.85;lights.hemi.intensity=.75;lights.fill.intensity=.30;app.dataset.environmentMap='photographic-hdr';}
 else{scene.background=new THREE.Color(night?0x102430:0xb6c9d0);scene.backgroundIntensity=1;scene.environment=environment?.texture??null;scene.environmentIntensity=night?.19:.76;if(skyDome){skyDome.visible=true;skyDome.material.uniforms.daylight.value=night?0.0:1.0;}lights.sun.position.set(10,23,10);lights.sun.intensity=night?.15:3;lights.hemi.intensity=night?.61:.86;lights.fill.intensity=night?.15:.48;app.dataset.environmentMap='procedural-hdr';}
 scene.fog.color.set(night?0x20334b:0xc6d6dc);lights.fixtures.forEach(l=>l.intensity=night?230:0);renderer.shadowMap.needsUpdate=true;dirty=true;app.dataset.lighting=night?'night':'day';
}
function setLighting(){night=!night;$('dayNight').textContent=night?'☾':'☀';$('dayNight').setAttribute('aria-pressed',String(night));applyDayNightVisuals();}
async function installPhotographicRealism(){
 app.dataset.photoPack='loading';app.dataset.photoSky='loading';
 const promises=await Promise.allSettled([loadPhotographicMaterials(renderer),loadPhotographicSky(renderer)]);
 if(!ready){for(const result of promises)if(result.status==='fulfilled')result.value.dispose();return;}
 if(promises[0].status==='fulfilled'){photographicPack=promises[0].value;const done=new Set();let count=0;for(const m of worldMeshes){if(done.has(m.material.uuid))continue;done.add(m.material.uuid);if(photographicPack.skin(m.material))count++;}if(roadMaterial&&photographicPack.apply(roadMaterial,'road',[24,2],.74))count++;app.dataset.photoMaterialCount=String(count);app.dataset.photoPack='ready';}else app.dataset.photoPack='fallback';
 if(promises[1].status==='fulfilled'){photographicSky=promises[1].value;app.dataset.photoSky='ready';}else app.dataset.photoSky='fallback';
 applyDayNightVisuals();
}
function optimizeStatic(root){root.updateMatrixWorld(true);const groups=new Map();let count=0;root.traverse(o=>{if(!o.isMesh||!o.geometry||Array.isArray(o.material))return;count++;const key=o.geometry.uuid+'|'+o.material.uuid;if(!groups.has(key))groups.set(key,{geometry:o.geometry,material:o.material,items:[],names:[]});groups.get(key).items.push(o.matrixWorld.clone());groups.get(key).names.push(o.name);});
 const applied=new Set();let materialSkins=0;for(const group of groups.values()){const mat=group.material;if(!applied.has(mat.uuid)){applied.add(mat.uuid);if(industrialSurfaces.skin(mat))materialSkins++;}
 const mesh=new THREE.InstancedMesh(group.geometry,mat,group.items.length);for(let i=0;i<group.items.length;i++)mesh.setMatrixAt(i,group.items[i]);mesh.userData.instanceNames=group.names;mesh.castShadow=!/CONCRETE_FLOOR/.test(mat.name);mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);worldMeshes.push(mesh);}
 app.dataset.objects=String(count);app.dataset.instancedMeshes=String(groups.size);app.dataset.materialSkins=String(materialSkins);
}
function createRotor(){const root=new THREE.Group();root.position.set(-8.35,1.22,1.39);const mat=new THREE.MeshStandardMaterial({color:0x667c83,metalness:.65,roughness:.42});let hub=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.05,20),mat);hub.rotation.x=Math.PI/2;root.add(hub);for(let i=0;i<7;i++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.28,.075,.035),mat);let a=i*Math.PI*2/7;blade.position.set(Math.cos(a)*.24,Math.sin(a)*.24,0);blade.rotation.z=a+.35;root.add(blade);}scene.add(root);return root;}
function resize(){if(!renderer)return;const w=app.clientWidth,h=app.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();equipment.resize(w,h);if(overviewMode)placeOverview();dirty=true;updateMarkers();}
function fanInView(){
 if(!fanRotor||!reading.fdFan)return false;
 if(fanRotor.position.distanceTo(camera.position)>12)return false;
 const p=fanRotor.position.clone().project(camera);return p.z>=-1&&p.z<=1&&Math.abs(p.x)<1.12&&Math.abs(p.y)<1.12;
}
function tick(now){
 if(!ready)return;raf=requestAnimationFrame(tick);const elapsed=lastTime?(now-lastTime)/1000:0;let dt=Math.min(.20,elapsed);lastTime=now;let moving=false,viewMotion=false;
 if(entered&&!equipment.active()&&!rigOverlayOpen()&&!overviewMode){
  const directions=new Set(held);if(keys.has('w')||keys.has('arrowup'))directions.add('forward');if(keys.has('s')||keys.has('arrowdown'))directions.add('back');if(keys.has('a'))directions.add('left');if(keys.has('d'))directions.add('right');
  if(keys.has('arrowleft'))targetYaw+=dt*1.6;if(keys.has('arrowright'))targetYaw-=dt*1.6;
  const oldY=lookYaw,oldP=lookPitch,oldF=viewFov;
  lookYaw=smoothStep(lookYaw,targetYaw,dt,18);lookPitch=smoothStep(lookPitch,targetPitch,dt,18);viewFov=smoothStep(viewFov,targetFov,dt,14);
  if(Math.abs(targetYaw-lookYaw)<.0005)lookYaw=targetYaw;if(Math.abs(targetPitch-lookPitch)<.0005)lookPitch=targetPitch;if(Math.abs(targetFov-viewFov)<.04)viewFov=targetFov;
  if(Math.abs(viewFov-oldF)>.015){camera.fov=viewFov;camera.updateProjectionMatrix();dirty=true;viewMotion=true;}
  if(Math.abs(lookYaw-oldY)+Math.abs(lookPitch-oldP)>.0002){dirty=true;viewMotion=true;}
  moving=move(directions,dt);updateCamera();
  if(fanInView()){if(now-lastFanFrame>=100){fanRotor.rotation.z+=Math.min(.25,(now-lastFanFrame)/1000)*3.4;lastFanFrame=now;dirty=true;}}else lastFanFrame=now;
 }else lastFanFrame=now;
 if(trainingWorkbench&&entered){if(trainingWorkbench.clockEnabled()){rigElapsed+=Math.min(.25,elapsed);if(rigElapsed>=.25){trainingWorkbench.advance(.25);rigElapsed=0;}}else rigElapsed=0;if(trainingWorld?.tick(dt,trainingVisible()&&!rigOverlayOpen()))dirty=true;if(trainingWorld)app.dataset.trainingDoorAngle=trainingWorld.door.rotation.y.toFixed(3);}
 if(entered&&run){simAccumulator+=Math.min(.30,elapsed);if(simAccumulator>=1){simAccumulator-=1;step(5);}}else simAccumulator=0;
 app.dataset.cameraSettled=String(Math.abs(targetYaw-lookYaw)+Math.abs(targetPitch-lookPitch)<.002&&Math.abs(targetFov-viewFov)<.08);
 let rendered=false;
 if(dirty||moving){
   dirty=false;if(equipment.active())equipment.render(renderer);else renderer.render(scene,camera);lastRendered=now;renderCount++;rendered=true;app.dataset.rendered='true';app.dataset.renderCount=String(renderCount);
   if(renderQuality==='auto'&&(moving||viewMotion)){
    if(elapsed>.065){lowFrameCount++;stableFrameCount=0;}else{lowFrameCount=Math.max(0,lowFrameCount-1);if(elapsed<.034)stableFrameCount++;}
    if(renderCount>8&&lowFrameCount>=7&&now-lastScaleAdjust>2200&&renderer.getPixelRatio()>.72){renderer.setPixelRatio(Math.max(.70,renderer.getPixelRatio()*.88));lastScaleAdjust=now;lowFrameCount=stableFrameCount=0;dirty=true;}
    else if(stableFrameCount>=120&&now-lastScaleAdjust>12000&&renderer.getPixelRatio()<qualityBase-.06){renderer.setPixelRatio(Math.min(qualityBase,renderer.getPixelRatio()+.10));lastScaleAdjust=now;stableFrameCount=0;dirty=true;}
   }
   app.dataset.pixelRatio=renderer.getPixelRatio().toFixed(2);
 }
 if((rendered&&now-lastHud>105)||now-lastHud>700){lastHud=now;if(!equipment.active()){updateMarkers();drawMap();}updateDataset();}
}
function bind(){window.addEventListener('keydown',e=>{if(rigOverlayOpen()){if(e.key==='Escape'){e.preventDefault();hideRigWorkbench();}return;}if(equipment.active()){if(e.key==='Escape'){e.preventDefault();equipment.close();}return;}if(!entered||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName))return;if(overviewMode&&['w','a','s','d','arrowup','arrowdown'].includes(e.key.toLowerCase()))goStation('entry');const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();keys.add(k);}});
 window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',stopMotion);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMotion();});
 let dragging=null;canvas.addEventListener('pointerdown',e=>{if(!entered||dragging!==null)return;canvas.setPointerCapture?.(e.pointerId);dragging={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,travel:0};});
 canvas.addEventListener('pointermove',e=>{if(!dragging||e.pointerId!==dragging.id)return;dragging.travel+=Math.hypot(e.clientX-dragging.x,e.clientY-dragging.y);if(equipment.active()){equipment.drag(e.clientX-dragging.x,e.clientY-dragging.y);dragging.x=e.clientX;dragging.y=e.clientY;return;}const s=e.pointerType==='touch'?.0062:.0044;if(overviewMode){overviewAzimuth-=(e.clientX-dragging.x)*s;overviewElevation=clamp(overviewElevation+(e.clientY-dragging.y)*s*.65,.20,1.05);dragging.x=e.clientX;dragging.y=e.clientY;placeOverview();return;}targetYaw-=(e.clientX-dragging.x)*s;targetPitch=clamp(targetPitch-(e.clientY-dragging.y)*s*.85,-1.12,1.20);dragging.x=e.clientX;dragging.y=e.clientY;dirty=true;});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(dragging?.id!==e.pointerId)return;const tap=type==='pointerup'&&dragging.travel<5&&Math.hypot(e.clientX-dragging.startX,e.clientY-dragging.startY)<5;dragging=null;if(tap&&!equipment.active())pickField(e.clientX,e.clientY);});
 canvas.addEventListener('wheel',e=>{if(equipment.active()){e.preventDefault();equipment.zoom(e.deltaY);}else if(overviewMode){e.preventDefault();overviewRadius=clamp(overviewRadius*Math.exp(e.deltaY*.001),18,68);placeOverview();}}, {passive:false});
 const joy=$('walkStick'),knob=$('walkStickKnob');
 function joyUpdate(e){const b=joy.getBoundingClientRect(),r=Math.min(b.width,b.height)*.36;let x=(e.clientX-(b.left+b.width/2))/r,y=(e.clientY-(b.top+b.height/2))/r,len=Math.hypot(x,y);if(len>1){x/=len;y/=len;}if(len<.13)x=y=0;stick.x=x;stick.y=y;knob.style.transform='translate('+Math.round(x*r)+'px,'+Math.round(y*r)+'px)';}
 joy.addEventListener('pointerdown',e=>{if(!entered||stick.id!==null)return;e.preventDefault();stick.id=e.pointerId;joy.setPointerCapture?.(e.pointerId);joyUpdate(e);});
 joy.addEventListener('pointermove',e=>{if(stick.id===e.pointerId)joyUpdate(e);});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(type,e=>{if(stick.id!==e.pointerId)return;stick.id=null;stick.x=stick.y=0;knob.style.transform='translate(0,0)';});
 for(const b of document.querySelectorAll('[data-move]')){const dir=b.dataset.move;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);held.add(dir);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>held.delete(dir));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();held.add(dir);}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')held.delete(dir);});}
 $('overviewView').onclick=toggleOverview;$('mapToggle').onclick=()=>{const visible=$('mapToggle').getAttribute('aria-pressed')!=='true';$('mapToggle').setAttribute('aria-pressed',String(visible));app.dataset.mapExpanded=String(visible);};$('walkMode').onclick=()=>{if(overviewMode){goStation('entry');return;}setWalkMode();};$('zoomView').onclick=()=>{if(overviewMode){overviewRadius=overviewRadius>32?27:40;placeOverview();}else setZoom(targetFov===69);};
 $('rigBack').onclick=hideRigWorkbench;$('station').onchange=e=>goStation(e.target.value);$('dayNight').onclick=setLighting;$('rendererState').onclick=cycleQuality;$('toggleTags').onclick=()=>{tagsVisible=!tagsVisible;$('toggleTags').setAttribute('aria-pressed',String(tagsVisible));updateMarkers();};$('closePanel').onclick=()=>{equipmentLoadSerial++;app.dataset.equipmentLoading='false';$('toolPanel').hidden=true;};$('expandPanel').onclick=()=>{let wide=$('toolPanel').classList.toggle('maximized');$('expandPanel').textContent=wide?'⤡':'⤢';$('expandPanel').setAttribute('aria-label',wide?'Dock tool panel':'Expand tool panel');if(trendCanvas)plotTrend();};for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>{if(b.dataset.tool==='dcs'&&currentTrainingStation()&&trainingWorkbench){setTool('rig');showRigWorkbench('scada');}else setTool(b.dataset.tool);};window.addEventListener('resize',()=>{resize();if(trendCanvas)plotTrend();});window.addEventListener('pagehide',()=>{ready=false;cancelAnimationFrame(raf);clearSelectionOutline();equipment.dispose();trainingWorld?.dispose();heroInstallation?.dispose();photographicPack?.dispose();photographicSky?.dispose();environment?.dispose();industrialSurfaces?.dispose();for(const root of equipmentModuleCache.values())releaseEquipmentRoot(root);equipmentModuleCache.clear();renderer?.dispose();},{once:true});
 $('enter').onclick=()=>{entered=true;app.dataset.entered='true';$('loading').hidden=true;canvas.focus();$('toolPanel').hidden=true;lastTime=0;goStation('entry');refresh();};
}
async function init(){try{if(!model)throw Error('training model unavailable');renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(innerWidth<700?1.25:1.45,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(69,1,.075,250);industrialSurfaces=makeIndustrialSurfaces(renderer);lighting();const loader=new GLTFLoader();const gltf=await loader.loadAsync('/immersive/assets/plant.glb');equipmentSource=gltf.scene;optimizeStatic(gltf.scene);const groundDecals=industrialSurfaces.contactDecals(scene,[[-7.4,5,3.3,2.0],[-10.2,5,3.3,2],[-8.85,.15,4.2,3.4],[5.6,7.7,3.1,2.1],[8,-5.55,9.4,4.9],[10,-2.2,3.9,2.0],...[-3.8,3.8].flatMap(x=>[-13,-8,-2,4,10,16].map(z=>[x,z,1.0,1.0]))]);app.dataset.contactDecals=String(groundDecals.count);installSigns();fanRotor=createRotor();trainingWorld=createRigWorld(scene);addContextYard();heroInstallation=addInstrumentInstallation(scene);app.dataset.heroInstall=String(heroInstallation.count);trainingWorkbench=createRigWorkbench($('rigWorkbench'),trainingRig,{onChange:syncRig});goStation('entry');resize();bind();renderPanel();refresh();ready=true;app.dataset.ready='true';app.dataset.renderer='webgl2';app.dataset.lighting='day';chooseQuality('auto');$('loadingText').textContent='Original open-air process yard ready. Walk between the equipment and inspect the field tags.';$('loadbar').hidden=true;$('enter').hidden=false;raf=requestAnimationFrame(tick);installPhotographicRealism();
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;cancelAnimationFrame(raf);showFallback('The graphics context was lost. Reload to retry or use the reference lab.');});
 }catch(e){console.error('Immersive plant unavailable:',e?.message);showFallback('This browser could not initialize the 3D plant. Open the engineering reference lab to use the non-WebGL training view.');}}
function showFallback(message){app.dataset.ready='false';app.dataset.renderer='unavailable';$('rendererState').textContent='WEBGL UNAVAILABLE';$('rendererState').disabled=true;$('loading').hidden=false;$('loadingText').textContent=message;$('loadbar').hidden=true;$('enter').hidden=true;$('fallback').hidden=false;$('rigFallback').hidden=false;$('loopFallback').hidden=false;const preview=$('fallbackPreview');if(preview){preview.hidden=false;const image=$('fallbackImage');image.onerror=()=>{preview.hidden=true;};image.src='/immersive/assets/preview-open.webp';$('loading').classList.add('fallback-mode');}}
canvas.tabIndex=0;app.dataset.ready='false';app.dataset.renderer='loading';app.dataset.cameraMode='walk';app.dataset.mapExpanded='false';init();
