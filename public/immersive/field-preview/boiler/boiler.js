import {createTripGameView} from './trip-game-ui.mjs';
/* Original fictional boiler visual sample. No real control, operating sequence, safety setpoints or certified plant design. */
import * as THREE from 'three';
import {createLevelTrainer} from './lt-loop-ui.mjs';
import {createWirePractice} from './lt-wire-practice.mjs';
import {createSignalCabinets} from './lt-cabinet.mjs';
import {createScadaView} from './lt-scada-ui.mjs';
import {createMissionView} from './lt-mission-ui.mjs';
import {createProbeTracker} from './lt-probe.mjs';
import {createCalibrationLab} from './lt-calibration-ui.mjs';
import {mergeGeometries} from '/vendor/three-r185/addons/utils/BufferGeometryUtils.js';
import {GLTFLoader} from '/vendor/three-r185/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from '/vendor/three-r185/addons/loaders/DRACOLoader.js';
import {KTX2Loader} from '/vendor/three-r185/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from '/vendor/three-r185/addons/libs/meshopt_decoder.module.js';
import {loadPhotographicMaterials,loadPhotographicSky} from '../../photographic-materials.js';
import {makeIndustrialSurfaces} from '../surface-detail.js';
import {applyIndustrialPhotography} from './industrial-materials.js';
const $=id=>document.getElementById(id),app=$('app'),canvas=$('world');
const scene=new THREE.Scene();scene.background=new THREE.Color(0xc1d3de);scene.fog=new THREE.FogExp2(0xb9c7d0,.0035);
const camera=new THREE.PerspectiveCamera(49,1,.06,300),target=new THREE.Vector3(),orb=new THREE.Spherical(),ray=new THREE.Raycaster();
let updateLtFace=()=>{};
let renderer,root,surfaces,photo,sky,ready=false,boilerFallback=false,software=false,frame=0,selected='overview',doorOpen=false,door,doorFrom=0,doorStart=0,motion=true,last=0,fanRotor,coupling,walkMode=false,walkYaw=0,walkPitch=0;
const walkPosition=new THREE.Vector3(0,1.68,9.0),walkKeys=new Set();
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;let cameraTween=null,dirty=true,perfStart=0,perfFrames=0,perfSlowWindows=0,qualityDpr=1,detailExpanded=false;
const markDirty=()=>{dirty=true;};
const S={
 mc:{p:[7.55,1.55,9.65],t:[7.19,1.35,6.8],m:[7.55,1.55,9.95],tag:'MC-SIM',name:'Virtual marshalling cabinet',read:'52.0% · 12.32 mA',desc:'Independent educational signal bay. Tap the virtual link badge to change the abstract JB-to-marshalling path.'},
 plc:{p:[9.35,1.55,9.65],t:[8.99,1.35,6.8],m:[9.35,1.55,9.95],tag:'PLC-SIM',name:'Virtual analog input cabinet',read:'52.0% · 12.32 mA',desc:'Independent educational cabinet. The displayed signal is derived from the same simulated LT path; no physical I/O.'},
 overview:{p:[12.4,9.2,19.4],t:[-2.4,4.2,-1.5],m:[10.3,11.3,31.0]},
 furnace:{p:[-1.4,4.0,7.7],t:[-4,3.15,0.35],m:[-1.0,4.9,10.4],group:'FURNACE',tag:'B-501',name:'Water-tube boiler furnace',read:'Fictional furnace enclosure',desc:'Inspect the cladding, burner face, support steel and access panels. No combustion or real BMS control is provided.'},
 burnerFace:{p:[-2.55,3.25,4.95],t:[-3.85,2.43,1.35],m:[-2.25,3.5,6.25],group:'BURNER',tag:'B-501',name:'Burner casing inspection',read:'External visual casing',desc:'Original decorative housing, face, fasteners and external scanner nearby. Not an assembly or operating instruction.'},
 panelFace:{p:[-2.0,4.2,2.85],t:[-2.40,3.75,.72],m:[-2.05,4.15,3.35],group:'FURNACE',tag:'B-501',name:'Furnace access panel inspection',read:'Fixed visual cover',desc:'Observe the external cover, edge seal, hinges, latch and decorative fasteners. The cover is not operable.'},
 air:{p:[-6.8,3.5,7.9],t:[-11.05,1.55,2.55],m:[-5.5,4.7,11.4],group:'FD_FAN',tag:'F-501',name:'Forced-draft fan, motor & steam turbine',read:'Illustrative rotating equipment',desc:'Explore the large FD fan, its motor and adjacent steam-drive turbine. Guarded moving parts are visual only; no live drive selection or plant control.'},
 fanFace:{p:[-7.76,1.52,2.55],t:[-8.85,1.35,2.55],m:[-7.76,1.52,2.55],group:'FD_FAN',tag:'F-501',name:'FD fan inlet and guard',read:'Illustrative guarded visual rotor',desc:'Inspect the original casing, permanent external guard and visual blade movement. No live operating speed or plant control.'},
 drum:{p:[1.0,9.7,5.8],t:[-4,7.0,-2.35],m:[2.5,10.5,8.8],group:'STEAM_DRUM',tag:'D-501',name:'Steam drum',read:'Water / steam separation',desc:'Observe the drum, saddles, access platform and visual steam paths. No approved operating range is represented.'},
 turbine:{p:[-10.5,3.25,6.6],t:[-13.13,1.35,2.55],m:[-10.7,3.7,7.5],group:'FAN_TURBINE',tag:'T-501',name:'FD fan steam-drive turbine',read:'Illustrative steam drive',desc:'Inspect the compact turbine casing, bearing housings, visual sensor leads and guarded connection area beside the FD fan and motor.'},
 economizer:{p:[5.8,5.6,1.9],t:[1.05,2.8,-3.45],m:[7.5,6.3,4.6],group:'ECONOMIZER',tag:'E-501',name:'Economizer / gas-side enclosure',read:'Heat recovery visual',desc:'Distinguish the flue-gas enclosure from the steam drum and the independent exhaust stack.'},
 stack:{p:[10.5,11.0,6.0],t:[2.15,6.4,-8.1],m:[13.5,13.5,10.6],group:'STACK',tag:'ST-501',name:'Boiler flue-gas stack',read:'Boiler exhaust visual',desc:'Inspect the stack base, flanged shell bands, access ladder and platform; the separate flare is not the boiler exhaust.'},
 condenser:{p:[10.6,3.0,7.8],t:[6.4,1.0,3.25],m:[12.3,4.0,9.8],group:'CONDENSER',tag:'C-501',name:'Condenser',read:'Steam-cycle visual equipment',desc:'Inspect the shell, flanged end covers and base.'},
 feedwater:{p:[3.7,2.8,9.2],t:[-.9,1.2,5.4],m:[4.0,3.5,10.5],group:'FEED_PUMP',tag:'P-501',name:'Feedwater pump',read:'Illustrative water-side equipment',desc:'View the finned motor, cast pump casing, flange and visual feed line.'},
 level:{p:[-2.05,7.6,-.06],t:[-2.8,6.87,-.95],m:[-2.15,7.55,-.04],group:'LT',tag:'LT-501',name:'Level transmitter',read:'52.0% · virtual 12.32 mA',desc:'The display represents the isolated virtual level input. Open the Loop trainer to vary the simulated input and inspect signal quality. No real plant measurement.'},
 box:{p:[2.94,1.68,7.32],t:[2.68,1.44,6.05],m:[2.94,1.68,7.48],group:'JB',tag:'JB-501',name:'Field junction box',read:'Visual terminal enclosure',desc:'Open the cover to inspect the illustrative terminal arrangement; no real field wiring instructions.'},
 flare:{p:[20,14,4],t:[12.5,7.5,-15.5],m:[25,15,10],group:'FLARE_CONTEXT',tag:'FL-901',name:'Separate flare stack context',read:'Separate visual facility asset',desc:'The flare stack is not the boiler flue-gas exhaust and is not operated in this sample.'}
};
const extraViews={waterwall:{p:[-10.4,3.8,-3.6],t:[-6.80,3.27,-2.2],m:[-11.3,4.3,-3.9],group:'WATER_WALL',tag:'WW-501',name:'Water-wall visual cutaway',read:'Tube wall detail',desc:'A conceptual side cutaway exposes the membrane tube bank. This is a fictional teaching geometry, not a real furnace opening or approved boiler construction.'},superheater:{p:[2.15,6.7,1.05],t:[-.75,5.61,-2.25],m:[2.8,7.1,2.25],group:'SUPERHEATER',tag:'SH-501',name:'Superheater visual tube bank',read:'Steam-side visual equipment',desc:'Observe the illustrated tube bank and headers. No actual steam temperature, flow or operating procedure is specified.'},airpreheater:{p:[-5.7,4.0,1.2],t:[-8.9,1.85,-2.75],m:[-4.2,4.6,3.2],group:'AIR_PREHEATER',tag:'APH-501',name:'Air preheater',read:'Air-side heat recovery',desc:'Separate air-side heat recovery equipment, with an illustrative insulated enclosure and duct.'},idfan:{p:[8.8,3.7,-.8],t:[4.6,1.35,-5.4],m:[10.3,4.4,1.5],group:'ID_FAN',tag:'IDF-501',name:'Induced-draft fan',read:'Gas-side fan visual',desc:'Inspect the distinct gas-side fan, motor and duct, separate from the forced-draft combustion-air fan.'},fuel:{p:[-1.3,3.2,6.5],t:[-3.5,1.0,2.05],m:[-1.5,3.5,7.5],group:'FUEL_VISUAL',tag:'FSK-501',name:'Fuel gas instrument skid',read:'Visual valve assembly',desc:'Inspect the original individual valve bodies and instruments. This fictional grouping is not an approved fuel train or control sequence.'},steamPT:{p:[-1.8,8.08,-.25],t:[-2.0,7.87,-1.47],m:[-1.78,8.1,.0],group:'PT_STEAM',tag:'PT-501',name:'Steam-side pressure transmitter',read:'Pressure housing · SIM only',desc:'Observe the instrument housing and connection location. No real operating pressure is represented.'},airFT:{p:[-7.40,4.61,4.42],t:[-7.65,4.37,3.14],m:[-7.4,4.66,4.70],group:'FT_AIR',tag:'FT-501',name:'Air-flow observation transmitter',read:'DP flow housing · SIM only',desc:'Illustrative airflow instrument next to the fictional air duct; not a certified installation.'},flame:{p:[-2.40,3.0,2.52],t:[-3.10,2.75,1.22],m:[-2.38,3.04,2.72],group:'BE_FLAME',tag:'BE-501',name:'Flame scanner',read:'Visual scanner model',desc:'Identify the generic scanner housing at the burner face; no flame-proving bypass, ignition sequence or real safety logic.'}};Object.assign(S,extraViews);
Object.assign(S,{
 motor:{p:[-9.1,2.7,5.3],t:[-11.22,1.35,2.55],m:[-8.7,3.1,6.4],group:'FAN_MOTOR',tag:'M-501',name:'FD fan electric motor',read:'Illustrative motor',desc:'Cooling fins, terminal housing, assembly and guarded connection area.'},
 waterControl:{p:[1.95,1.78,7.1],t:[1.04,1.21,5.4],m:[2.13,1.92,7.65],group:'FEEDWATER_CONTROL',tag:'LV-501',name:'Feedwater control valve',read:'Diaphragm actuator and positioner',desc:'Identify the valve body, stem, actuator and local positioner. This visual specimen has no real operating setting.'},
 gasControl:{p:[-4.02,1.96,4.6],t:[-4.97,1.15,2.05],m:[-3.65,2.10,5.05],group:'GAS_CONTROL',tag:'FCV-501',name:'Gas control valve',read:'Modulating valve visual',desc:'Inspect the illustrative valve actuator, positioner enclosure and flanged body; no fuel admission or operating steps.'},
 mainGas:{p:[-2.66,2.02,4.60],t:[-3.45,1.15,2.05],m:[-2.65,2.35,5.50],group:'MAIN_GAS_VALVES',tag:'SDV-501/502',name:'Main gas shutdown valves',read:'Separate visual valve bodies',desc:'Identify the two illustrative shutdown-valve specimens, actuator housings and local position markers. No real BMS logic or permissives.'},
 sdvA:{p:[-3.22,1.75,3.85],t:[-3.90,1.16,2.05],m:[-3.40,1.72,3.75],group:'SDV_A',lodGroup:'MAIN_GAS_VALVES',tag:'SDV-501',name:'Main gas valve 1',read:'Illustrative actuator and local indicator',desc:'Identify this separate visual specimen. Static markings do not represent a real valve state or safety control.'},
 sdvB:{p:[-2.36,1.75,3.85],t:[-2.98,1.16,2.05],m:[-2.45,1.72,3.75],group:'SDV_B',lodGroup:'MAIN_GAS_VALVES',tag:'SDV-502',name:'Main gas valve 2',read:'Illustrative actuator and local indicator',desc:'Identify the separate casing and accessory housing. No real fuel admission or valve operation.'},
 pilot:{p:[-1.30,1.34,3.87],t:[-1.85,.78,2.64],m:[-1.40,1.36,4.02],group:'PILOT_GAS',tag:'PV-501',name:'Pilot gas valve',read:'Pilot valve specimen',desc:'Compact visual pilot-valve body and actuator. No ignition or actual burner operation is provided.'},
 local:{p:[-5.95,1.66,4.72],t:[-6.15,1.46,3.61],m:[-5.99,1.64,4.64],group:'LCS',tag:'LCS-501',name:'Local control station',read:'Illustrative panel face',desc:'Inspect the local station housing, labels and indicator bodies without operating real equipment.'},
 waterFT:{p:[.50,1.56,6.63],t:[.25,1.27,5.4],m:[.50,1.59,6.92],group:'FT_WATER',tag:'FT-502',name:'Feedwater flow transmitter',read:'DP flow housing · SIM only',desc:'Identify the transmitter enclosure and illustrative process connection.'},
 gasPT:{p:[-1.61,1.49,2.94],t:[-1.35,1.22,2.05],m:[-1.60,1.51,2.96],group:'PT_GAS',tag:'PT-502',name:'Gas pressure transmitter',read:'Pressure housing · SIM only',desc:'Identify the generic instrument housing without real pressure values.'},
 oxygen:{p:[3.30,3.24,-5.96],t:[3.03,3.02,-7.42],m:[3.27,3.27,-5.76],group:'AT_STACK',tag:'AT-501',name:'Stack oxygen analyzer',read:'Analyzer enclosure · SIM only',desc:'Identify the fictional analyzer housing near the stack; no live composition or operating limits.'},
 relief:{p:[-2.7,10.0,1.45],t:[-5.28,8.43,-2.35],m:[-2.4,10.5,2.2],group:'PSV_DRUM',tag:'PSV-501/502',name:'Drum relief valve specimens',read:'Visual protective equipment',desc:'Identify the two original valve housings on the steam drum. No pressure ratings, settings or actual safety procedure.'},
 gauge:{p:[-4.98,7.22,.45],t:[-4.96,6.96,-1.25],m:[-4.77,7.24,.32],group:'LG_DRUM',tag:'LG-501',name:'Drum level gauge',read:'52.0% · fixed visual',desc:'Inspect the original sight-glass cover, fasteners and handwheel specimens. Its fixed illustrated level matches the training observation; no live measurement or valve operation.'},
 raceway:{p:[-1.3,4.6,8.0],t:[-2.3,3.66,3.15],m:[-1.1,4.9,8.9],group:'CABLE_RACEWAY',tag:'CT-501',name:'Instrument cable raceway',read:'Visual cable supports',desc:'Observe original steel supports and cable dressing. Wiring simulation is outside this visual preview.'}
});
const tagP={furnace:[-4,4.45,.6],air:[-10.3,2.8,2.55],drum:[-4,8.0,-2.35],turbine:[-13.13,2.1,2.55],stack:[2.15,11.3,-8.1],feedwater:[-.9,1.7,5.4],level:[-2.8,7.34,-.95],box:[2.7,2.0,5.8],waterControl:[1.04,1.75,5.4],gasControl:[-4.97,1.58,2.05],mainGas:[-3.45,1.62,2.05],sdvA:[-3.90,1.65,2.05],sdvB:[-2.98,1.65,2.05],pilot:[-1.85,1.19,2.64],flame:[-3.1,2.97,1.18],local:[-6.15,1.95,3.48],relief:[-5.26,8.88,-2.35],gauge:[-5.23,7.45,-1.25],steamPT:[-2,8.25,-1.47],airFT:[-7.65,4.76,3.14],waterFT:[.25,1.67,5.4],gasPT:[-1.35,1.6,2.05],oxygen:[3.03,3.40,-7.42]};
const marks={};for(const [k,p] of Object.entries(tagP)){const e=document.createElement('button');e.className='tag';e.textContent=S[k].tag;e.setAttribute('aria-label','Inspect '+S[k].name);e.onclick=()=>select(k);$('tags').append(e);marks[k]=e;}
let levelCloseup=false,selectionShells=[];
const highlightMat=new THREE.MeshBasicMaterial({color:0x31a2c7,side:THREE.BackSide,depthWrite:false,toneMapped:false});
highlightMat.onBeforeCompile=shader=>{shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed += normalize(normal) * 0.005;');};
const highlightedGroups=new Set(['LT','FEEDWATER_CONTROL','GAS_CONTROL','MAIN_GAS_VALVES','SDV_A','SDV_B','PILOT_GAS','BE_FLAME','LG_DRUM','PSV_DRUM','LCS','PT_STEAM','PT_GAS','FT_AIR','FT_WATER','AT_STACK']);
function clearHighlight(){for(const shell of selectionShells)shell.removeFromParent();selectionShells=[];app.dataset.highlightMeshes='0';app.dataset.highlightGroup='';markDirty();}
function setHighlight(k){clearHighlight();const group=S[k]?.group;if(!root||!highlightedGroups.has(group))return;const g=root.getObjectByName(group);if(!g)return;const meshes=[];g.traverse(o=>{if(o.isMesh&&o.material?.name!=='CONCRETE_BASE')meshes.push(o);});for(const o of meshes){const shell=new THREE.Mesh(o.geometry,highlightMat);shell.name='selection-outline';shell.raycast=()=>{};shell.renderOrder=3;shell.castShadow=false;shell.receiveShadow=false;o.add(shell);selectionShells.push(shell);}app.dataset.highlightGroup=group;app.dataset.highlightMeshes=String(selectionShells.length);markDirty();}
function updateTags(){const occupied=[];const order=['furnace','air','drum','turbine','stack','waterControl','gasControl','mainGas','sdvA','sdvB','pilot','flame','feedwater','level','relief','gauge','local','box','steamPT','airFT','waterFT','gasPT','oxygen'];for(const k of order){const p=tagP[k],q=new THREE.Vector3(...p).project(camera),b=marks[k];const x=(q.x+1)*app.clientWidth/2,y=(1-q.y)*app.clientHeight/2;const focused=!walkMode&&selected===k&&!$('detail').hidden;const crowded=occupied.some(o=>Math.abs(o.x-x)<66&&Math.abs(o.y-y)<31);b.classList.toggle('selected-tag',focused);b.hidden=focused?false:['sdvA','sdvB','steamPT','airFT','waterFT','gasPT','oxygen'].includes(k)||(!walkMode&&selected!=='overview')||q.z<0||q.z>1||Math.abs(q.x)>.88||Math.abs(q.y)>.72||crowded;if(!b.hidden){b.style.left=(focused?THREE.MathUtils.clamp(x,53,app.clientWidth-53):x)+'px';b.style.top=(focused?THREE.MathUtils.clamp(y-26,110,app.clientHeight*.57):y)+'px';occupied.push({x,y});}}}
function setCam(){markDirty();if(walkMode){camera.position.copy(walkPosition);camera.rotation.order='YXZ';camera.rotation.set(walkPitch,walkYaw,0,'YXZ');app.dataset.walkPosition=walkPosition.toArray().map(x=>x.toFixed(2)).join(',');}else{camera.position.copy(target).add(new THREE.Vector3().setFromSpherical(orb));camera.lookAt(target);app.dataset.orbitYaw=orb.theta.toFixed(3);}camera.updateMatrixWorld();updateTags();wireMarkers();traceMarkers();}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;return b;}
function updateDetailExpansion(){const p=$('readout').querySelector('p');if(p)p.hidden=!detailExpanded;$('infoToggle').setAttribute('aria-expanded',String(detailExpanded));$('infoToggle').textContent=detailExpanded?'Less':'Details';}
const signalCabinets=createSignalCabinets(scene);
const scada=createScadaView({onInspect:k=>select(k),onLoop:()=>openLoop(),onSource:value=>levelTrainer.setLevel(value),onAdvance:n=>{for(let i=0;i<n;i++)levelTrainer.advanceIntermittent();},canInspect:()=>!boilerFallback});
let mission,tripGame,traceActive=false;
const levelTrainer=createLevelTrainer({onUpdate:s=>{if($('scadaView').open)mission?.observe(s);else mission?.refresh();if(traceActive)refreshTrace(s);scada.observe(s);signalCabinets.sync(s);const reading=s.complete?s.plcLevel.toFixed(1)+'% · '+s.plcMa.toFixed(2)+' mA':'NO DATA · OPEN PATH';S.mc.read=reading;S.plc.read=reading;if(['mc','plc'].includes(selected))$('readout').querySelector('.metric strong')?.replaceChildren(reading);updateLtFace(s.level);S.level.read=s.level.toFixed(1)+'% · virtual '+s.commandMa.toFixed(2)+' mA';app.dataset.ltSource=s.level.toFixed(1);app.dataset.ltQuality=s.complete?'good':'open-path';app.dataset.ltPlc=s.plcLevel===null?'no-data':s.plcLevel.toFixed(1);if(selected==='level'){$('readout').querySelector('.metric strong')?.replaceChildren(S.level.read);}markDirty();},onInspect:k=>select(k),onScada:()=>openScada(),onTrace:point=>startTrace(point),onCalibration:()=>calibration.open()});
const calibration=createCalibrationLab({onReturn:()=>openLoop()});
mission=createMissionView({trainer:levelTrainer,onScada:()=>openScada(),onLoop:()=>openLoop()});
$('missionToggle').onclick=()=>{endTrace();mission.open();};
// Independent original virtual sockets, visible only in the training mode.
const wirePractice=createWirePractice(levelTrainer),wpGroup=new THREE.Group(),wpMarkers={},wpLeads=[];
wpGroup.name='VIRTUAL_PRACTICE_SOCKETS';scene.add(wpGroup);wpGroup.visible=false;
function practiceMarker(id,pos,color,radius){
 const o=new THREE.Mesh(new THREE.SphereGeometry(radius,20,14),new THREE.MeshBasicMaterial({color}));
 o.name='virtual-practice-socket-'+id;o.position.set(...pos);o.userData.practiceId=id;
 wpGroup.add(o);wpMarkers[id]=o;
 const rim=new THREE.Mesh(new THREE.TorusGeometry(radius*1.12,radius*.17,8,28),new THREE.MeshBasicMaterial({color:0xf5ffff}));rim.position.z=radius*.71;o.add(rim);return o;
}
practiceMarker('source',[-2.50,7.03,-.777],0x148bc6,.045);
practiceMarker('target',[2.78,1.415,6.15],0x148bc6,.033);
practiceMarker('decoy',[2.62,1.513,6.15],0xd28e35,.031);
function practiceLead(pts,view){
 const path=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
 const o=new THREE.Mesh(new THREE.TubeGeometry(path,22,.015,10,false),new THREE.MeshBasicMaterial({color:0x31aa73}));o.userData.view=view;wpGroup.add(o);wpLeads.push(o);
}
practiceLead([[-2.50,7.03,-.777],[-2.42,6.96,-.72],[-2.38,6.76,-.69],[-2.44,6.62,-.73]],'level');
practiceLead([[2.78,1.415,6.15],[2.89,1.415,6.20],[2.93,1.34,6.20],[2.93,1.20,6.19],[2.90,1.13,6.15]],'box');
function syncPractice(){
 const w=wirePractice.state();$('wirePractice').hidden=!w.active;$('wpMessage').textContent=w.message;$('wpLift').disabled=!w.connected;
 app.dataset.wirePractice=w.active?'active':'off';app.dataset.wirePicked=w.sourcePicked?'source':'none';app.dataset.virtualLead=w.connected?'connected':'open';
 wpGroup.visible=w.active;markDirty();
}
function wireMarkers(){
 const w=wirePractice.state(),lt=w.active&&selected==='level'&&!walkMode,box=w.active&&selected==='box'&&!walkMode&&door?.rotation.y<-.30;
 wpMarkers.source.visible=!!lt;wpMarkers.target.visible=!!box;wpMarkers.decoy.visible=!!box;
 const color=w.connected?0x29a265:0x148bc6;wpMarkers.source.material.color.setHex(color);wpMarkers.target.material.color.setHex(color);
 for(const o of wpLeads)o.visible=w.connected&&((o.userData.view==='level'&&lt)||(o.userData.view==='box'&&box));
 for(const [id,o] of Object.entries(wpMarkers)){
  if(!o.visible){app.dataset['wp'+id[0].toUpperCase()+id.slice(1)+'XY']='';continue;}
  const p=o.position.clone().project(camera),r=canvas.getBoundingClientRect();
  app.dataset['wp'+id[0].toUpperCase()+id.slice(1)+'XY']=Math.round(r.left+(p.x+1)*r.width/2)+','+Math.round(r.top+(1-p.y)*r.height/2);
 }
}
const traceTracker=createProbeTracker(),traceGroup=new THREE.Group(),tracePoints={},traceViews={lt:'level',jb:'box',mc:'mc',plc:'plc'},traceNames={lt:'LT-501',jb:'JB-501',mc:'MC-SIM',plc:'PLC-SIM'};
traceGroup.name='VIRTUAL_READ_ONLY_TRACE_TARGETS';traceGroup.visible=false;scene.add(traceGroup);
for(const [id,pos,r] of [['lt',[-2.50,7.03,-.777],.038],['jb',[2.80,1.58,6.21],.035],['mc',[7.25,1.57,7.20],.09],['plc',[9.05,1.57,7.20],.09]]){
 const dot=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),new THREE.MeshBasicMaterial({color:0x8062d9,depthTest:false}));dot.renderOrder=5;dot.position.set(...pos);dot.name='sim-trace-target-'+id;dot.userData.point=id;traceGroup.add(dot);tracePoints[id]=dot;
 const rim=new THREE.Mesh(new THREE.TorusGeometry(r*1.16,r*.16,8,32),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false}));rim.renderOrder=6;rim.position.z=r*.8;dot.add(rim);
}
function traceMarkers(){
 if(!traceActive){traceGroup.visible=false;return;}
 const state=traceTracker.snapshot(levelTrainer.snapshot());traceGroup.visible=true;
 for(const [id,o] of Object.entries(tracePoints)){o.visible=traceActive&&!walkMode&&selected===traceViews[id];o.material.color.setHex(state.attached&&state.station===id?(state.result?.complete?0x287a69:0xd39737):0x8062d9);}
 const p=tracePoints[state.station];if(p?.visible){const q=p.position.clone().project(camera),r=canvas.getBoundingClientRect();app.dataset.traceXY=Math.round(r.left+(q.x+1)*r.width/2)+','+Math.round(r.top+(1-q.y)*r.height/2);}else app.dataset.traceXY='';
}
function refreshTrace(s=levelTrainer.snapshot()){
 const state=traceTracker.snapshot(s);const result=state.result;$('probeStation').textContent=traceNames[state.station];$('probeValue').textContent=!result?'—':result.loopMa===null?'NO DATA':result.loopMa.toFixed(2)+' mA';$('probeRoute').textContent=result?result.route:'Tap the purple training target';
 $('probeSource').hidden=!result;$('probeSource').textContent=result?'Source command (SIM): '+result.sourceMa.toFixed(2)+' mA':'';$('probePanel').dataset.loop=result?(result.complete?'good':'open'):'unmeasured';$('probePanel').dataset.route=result?String(result.reachable):'unmeasured';app.dataset.tracePoint=state.station;app.dataset.traceReachable=result?String(result.reachable):'unmeasured';app.dataset.traceCurrent=result?String(result.loopMa??'NO_DATA'):'unmeasured';app.dataset.tracePicks=String(state.pickCount);
 for(const b of $('probePanel').querySelectorAll('[data-point]'))b.setAttribute('aria-pressed',String(b.dataset.point===state.station));
 const history=$('probeHistory');history.replaceChildren();for(const o of state.observations){const badge=document.createElement('span');badge.dataset.reached=String(o.reachable);badge.textContent=traceNames[o.point]+' '+(o.reachable?'REACHED':'INTERRUPTED');history.append(badge);}
 markDirty();
}
function startTrace(point='lt'){endPractice();traceTracker.reset();traceActive=true;app.dataset.traceMode='active';$('probePanel').hidden=false;goTrace(point);}
function goTrace(point){traceTracker.select(point);select(traceViews[point]);$('detail').hidden=true;$('hint').hidden=true;refreshTrace();traceMarkers();}
function endTrace(restore=false){if(!traceActive)return;traceActive=false;app.dataset.traceMode='off';$('probePanel').hidden=true;traceGroup.visible=false;app.dataset.traceXY='';if(restore&&selected!=='overview'){$('detail').hidden=false;renderInfo();}markDirty();}
$('probeExit').onclick=()=>endTrace(true);for(const b of $('probePanel').querySelectorAll('[data-point]'))b.onclick=()=>goTrace(b.dataset.point);
function pickTrace(point){const s=levelTrainer.snapshot();if(traceTracker.observe(s,point)){mission?.trace(point,s);refreshTrace();traceMarkers();}}
let practiceOpenedCover=false;
function startPractice(){endTrace();if(wirePractice.state().active)endPractice();wirePractice.start();select('level');syncPractice();}
function endPractice(){wirePractice.exit();if(practiceOpenedCover){practiceOpenedCover=false;if(doorOpen){doorFrom=door?.rotation.y||0;doorStart=performance.now();doorOpen=false;app.dataset.door='false';}}syncPractice();}
function openLoop(){endTrace();endPractice();if(tripGame?.state().active){tripGame.open();return;}levelTrainer.open();}
function openScada(){endTrace();endPractice();if(tripGame?.state().active){tripGame.open();return;}mission?.observe(levelTrainer.snapshot());scada.open(levelTrainer.snapshot());}
$('scadaToggle').onclick=openScada;$('fallbackLoop').onclick=openLoop;$('fallbackSCADA').onclick=openScada;
function pickPractice(id){
 const r=wirePractice.pick(id);if(r.navigate==='box'){select('box');if(!doorOpen){doorFrom=door?.rotation.y||0;doorStart=performance.now();doorOpen=true;practiceOpenedCover=true;app.dataset.door='true';}}
 syncPractice();
}
$('wpExit').onclick=endPractice;$('wpLift').onclick=()=>{wirePractice.lift();select('level');syncPractice();};$('wpInspect').onclick=openLoop;
function toggleCabinetLink(id){if(tripGame?.state().active){const action=tripGame.fieldAction(id);if(action)action.action();return;}const segment=levelTrainer.snapshot().segments.find(x=>x.id===(id==='mc'?'s2':'s3'));levelTrainer.setSegment(segment.id,!segment.connected);app.dataset.cabinetLink=String(!segment.connected);markDirty();renderInfo();}
function renderInfo(){const v=S[selected];$('detailTag').textContent=v.tag||'';$('detailName').textContent=v.name||'';$('readout').innerHTML='<div class="metric"><span>'+ (selected==='level'?'SIM reading':'View') +'</span><strong>'+v.read+'</strong></div><p>'+v.desc+'</p>';$('detailActions').replaceChildren();const row=document.createElement('div');row.className='buttons';$('detailActions').append(row);if(tripGame?.state().active){const a=tripGame.fieldAction(selected);if(a)row.append(button(a.label,a.action));row.append(button('Mission DCS',()=>tripGame.open()));updateDetailExpansion();return;}if(['mc','plc'].includes(selected)){const k=selected;row.append(button('Trace probe',()=>startTrace(k)));row.append(button('Open / close training cover',()=>{app.dataset.trainingCover=String(signalCabinets.toggle(k));markDirty();}));row.append(button('Toggle virtual link',()=>toggleCabinetLink(k)));row.append(button('Loop trainer',openLoop));row.append(button(k==='mc'?'PLC cabinet':'Marshalling cabinet',()=>select(k==='mc'?'plc':'mc')));}if(selected==='furnace'){row.append(button('Inspect burner casing',()=>select('burnerFace')));row.append(button('Inspect access panel',()=>select('panelFace')));}if(['burnerFace','panelFace'].includes(selected))row.append(button('Furnace view',()=>select('furnace')));if(selected==='level'){row.append(button(levelCloseup?'Installed view':'Close-up',()=>select('level',!levelCloseup)));row.append(button('Loop trainer',openLoop));row.append(button('Wire practice',startPractice));row.append(button('Trace probe',()=>startTrace('lt')));}if(selected==='box')row.append(button('Open / close cover',()=>{doorFrom=door?.rotation.y||0;doorStart=performance.now();doorOpen=!doorOpen;app.dataset.door=String(doorOpen);}));if(selected==='box'){row.append(button('LT loop trainer',openLoop));row.append(button('Wire practice',startPractice));row.append(button('Trace probe',()=>startTrace('jb')));}if(selected==='mainGas'){row.append(button('Inspect SDV-501',()=>select('sdvA')));row.append(button('Inspect SDV-502',()=>select('sdvB')));}if(['sdvA','sdvB'].includes(selected))row.append(button('Pair view',()=>select('mainGas')));if(selected==='air')row.append(button('Inspect inlet',()=>select('fanFace')));if(selected==='fanFace')row.append(button('Assembly view',()=>select('air')));if(['air','fanFace','turbine','motor'].includes(selected))row.append(button(motion?'Pause visual motion':'Show visual motion',()=>{motion=!motion;app.dataset.motion=String(motion);markDirty();renderInfo();}));updateDetailExpansion();}
function finishCameraTween(){cameraTween=null;app.dataset.cameraTransition='idle';}
function advanceCameraTween(now){if(!cameraTween)return;const a=cameraTween,t=THREE.MathUtils.clamp((now-a.start)/a.duration,0,1),e=t*t*(3-2*t);target.copy(a.fromTarget).lerp(a.toTarget,e);orb.radius=THREE.MathUtils.lerp(a.fromRadius,a.toRadius,e);orb.phi=THREE.MathUtils.lerp(a.fromPhi,a.toPhi,e);orb.theta=a.fromTheta+a.deltaTheta*e;camera.fov=THREE.MathUtils.lerp(a.fromFov,a.toFov,e);camera.updateProjectionMatrix();setCam();if(t>=1)finishCameraTween();}
function select(k,closeup=false){if(!S[k])return;if(traceActive&&k!==traceViews[traceTracker.snapshot(levelTrainer.snapshot()).station])endTrace();mission?.visit(k);levelCloseup=k==='level'&&closeup;app.dataset.levelView=levelCloseup?'closeup':'installed';const wasWalk=walkMode;walkMode=false;walkKeys.clear();$('walkControls').hidden=true;$('walkToggle').textContent='Walk';app.dataset.cameraMode='orbit';selected=k;signalCabinets.show(k);signalCabinets.sync(levelTrainer.snapshot());app.dataset.signalCabinet=['mc','plc'].includes(k)?k:'none';const v=S[k],portrait=app.clientWidth/app.clientHeight<.85,toTarget=new THREE.Vector3(...(levelCloseup?[-2.8,7.00,-.95]:v.t)),position=levelCloseup?(portrait?[-2.35,7.42,-.1]:[-2.30,7.42,-.1]):(portrait?v.m:v.p),toOrb=new THREE.Spherical().setFromVector3(new THREE.Vector3(...position).sub(toTarget)),toFov=k==='fanFace'?(portrait?108:72):portrait?(k==='overview'?70:k==='air'?65:k==='level'&&!levelCloseup?67:['mc','plc'].includes(k)?62:56):['mc','plc'].includes(k)?54:49;
if(!frame||wasWalk||reducedMotion){finishCameraTween();target.copy(toTarget);orb.copy(toOrb);camera.fov=toFov;camera.updateProjectionMatrix();setCam();}else{const deltaTheta=Math.atan2(Math.sin(toOrb.theta-orb.theta),Math.cos(toOrb.theta-orb.theta));cameraTween={start:performance.now(),duration:software?420:520,fromTarget:target.clone(),toTarget,fromRadius:orb.radius,toRadius:toOrb.radius,fromPhi:orb.phi,toPhi:toOrb.phi,fromTheta:orb.theta,deltaTheta,fromFov:camera.fov,toFov};app.dataset.cameraTransition='active';markDirty();}
app.dataset.view=k;for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed',String(b.dataset.view===k));$('detail').hidden=k==='overview';$('hint').hidden=k!=='overview';detailExpanded=false;setHighlight(k);if(k!=='overview')renderInfo();updateTags();markDirty();}
for(const b of document.querySelectorAll('nav button'))b.onclick=()=>select(b.dataset.view);$('more').onchange=e=>{select(e.target.value);e.target.value='';};$('close').onclick=()=>{$('detail').hidden=true;clearHighlight();updateTags();};$('infoToggle').onclick=()=>{detailExpanded=!detailExpanded;updateDetailExpansion();};

const collision=[
 [-7.85,-.30,-5.55,1.65],[-14.25,-7.80,1.13,3.96],[-7.80,-6.65,-1.50,4.30],
 [-10.35,-7.45,-4.12,-1.37],[-.55,2.60,-5.0,-1.90],[2.95,6.30,-6.60,-4.25],
 [.55,3.75,-9.70,-6.50],[4.08,8.76,1.90,4.68],
 [-2.85,2.1,4.49,6.31],[2.36,3.04,5.46,6.15],[-5.9,-.74,1.62,2.49],[-2.5,-1.2,2.3,2.96],[-6.4,-5.9,3.22,3.73]
];
function blocked(x,z){if(x < -14.45||x>14.45||z < -10.65||z>10.65)return true;
 const r=.28;return collision.some(([l,h,a,b])=>x>=l-r&&x<=h+r&&z>=a-r&&z<=b+r);}
function enterWalk(){if(boilerFallback)return;endTrace();signalCabinets.show('none');app.dataset.signalCabinet='none';finishCameraTween();clearHighlight();walkMode=true;selected='overview';for(const b of document.querySelectorAll('nav button'))b.setAttribute('aria-pressed','false');walkKeys.clear();walkPosition.set(0,1.68,9.0);
 const dir=new THREE.Vector3(-4,2.6,-2.2).sub(walkPosition);walkYaw=Math.atan2(-dir.x,-dir.z);walkPitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));camera.fov=app.clientWidth/app.clientHeight<.85?69:66;camera.updateProjectionMatrix();
 $('detail').hidden=true;$('hint').hidden=true;$('walkControls').hidden=false;$('walkToggle').textContent='Orbit';app.dataset.cameraMode='walk';setCam();}
