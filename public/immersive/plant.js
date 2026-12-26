/* SA Engineering original immersive plant engine. Three.js r185 MIT, original Blender asset. */
import * as THREE from 'three';
import { GLTFLoader } from '/vendor/three-r185/addons/loaders/GLTFLoader.js';

const $=id=>document.getElementById(id);
const app=$('app'),canvas=$('world'),model=window.SA_BOILER_SCENE;
const make=(p,t,cl,txt)=>{const e=document.createElement(t);if(cl)e.className=cl;if(txt!==undefined)e.textContent=txt;p.append(e);return e;};
const button=(p,txt,aria,fn)=>{const b=make(p,'button','',txt);b.type='button';if(aria)b.setAttribute('aria-label',aria);b.onclick=fn;return b;};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fmt=(v,u,d=1)=>Number.isFinite(v)?v.toFixed(d)+' '+u:'Not observed';
const initial={...model.initial};
let reading={...initial},lesson='cycle',run=false,timeLog=[],history=[{...reading}],simAccumulator=0,night=false,tool='field',activePoint=null,tagsVisible=true;
let scene,renderer,camera,worldMeshes=[],lookYaw=0,lookPitch=.055,ready=false,entered=false,lastTime=0,lastHud=0,areaName='MAIN AISLE',pathDistance=0,collisions=0;
let environment,lights={},fanRotor,skyDome,raf=0,dirty=true,lastRendered=0,renderCount=0,lowFrameCount=0,lastScaleAdjust=0,hmiSurface=null;
const pos=new THREE.Vector3(0,1.68,12.3);
const keys=new Set(),held=new Set();
const STATIONS={
 entry:{p:[0,12.3],yaw:0,pitch:.10,label:'MAIN AISLE'},
 boiler:{p:[-2.4,1.4],yaw:.70,pitch:.25,label:'BOILER / BURNER'},
 feedwater:{p:[-2.5,7.0],yaw:1.1,pitch:.035,label:'FEEDWATER'},
 turbine:{p:[6.8,-1.8],yaw:-.31,pitch:.035,label:'STEAM TURBINE'},
 condenser:{p:[3.1,8.7],yaw:-.78,pitch:.015,label:'CONDENSER'},
 dcs:{p:[5.9,10.45],yaw:Math.PI,pitch:.02,label:'CONTROL CABINET'}
};
// Fictional metre-scale collision boxes, ground-floor only. No actual plant operating pathways.
const OBSTACLES=[
 {n:'Boiler island',x0:-12.2,x1:-4.01,z0:-9.3,z1:-.98},
 {n:'Burner projection',x0:-5.5,x1:-3.78,z0:-3.1,z1:-2.1},
 {n:'FD fan',x0:-10.7,x1:-7.1,z0:-1.1,z1:1.65},
 {n:'Feedwater platform',x0:-11.9,x1:-6.0,z0:4.35,z1:5.68},
 {n:'Feedwater riser',x0:-5.0,x1:-4.4,z0:2.1,z1:5.3},
 {n:'Deaerator supports',x0:-11.1,x1:-5.0,z0:7.2,z1:9.5},
 {n:'Turbine island',x0:3.55,x1:12.5,z0:-7.8,z1:-3.4},
 {n:'Lube skid',x0:8.1,x1:11.9,z0:-3.0,z1:-1.5},
 {n:'Condenser',x0:4.9,x1:11.7,z0:2.0,z1:5.4},
 {n:'Condensate pump',x0:4.3,x1:7.0,z0:7.0,z1:8.4},
 {n:'Return stand',x0:-3.45,x1:-2.95,z0:8.0,z1:8.5},
 {n:'Return stand',x0:2.95,x1:3.45,z0:8.0,z1:8.5},
 {n:'Control desk',x0:4.45,x1:7.98,z0:11.0,z1:11.85},
 {n:'Control cabinets',x0:4.45,x1:8.0,z0:12.45,z1:13.42}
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
 {id:'pt',tag:'PT-501',name:'Drum pressure transmitter',p:[-6.39,11.14,-5.55],read:r=>fmt(r.drumPressure,'bar g'),desc:'Independent fictional gauge-pressure reading. Actual boiler limits and actions depend on approved plant documentation.'},
 {id:'flame',tag:'FS-501',name:'Flame scanner observation',p:[-4.46,2.85,-2.3],read:r=>r.flame==='UNAVAILABLE'?'Not observed':r.flame,desc:'Distinguish an explicit NOT DETECTED sample from unavailable data. No BMS logic, permissives, ignition or trip action is simulated.'},
 {id:'fd',tag:'F-501',name:'Forced draft fan',p:[-8.35,2.02,1.18],read:r=>r.fdFan?'RUNNING':'STOPPED',desc:'Recorded sample state; fan rotation is a visual aid only, not a safety or startup command.'},
 {id:'o2',tag:'AT-501',name:'Stack oxygen analyzer',p:[-11.90,5.58,-8.45],read:r=>fmt(r.oxygen,'% vol'),desc:'Fictional independent flue oxygen reading, never an operating target.'},
 {id:'pump',tag:'P-501',name:'Boiler feedwater pump',p:[-6.84,1.75,5.25],read:r=>r.pump?'RUNNING':'STOPPED',desc:'Recorded pump status and feedwater flow are independently observable. Select the stopped-pump lesson to compare the model inventory response.'},
 {id:'feed',tag:'FT-501',name:'Feedwater mass flow',p:[-4.72,2.77,4.3],read:r=>fmt(r.feed,'kg/s'),desc:'Fictional measured mass flow used by the simplified drum inventory model.'},
 {id:'lv',tag:'LV-501',name:'Feedwater valve travel',p:[-4.72,2.85,2.9],read:r=>fmt(r.feedValve,'%'),desc:'Recorded position is separate from flow. No valve characteristic or real operating instruction is inferred.'},
 {id:'steam',tag:'FT-502',name:'Main steam mass flow',p:[-1.48,8.72,-5.55],read:r=>fmt(r.steam,'kg/s'),desc:'Independent steam-flow observation in the mass-balance model.'},
 {id:'tv',tag:'TV-501',name:'Main steam valve travel',p:[4.05,5.91,-5.55],read:r=>fmt(r.steamValve,'%'),desc:'Recorded valve travel only; it does not represent a real turbine admission command.'},
 {id:'speed',tag:'ST-501',name:'Turbine speed sensor',p:[4.96,2.85,-5.16],read:r=>fmt(r.speed,'rpm',0),desc:'Independent fictional rotational speed observation. No speed protection or trip criterion is modeled.'},
 {id:'vib',tag:'VT-501',name:'Bearing vibration sensor',p:[8.95,2.87,-5.08],read:r=>fmt(r.vibration,'mm/s'),desc:'Independent vibration amplitude sample. Compare sensor position, measured quantity, and machinery-specific criteria.'},
 {id:'bearing',tag:'TT-503',name:'Bearing metal temperature',p:[8.95,2.55,-4.70],read:r=>fmt(r.bearingTemp,'°C'),desc:'Independent metal temperature sample; no alarm or trip limits are inferred.'},
 {id:'lube',tag:'PT-504',name:'Lube oil supply pressure',p:[9.05,1.75,-2.05],read:r=>fmt(r.lubePressure,'bar g'),desc:'Fictional lubrication pressure observation, distinct from speed and temperature.'},
 {id:'cond',tag:'PT-502',name:'Condenser absolute pressure',p:[5.38,2.40,3.7],read:r=>fmt(r.condenserPressure,'bar abs',2),desc:'Absolute pressure is referenced to vacuum, not atmosphere; no equipment diagnosis is asserted.'},
 {id:'dcs',tag:'HMI-01',name:'Local control cabinet',p:[6.22,1.62,12.28],read:()=> 'OPEN SCADA',desc:'Open the linked training HMI. All displayed observations use the same fictional model state, not a real PLC or DCS.'}
];
const pointNodes=new Map();
for(const p of POINTS){let b=button($('markers'),p.tag,'Inspect '+p.tag+' '+p.name,()=>inspect(p));b.className='marker';make(b,'small','',p.read(reading));b.hidden=true;pointNodes.set(p.id,b);}
const updateDataset=()=>{
 app.dataset.position=pos.toArray().map(n=>n.toFixed(2)).join(',');
 app.dataset.yaw=lookYaw.toFixed(3);app.dataset.pitch=lookPitch.toFixed(3);app.dataset.distance=pathDistance.toFixed(2);
 app.dataset.collisions=String(collisions);app.dataset.lesson=lesson;app.dataset.inventory=String(reading.inventory);
 app.dataset.simTime=String(reading.time);
};
function locationText(){const station=Object.values(STATIONS).find(s=>Math.hypot(pos.x-s.p[0],pos.z-s.p[1])<1.3);let name=areaName;if(pos.x< -3&&pos.z<1)name='BOILER ISLAND';else if(pos.x< -3&&pos.z>=1)name='FEEDWATER AREA';else if(pos.x>3&&pos.z<0)name='TURBINE ISLAND';else if(pos.x>3&&pos.z<10)name='CONDENSER AREA';else if(pos.x>3&&pos.z>=10)name='CONTROL CABINET AREA';else if(Math.abs(pos.x)<3)name='MAIN AISLE';$('locationText').textContent=station?.label??name;const q=((lookYaw%(2*Math.PI))+2*Math.PI)%(2*Math.PI);$('compass').textContent=['N','W','S','E'][Math.round(q/(Math.PI/2))%4];}
function goStation(id){const station=STATIONS[id];if(!station)return;const [x,z]=station.p;if(blockedAt(x,z))return;pos.set(x,1.68,z);lookYaw=station.yaw;lookPitch=station.pitch;areaName=station.label;$('station').value=id;updateDataset();locationText();if(camera){updateCamera();updateMarkers();lastHud=0;}dirty=true;}
function updateCamera(){camera.position.copy(pos);camera.rotation.order='YXZ';camera.rotation.set(lookPitch,lookYaw,0,'YXZ');camera.updateMatrixWorld();if(skyDome)skyDome.position.copy(camera.position);}
function move(direction,dt){const speed=2.8*dt;const forward=new THREE.Vector3(-Math.sin(lookYaw),0,-Math.cos(lookYaw));const right=new THREE.Vector3(Math.cos(lookYaw),0,-Math.sin(lookYaw));const d=new THREE.Vector3();
 if(direction.has('forward'))d.add(forward);if(direction.has('back'))d.sub(forward);if(direction.has('right'))d.add(right);if(direction.has('left'))d.sub(right);if(d.lengthSq()<1e-8)return;
 d.normalize().multiplyScalar(speed);let before=pos.clone();const steps=Math.max(1,Math.ceil(d.length()/.09));d.divideScalar(steps);for(let i=0;i<steps;i++){if(!blockedAt(pos.x+d.x,pos.z))pos.x+=d.x;else if(Math.abs(d.x)>.001)collisions++;if(!blockedAt(pos.x,pos.z+d.z))pos.z+=d.z;else if(Math.abs(d.z)>.001)collisions++;}dirty=true;
 pos.y=1.68;pathDistance+=before.distanceTo(pos);updateDataset();locationText();
}
function updateMarkers(){if(!camera)return;let w=app.clientWidth,h=app.clientHeight,v=new THREE.Vector3();
 const candidates=[];for(const p of POINTS){const node=pointNodes.get(p.id);node.hidden=true;if(!tagsVisible||!entered)continue;v.set(...p.p);const distance=v.distanceTo(camera.position);v.project(camera);
 if(v.z>1||v.z<-1||Math.abs(v.x)>.95||Math.abs(v.y)>.91||distance>22)continue;
 const sx=(v.x+1)*w*.5,sy=(1-v.y)*h*.5;
 if(sx<(w<600?52:94)||sy<(w<600?104:125)||sy>h-(w<600?75:88)||(!$('toolPanel').hidden&&sx>w-(w<600?265:345)))continue;
 candidates.push({p,node,x:sx,y:sy,distance});}
 const placed=[];for(const item of candidates.sort((a,b)=>(a.p===activePoint?-100: a.distance)-(b.p===activePoint?-100:b.distance)).slice(0,w<600?5:8)){
  if(placed.some(q=>Math.abs(q.x-item.x)<(w<600?58:91)&&Math.abs(q.y-item.y)<35))continue;placed.push(item);const n=item.node;n.hidden=false;n.style.left=item.x+'px';n.style.top=item.y+'px';n.classList.toggle('selected',activePoint===item.p);n.querySelector('small').textContent=item.p.read(reading);
 }
}
function inspect(p){activePoint=p;if(p.id==='dcs')setTool('dcs');else setTool('field');updateMarkers();}
function setTool(name){tool=name;$('toolPanel').hidden=false;for(const b of document.querySelectorAll('[data-tool]')){let on=b.dataset.tool===tool;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}renderPanel();}
const log=(message)=>{timeLog.push({t:reading.time,message});if(timeLog.length>30)timeLog.shift();};
function selectLesson(id){const l=model.lessons.find(x=>x.id===id)||model.lessons[0];run=false;lesson=l.id;reading={...initial,...l.r};history=[{...reading}];timeLog=[];log('Scenario selected: '+l.title);refresh();renderPanel();}
function step(dt){let old=reading.time;reading=model.advance(reading,dt);history.push({...reading});if(history.length>90)history.shift();if(Math.floor(old/60)!==Math.floor(reading.time/60))log('Inventory sample: '+fmt(reading.inventory,'kg',0));refresh();}
function refresh(){dirty=true;drawHMI();updateDataset();$('hudLevel').textContent=fmt(model.level(reading),'%');$('hudSteam').textContent=fmt(reading.steam,'kg/s');$('hudSpeed').textContent=fmt(reading.speed,'rpm',0);$('hudTime').textContent=fmt(reading.time,'s',0);
 for(const [key,e] of Object.entries(panelValues))if(e?.isConnected){let f=readingValue(key);e.textContent=f;}
 if(activePoint&&panelBig?.isConnected&&tool==='field')panelBig.textContent=activePoint.read(reading);
 if(meterScreen?.isConnected)updateMeter();if(trendCanvas?.isConnected)plotTrend();if(logList?.isConnected)paintEvents();
}
let panelValues={},panelBig=null,meterScreen=null,meterMode='mA',meterLead='LT',trendCanvas=null,logList=null,dcsTab='overview';
function readingValue(key){let r=reading;return ({level:fmt(model.level(r),'%'),indicated:fmt(model.measured(r),'%'),feed:fmt(r.feed,'kg/s'),steam:fmt(r.steam,'kg/s'),balance:fmt(model.balance(r),'kg/s'),inventory:fmt(r.inventory,'kg',0),pressure:fmt(r.drumPressure,'bar g'),temp:fmt(r.steamTemp,'°C',0),speed:fmt(r.speed,'rpm',0),vib:fmt(r.vibration,'mm/s'),cond:fmt(r.condenserPressure,'bar abs',2),pump:r.pump?'RUNNING':'STOPPED',fan:r.fdFan?'RUNNING':'STOPPED',flame:r.flame==='UNAVAILABLE'?'Not observed':r.flame,oxygen:fmt(r.oxygen,'% vol')})[key]||'—';}
function row(p,label,key){let d=make(p,'div','row');make(d,'span','',label);panelValues[key]=make(d,'b','',readingValue(key));}
function renderPanel(){let host=$('panelContent');host.replaceChildren();panelBig=meterScreen=trendCanvas=logList=null;panelValues={};
 if(tool==='field'){
  $('panelKicker').textContent='FIELD INSPECTION';$('panelTitle').textContent=activePoint?activePoint.name:'Explore the plant';
  if(activePoint){make(host,'div','tag',activePoint.tag);panelBig=make(host,'div','bigreading',activePoint.read(reading));make(host,'p','',activePoint.desc);
   if(activePoint.id==='lt')button(host,'Open virtual meter','Open meter for level signal',()=>{meterLead='LT';setTool('meter');});
   if(activePoint.id==='dcs')button(host,'Open SCADA','Open plant SCADA',()=>setTool('dcs'));
  }else{make(host,'p','','Walk through the actual 3D scene. Drag to look around. Tap a floating instrument tag to inspect its simulated observation.');make(host,'p','notice','Ground-floor exploration using an original fictional industrial plant. No connection to live equipment.');}
  make(host,'p','label','Current training model');row(host,'Drum inventory','inventory');row(host,'Feedwater flow','feed');row(host,'Main steam flow','steam');let a=make(host,'div','actions');button(a,'Open SCADA','Open SCADA overview',()=>setTool('dcs'));button(a,'Virtual meter','Open virtual meter',()=>setTool('meter'));
 }else if(tool==='dcs'){
  $('panelKicker').textContent='LOCAL HMI / TRAINING';$('panelTitle').textContent='Steam plant SCADA';
  const tabs=make(host,'div','actions');for(const [id,label] of [['overview','Overview'],['trends','Trends'],['events','Events']]){let b=button(tabs,label,'SCADA '+label,()=>{dcsTab=id;renderPanel();});b.setAttribute('aria-pressed',String(dcsTab===id));}
  make(host,'label','label','Fictional scenario');const sel=make(host,'select');sel.setAttribute('aria-label','Select immersive training lesson');for(const l of model.lessons){const o=make(sel,'option','',l.title);o.value=l.id;}sel.value=lesson;sel.onchange=()=>selectLesson(sel.value);
  const action=make(host,'div','actions');button(action,'+10 s','Advance immersive simulation 10 seconds',()=>step(10));button(action,'+60 s','Advance immersive simulation 60 seconds',()=>step(60));const rb=button(action,run?'Pause':'Run','Run or pause immersive model',()=>{run=!run;log(run?'Model running':'Model paused');rb.textContent=run?'Pause':'Run';rb.setAttribute('aria-pressed',String(run));});rb.setAttribute('aria-pressed',String(run));button(action,'Reset','Reset immersive simulation',()=>selectLesson('cycle'));
  if(dcsTab==='overview'){make(host,'p','label','Steam cycle process observations');let p=make(host,'div','notice','Feedwater → Steam drum → Main steam → Turbine → Condenser');row(host,'Feedwater','feed');row(host,'Drum reference','level');row(host,'LT indicated','indicated');row(host,'Net inventory flow','balance');row(host,'Drum pressure','pressure');row(host,'Steam temperature','temp');row(host,'Turbine speed','speed');row(host,'Condenser absolute','cond');row(host,'Fan observation','fan');row(host,'Flame observation','flame');row(host,'Flue O₂','oxygen');}
  if(dcsTab==='trends'){make(host,'p','label','Inventory reference and LT indication');trendCanvas=make(host,'canvas');trendCanvas.setAttribute('aria-label','Live fictional inventory and indicated level trend');make(host,'p','','Green: inventory reference. Gold: indicated LT. Missing samples leave a gap.');plotTrend();}
  if(dcsTab==='events'){make(host,'p','label','Fictional scenario event history');logList=make(host,'div');paintEvents();}
  make(host,'p','notice','Training only. No plant startup, shutdown, burner management or real protection settings.');
 }else{
  $('panelKicker').textContent='FIELD / SIGNAL TRAINING';$('panelTitle').textContent='Virtual process meter';
  make(host,'p','','The reference circuit is a fictional isolated signal model from LT-501. Choose current or the voltage across the illustrative 250 Ω receiver.');
  const a=make(host,'div','actions');for(const mode of ['mA','V']){let b=button(a,mode,'Meter '+mode,()=>{meterMode=mode;renderPanel();});b.setAttribute('aria-pressed',String(mode===meterMode));}
  const face=make(host,'div','meter-face');make(face,'small','','SA PROCESS METER / TRAINING');meterScreen=make(face,'div','screen','—');const term=make(face,'div','terminals');make(term,'span','terminal red');make(term,'span','terminal black');updateMeter();
  make(host,'p','label','Simulated channel');row(host,'LT indication','indicated');row(host,'Reference inventory','level');
  const buttons=make(host,'div','actions');button(buttons,'Healthy sample','Set healthy level signal',()=>{selectLesson('cycle');setTool('meter');});button(buttons,'Biased sample','Set biased level signal',()=>{selectLesson('bias');setTool('meter');});button(buttons,'Missing signal','Set missing level signal',()=>{selectLesson('missing');setTool('meter');});
  make(host,'p','notice','Model: 4 mA + 16 mA × normalized valid indication / 100; voltage = current × 250 Ω. No actual equipment connection or live circuit procedure.');
 }
}
function updateMeter(){const l=model.measured(reading);if(!meterScreen)return;meterScreen.textContent=Number.isFinite(l)&&l>=0&&l<=100?(meterMode==='mA'?fmt(4+16*l/100,'mA',3):fmt((4+16*l/100)*.250,'V',3)):'— / NO DATA';}
function plotTrend(){if(!trendCanvas)return;const rect=trendCanvas.getBoundingClientRect(),w=Math.round(rect.width),h=Math.round(rect.height);if(w<10||h<10)return;trendCanvas.width=w;trendCanvas.height=h;const c=trendCanvas.getContext('2d');c.fillStyle='#102730';c.fillRect(0,0,w,h);c.font='10px system-ui';c.fillStyle='#b3cdd3';const L=27,R=w-8,T=9,B=h-18;for(const k of [0,25,50,75,100]){let y=B-(B-T)*k/100;c.strokeStyle='#45657166';c.beginPath();c.moveTo(L,y);c.lineTo(R,y);c.stroke();c.fillText(k,2,y+3);}const minT=history[0].time,maxT=Math.max(minT+60,history.at(-1).time);for(const [f,color] of [[model.level,'#7cdec1'],[model.measured,'#e7be68']]){let open=false;c.strokeStyle=color;c.lineWidth=2;c.beginPath();for(const r of history){const val=f(r);if(!Number.isFinite(val)){open=false;continue;}const x=L+(r.time-minT)*(R-L)/(maxT-minT),y=B-(B-T)*clamp(val,0,100)/100;if(open)c.lineTo(x,y);else c.moveTo(x,y);open=true;}c.stroke();}c.fillStyle='#a9c7cf';c.fillText(minT+'s',L,h-4);c.fillText(maxT+'s',Math.max(L,R-24),h-4);}
function paintEvents(){if(!logList)return;logList.replaceChildren();if(!timeLog.length)make(logList,'p','','No fictional scenario events yet.');for(const item of [...timeLog].reverse()){let r=make(logList,'div','row');make(r,'span','',item.message);make(r,'b','',item.t+' s');}}
function drawMap(){const c=$('minimap').getContext('2d'),w=160,h=180,px=x=>(x+16)*w/32,pz=z=>(z+20)*h/40;c.fillStyle='#122833';c.fillRect(0,0,w,h);c.strokeStyle='#547884';c.lineWidth=1;c.strokeRect(1,1,w-2,h-2);c.fillStyle='#26434b';for(const b of OBSTACLES)c.fillRect(px(b.x0),pz(b.z0),px(b.x1)-px(b.x0),pz(b.z1)-pz(b.z0));c.strokeStyle='#ad974d';for(const x of [-2.65,2.65]){c.beginPath();c.moveTo(px(x),5);c.lineTo(px(x),h-5);c.stroke();}
 c.fillStyle='#76e7c1';c.beginPath();c.arc(px(pos.x),pz(pos.z),4,0,Math.PI*2);c.fill();c.strokeStyle='#d6fff2';c.lineWidth=2;c.beginPath();c.moveTo(px(pos.x),pz(pos.z));c.lineTo(px(pos.x)-Math.sin(lookYaw)*12,pz(pos.z)-Math.cos(lookYaw)*12);c.stroke();}
function makeFloorTexture(){const size=256,b=document.createElement('canvas');b.width=size;b.height=size;const g=b.getContext('2d'),image=g.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const hash=((x*374761393)^(y*668265263))>>>0;const n=((hash^(hash>>>13))*1274126177)>>>0;const coarse=12*Math.sin(x*.037)*Math.cos(y*.045)+7*Math.cos((x+y)*.026);let v=clamp(211+(n%27)-13+coarse,160,250);const i=(y*size+x)*4;image.data[i]=v;image.data[i+1]=v;image.data[i+2]=v-3;image.data[i+3]=255;}g.putImageData(image,0,0);let t=new THREE.CanvasTexture(b);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(10,12);t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t;}
function surfaceTextures(){
 const size=128,b=document.createElement('canvas');b.width=size;b.height=size;const g=b.getContext('2d'),im=g.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const hash=((x*374761393)^(y*668265263))>>>0;const n=((hash^(hash>>>13))*1274126177)>>>0;const v=clamp(200+(n%17)-8+6*Math.sin(y*.6),175,230);let i=(y*size+x)*4;im.data[i]=v;im.data[i+1]=v;im.data[i+2]=v;im.data[i+3]=255;}g.putImageData(im,0,0);let t=new THREE.CanvasTexture(b);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,2);return t;
}
function textPlane(text,sub,p,width,height,rotation,accent='#c6a768'){
 const c=document.createElement('canvas');c.width=512;c.height=160;let g=c.getContext('2d');g.fillStyle='#17323c';g.fillRect(0,0,512,160);g.fillStyle=accent;g.fillRect(0,0,11,160);g.strokeStyle='#6d929d';g.lineWidth=3;g.strokeRect(2,2,508,156);g.font='bold 43px Arial';g.fillStyle='#edf5ee';g.fillText(text,28,70);g.font='22px Arial';g.fillStyle='#c0dde0';g.fillText(sub,28,115);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const mesh=new THREE.Mesh(new THREE.PlaneGeometry(width,height),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));mesh.position.set(...p);mesh.rotation.y=rotation;scene.add(mesh);return mesh;
}
function installSigns(){textPlane('BOILER  B-501','STEAM GENERATION',[-3.96,3.35,-1.24],1.5,.47,Math.PI/2);textPlane('TURBINE  T-501','ROTATING MACHINERY',[3.6,2.7,-4.0],1.6,.50,-Math.PI/2);textPlane('FEEDWATER','PUMPS & CONTROL',[-4.06,2.65,5.4],1.3,.41,Math.PI/2);textPlane('CONTROL STATION','UNIT 01 / HMI',[6.22,2.56,12.43],1.64,.51,Math.PI);textPlane('SA ENGINEERING','UNIT 01 / OPEN PROCESS YARD',[-7.0,2.05,-19.38],3.2,1.0,0);
 const c=document.createElement('canvas');c.width=600;c.height=410;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const plane=new THREE.Mesh(new THREE.PlaneGeometry(.58,.39),new THREE.MeshBasicMaterial({map:t,side:THREE.FrontSide}));plane.position.set(6.22,1.62,12.303);plane.rotation.y=Math.PI;scene.add(plane);hmiSurface={c,t};drawHMI();}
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
function makeYardGround(){
 const m=new THREE.MeshStandardMaterial({color:0x888b80,roughness:.98,metalness:0,map:makeFloorTexture()});m.map.repeat.set(28,28);
 const ground=new THREE.Mesh(new THREE.PlaneGeometry(180,180),m);ground.rotation.x=-Math.PI/2;ground.position.y=-.32;ground.receiveShadow=true;scene.add(ground);
}
function reflection(){const w=256,h=128,data=new Uint8Array(w*h*4);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const up=1-y/(h-1),sky=Math.max(0,(up-.45)*1.8),panel=(Math.abs(x-47)<18&&y>32&&y<62)||(Math.abs(x-157)<20&&y>25&&y<65);let i=(y*w+x)*4;data[i]=panel?244:Math.round(100+sky*100);data[i+1]=panel?248:Math.round(118+sky*101);data[i+2]=panel?255:Math.round(132+sky*104);data[i+3]=255;}let t=new THREE.DataTexture(data,w,h,THREE.RGBAFormat);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;const pm=new THREE.PMREMGenerator(renderer); const result=pm.fromEquirectangular(t);pm.dispose();t.dispose();return result;}
function lighting(){scene.background=new THREE.Color(0xb6c9d0);scene.fog=new THREE.Fog(0xc5d5d9,36,105);makeSky();makeYardGround();lights.hemi=new THREE.HemisphereLight(0xcfe6fa,0x727a72,1.18);scene.add(lights.hemi);lights.sun=new THREE.DirectionalLight(0xffebd4,2.7);lights.sun.position.set(10,23,10);lights.sun.target.position.set(0,0,-1);lights.sun.castShadow=true;lights.sun.shadow.mapSize.set(innerWidth<700?1024:2048,innerWidth<700?1024:2048);Object.assign(lights.sun.shadow.camera,{left:-24,right:24,top:24,bottom:-24,near:1,far:65});lights.sun.shadow.normalBias=.035;lights.sun.shadow.bias=-.0002;lights.sun.shadow.radius=2;scene.add(lights.sun,lights.sun.target);
 lights.fill=new THREE.DirectionalLight(0xa4cde5,.9);lights.fill.position.set(-12,10,-10);scene.add(lights.fill);
 lights.fixtures=[];for(const x of [-14.4,14.4])for(const z of [-14,5,15]){let l=new THREE.PointLight(0xe6f1f6,7,34,2);l.position.set(x-(x>0?1.0:-1.0),10.2,z);scene.add(l);lights.fixtures.push(l);}
 try{environment=reflection();scene.environment=environment.texture;scene.environmentIntensity=.65;}catch(e){console.warn('Reflection environment unavailable');}}