function walkStep(dt){if(!walkMode||!walkKeys.size)return;let f=(walkKeys.has('w')?1:0)-(walkKeys.has('s')?1:0),r=(walkKeys.has('d')?1:0)-(walkKeys.has('a')?1:0);const l=Math.hypot(f,r);if(l===0)return;f/=l;r/=l;const d=dt*2.1,dx=(-Math.sin(walkYaw)*f+Math.cos(walkYaw)*r)*d,dz=(-Math.cos(walkYaw)*f-Math.sin(walkYaw)*r)*d;
 const x=walkPosition.x,z=walkPosition.z;if(!blocked(x+dx,z))walkPosition.x+=dx;if(!blocked(walkPosition.x,z+dz))walkPosition.z+=dz;setCam();}
$('walkToggle').onclick=()=>walkMode?select('overview'):enterWalk();
for(const b of document.querySelectorAll('[data-walk]')){b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);walkKeys.add(b.dataset.walk);});for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>walkKeys.delete(b.dataset.walk));}
window.addEventListener('keydown',e=>{if(walkMode&&['w','a','s','d','ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(e.key)){e.preventDefault();walkKeys.add(({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'})[e.key]||e.key);}});
window.addEventListener('keyup',e=>walkKeys.delete(({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'})[e.key]||e.key));
window.addEventListener('blur',()=>walkKeys.clear());

function size(){if(!renderer)return;renderer.setSize(app.clientWidth,app.clientHeight,false);camera.aspect=app.clientWidth/app.clientHeight;camera.updateProjectionMatrix();setCam();}
const touches=new Map();let start,drag=false,dist=0;
canvas.addEventListener('pointerdown',e=>{if(!ready)return;finishCameraTween();canvas.setPointerCapture(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===1){start={x:e.clientX,y:e.clientY};drag=false;}else if(touches.size===2){const [a,b]=[...touches.values()];dist=Math.hypot(a.x-b.x,a.y-b.y);drag=true;}});
canvas.addEventListener('pointermove',e=>{if(!touches.has(e.pointerId))return;const old=touches.get(e.pointerId);touches.set(e.pointerId,{x:e.clientX,y:e.clientY});if(touches.size===2&&!walkMode){const [a,b]=[...touches.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);orb.radius=THREE.MathUtils.clamp(orb.radius*dist/Math.max(d,1),1,65);dist=d;setCam();return;}if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)drag=true;if(drag){if(walkMode){walkYaw-=(e.clientX-old.x)*.006;walkPitch=THREE.MathUtils.clamp(walkPitch-(e.clientY-old.y)*.005,-1.10,1.10);}else{orb.theta-=(e.clientX-old.x)*.006;orb.phi=THREE.MathUtils.clamp(orb.phi+(e.clientY-old.y)*.006,.17,1.54);}setCam();}});
function release(e){if(!touches.has(e.pointerId))return;touches.delete(e.pointerId);if(!drag&&e.type==='pointerup'&&root){const r=canvas.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);if(traceActive){const chosen=ray.intersectObjects(Object.values(tracePoints).filter(o=>o.visible),false)[0];if(chosen)pickTrace(chosen.object.userData.point);if(!touches.size)dist=0;return;}if(['mc','plc'].includes(selected)){const hit=ray.intersectObjects(signalCabinets.markers(selected),false)[0];if(hit){toggleCabinetLink(selected);if(!touches.size)dist=0;return;}}if(wirePractice.state().active){const chosen=ray.intersectObjects(Object.values(wpMarkers).filter(o=>o.visible),false)[0];if(chosen){pickPractice(chosen.object.userData.practiceId);if(!touches.size)dist=0;return;}}const h=ray.intersectObject(root,true).filter(hit=>{let q=hit.object;const overview=!walkMode&&selected==='overview'&&!!overviewMerged;while(q){if(overview&&q.name.endsWith('__LOD'))return true;if(!overview&&!q.visible)return false;if(q===root)break;q=q.parent;}return !overview;});if(h.length){let o=h[0].object;while(o&&o!==root){const k=Object.keys(S).find(k=>S[k].group===o.name.replace(/__LOD$/,'')||k==='box'&&o.name.replace(/__LOD$/,'')==='DOOR'||k==='level'&&['LT_MOUNT','LT_TUBING'].includes(o.name.replace(/__LOD$/,''))||k==='furnace'&&o.name.replace(/__LOD$/,'')==='BURNER');if(k){select(k);break;}o=o.parent;}}}if(!touches.size)dist=0;}canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);canvas.addEventListener('wheel',e=>{if(!ready||walkMode)return;e.preventDefault();finishCameraTween();orb.radius=THREE.MathUtils.clamp(orb.radius*Math.exp(e.deltaY*.001),1,65);setCam();},{passive:false});
const physicalLabels=new THREE.Group();scene.add(physicalLabels);let detailDecor=null,visualCabinetInterior=null;
function label(text,p,w,h){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#e4e9df';x.fillRect(0,0,512,128);x.fillStyle='#253e45';x.font='bold 43px Arial';x.textAlign='center';x.fillText(text,256,82);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}));m.position.set(...p);physicalLabels.add(m);}

function instrumentDetails(){
 const group=new THREE.Group();group.name='ORIGINAL_INSTRUMENT_VISUAL_DETAILS';detailDecor=group;scene.add(group);
 const stainless=new THREE.MeshStandardMaterial({color:0xa4b2b8,metalness:.73,roughness:.37}),shade=new THREE.MeshStandardMaterial({color:0x182628,roughness:.7}),ivory=new THREE.MeshStandardMaterial({color:0xb9c2b6,roughness:.62}),zinc=new THREE.MeshStandardMaterial({color:0x8e9a9c,metalness:.48,roughness:.53}),blueTerm=new THREE.MeshStandardMaterial({color:0x385b86,roughness:.58}),orangeTerm=new THREE.MeshStandardMaterial({color:0xb8803d,roughness:.6});
 function mesh(g,m,p){const o=new THREE.Mesh(g,m);o.position.set(...p);o.receiveShadow=true;group.add(o);return o;}
 function box(p,v,m){return mesh(new THREE.BoxGeometry(...v),m,p);}
 function knob(p,r,depth,mat,segments=12){const o=mesh(new THREE.CylinderGeometry(r,r,depth,segments),mat,p);o.rotation.x=Math.PI/2;return o;}
 function tube(points,radius,mat,steps=48,sides=12){return mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal'),steps,radius,sides,false),mat,[0,0,0]);}
 // Fixed, internally consistent fictional observation on the actual 3D instrument face.
 const c=document.createElement('canvas');c.width=512;c.height=216;const g=c.getContext('2d');const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
 updateLtFace=value=>{g.fillStyle='#b2bf99';g.fillRect(0,0,512,216);g.fillStyle='#2b3e30';g.font='bold 33px monospace';g.fillText('LT-501  SIM',24,50);g.font='bold 94px monospace';g.fillText(value.toFixed(1)+' %',22,156);tex.needsUpdate=true;markDirty();};
 updateLtFace(levelTrainer.snapshot().level);
 mesh(new THREE.PlaneGeometry(.203,.086),new THREE.MeshBasicMaterial({map:tex}),[-2.8,7.03,-.784]);
 // Original instrument faceplates: rendered on the actual actuator housing, not floating dashboard cards.
 function plate(text,p,w,h,bg='#263536',fg='#c3d3cd',fontSize=38){
  const cv=document.createElement('canvas');cv.width=384;cv.height=128;const cc=cv.getContext('2d');cc.fillStyle=bg;cc.fillRect(0,0,384,128);cc.strokeStyle='#798a8b';cc.lineWidth=5;cc.strokeRect(3,3,378,122);cc.fillStyle=fg;cc.font='bold '+fontSize+'px monospace';cc.textAlign='center';cc.textBaseline='middle';cc.fillText(text,192,64);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t}),p);
 }
 plate('LT-501',[-2.8,6.79,-.854],.105,.035,'#b5bdbe','#172f39');
 // Separate installed graphical faceplates: type and tag only, never measured PVs.
 const observationFaces=[];
 for(const [tag,style,x,y,z,w,h] of [
  ['PT-501','PRESSURE',-2.0,7.92,-1.365,.139,.071],
  ['PT-502','PRESSURE',-1.35,1.28,2.155,.139,.071],
  ['FT-501','DP FLOW',-7.65,4.43,3.245,.170,.084],
  ['FT-502','DP FLOW',.25,1.33,5.505,.170,.084],
  ['AT-501','O2 ANALYZER',3.03,3.108,-7.287,.231,.116]
 ]){
  const cv=document.createElement('canvas');cv.width=512;cv.height=256;const cc=cv.getContext('2d');
  cc.fillStyle='#b6c4a9';cc.fillRect(0,0,512,256);
  cc.fillStyle='#22372f';cc.font='bold 52px monospace';cc.fillText(tag+' SIM',26,71);
  cc.font='bold 58px monospace';cc.fillText(style,26,150);
  cc.font='29px monospace';cc.fillText('NO LIVE PV',26,223);
  const tex=new THREE.CanvasTexture(cv);tex.colorSpace=THREE.SRGBColorSpace;
  const face=mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tex}),[x,y,z]);face.name='observation-face-'+tag;observationFaces.push(face);
 }
 app.dataset.observationFaces=String(observationFaces.length);

 const gaugePairs=[];
 for(const [x,y,z,r,tag] of [[1.04,.9,5.4,.16,'LV-501'],[-4.97,.85,2.05,.13,'FCV-501']]){
  const faces=[];
  plate(tag,[x+.18,y+r*2.27,z+.207],.087,.030);
  for(const yy of [y+r*1.91,y+r*2.52]){
   const cv=document.createElement('canvas');cv.width=cv.height=128;const ctx=cv.getContext('2d');ctx.fillStyle='#e5e8df';ctx.beginPath();ctx.arc(64,64,62,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#283538';ctx.lineWidth=3;for(let i=0;i<9;i++){const a=Math.PI*(.75+i*.1875);ctx.beginPath();ctx.moveTo(64+46*Math.cos(a),64+46*Math.sin(a));ctx.lineTo(64+55*Math.cos(a),64+55*Math.sin(a));ctx.stroke();}ctx.beginPath();ctx.moveTo(64,64);ctx.lineTo(42,31);ctx.stroke();const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;const face=mesh(new THREE.CircleGeometry(.030,32),new THREE.MeshBasicMaterial({map:t}),[x+.309,yy,z+.193]);face.name=tag+'-visual-gauge-'+faces.length;faces.push(face);
  }
  gaugePairs.push(faces);
 }
 app.dataset.visualGaugeFaces=String(gaugePairs.reduce((n,p)=>n+p.length,0));app.dataset.visualGaugeClearance=String(gaugePairs.every(p=>p.length===2&&p[0].position.distanceTo(p[1].position)>.075));
 // Original illustrative cabinet interior. Decorative leads end at cable channels, never form an electrical circuit.
 const jbDetails=new THREE.Group();jbDetails.name='FIELD_CABINET_VISUAL_DETAIL';group.add(jbDetails);visualCabinetInterior=jbDetails;jbDetails.position.z=-.050;jbDetails.visible=false;
 const baseStart=group.children.length;
 const plastic=new THREE.MeshStandardMaterial({color:0x7c8585,roughness:.68}),rail=new THREE.MeshStandardMaterial({color:0xa7afaf,metalness:.64,roughness:.43}),wireBlue=new THREE.MeshStandardMaterial({color:0x315e9d,roughness:.62}),wireGrey=new THREE.MeshStandardMaterial({color:0x5a6268,roughness:.66}),wireCream=new THREE.MeshStandardMaterial({color:0xd6d4ba,roughness:.66});
 box([2.7,1.44,6.044],[.38,.60,.008],shade);
 for(const x of [2.54,2.86])box([x,1.44,6.056],[.027,.60,.029],rail);
 for(const x of [2.475,2.925]){
  box([x,1.44,6.024],[.075,.63,.045],plastic);
  for(let i=0;i<12;i++)box([x,1.17+i*.049,6.052],[.075,.018,.035],plastic);
 }
 for(let i=0;i<12;i++){
  const y=1.17+i*.049,mt=i===0?orangeTerm:i===11?blueTerm:ivory;
  const body=box([2.7,y,6.066],[.295,.039,.049],mt);body.name='visual-terminal-body-'+i;
  for(const side of [-1,1]){
   const x=2.7+side*.08;box([x,y,6.094],[.066,.028,.013],plastic);
   knob([x,y,6.104],.012,.008,shade);knob([x,y,6.112],.009,.007,stainless);
   box([x,y,6.117],[.013,.0025,.001],shade);
   const lead=tube([[2.7+side*.15,y,6.071],[2.7+side*.18,y,6.087],[2.7+side*.212,y+.012,6.065]],.0065,i<4?wireBlue:i>7?wireCream:wireGrey,10,8);lead.name='decorative-lead-'+i+'-'+side;
  }
 }
 for(const y of [1.151,1.725])box([2.7,y,6.073],[.325,.024,.055],zinc);
 const labels=document.createElement('canvas');labels.width=256;labels.height=1536;const lc=labels.getContext('2d');lc.fillStyle='#e6e5d9';lc.fillRect(0,0,256,1536);lc.font='bold 63px monospace';lc.textAlign='center';lc.fillStyle='#21343b';for(let i=0;i<12;i++){lc.fillText('TB-'+String(12-i).padStart(2,'0'),128,85+i*128);lc.fillRect(0,i*128,256,3);}const l=new THREE.CanvasTexture(labels);l.colorSpace=THREE.SRGBColorSpace;mesh(new THREE.PlaneGeometry(.092,.588),new THREE.MeshBasicMaterial({map:l}),[2.7,1.4395,6.119]);
 for(const o of group.children.slice(baseStart))jbDetails.add(o);
 app.dataset.visualTerminals=String(jbDetails.children.filter(o=>o.name.startsWith('visual-terminal-body-')).length);
 app.dataset.decorativeLeads=String(jbDetails.children.filter(o=>o.name.startsWith('decorative-lead-')).length);
 // Cosmetic details on the local station: separate collars, fasteners and neutral identification plates.
 const station=new THREE.Group();station.name='LOCAL_STATION_VISUAL_DETAIL';group.add(station);const stationStart=group.children.length;
 box([-6.15,1.41,3.618],[.276,.52,.016],shade);
 for(const [yy,mt,txt] of [[1.56,new THREE.MeshStandardMaterial({color:0x25764e,roughness:.38}),'START'],[1.39,new THREE.MeshStandardMaterial({color:0xa52e30,roughness:.38}),'STOP'],[1.24,new THREE.MeshStandardMaterial({color:0xcda53b,roughness:.34}),'STATUS']]){
  const collar=knob([-6.15,yy,3.656],.063,.023,stainless,32);collar.name='visual-station-collar-'+txt;
  knob([-6.15,yy,3.674],.050,.018,mt,32);
  plate(txt,[-6.15,txt==='STATUS'?yy-.082:yy+.081,3.630],.135,.024,'#e0e3db','#1f2c30',60);
 }
 for(const x of [-6.267,-6.033])for(const y of [1.64,1.218])knob([x,y,3.630],.009,.010,stainless);
 tube([[-6.15,1.138,3.48],[-6.04,1.04,3.50],[-5.97,1.13,3.48]],.014,wireGrey);
 for(const o of group.children.slice(stationStart))station.add(o);
 app.dataset.visualStationCollars=String(station.children.filter(o=>o.name.startsWith('visual-station-collar-')).length);
 // Attach faceplate and latch details to the actual swinging door group so they move with the enclosure.
 if(door){
  const from=group.children.length;
  plate('JB-501',[2.70,1.716,6.089],.245,.071,'#e0e3db','#253438',66);
  plate('JUNCTION BOX',[2.70,1.635,6.089],.32,.043,'#d3d9d8','#23353b',44);
  knob([2.98,1.44,6.117],.023,.012,stainless,24);
  box([2.98,1.44,6.126],[.025,.006,.002],shade);
  scene.updateMatrixWorld(true);for(const o of group.children.slice(from))door.attach(o);
 }

 // Material batching preserves authored detail without a separate draw call per screw or lead.
 for(const detail of [jbDetails,station]){
  const materialParts=new Map();
  for(const o of detail.children){if(!o.isMesh)continue;o.updateMatrix();const arr=materialParts.get(o.material)||[];arr.push(o.geometry.clone().applyMatrix4(o.matrix));materialParts.set(o.material,arr);}
  const originals=detail.children.slice();
  for(const [m,parts] of materialParts){const geom=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());if(!geom)continue;const mesh=new THREE.Mesh(geom,m);mesh.receiveShadow=true;detail.add(mesh);for(const o of originals.filter(x=>x.material===m)){detail.remove(o);o.geometry.dispose();}}
 }
 app.dataset.instrumentDetail='ready';
}

function rotor(p,rad,n,axis){const g=new THREE.Group();g.position.set(...p);const mat=new THREE.MeshStandardMaterial({color:0x88979a,metalness:.67,roughness:.38});for(let i=0;i<n;i++){const a=i*Math.PI*2/n;const blade=new THREE.Mesh(new THREE.BoxGeometry(rad*.8,rad*.06,rad*.13),mat);blade.position.set(rad*.45*Math.cos(a),rad*.45*Math.sin(a),0);blade.rotation.z=a;g.add(blade);}if(axis==='x')g.rotation.y=Math.PI/2;scene.add(g);return g;}
function fanVisualRotor(p){
 const g=new THREE.Group();g.name='FAN_ILLUSTRATIVE_ROTOR';g.position.set(...p);g.rotation.y=Math.PI/2;const spinner=new THREE.Group();spinner.name='FAN_VISUAL_SPINNER';g.add(spinner);const material=new THREE.MeshStandardMaterial({color:0xa3b8bf,metalness:.57,roughness:.46,side:THREE.DoubleSide});
 const profile=new THREE.Shape();profile.moveTo(.10,-.045);profile.quadraticCurveTo(.26,-.085,.49,-.045);profile.lineTo(.43,.055);profile.quadraticCurveTo(.25,.105,.10,.045);profile.closePath();
 const bladeGeo=new THREE.ExtrudeGeometry(profile,{depth:.035,bevelEnabled:false,curveSegments:6});
 for(let i=0;i<8;i++){const blade=new THREE.Mesh(bladeGeo,material);blade.name='visual-blade-'+i;blade.rotation.z=i*Math.PI/4;spinner.add(blade);}
 const hub=new THREE.Mesh(new THREE.CylinderGeometry(.095,.095,.075,24),material);hub.rotation.x=Math.PI/2;spinner.add(hub);scene.add(g);app.dataset.fanVisualBlades=String(spinner.children.filter(x=>x.name.startsWith('visual-blade-')).length);return spinner;
}
function measureFrame(now,active){if(!active)return;if(!perfStart){perfStart=now;perfFrames=0;return;}perfFrames++;const span=now-perfStart;if(span<1500)return;const fps=perfFrames*1000/span;app.dataset.measuredFps=fps.toFixed(1);app.dataset.frameMs=(1000/fps).toFixed(1);perfStart=now;perfFrames=0;if(!software){perfSlowWindows=fps<25?perfSlowWindows+1:0;if(perfSlowWindows>=2&&qualityDpr>.78){qualityDpr=Math.max(.75,qualityDpr-.12);renderer.setPixelRatio(qualityDpr);app.dataset.resolutionScale=qualityDpr.toFixed(2);perfSlowWindows=0;markDirty();}}}
// Two authored detail levels from the same original scene. Distant groups use the
// reduced mesh; a selected instrument and its nearby installation retain the detailed mesh.
let lodPairs=[],overviewMerged=null,selectiveMerged=null,selectiveSignature='';
const DISPLAY_LAYER=0,PICK_ONLY_LAYER=1;
// Original low-detail source meshes remain independently ray-pickable while the equivalent
// rendered surfaces are batched by material. Nothing about equipment selection is simulated.
ray.layers.enable(PICK_ONLY_LAYER);
function dropSelectiveBatch(){
 if(selectiveMerged){scene.remove(selectiveMerged);selectiveMerged.traverse(o=>{if(o.isMesh)o.geometry.dispose();});selectiveMerged=null;}
 selectiveSignature='';
}
function makeSelectiveBatch(entries){
 const key=entries.map(e=>e.name).join(',');
 if(key===selectiveSignature&&selectiveMerged)return true;
 dropSelectiveBatch();const batches=new Map();
 for(const e of entries)for(const o of e.lowMeshes){
  const center=e.bounds.getCenter(new THREE.Vector3());const sector=Math.floor(center.x/10)+':'+Math.floor(center.y/5)+':'+Math.floor(center.z/10);
  const id=sector+'|'+o.material.uuid+'|'+o.castShadow+'|'+Object.keys(o.geometry.attributes).sort().join(',')+'|'+!!o.geometry.index;
  let v=batches.get(id);if(!v){v={material:o.material,cast:o.castShadow,parts:[]};batches.set(id,v);}
  v.parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));
 }
 const group=new THREE.Group();group.name='ORIGINAL_SELECTIVE_BACKGROUND_BATCHES';
 let ok=true;
 for(const v of batches.values()){
  const g=mergeGeometries(v.parts,false);if(!g){ok=false;break;}
  const m=new THREE.Mesh(g,v.material);m.castShadow=v.cast;m.receiveShadow=true;group.add(m);
 }
 for(const v of batches.values())v.parts.forEach(q=>q.dispose());
 if(!ok){group.traverse(o=>{if(o.isMesh)o.geometry.dispose();});return false;}
 selectiveMerged=group;selectiveSignature=key;scene.add(group);return true;
}
function setupLOD(low,materials){
 const original=root.children.slice(), lookup=new Map(original.map(o=>[o.name,o]));
 const groups=low.children.slice();
 if(groups.length!==original.length||groups.some(o=>!lookup.has(o.name)))throw new Error('Overview detail group mismatch');
 low.traverse(o=>{if(!o.isMesh)return;const shared=materials.get(o.material.name);if(shared)o.material=shared;o.castShadow=!/GROUND|ROAD/.test(o.name);o.receiveShadow=true;});
 for(const b of groups){const name=b.name,a=lookup.get(name),bounds=new THREE.Box3().setFromObject(a);b.name=name+'__LOD';const lowMeshes=[];b.traverse(o=>{if(o.isMesh)lowMeshes.push(o);});lodPairs.push({name,a,b,bounds,high:true,lowMeshes});}
 root.add(low);root.updateMatrixWorld(true);
 const batches=new Map();
 for(const e of lodPairs){if(e.name==='DOOR')continue;e.b.traverse(o=>{if(!o.isMesh)return;const key=o.material.uuid+'|'+o.castShadow+'|'+Object.keys(o.geometry.attributes).sort().join(',')+'|'+!!o.geometry.index;let b=batches.get(key);if(!b){b={material:o.material,cast:o.castShadow,parts:[]};batches.set(key,b);}b.parts.push(o.geometry.clone().applyMatrix4(o.matrixWorld));});}
 const merged=new THREE.Group();merged.name='ORIGINAL_OVERVIEW_BATCHES';
 for(const b of batches.values()){const g=mergeGeometries(b.parts,false);if(!g){merged.clear();for(const v of batches.values())v.parts.forEach(q=>q.dispose());throw new Error('Overview material batch failed');}const m=new THREE.Mesh(g,b.material);m.castShadow=b.cast;m.receiveShadow=true;merged.add(m);}
 for(const v of batches.values())v.parts.forEach(q=>q.dispose());
 overviewMerged=merged;scene.add(merged);app.dataset.overviewBatches=String(merged.children.length);app.dataset.lodModel='adaptive';app.dataset.lodPairs=String(lodPairs.length);
}
const inspectionContext={
 fanFace:['FD_FAN','FAN_MOTOR','FAN_TURBINE','AIR_DUCT'],
 level:['LT','LT_MOUNT','LT_TUBING','STEAM_DRUM','ACCESS','LG_DRUM'],
 gauge:['LG_DRUM','STEAM_DRUM','ACCESS','LT_MOUNT','LT_TUBING','LT'],
 waterControl:['FEEDWATER_CONTROL','FEED_LINE','FEED_PUMP','FT_WATER','JB'],
 burnerFace:['BURNER','FURNACE','BE_FLAME'],
 panelFace:['FURNACE','BURNER','ACCESS'],
 steamPT:['PT_STEAM','STEAM_DRUM','ACCESS'],airFT:['FT_AIR','AIR_DUCT'],waterFT:['FT_WATER','FEED_LINE','FEEDWATER_CONTROL'],gasPT:['PT_GAS','FUEL_VISUAL'],oxygen:['AT_STACK','STACK'],
 gasControl:['GAS_CONTROL','FUEL_VISUAL','MAIN_GAS_VALVES','PILOT_GAS','FURNACE','BURNER','BE_FLAME'],
 mainGas:['MAIN_GAS_VALVES','GAS_CONTROL','FUEL_VISUAL','PILOT_GAS'],
 sdvA:['MAIN_GAS_VALVES','GAS_CONTROL','FUEL_VISUAL','PILOT_GAS'],sdvB:['MAIN_GAS_VALVES','GAS_CONTROL','FUEL_VISUAL','PILOT_GAS'],
 pilot:['PILOT_GAS','FUEL_VISUAL','MAIN_GAS_VALVES'],
 box:['JB','DOOR','FEED_LINE','FEEDWATER_CONTROL','FT_WATER'],
 local:['LCS','FURNACE','BURNER','FD_FAN','FAN_TURBINE'],
 flame:['BE_FLAME','FURNACE','BURNER','CABLE_RACEWAY'],
};
function updateLOD(){
 if(!lodPairs.length)return;
 const explicitlySelected=S[selected]?.lodGroup||S[selected]?.group,overview=!walkMode&&selected==='overview';let hi=0,lo=0,changed=false;const names=[],lowEntries=[];const priority=!walkMode&&!cameraTween&&orb.radius<4.4?inspectionContext[selected]:null;
 if(overviewMerged){if(overviewMerged.visible!==overview)changed=true;overviewMerged.visible=overview;}
 physicalLabels.visible=!overview;if(detailDecor)detailDecor.visible=!overview;
 for(const e of lodPairs){
  // Keep the selected equipment and close physical context at original detail. During
  // camera motion and walking, bounds-based selection remains responsive.
  const near=e.bounds.distanceToPoint(camera.position)<(walkMode?4.0:3.2);
  const scenery=e.name==='BOILER_CONTEXT';const high=!scenery&&(e.name==='DOOR'||(!walkMode&&selected==='air'&&['FD_FAN','FAN_MOTOR','FAN_TURBINE','AIR_DUCT'].includes(e.name))||(!walkMode&&selected!=='overview'&&e.name===explicitlySelected)||((walkMode||selected!=='overview')&&near&&(!priority||priority.includes(e.name))));
  const useLow=!high&&!overview;if(high!==e.high||e.a.visible!==high||e.b.visible!==useLow){e.high=high;e.a.visible=high;e.b.visible=useLow;changed=true;}
  if(high){hi++;names.push(e.name);}else{lo++;if(useLow)lowEntries.push(e);}
 }
 // Rebuild only at settled orbit views, never allocate/merge every animation frame.
 // Walking and transition frames use the independent source surfaces.
 let batched=false;
 if(!overview&&!walkMode&&!cameraTween&&lowEntries.length&&overviewMerged)batched=makeSelectiveBatch(lowEntries);
 if(selectiveMerged){if(selectiveMerged.visible!==batched)changed=true;selectiveMerged.visible=batched;}
 const lowSet=new Set(lowEntries);
 for(const e of lodPairs)for(const o of e.lowMeshes){
  const layer=batched&&lowSet.has(e)?PICK_ONLY_LAYER:DISPLAY_LAYER;
  if(o.layers.mask!==(1<<layer)){o.layers.set(layer);changed=true;}
 }
 app.dataset.lodHigh=String(hi);app.dataset.lodLow=String(lo);app.dataset.lodMode=overview?'batched-overview':'selective-detail';app.dataset.lodHighGroups=names.join(',');
 app.dataset.focusDetail=priority?'equipment-context':'distance';app.dataset.selectiveBatch=batched?'active':'inactive';app.dataset.selectiveBatchDraws=batched?String(selectiveMerged.children.length):'0';
 if(changed)renderer.shadowMap.needsUpdate=true;
}
function tick(now){if(!ready)return;const dt=last?Math.min(.22,(now-last)/1000):0;last=now;advanceCameraTween(now);walkStep(dt);const gameActive=app.dataset.gameActive==='true';const moving=gameActive?app.dataset.gameRunning==='true'&&!$('tripGameDialog').open:motion&&((walkMode&&walkKeys.size>0)||['air','fanFace','motor','turbine'].includes(selected));if(door&&doorStart){const t=THREE.MathUtils.clamp((now-doorStart)/400,0,1);door.rotation.y=THREE.MathUtils.lerp(doorFrom,doorOpen?-1.65:0,t*t*(3-2*t));renderer.shadowMap.needsUpdate=true;markDirty();if(t===1)doorStart=0;}if(door){app.dataset.doorAngle=door.rotation.y.toFixed(3);if(visualCabinetInterior){const seen=door.rotation.y<-.30;if(visualCabinetInterior.visible!==seen){visualCabinetInterior.visible=seen;markDirty();}app.dataset.cabinetInteriorVisible=String(seen);}}if(moving){if(fanRotor){fanRotor.rotateZ(dt*5.2);app.dataset.fanVisualAngle=fanRotor.rotation.z.toFixed(5);}if(coupling)coupling.rotateZ(dt*4);}const benchmark=frame<3||!app.dataset.measuredFps;const active=moving||!!cameraTween||!!doorStart||walkKeys.size>0||benchmark;
if(dirty||active||frame===0){updateLOD();wireMarkers();traceMarkers();const cabinetMarker=signalCabinets.markers(selected)[0];if(cabinetMarker){const q=cabinetMarker.getWorldPosition(new THREE.Vector3()).project(camera),r=canvas.getBoundingClientRect();app.dataset.cabinetXY=Math.round(r.left+(q.x+1)*r.width/2)+','+Math.round(r.top+(1-q.y)*r.height/2);}else app.dataset.cabinetXY='';renderer.render(scene,camera);app.dataset.drawCalls=String(renderer.info.render.calls);app.dataset.triangles=String(renderer.info.render.triangles);dirty=false;app.dataset.frame=String(++frame);measureFrame(now,active);}else{perfStart=0;perfFrames=0;}app.dataset.renderMode=active?'active':dirty?'dirty':'idle';
if(software||!active)setTimeout(()=>requestAnimationFrame(tick),software?115:90);else requestAnimationFrame(tick);}
async function context(){try{const k=new KTX2Loader().setTranscoderPath('/vendor/three-r185/addons/libs/basis/').setWorkerLimit(1).detectSupport(renderer);const g=await new GLTFLoader().setKTX2Loader(k).setMeshoptDecoder(MeshoptDecoder).loadAsync('../props/refinery-context-v2-lod1.glb');k.dispose();for(const n of ['flare_flame','flare_flame_card','flare_lights']){const a=g.scene.getObjectByName(n);if(a)a.visible=false;}for(const [x,z,a,scale]of (software?[[2,-58,.4,.72]]:[[-30,-42,.2,.82],[31,-43,-.8,.85],[2,-58,.4,.72]])){const q=g.scene.clone(true);q.scale.setScalar(scale);q.rotation.y=a;q.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(q),c=b.getCenter(new THREE.Vector3());q.position.set(x-c.x,-.18-b.min.y,z-c.z);q.traverse(o=>{if(o.isMesh)o.castShadow=false;});scene.add(q);}app.dataset.contextStatus='ready';markDirty();}catch(e){app.dataset.contextStatus='fallback';}}
function enableBoilerFallback(message){
 if(boilerFallback)return;
 ready=false;boilerFallback=true;endTrace();endPractice();app.dataset.ready='false';app.dataset.boilerFallback='true';
 $('loader').hidden=false;$('loader').classList.add('fallback-active');$('loading').textContent=message;
 $('boiler2DActions').hidden=false;$('fallback').hidden=false;$('loopNo3D').hidden=false;
 for(const id of ['ltInspectField','ltInspectJB','ltInspectMC','ltInspectPLC','ltTrace','walkToggle','missionToggle'])$(id).disabled=true;
 if($('scadaView').open)scada.open(levelTrainer.snapshot());
 if($('missionDialog').open)$('missionDialog').close();
}
tripGame=createTripGameView({trainer:levelTrainer,onInspect:k=>select(k),canInspect:()=>ready&&!boilerFallback,onBeforeBegin:()=>{endTrace();endPractice();mission.end();if($('ltLoop').open)$('ltLoop').close();if($('scadaView').open)$('scadaView').close();if($('missionDialog').open)$('missionDialog').close();if($('calDialog').open)$('calDialog').close();},onEnd:()=>{if(ready&&selected!=='overview')renderInfo();},onState:s=>{if(s.active){$('state').textContent=s.running?'SIM RUNNING':s.alarm?'SIM TRIPPED':s.phase==='sequence'?'SIM STARTING':'SIM STOPPED';$('missionToggle').disabled=true;}else{$('state').textContent='OBSERVATION';$('missionToggle').disabled=boilerFallback;}if(app.dataset.gameLastPhase!==s.phase){app.dataset.gameLastPhase=s.phase;if(ready&&selected!=='overview')renderInfo();markDirty();}}});
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(ready)enableBoilerFallback('3D rendering was interrupted. Continue in the same virtual 2D signal trainer and SCADA monitor.');});
async function init(){try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});const gl=renderer.getContext(),inf=gl.getExtension('WEBGL_debug_renderer_info');software=!!(inf&&/swiftshader|llvmpipe|software/i.test(String(gl.getParameter(inf.UNMASKED_RENDERER_WEBGL))));qualityDpr=software?.72:Math.min(devicePixelRatio,innerWidth<700?1.25:1.6);renderer.setPixelRatio(qualityDpr);app.dataset.resolutionScale=qualityDpr.toFixed(2);app.dataset.renderBackend=software?'software':'hardware';renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.03;renderer.shadowMap.enabled=true;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=software?THREE.PCFShadowMap:THREE.PCFSoftShadowMap;
scene.add(new THREE.HemisphereLight(0xe4f0fc,0x9d9888,.70));const sun=new THREE.DirectionalLight(0xffead2,3.15);sun.position.set(-14,22,15);sun.castShadow=true;Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20,near:1,far:70});const shadowSize=software?512:innerWidth<700?1024:2048;sun.shadow.mapSize.set(shadowSize,shadowSize);sun.shadow.bias=-.0012;sun.shadow.normalBias=.035;scene.add(sun);const fill=new THREE.DirectionalLight(0xc1d9f3,.26);fill.position.set(20,12,-12);scene.add(fill);
const d=new DRACOLoader().setDecoderPath('/vendor/three-r185/addons/libs/draco/gltf/');const loader=new GLTFLoader().setDRACOLoader(d);const model=await loader.loadAsync('./boiler.glb');let reduced=null;try{reduced=(await loader.loadAsync('./boiler-overview.glb')).scene;}catch(e){app.dataset.lodModel='fallback';}d.dispose();root=model.scene;scene.add(root);door=root.getObjectByName('DOOR');
const palette={'BRUSHED STEEL':[0x859297,'metal',.60],'MACHINED STAINLESS':[0xb1bec0,'metal',.38],'STRUCTURAL STEEL':[0x424e55,'cast',.68],'BLUE CAST PAINT':[0x235b87,'cast',.68],'FAN CAST ENAMEL':[0x2b6489,'cast',.55],'PUMP PAINT':[0x21664f,'cast',.68],'CABINET PAINT':[0x919d9f,'paint',.55],'RUBBER':[0x151b1d,'rubber',.86],'SAFETY YELLOW':[0xd5a128,'paint',.46],'SIGNAL RED':[0xa9342b,'paint',.45],'YARD GRAVEL':[0x85887e,'gravel',.98]};
surfaces=makeIndustrialSurfaces(renderer);const seen=new Set();let meshes=0,uvMeshes=0;root.traverse(o=>{if(!o.isMesh)return;meshes++;if(o.geometry.getAttribute('uv'))uvMeshes++;o.castShadow=!/GROUND|ROAD/.test(o.name);o.receiveShadow=true;if(seen.has(o.material))return;seen.add(o.material);const p=palette[o.material.name];if(p){o.material.color.set(p[0]);surfaces.apply(o.material,p[1],p[1]==='gravel'?[24,24]:[3,3],.006);o.material.roughness=p[2];if(software)o.material.bumpMap=null;o.material.needsUpdate=true;}});
app.dataset.uvMeshes=String(uvMeshes);let overviewUvMeshes=0,overviewMeshes=0;if(reduced)reduced.traverse(o=>{if(o.isMesh){overviewMeshes++;if(o.geometry.getAttribute('uv'))overviewUvMeshes++;}});app.dataset.overviewUvMeshes=String(overviewUvMeshes);app.dataset.overviewMeshes=String(overviewMeshes);
if(reduced){try{setupLOD(reduced,new Map(Array.from(seen,m=>[m.name,m])));}catch(e){if(reduced.parent)reduced.removeFromParent();if(overviewMerged)overviewMerged.removeFromParent();overviewMerged=null;lodPairs=[];app.dataset.lodModel='fallback';}}else app.dataset.lodModel='fallback';
// Visual-only photographed material finishing: retain original local CC0 photographs,
 // but use scale-aware surface variation to keep visible wear from vanishing at close range.