function setLighting(){night=!night;$('dayNight').textContent=night?'☾':'☀';$('dayNight').setAttribute('aria-pressed',String(night));scene.background.set(night?0x102430:0xb6c9d0);scene.fog.color.set(night?0x20334b:0xc5d5d9);if(skyDome)skyDome.material.uniforms.daylight.value=night?0.0:1.0;lights.hemi.intensity=night?.65:1.18;lights.sun.intensity=night?.15:2.7;lights.fill.intensity=night?.15:.9;lights.fixtures.forEach(l=>l.intensity=night?230:7);scene.environmentIntensity=night?.25:.65;renderer.shadowMap.needsUpdate=true;dirty=true;app.dataset.lighting=night?'night':'day';}
function optimizeStatic(root){root.updateMatrixWorld(true);const groups=new Map();let count=0;root.traverse(o=>{if(!o.isMesh||!o.geometry||Array.isArray(o.material))return;count++;const key=o.geometry.uuid+'|'+o.material.uuid;if(!groups.has(key))groups.set(key,{geometry:o.geometry,material:o.material,items:[]});groups.get(key).items.push(o.matrixWorld.clone());});
 const floorTexture=makeFloorTexture(),roughnessTexture=surfaceTextures();const applied=new Set();for(const group of groups.values()){const mat=group.material;if(!applied.has(mat.uuid)){applied.add(mat.uuid);if(/CONCRETE_FLOOR/.test(mat.name)){mat.map=floorTexture;mat.color.multiplyScalar(.88);mat.roughness=.91;mat.needsUpdate=true;}if(/STAINLESS|GALVANIZED|PIPE_INSULATION/.test(mat.name)){mat.roughnessMap=roughnessTexture;mat.roughness=Math.max(mat.roughness,.38);mat.needsUpdate=true;}}
 const mesh=new THREE.InstancedMesh(group.geometry,mat,group.items.length);for(let i=0;i<group.items.length;i++)mesh.setMatrixAt(i,group.items[i]);mesh.castShadow=!/CONCRETE_FLOOR/.test(mat.name);mesh.receiveShadow=true;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);worldMeshes.push(mesh);}
 app.dataset.objects=String(count);app.dataset.instancedMeshes=String(groups.size);
}
function createRotor(){const root=new THREE.Group();root.position.set(-8.35,1.22,1.39);const mat=new THREE.MeshStandardMaterial({color:0x667c83,metalness:.65,roughness:.42});let hub=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.05,20),mat);hub.rotation.x=Math.PI/2;root.add(hub);for(let i=0;i<7;i++){const blade=new THREE.Mesh(new THREE.BoxGeometry(.28,.075,.035),mat);let a=i*Math.PI*2/7;blade.position.set(Math.cos(a)*.24,Math.sin(a)*.24,0);blade.rotation.z=a+.35;root.add(blade);}scene.add(root);return root;}
function resize(){if(!renderer)return;const w=app.clientWidth,h=app.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();dirty=true;updateMarkers();}
function tick(now){if(!ready)return;raf=requestAnimationFrame(tick);const elapsed=lastTime?(now-lastTime)/1000:0;let dt=Math.min(.30,elapsed);lastTime=now;let moving=false;
 if(entered){let directions=new Set(held);if(keys.has('w')||keys.has('arrowup'))directions.add('forward');if(keys.has('s')||keys.has('arrowdown'))directions.add('back');if(keys.has('a'))directions.add('left');if(keys.has('d'))directions.add('right');if(keys.has('arrowleft')){lookYaw+=dt*1.5;dirty=true;}if(keys.has('arrowright')){lookYaw-=dt*1.5;dirty=true;}moving=directions.size>0;move(directions,dt);updateCamera();if(run){simAccumulator+=dt;if(simAccumulator>=1){simAccumulator-=1;step(5);}}else simAccumulator=0;if(fanRotor&&reading.fdFan)fanRotor.rotation.z+=dt*3.4;}
 if(dirty||moving||(entered&&now-lastRendered>150)){dirty=false;renderer.render(scene,camera);lastRendered=now;renderCount++;app.dataset.rendered='true';if(elapsed>.10)lowFrameCount++;else lowFrameCount=Math.max(0,lowFrameCount-1);if(renderCount>8&&lowFrameCount>=6&&now-lastScaleAdjust>1800&&renderer.getPixelRatio()>.68){renderer.setPixelRatio(Math.max(.65,renderer.getPixelRatio()*.82));lastScaleAdjust=now;lowFrameCount=0;dirty=true;}app.dataset.pixelRatio=renderer.getPixelRatio().toFixed(2);}if(now-lastHud>105){lastHud=now;updateMarkers();drawMap();updateDataset();}
}
function bind(){window.addEventListener('keydown',e=>{if(!entered||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName))return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){e.preventDefault();const first=!keys.has(k);keys.add(k);if(first){const dir=({w:'forward',arrowup:'forward',s:'back',arrowdown:'back',a:'left',d:'right'})[k];if(dir)move(new Set([dir]),.025);}}});window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));window.addEventListener('blur',()=>{keys.clear();held.clear();});
 let dragging=null;canvas.addEventListener('pointerdown',e=>{if(!entered)return;canvas.setPointerCapture?.(e.pointerId);dragging={id:e.pointerId,x:e.clientX,y:e.clientY};});canvas.addEventListener('pointermove',e=>{if(!dragging||e.pointerId!==dragging.id)return;lookYaw-=(e.clientX-dragging.x)*.005;lookPitch=clamp(lookPitch-(e.clientY-dragging.y)*.004,-1.0,1.10);dirty=true;dragging.x=e.clientX;dragging.y=e.clientY;});for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>dragging=null);
 for(const b of document.querySelectorAll('[data-move]')){const dir=b.dataset.move;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);held.add(dir);move(new Set([dir]),.035);});for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,()=>held.delete(dir));b.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();held.add(dir);}});b.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter')held.delete(dir);});}
 $('station').onchange=e=>goStation(e.target.value);$('dayNight').onclick=setLighting;$('toggleTags').onclick=()=>{tagsVisible=!tagsVisible;$('toggleTags').setAttribute('aria-pressed',String(tagsVisible));updateMarkers();};$('closePanel').onclick=()=>{$('toolPanel').hidden=true;};for(const b of document.querySelectorAll('[data-tool]'))b.onclick=()=>setTool(b.dataset.tool);window.addEventListener('resize',resize);window.addEventListener('pagehide',()=>{ready=false;cancelAnimationFrame(raf);renderer?.dispose();},{once:true});
 $('enter').onclick=()=>{entered=true;app.dataset.entered='true';$('loading').hidden=true;canvas.focus();$('toolPanel').hidden=true;lastTime=0;goStation('entry');refresh();};
}
async function init(){try{if(!model)throw Error('training model unavailable');renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(innerWidth<700?1.25:1.45,devicePixelRatio||1));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.98;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(69,1,.075,120);lighting();const loader=new GLTFLoader();const gltf=await loader.loadAsync('/immersive/assets/plant.glb');optimizeStatic(gltf.scene);installSigns();fanRotor=createRotor();goStation('entry');resize();bind();renderPanel();refresh();ready=true;app.dataset.ready='true';app.dataset.renderer='webgl2';app.dataset.lighting='day';$('rendererState').textContent='WEBGL 2 / PBR';$('loadingText').textContent='Original open-air process yard ready. Walk between the equipment and inspect the field tags.';$('loadbar').hidden=true;$('enter').hidden=false;raf=requestAnimationFrame(tick);
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;cancelAnimationFrame(raf);showFallback('The graphics context was lost. Reload to retry or use the reference lab.');});
 }catch(e){console.error('Immersive plant unavailable:',e?.message);showFallback('This browser could not initialize the 3D plant. Open the engineering reference lab to use the non-WebGL training view.');}}
function showFallback(message){app.dataset.ready='false';app.dataset.renderer='unavailable';$('rendererState').textContent='WEBGL UNAVAILABLE';$('loading').hidden=false;$('loadingText').textContent=message;$('loadbar').hidden=true;$('enter').hidden=true;$('fallback').hidden=false;const preview=$('fallbackPreview');if(preview){preview.hidden=false;const image=$('fallbackImage');image.onerror=()=>{preview.hidden=true;};image.src='/immersive/assets/preview-open.webp';$('loading').classList.add('fallback-mode');}}
canvas.tabIndex=0;app.dataset.ready='false';app.dataset.renderer='loading';init();