function enrichPhoto(material,strength,scale=1){
 const original=material.map;if(!original?.image)return;
 const img=original.image,w=img.width,h=img.height;if(!w||!h)return;
 const c=document.createElement('canvas');c.width=w;c.height=h;const cx=c.getContext('2d',{willReadFrequently:true});
 cx.drawImage(img,0,0,w,h);const data=cx.getImageData(0,0,w,h),a=data.data;
 const average=[0,0,0];for(let i=0;i<a.length;i+=4)for(let ch=0;ch<3;ch++)average[ch]+=a[i+ch];
 for(let ch=0;ch<3;ch++)average[ch]/=a.length/4;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=4*(y*w+x),u=x/w*2*Math.PI,v=y/h*2*Math.PI;
  const pat=(Math.sin(u*3+Math.sin(v*2)*1.3)+Math.sin(v*5+Math.cos(u*2)))*.5;
  const grain=(Math.sin(u*29+v*41)+Math.sin(u*53-v*37))*.5;
  for(let ch=0;ch<3;ch++){const val=average[ch]+(a[k+ch]-average[ch])*strength+pat*5+grain*1.6;a[k+ch]=Math.max(0,Math.min(255,val));}
 }
 cx.putImageData(data,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=original.colorSpace;t.wrapS=original.wrapS;t.wrapT=original.wrapT;t.flipY=original.flipY;t.anisotropy=original.anisotropy;t.repeat.copy(original.repeat).multiplyScalar(scale);t.needsUpdate=true;material.map=t;for(const slot of ['normalMap','roughnessMap','aoMap','metalnessMap'])if(material[slot]){material[slot].repeat.copy(t.repeat);material[slot].needsUpdate=true;}material.needsUpdate=true;
}
const results=await Promise.allSettled([loadPhotographicMaterials(renderer),loadPhotographicSky(renderer),applyIndustrialPhotography(renderer,seen,software)]);if(results[0].status==='fulfilled'){photo=results[0].value;for(const m of seen){if(m.name==='CONCRETE_FLOOR')photo.apply(m,'floor',[.65,.65],.72);else if(m.name==='CONCRETE_BASE')photo.apply(m,'base',[.8,.8],.68);else if(m.name==='ROAD ASPHALT')photo.apply(m,'road',[.7,.7],.60);}app.dataset.photo='ready';}else app.dataset.photo='fallback';if(results[1].status==='fulfilled'){sky=results[1].value;scene.background=sky.sky;scene.backgroundIntensity=1.08;scene.environment=sky.environment.texture;scene.environmentIntensity=.55;app.dataset.sky='ready';}else app.dataset.sky='fallback';
if(results[2].status==='fulfilled'){app.dataset.industrialPhotography='ready';app.dataset.industrialMaterials=String(results[2].value.applied);app.dataset.industrialMaps=String(results[2].value.mapCount);}else app.dataset.industrialPhotography='fallback';
// A material-specific finish keeps painted castings visually different from steel and yard concrete.
for(const m of seen){
 const recipe={'CONCRETE_FLOOR':[1.25,.92],'CONCRETE_BASE':[.78,1.0],'ROAD ASPHALT':[1.18,1.0],'BRUSHED STEEL':[1.55,1.2],'MACHINED STAINLESS':[1.1,2.5],'STRUCTURAL STEEL':[1.4,1.4],'BLUE CAST PAINT':[1.45,5.2],'PUMP PAINT':[1.4,3.4],'CABINET PAINT':[1.7,1.5]}[m.name];
 if(recipe)enrichPhoto(m,...recipe);
}
app.dataset.surfaceFinish='scale-aware';
// Original expansion joints and subtle surface wear on the fictional concrete yard.
const seamPoints=[];for(let x=-14;x<=14;x+=3.4){seamPoints.push(x,.003,-11,x,.003,11);}for(let z=-10;z<=11;z+=3.4){seamPoints.push(-15,.003,z,15,.003,z);}const seamGeometry=new THREE.BufferGeometry();seamGeometry.setAttribute('position',new THREE.Float32BufferAttribute(seamPoints,3));const seams=new THREE.LineSegments(seamGeometry,new THREE.LineBasicMaterial({color:0x69665d,transparent:true,opacity:.58}));scene.add(seams);
// Local original wear illustration: fine irregular concrete marks and machinery-area grime.
const weatherCanvas=document.createElement('canvas');weatherCanvas.width=weatherCanvas.height=1024;
const wx=weatherCanvas.getContext('2d');let seed=721984;
function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
for(let i=0;i<125;i++){const x=20+rnd()*985,y=20+rnd()*985,r=4+rnd()*25;const g=wx.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(46,39,29,'+(.035+rnd()*.12)+')');g.addColorStop(1,'rgba(46,39,29,0)');wx.fillStyle=g;wx.fillRect(x-r,y-r,r*2,r*2);}
for(let i=0;i<42;i++){let x=40+rnd()*940,y=40+rnd()*940;wx.beginPath();wx.moveTo(x,y);for(let n=0;n<3+Math.floor(rnd()*5);n++){x+=(rnd()-.48)*19;y+=(rnd()-.48)*19;wx.lineTo(x,y);}wx.strokeStyle='rgba(64,60,52,'+(.17+rnd()*.25)+')';wx.lineWidth=.7+rnd()*1.15;wx.stroke();}
const weatherMap=new THREE.CanvasTexture(weatherCanvas);weatherMap.colorSpace=THREE.SRGBColorSpace;
const weatherPlane=new THREE.Mesh(new THREE.PlaneGeometry(30.7,23.7),new THREE.MeshBasicMaterial({map:weatherMap,transparent:true,depthWrite:false,opacity:.75,polygonOffset:true,polygonOffsetFactor:-1}));weatherPlane.rotation.x=-Math.PI/2;weatherPlane.position.y=.007;scene.add(weatherPlane);
surfaces.contactDecals(scene,[[-4,-2.2,8.8,7.4],[-10.3,2.55,5.7,3.4],[1.05,-3.45,4.2,4.1],[2.15,-8.1,3.8,3.8],[-13.1,2.55,2.5,2.7],[6.4,3.25,5.4,3.3],[-.9,5.4,4.7,2.4],[-8.9,-2.75,3.2,3.1],[4.6,-5.4,3.8,2.8]]);
const ground=new THREE.MeshStandardMaterial({color:0x8e8d82,roughness:.98});surfaces.apply(ground,'gravel',[32,32],.015);const grade=new THREE.Mesh(new THREE.PlaneGeometry(350,350),ground);grade.rotation.x=-Math.PI/2;grade.position.y=-.32;grade.receiveShadow=true;scene.add(grade);
label('B-501  /  BOILER',[-4,4.78,.52],1.12,.24);label('D-501  /  STEAM DRUM',[-4.25,7.0,-1.465],.78,.13);label('P-501',[-1.55,1.25,5.98],.5,.12);label('F-501 / FD FAN',[-9.95,1.57,3.69],.77,.16);label('M-501',[-11.22,1.39,3.12],.44,.12);label('T-501',[-13.13,1.39,3.17],.43,.12);label('LV-501',[1.04,.67,5.64],.39,.12);label('FCV-501',[-4.97,.61,2.28],.42,.12);label('SDV-501',[-3.90,.62,2.27],.39,.12);label('SDV-502',[-2.98,.62,2.27],.39,.12);label('PV-501',[-1.85,.42,2.87],.31,.10);label('FUEL GAS',[-3.34,.875,2.165],.42,.09);label('HOT SURFACE',[-2.45,3.0,.61],.38,.105);label('LCS-501',[-6.15,1.76,3.61],.26,.08);label('LG-501',[-5.23,7.15,-1.25],.19,.065);instrumentDetails();label('SUPERHEATER',[-.75,6.25,-1.16],1.10,.20);label('AIR PREHEATER',[-8.9,2.55,-1.65],1.18,.22);label('IDF-501',[4.6,1.48,-4.62],.50,.12);label('WATER-WALL CUTAWAY',[-6.91,5.46,-.95],.90,.14);
fanRotor=fanVisualRotor([-8.89,1.35,2.55]);app.dataset.fanVisualAngle='0.00000';coupling=rotor([-12.3,1.35,2.55],.18,5,'x');const gaugeSpecimen=root.getObjectByName('LG_DRUM');const sightMeshes=[];gaugeSpecimen?.traverse(o=>{if(o.isMesh&&/^GAUGE SIGHT /.test(o.material?.name))sightMeshes.push(o);});app.dataset.gaugeSightSurfaces=String(sightMeshes.length);app.dataset.sdvVisualUnits=String(['SDV_A','SDV_B'].filter(n=>root.getObjectByName(n)?.parent?.name==='MAIN_GAS_VALVES').length);app.dataset.meshes=String(meshes);app.dataset.model='original-boiler-glb';app.dataset.motion='true';app.dataset.door='false';size();window.addEventListener('resize',size);ready=true;app.dataset.ready='true';app.dataset.boilerFallback='false';$('loader').hidden=true;select('overview');requestAnimationFrame(tick);context();
}catch(e){console.warn('Boiler sample 3D unavailable',e);enableBoilerFallback('3D rendering is unavailable on this device. Continue in the virtual 2D signal trainer and SCADA monitor.');}}
init();
