/* SA Engineering original fictional steam-cycle training model; not a plant control system. */
(function(){
'use strict';
const engine=window.SA_PLANT_SCENE;if(!engine?.primitives)return;
const {V,add,sub,mul,dot,unit,clamp,face,box,cyl,ellipsoid,pipe,flange}=engine.primitives;
const c={steel:[154,179,186],silver:[209,223,224],dark:[48,74,84],blue:[48,99,128],green:[37,121,103],gold:[190,145,54],warm:[223,174,63],teal:[37,158,158],pad:[90,112,119],heat:[193,100,63]};
const initial={time:0,inventory:5000,feed:20,steam:19,blowdown:1,drumPressure:42,steamTemp:410,condenserPressure:.12,speed:3000,vibration:2.4,pump:true,feedValve:55,steamValve:70,levelBias:0,levelSignal:true};
const CAPACITY=10000;
const LESSONS=[
 {id:'cycle',title:'01 · Steam / water cycle',r:{},prompt:'Follow feedwater through the economizer, steam drum, superheater and turbine; then identify condensate return. The illustrated closed loop excludes auxiliary services.'},
 {id:'balance',title:'02 · Drum inventory and flow balance',r:{feed:17,steam:21},prompt:'Compare feedwater, steam and blowdown mass flows. Advance the fictional time and observe the calculated inventory change; do not infer actual drum level from mass alone.'},
 {id:'load',title:'03 · Steam demand observation',r:{steam:24,steamValve:86},prompt:'Compare steam-flow and valve-travel observations with feedwater. The independent pressure and temperature observations are not calculated from these flows.'},
 {id:'bias',title:'04 · Level transmitter bias',r:{levelBias:8},prompt:'Compare the simulated inventory reference with an independently biased level indication. A difference is evidence for review, not a root-cause diagnosis.'},
 {id:'missing',title:'05 · Level signal unavailable',r:{levelSignal:false},prompt:'The transmitter PV is unavailable, while the simulated inventory reference remains observed. Missing data must not become zero.'},
 {id:'vacuum',title:'06 · Condenser pressure observation',r:{condenserPressure:.23},prompt:'Compare absolute condenser pressure with the baseline. A rise is a different observation, not proof of cooling-water or vacuum-pump failure.'},
 {id:'speed',title:'07 · Turbine speed and vibration',r:{speed:2850,vibration:5.1},prompt:'Compare rotational speed and vibration as independent fictional channels; the example defines no machine alarm or trip limit.'},
 {id:'pump',title:'08 · Feedwater pump recorded stopped',r:{pump:false,feed:0,feedValve:0},prompt:'Observe reported pump state, zero feedwater flow, valve travel and inventory trend as separate signals. This is not a shutdown or restart procedure.'},
 {id:'valve',title:'09 · Steam valve position and flow',r:{steamValve:45,steam:11},prompt:'Compare valve travel and measured mass flow. The fictional samples do not imply a valve characteristic or an actual steam demand calculation.'}
];
const fmt=(v,u,d=1)=>Number.isFinite(v)?v.toFixed(d)+' '+u:'Not observed';
const level=r=>100*r.inventory/CAPACITY;
const measured=r=>r.levelSignal?level(r)+r.levelBias:null;
const balance=r=>r.feed-r.steam-r.blowdown;
const advance=(r,dt)=>({...r,time:r.time+dt,inventory:clamp(r.inventory+balance(r)*dt,0,CAPACITY)});
const tags=[
 {id:'feed',tag:'FT-501',label:'Feedwater mass flow',at:V(-5.1,1.45,1.1),group:'water',read:r=>fmt(r.feed,'kg/s'),desc:'Independent feedwater mass-flow sample; the model uses it in the simplified water inventory balance.',ref:'a201'},
 {id:'pump',tag:'P-501',label:'Feedwater pump recorded state',at:V(-3.8,.97,2.0),group:'water',read:r=>r.pump?'RUNNING':'STOPPED',desc:'Fictional recorded pump status. It is not a permissive, command or startup instruction.',ref:'a246'},
 {id:'lv',tag:'LV-501',label:'Feedwater control valve travel',at:V(-4.7,2.0,-.1),group:'water',read:r=>fmt(r.feedValve,'%'),desc:'Recorded valve travel. No linear relationship between travel and measured flow is assumed.',ref:'a72'},
 {id:'drum',tag:'DR-501',label:'Drum liquid inventory reference',at:V(-3.25,4.9,-.6),group:'boiler',read:r=>fmt(level(r),'%',1),desc:'Normalized liquid inventory reference on a fictional 10,000 kg scale. Real drum geometric level is not inferred from this mass balance.',ref:'a304'},
 {id:'lt',tag:'LT-501',label:'Drum level indication',at:V(-4.6,4.65,.1),group:'boiler',read:r=>fmt(measured(r),'%',1),desc:'Independent indicated level can be biased or unavailable. A missing signal is not zero.',ref:'a28'},
 {id:'pt',tag:'PT-501',label:'Steam drum pressure',at:V(-2.6,5.15,-.55),group:'boiler',read:r=>fmt(r.drumPressure,'bar g'),desc:'Independent fictional gauge-pressure observation; no pressure operating limit or thermodynamic property is calculated.',ref:'a23'},
 {id:'tt',tag:'TT-501',label:'Superheated main steam temperature',at:V(-.5,3.7,-1.05),group:'steam',read:r=>fmt(r.steamTemp,'°C',0),desc:'Independent main steam temperature sample. Compare the tap location and measurement basis.',ref:'w10'},
 {id:'ft',tag:'FT-502',label:'Main steam mass flow',at:V(.75,3.9,-.75),group:'steam',read:r=>fmt(r.steam,'kg/s'),desc:'Fictional steam mass-flow observation used in the simplified inventory balance.',ref:'a201'},
 {id:'sv',tag:'TV-501',label:'Steam admission valve travel',at:V(2.1,3.4,-.65),group:'steam',read:r=>fmt(r.steamValve,'%'),desc:'Recorded travel is independent of steam flow and turbine speed.',ref:'a72'},
 {id:'speed',tag:'ST-501',label:'Turbine speed observation',at:V(3.63,2.32,-.15),group:'turbine',read:r=>fmt(r.speed,'rpm',0),desc:'Fictional rotational speed; no rated, overspeed, startup or critical-speed limit is asserted.',ref:'a247'},
 {id:'vib',tag:'VT-501',label:'Turbine bearing vibration',at:V(4.7,2.15,-.15),group:'turbine',read:r=>fmt(r.vibration,'mm/s'),desc:'Independent sample velocity amplitude. Compare machine speed, sensor position and documented measurement basis.',ref:'a245'},
 {id:'cond',tag:'PT-502',label:'Condenser absolute pressure',at:V(3.9,1.75,2.1),group:'water',read:r=>fmt(r.condenserPressure,'bar abs',2),desc:'Absolute pressure sample, never interchangeable with gauge pressure.',ref:'a23'},
 {id:'bd',tag:'FT-503',label:'Blowdown mass-flow observation',at:V(-1.9,1.05,1.75),group:'boiler',read:r=>fmt(r.blowdown,'kg/s'),desc:'Recorded modeled mass leaving the drum water inventory. No valve or blowdown operating procedure is simulated.',ref:'a201'}
];
const paths=[
 {key:'water',color:c.teal,points:[V(3.3,.76,2.3),V(2.1,.76,2.3),V(2.1,.76,2.9),V(-.3,.76,2.9),V(-.3,1.4,1.9),V(-3.2,1.4,1.9),V(-4.0,1.05,1.9),V(-5.1,1.05,1.9),V(-5.1,1.05,-.05),V(-5.1,3.9,-.05),V(-4.25,4.45,-.45)]},
 {key:'steam',color:c.warm,points:[V(-2.3,4.45,-.6),V(-1.8,4.45,-.6),V(-1.8,3.44,-1.1),V(-.5,3.44,-1.1),V(-.5,3.45,-.65),V(2.2,3.45,-.65),V(2.2,1.75,-.15),V(2.75,1.75,-.15)]},
 {key:'exhaust',color:c.silver,points:[V(3.2,1.4,-.15),V(3.2,.98,-.15),V(3.2,.98,2.1)]},
 {key:'blowdown',color:c.gold,points:[V(-3.0,3.9,-.55),V(-3.0,.7,-.55),V(-1.9,.7,1.75)]}
];
function trace(f,points,r=.09,color=c.teal){for(let i=1;i<points.length;i++){pipe(f,points[i-1],points[i],r,color);if(i<points.length-1)ellipsoid(f,...points[i],r,r,r,color,10,5);}}
function instrument(f,x,y,z,color=c.blue){cyl(f,V(x,y-.28,z),V(x,y-.1,z),.045,c.silver,12);cyl(f,V(x,y-.1,z),V(x,y+.08,z),.12,color,16);}
function valve(f,a,b){cyl(f,a,b,.16,c.green,22);const m=mul(add(a,b),.5);ellipsoid(f,...m,.26,.22,.23,c.green,22,9);const axis=unit(sub(b,a));for(const p of [a,b])flange(f,p,axis,.22);cyl(f,m,add(m,V(0,.45,0)),.065,c.steel,16);for(const x of [-.16,.16])box(f,m[0]+x,m[1]+.34,m[2],.065,.32,.12,c.dark);ellipsoid(f,...add(m,V(0,.56,0)),.31,.12,.31,c.green,24,8);}
function vessel(f,x,y,z,len,r,color){cyl(f,V(x-len/2,y,z),V(x+len/2,y,z),r,color,32);for(const q of [x-len/2,x+len/2]){ellipsoid(f,q,y,z,r*.38,r,r,color,24,8);cyl(f,V(q-.03,y,z),V(q+.03,y,z),r+.032,c.silver,28);for(let n=0;n<12;n++){let a=n*Math.PI/6;box(f,q,y+Math.cos(a)*(r+.013),z+Math.sin(a)*(r+.013),.065,.035,.035,c.dark);}}}
function geometry(){const f=[];
 box(f,0,.1,0,12.2,.2,6.7,c.dark);for(const x of [-5.4,0,5.4])for(const z of [-2.7,2.7])box(f,x,.03,z,.42,.12,.42,c.steel);
 // Boiler house: water-tube banks exposed on a cut-away face instead of opaque decoration.
 for(const x of [-5.0,-2.0])for(const z of [-1.7,.65])box(f,x,2.05,z,.16,3.85,.16,c.steel);
 box(f,-3.5,.43,-.55,3.25,.43,2.65,c.pad);box(f,-3.5,2.0,-1.65,3.1,3.2,.18,c.dark);
 box(f,-3.5,3.65,-.55,3.15,.15,2.60,c.steel);box(f,-3.5,2.01,.62,3.1,.10,.12,c.steel);
 for(let i=0;i<9;i++){let x=-4.66+i*.29;trace(f,[V(x,1.05,.42),V(x,3.1,.42),V(x,3.60,-.45)],.065,c.steel);}
 box(f,-3.5,1.40,-.45,2.92,1.20,1.62,c.heat);box(f,-3.5,1.40,.39,2.8,.69,.045,c.dark);
 vessel(f,-3.5,4.45,-.55,2.72,.50,c.steel);vessel(f,-3.5,.75,-.55,2.58,.31,c.steel);
 box(f,-4.48,4.46,.02,.17,.74,.09,c.dark);box(f,-4.48,4.46,.075,.09,.67,.025,c.silver);
 // Economizer and superheater banks, flue stack and duct.
 box(f,-5.38,2.65,-1.15,.64,2.2,1.15,c.blue);for(let i=0;i<6;i++)cyl(f,V(-5.73,1.75+i*.30,-.64),V(-5.03,1.75+i*.30,-.64),.09,c.silver,16);
 box(f,-1.15,3.25,-1.35,1.25,.78,.96,c.dark);
 for(let i=0;i<5;i++)trace(f,[V(-1.67,2.99+i*.14,-.86),V(-.63,2.99+i*.14,-.86)],.055,c.silver);
 box(f,-5.15,3.70,-1.6,.85,.55,.70,c.dark);cyl(f,V(-5.15,3.80,-1.6),V(-5.15,5.35,-1.6),.30,c.steel,28);cyl(f,V(-5.15,5.27,-1.6),V(-5.15,5.40,-1.6),.34,c.dark,24);
 // Structural platforms, stairs and railings are original contextual equipment, not a site layout.
 box(f,-3.5,3.82,.98,3.35,.12,.6,c.pad);for(const x of [-5.08,-4.28,-3.5,-2.72,-1.92]){cyl(f,V(x,3.88,1.29),V(x,4.64,1.29),.035,c.silver,12);}
 for(const y of [4.26,4.62])pipe(f,V(-5.1,y,1.29),V(-1.90,y,1.29),.037,c.silver);
 for(const x of [-5.0,-4.72])pipe(f,V(x,.3,.94),V(x,3.82,.94),.036,c.silver);for(let k=0;k<13;k++)pipe(f,V(-5.0,.36+k*.265,.94),V(-4.72,.36+k*.265,.94),.026,c.silver);
 for(const x of [-1.9,.1])for(const z of [-.65,.4]){box(f,x,.12,z,.4,.12,.4,c.steel);box(f,x,1.65,z,.13,3.0,.13,c.dark);}box(f,-.9,3.15,-.65,2.1,.12,.14,c.dark);
 // Fictional combustion fan and duct do not simulate fuel / burner operation.
 cyl(f,V(-4.82,.83,-2.19),V(-4.1,.83,-2.19),.33,c.blue,24);box(f,-3.85,1.02,-2.19,.54,.5,.50,c.dark);box(f,-3.59,1.28,-1.85,.42,.52,.70,c.steel);
 // Turbine casing with stepped sections, visible ribs, generator and shaft alignment.
 box(f,3.75,.37,-.15,4.1,.35,1.9,c.pad);
 for(const [a,b,r] of [[2.50,3.10,.38],[3.10,3.67,.58],[3.67,4.24,.69]]){cyl(f,V(a,1.36,-.15),V(b,1.36,-.15),r,c.steel,32);cyl(f,V(b-.05,1.36,-.15),V(b+.02,1.36,-.15),r+.04,c.silver,28);}
 cyl(f,V(2.24,1.36,-.15),V(5.72,1.36,-.15),.14,c.silver,24);cyl(f,V(4.58,1.36,-.15),V(5.57,1.36,-.15),.48,c.blue,30);
 for(let i=0;i<7;i++)cyl(f,V(4.64+i*.12,1.36,-.15),V(4.67+i*.12,1.36,-.15),.51,c.steel,24);
 box(f,3.12,.69,-.15,.6,.55,.72,c.dark);box(f,4.35,.69,-.15,.6,.55,.72,c.dark);
 // Turbine split-line flange, bolted casings, external bearing housings and coupling guard.
 box(f,3.30,1.36,-.15,1.45,.12,1.42,c.dark);for(const x of [2.78,3.04,3.33,3.62,3.91])for(const z of [-.72,.42])cyl(f,V(x,1.37,z),V(x,1.46,z),.047,c.silver,12);
 for(const [x,r] of [[2.43,.24],[4.34,.26]]){cyl(f,V(x-.14,1.36,-.15),V(x+.14,1.36,-.15),r,c.green,24);box(f,x,.97,-.15,.35,.45,.56,c.dark);}
 cyl(f,V(4.35,1.36,-.15),V(4.56,1.36,-.15),.23,c.gold,22);box(f,5.10,1.86,-.15,.54,.18,.38,c.dark);box(f,5.10,1.97,-.15,.31,.04,.27,c.silver);
 // Surface condenser and condensate return; deaerator vessel on legs, feedwater pump.
 box(f,3.55,.38,2.1,2.1,.27,1.3,c.pad);vessel(f,3.55,.98,2.1,1.84,.42,c.steel);
 for(const x of [2.66,4.46])cyl(f,V(x-.035,.98,2.1),V(x+.035,.98,2.1),.48,c.blue,26);
 vessel(f,-.7,1.79,2.25,2.25,.42,c.steel);cyl(f,V(-.73,2.20,2.25),V(-.73,2.85,2.25),.30,c.steel,28);
 for(const x of [-1.5,.1])box(f,x,.86,2.25,.16,1.1,.35,c.dark);
 box(f,-3.78,.4,1.92,1.7,.24,.85,c.pad);cyl(f,V(-4.31,.83,1.92),V(-3.63,.83,1.92),.29,c.green,26);cyl(f,V(-3.58,.83,1.92),V(-3.28,.83,1.92),.37,c.blue,26);cyl(f,V(-3.28,.83,1.92),V(-3.12,.83,1.92),.16,c.steel,18);
 box(f,1.15,.30,2.80,.85,.22,.55,c.pad);cyl(f,V(.84,.68,2.8),V(1.55,.68,2.8),.23,c.green,24);
 for(const p of paths)trace(f,p.points,p.key==='exhaust'?.14:.09,p.color);
 valve(f,V(-5.1,2.0,-.05),V(-5.1,2.32,-.05));valve(f,V(1.78,3.45,-.65),V(2.12,3.45,-.65));
 for(const t of tags.filter(t=>!['drum','pump'].includes(t.id)))instrument(f,...t.at,t.group==='steam'?c.gold:c.blue);
 // Condenser waterbox connections, condensate supports and a small labeled cooling-water branch.
 for(const x of [3.1,4.0]){pipe(f,V(x,.83,2.1),V(x,.83,2.96),.115,c.blue);flange(f,V(x,.83,2.90),V(0,0,1),.16);}
 for(const x of [-2.9,-.6,1.6,4.7]){box(f,x,.36,2.9,.09,.58,.09,c.dark);box(f,x,.17,2.9,.28,.08,.22,c.silver);}
 // Cable tray and enclosure are conceptual instrument context.
 box(f,5.65,1.25,2.2,.56,1.8,.56,c.dark);box(f,5.65,1.6,2.505,.40,.45,.045,c.blue);
 for(let i=0;i<3;i++)box(f,5.47+i*.18,1.15,2.51,.07,.07,.04,c.green);
 return f;
}
function mount(parent,ctx){
 const root=document.createElement('section');root.className='plantScene boilerScene';root.setAttribute('aria-label','Steam cycle instrumentation training');parent.append(root);
 const node=(p,tag,cl='',text='')=>{const e=document.createElement(tag);if(cl)e.className=cl;if(text)e.textContent=text;p.append(e);return e;};
 const btn=(p,text,aria,fn)=>{const e=node(p,'button','chip',text);e.type='button';e.setAttribute('aria-label',aria);e.onclick=fn;return e;};
 let yaw=.35,pitch=.39,distance=18,autoFit=true,frame=0,expanded=false,selected='drum',reading={...initial},gpu=null,gpuCanvas=null,gpuSequence=0,dead=false,region='all',ticking=null,walkIndex=-1,history=[{...initial}];
 const intro=node(root,'div','lubeIntro');node(intro,'div','plantLessonKicker','STEAM GENERATION · ROTATING MACHINERY');node(intro,'h3','','Boiler & Steam Turbine | Interactive Plant');node(intro,'p','','Explore the water and steam path, instrument observations and a simplified inventory model. Fictional training only; no plant connection or operating procedure.');
 const tools=node(root,'div','plantSceneTools');btn(tools,'↶','Orbit steam plant left',()=>{yaw-=.22;queue();});btn(tools,'↷','Orbit steam plant right',()=>{yaw+=.22;queue();});btn(tools,'−','Zoom steam plant out',()=>{autoFit=false;distance=clamp(distance*1.12,5,45);queue();});btn(tools,'+','Zoom steam plant in',()=>{autoFit=false;distance=clamp(distance*.88,5,45);queue();});btn(tools,'Reset view','Reset steam plant view',()=>{yaw=.35;pitch=.39;autoFit=true;queue();});
 const expand=btn(tools,'Full view','Expand steam plant view',()=>{expanded=!expanded;autoFit=true;root.classList.toggle('plantExpanded',expanded);expand.textContent=expanded?'Close view':'Full view';expand.setAttribute('aria-label',expanded?'Close steam plant view':'Expand steam plant view');queue();});
 const rendererBar=node(root,'div','lubeRendererBar'),standard=btn(rendererBar,'Standard 3D','Use standard steam renderer',()=>classic('Standard 3D — no GPU download required.')),enhanced=btn(rendererBar,'Enhanced 3D','Use enhanced steam renderer',()=>enableGPU());
 standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');const renderStatus=node(rendererBar,'span','lubeRenderStatus','Standard 3D — GPU preview available on demand.');renderStatus.setAttribute('role','status');root.dataset.renderer='canvas';root.dataset.gpuStatus='idle';
 const course=node(root,'div','plantLessonSelector'),bar=node(course,'div','plantLessonBar'),lesson=node(bar,'select');lesson.setAttribute('aria-label','Steam cycle lesson');for(const l of LESSONS){const o=node(lesson,'option','',l.title);o.value=l.id;}const prompt=node(course,'p','plantPIDTerms',LESSONS[0].prompt);
 const filter=node(root,'div','boilerZones');node(filter,'span','','SCENE TAGS');const zoneBtns=new Map();
 for(const [id,label] of [['all','Overview'],['boiler','Boiler'],['water','Water / condensate'],['steam','Main steam'],['turbine','Turbine']]){const b=btn(filter,label,'Show '+label+' tags',()=>{region=id;autoFit=true;if(id!=='all'&&!tags.some(t=>t.id===selected&&t.group===id))selected=tags.find(t=>t.group===id).id;show();queue();});zoneBtns.set(id,b);}
 const WALK=[
 ['water','cond','01 · Condenser','Follow exhaust steam to the condenser; the condensate return begins here. Compare absolute pressure.'],
 ['water','feed','02 · Deaerator / feedwater','Identify the return vessel and feedwater flow path. The drawing does not represent dissolved oxygen removal quantitatively.'],
 ['water','pump','03 · Feedwater pump / economizer','Observe pump sample status and flow through the economizer before the drum.'],
 ['boiler','drum','04 · Drum and water tubes','Compare fictional liquid inventory, indicated level and drum pressure.'],
 ['steam','tt','05 · Superheater and main steam','Identify steam temperature and mass-flow measurements before the admission valve.'],
 ['turbine','speed','06 · Turbine and generator','Observe shaft speed and bearing vibration as distinct measurements.'],
 ['water','cond','07 · Condensate return','Trace the return cycle and review condenser pressure. No operator action is performed.']
 ];
 const walk=node(root,'div','boilerWalk'),walkText=node(walk,'div'),walkTitle=node(walkText,'strong','','Cycle walkthrough'),walkDescription=node(walkText,'small','','Follow the equipment in process-flow order.');const walkButtons=node(walk,'div','boilerWalkButtons');
 const walkPrev=btn(walkButtons,'‹','Previous steam path stage',()=>walkTo(walkIndex-1)),walkNext=btn(walkButtons,'Next stage ›','Next steam path stage',()=>walkTo(walkIndex+1));walkPrev.disabled=true;
 const walkStart=btn(walkButtons,'Start sequence','Start steam path walkthrough',()=>walkTo(0));
 function walkTo(n){if(n<0||n>=WALK.length)return;walkIndex=n;const [group,id,heading,explain]=WALK[n];region=group;selected=id;autoFit=true;walkTitle.textContent=heading;walkDescription.textContent=explain;walkPrev.disabled=n===0;walkNext.disabled=n===WALK.length-1;root.dataset.walkStage=String(n+1);show();queue();}
 const viewport=node(root,'div','plantViewport'),canvas=node(viewport,'canvas','plantCanvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Original 3D steam drum, water tube boiler, economizer, superheater, turbine generator, condenser and return feedwater loop; drag to orbit');
 const tagLayer=node(viewport,'div','plantTags'),tagNodes=new Map();
 for(const t of tags){let b=btn(tagLayer,t.tag,'Inspect steam '+t.tag,()=>{selected=t.id;show();queue();});b.className='plantTag';node(b,'small','plantTagValue');tagNodes.set(t.id,b);}
 const legend=node(viewport,'div','boilerLegend');for(const [cls,label] of [['water','Feedwater / condensate'],['steam','Steam / blowdown'],['exhaust','Turbine exhaust']]){const item=node(legend,'span','boilerLegendItem');node(item,'i',cls);node(item,'small','',label);}const zoneTitle=node(viewport,'div','boilerZoneTitle','COMPLETE STEAM CYCLE');
 const equipment=node(root,'div','boilerEquipment');node(equipment,'span','','SCENE EQUIPMENT');for(const [label,group,id] of [['Feedwater pump','water','pump'],['Economizer / feedwater','water','feed'],['Water-tube boiler / drum','boiler','drum'],['Superheater','steam','tt'],['Admission valve','steam','sv'],['Turbine / generator','turbine','speed'],['Condenser','water','cond'],['Deaerator / return','water','feed']])btn(equipment,label,'Inspect '+label,()=>{region=group;selected=id;autoFit=true;show();queue();});
 const readouts=node(root,'div','boilerReadouts');const metrics=new Map();for(const t of tags){const b=btn(readouts,'','Read '+t.tag+' '+t.label,()=>{selected=t.id;region=t.group;autoFit=true;show();queue();});b.className='boilerReading';node(b,'small','',t.tag+' · '+t.label);metrics.set(t.id,node(b,'strong','','—'));}
 const info=node(root,'div','plantSceneInfo'),inner=node(info,'div'),title=node(inner,'h3'),value=node(inner,'strong','plantReadout'),desc=node(inner,'p');
 btn(info,'Related reference','Open selected steam reference',()=>ctx.openReference(tags.find(t=>t.id===selected).ref));
 const results=node(root,'div','lubeReadouts');
 const metric=(name,key)=>{const d=node(results,'div','lubeMetric');node(d,'small','',name);const v=node(d,'strong','','—');v.dataset.steamMetric=key;return v;};
 const time=metric('Simulated time','time'),net=metric('Net inventory mass flow','net'),mass=metric('Liquid inventory model','inventory'),signal=metric('Indication minus reference','residual');
 const actions=node(root,'div','boilerActions');
 const step=dt=>{reading=advance(reading,dt);history.push({...reading});if(history.length>90)history.shift();show();queue();};
 btn(actions,'+10 s','Advance steam model 10 seconds',()=>step(10));btn(actions,'+60 s','Advance steam model 60 seconds',()=>step(60));
 const run=btn(actions,'Run model','Run or pause steam model',()=>{if(ticking){clearInterval(ticking);ticking=null;}else ticking=setInterval(()=>{if(!root.isConnected){clearInterval(ticking);ticking=null;return;}step(5);},1000);show();});
 btn(actions,'Reset lesson','Reset steam model',()=>apply('cycle'));
 const trend=node(root,'div','boilerTrend');node(trend,'h3','','Drum inventory and LT indication');const trendCaption=node(trend,'small','','Fictional normalized inventory (%) and indicated value (%); a gap represents an unavailable PV.');
 const trendCanvas=node(trend,'canvas','boilerTrendCanvas');trendCanvas.setAttribute('role','img');trendCanvas.setAttribute('aria-label','Trend of normalized drum inventory and level indication over simulated time');
 function plot(){const rect=trendCanvas.getBoundingClientRect(),w=rect.width,h=rect.height;if(w<20||h<20)return;const d=Math.min(2,devicePixelRatio||1);trendCanvas.width=Math.round(w*d);trendCanvas.height=Math.round(h*d);const q=trendCanvas.getContext('2d');q.setTransform(d,0,0,d,0,0);q.clearRect(0,0,w,h);q.fillStyle='#112b35';q.fillRect(0,0,w,h);const L=36,T=12,R=w-14,B=h-22,minT=history[0].time,maxT=Math.max(minT+60,history[history.length-1].time);const values=history.map(measured).filter(Number.isFinite),low=Math.min(0,Math.floor(Math.min(0,...values)/25)*25),high=Math.max(100,Math.ceil(Math.max(100,...values)/25)*25);const X=t=>L+(R-L)*(t-minT)/(maxT-minT),Y=v=>B-(B-T)*(v-low)/(high-low);q.font='10px system-ui';q.fillStyle='#a6cbd4';q.strokeStyle='#54717c66';for(let v=low;v<=high;v+=25){let y=Y(v);q.beginPath();q.moveTo(L,y);q.lineTo(R,y);q.stroke();q.fillText(String(v),3,y+3);}q.fillText(minT+' s',L,B+15);q.fillText(maxT+' s',Math.max(L,R-44),B+15);for(const [getter,color] of [[level,'#71e6d6'],[measured,'#f4c771']]){q.strokeStyle=color;q.fillStyle=color;q.lineWidth=2;q.beginPath();let open=false;for(const r of history){const v=getter(r);if(!Number.isFinite(v)){open=false;continue;}const x=X(r.time),y=Y(v);if(open)q.lineTo(x,y);else q.moveTo(x,y);open=true;}q.stroke();for(const r of history){const v=getter(r);if(Number.isFinite(v)){q.beginPath();q.arc(X(r.time),Y(v),2,0,Math.PI*2);q.fill();}}}root.dataset.trendSamples=String(history.length);}
 const opts=node(root,'details','boilerInputsBox');node(opts,'summary','','Adjust fictional observations');const inputs=node(opts,'div','lubeInputs'),fields={};
 for(const [key,label,lo,hi,st] of [['feed','Feedwater (kg/s)',0,40,.1],['steam','Main steam (kg/s)',0,40,.1],['blowdown','Blowdown (kg/s)',0,5,.1],['feedValve','Feedwater valve (%)',0,100,1],['steamValve','Steam valve (%)',0,100,1],['drumPressure','Drum pressure (bar g)',0,80,.1],['steamTemp','Main steam (°C)',100,600,1],['condenserPressure','Condenser (bar abs)',.01,1,.01],['speed','Turbine speed (rpm)',0,5000,10],['vibration','Vibration (mm/s)',0,20,.1],['levelBias','Indication bias (pp)',-20,20,.1]]){const d=node(inputs,'label','lubeField');node(d,'span','',label);const a=node(d,'input');a.type='number';a.min=lo;a.max=hi;a.step=st;a.setAttribute('aria-label',label);fields[key]={a,lo,hi};a.onchange=()=>{let v=Number(a.value);if(a.value.trim()&&Number.isFinite(v)&&v>=lo&&v<=hi){reading[key]=v;a.removeAttribute('aria-invalid');show();queue();}else{a.setAttribute('aria-invalid','true');a.value=reading[key];}};}
 const check=(label,key)=>{const d=node(inputs,'label','lubeField');node(d,'span','',label);const a=node(d,'input');a.type='checkbox';a.setAttribute('aria-label',label);a.onchange=()=>{reading[key]=a.checked;show();queue();};fields[key]={a,boolean:true};};check('Recorded pump running','pump');check('Level signal observed','levelSignal');
 const note=node(root,'p','loopNote','Model: inventory at each step equals prior inventory plus (feedwater − steam − blowdown) × time; saturated at the fictional 0–10,000 kg boundaries. Level reference represents normalized inventory, not real geometric drum level. Pressure, temperature, vibration and speed are independent observations; no heat balance, burner management or protection settings.');
 const refs=node(root,'div','boilerRefs');for(const [label,url] of [['U.S. DOE — Industrial Steam System Sourcebook','https://www.energy.gov/sites/default/files/2014/05/f15/steamsourcebook.pdf'],['Spirax Sarco — Steam and condensate loop','https://www.spiraxsarco.com/learn-about-steam/introduction/the-steam-and-condensate-loop'],['Spirax Sarco — Boiler water levels','https://www.spiraxsarco.com/learn-about-steam/the-boiler-house/water-levels-in-steam-boilers']]){let a=node(refs,'a','ref',label+' ↗');a.href=url;a.target='_blank';a.rel='noopener noreferrer';}
 function show(){const t=tags.find(t=>t.id===selected);title.textContent=t.tag+' · '+t.label;value.textContent=t.read(reading);desc.textContent=t.desc;
  for(const a of tags){const b=tagNodes.get(a.id);b.querySelector('.plantTagValue').textContent=a.read(reading);b.setAttribute('aria-pressed',String(a.id===selected));const visible=region==='all'?['feed','drum','lt','pt','ft','speed','cond','pump'].includes(a.id)||a.id===selected:a.group===region;b.hidden=!visible;metrics.get(a.id).textContent=a.read(reading);}
  for(const [id,b] of zoneBtns)b.setAttribute('aria-pressed',String(region===id));zoneTitle.textContent=({all:'COMPLETE STEAM CYCLE',boiler:'BOILER / DRUM',water:'WATER / CONDENSATE',steam:'MAIN STEAM / SUPERHEATER',turbine:'TURBINE / GENERATOR'})[region];
  time.textContent=fmt(reading.time,'s',0);mass.textContent=fmt(reading.inventory,'kg',1);net.textContent=fmt(balance(reading),'kg/s');signal.textContent=fmt(reading.levelSignal?reading.levelBias:null,'pp');
  root.dataset.inventory=String(reading.inventory);root.dataset.time=String(reading.time);root.dataset.netFlow=String(balance(reading));root.dataset.signal=reading.levelSignal?'observed':'unavailable';run.textContent=ticking?'Pause model':'Run model';run.setAttribute('aria-pressed',String(!!ticking));
  for(const [k,f] of Object.entries(fields)){if(f.boolean)f.a.checked=reading[k];else if(document.activeElement!==f.a)f.a.value=reading[k];}if(history.length&&history[history.length-1].time===reading.time)history[history.length-1]={...reading};plot();
 }
 function apply(id){if(ticking){clearInterval(ticking);ticking=null;}const l=LESSONS.find(a=>a.id===id)||LESSONS[0];reading={...initial,...l.r};history=[{...reading}];lesson.value=l.id;prompt.textContent=l.prompt;region='all';autoFit=true;walkIndex=-1;walkTitle.textContent='Cycle walkthrough';walkDescription.textContent='Follow the equipment in process-flow order.';walkPrev.disabled=true;walkNext.disabled=false;delete root.dataset.walkStage;selected=l.id==='vacuum'?'cond':l.id==='speed'?'speed':l.id==='pump'?'pump':l.id==='valve'?'sv':'drum';show();queue();}
 lesson.onchange=()=>apply(lesson.value);
 const g=canvas.getContext('2d'),base=geometry();
 function releaseGPU(){if(gpu){gpu.dispose();gpu=null;}if(gpuCanvas){gpuCanvas.remove();gpuCanvas=null;}delete root.dataset.gpuTriangles;delete root.dataset.gpuRevision;delete root.dataset.gpuEnvironment;viewport.classList.remove('gpuActive');}
 function classic(message){gpuSequence++;releaseGPU();root.dataset.renderer='canvas';root.dataset.gpuStatus=message?.includes('unavailable')?'unavailable':'idle';standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');enhanced.disabled=false;renderStatus.textContent=message||'Standard 3D.';if(root.isConnected)queue();}
 async function enableGPU(){if(gpu||enhanced.disabled||dead)return;const ticket=++gpuSequence;enhanced.disabled=true;root.dataset.gpuStatus='loading';renderStatus.textContent='Loading local enhanced renderer…';try{const module=await import('/lube-gpu.js');if(ticket!==gpuSequence||dead||!root.isConnected)return;const c=document.createElement('canvas');c.className='lubeGpuCanvas';c.setAttribute('aria-hidden','true');viewport.insertBefore(c,canvas);gpuCanvas=c;gpu=module.createOilRenderer(c,base,{profile:'boiler',onLost:()=>classic('Enhanced 3D unavailable — standard view retained.')});if(ticket!==gpuSequence||dead||!root.isConnected){releaseGPU();return;}viewport.classList.add('gpuActive');queue();}catch{if(ticket===gpuSequence&&!dead)classic('Enhanced 3D unavailable — standard view retained.');}}
 function shutdown(){if(dead)return;dead=true;if(ticking)clearInterval(ticking);ticking=null;gpuSequence++;releaseGPU();observer?.disconnect();trendObserver?.disconnect();lifeObserver?.disconnect();if(frame)cancelAnimationFrame(frame);frame=0;}
 const regions={all:[[-6.25,6.25],[0,5.55],[-3.35,3.35]],boiler:[[-5.9,-1.65],[0,5.55],[-2.85,1.40]],water:[[-5.65,4.98],[0,3.05],[.65,3.35]],steam:[[-2.50,2.65],[1.3,4.8],[-1.9,.10]],turbine:[[2.1,5.90],[0,2.65],[-1.25,1.0]]};
 function framedCamera(d,w,h){const bounds=[],r=regions[region],center=V(...r.map(a=>(a[0]+a[1])/2));for(const x of r[0])for(const y of r[1])for(const z of r[2])bounds.push(V(x,y,z));const cam=engine.camera(yaw,pitch,d);cam.pos=add(cam.pos,sub(center,V(-.1,1.72,0)));const q=bounds.map(v=>engine.project(v,cam,w,h));if(q.some(v=>!v))return null;const x0=Math.min(...q.map(v=>v.x)),x1=Math.max(...q.map(v=>v.x)),y0=Math.min(...q.map(v=>v.y)),y1=Math.max(...q.map(v=>v.y));return {cam,x0,x1,y0,y1};}
 function fit(w,h){let d=region==='all'?12:6;while(d<45){const f=framedCamera(d,w,h);if(f&&f.x1-f.x0<=w*.86&&f.y1-f.y0<=h*.78)return d;d*=1.06;}return 45;}
 function draw(){frame=0;if(!root.isConnected){shutdown();return;}if(!g)return;const b=viewport.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;let dpi=Math.min(2,devicePixelRatio||1);if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);}g.setTransform(dpi,0,0,dpi,0,0);g.clearRect(0,0,w,h);
   if(autoFit)distance=fit(w,h);root.dataset.cameraRegion=region;root.dataset.cameraDistance=distance.toFixed(2);const frameBounds=framedCamera(distance,w,h);if(!frameBounds)return;const {cam,x0,x1,y0,y1}=frameBounds,dx=w*.50-(x0+x1)/2,dy=h*.52-(y0+y1)/2;
   const P=v=>{const p=engine.project(v,cam,w,h);return p?{x:p.x+dx,y:p.y+dy,z:p.z}:null},faces=base.slice();
   root.dataset.boilerWidthRatio=((x1-x0)/w).toFixed(3);root.dataset.boilerHeightRatio=((y1-y0)/h).toFixed(3);root.dataset.boilerFit=String(autoFit);
   if(level(reading)>0){let ht=level(reading)/100*.66;box(faces,-4.48,4.13+ht/2,.093,.085,ht,.025,c.teal);}
   box(faces,-3.78,1.16,1.92,.15,.11,.18,reading.pump?c.green:c.gold);
   let drawnFaces=faces.length,enhancedFrame=false;
   if(gpu){try{const stats=gpu.render({frame:cam,w,h,dx,dy,dynamicFaces:faces.slice(base.length),pixelRatio:dpi});if(!stats.rendered||stats.triangles<100)throw Error('empty GPU draw');root.dataset.renderer='webgl-pbr';root.dataset.gpuStatus='ready';root.dataset.gpuTriangles=String(stats.triangles);root.dataset.gpuRevision=stats.revision;root.dataset.gpuEnvironment=String(stats.environment);standard.setAttribute('aria-pressed','false');enhanced.setAttribute('aria-pressed','true');enhanced.disabled=false;if(renderStatus.textContent!=='Enhanced 3D · physically based materials & depth shadows')renderStatus.textContent='Enhanced 3D · physically based materials & depth shadows';enhancedFrame=true;}catch{classic('Enhanced 3D unavailable — standard view retained.');}}
   if(!enhancedFrame){const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#102833');grad.addColorStop(1,'#4d6b73');g.fillStyle=grad;g.fillRect(0,0,w,h);
   function poly(ps,color){const q=ps.map(P);if(q.some(p=>!p))return;g.beginPath();q.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=color;g.fill();}
   poly([V(-7,0,-4),V(7,0,-4),V(7,0,4),V(-7,0,4)],'#627a81');
   for(let x=-6;x<=6;x++){const a=P(V(x,.005,-4)),b=P(V(x,.005,4));if(a&&b){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle='#a0b5b62b';g.stroke();}}
   const projected=[];for(const f of faces){const coords=f.points.map(P);if(coords.some(x=>!x))continue;projected.push({f,coords,z:coords.reduce((a,x)=>a+x.z,0)/coords.length});}projected.sort((a,b)=>b.z-a.z);
   const light=unit(V(-.4,.9,.55));for(const {f,coords} of projected){const center=f.points.reduce((a,b)=>add(a,b),V()).map(n=>n/f.points.length),view=unit(sub(cam.pos,center)),n=dot(f.normal,view)<0?mul(f.normal,-1):f.normal,half=unit(add(light,view));const shade=.64+.41*Math.max(0,dot(n,light)),spec=.21*Math.pow(Math.max(0,dot(n,half)),18),rgb=f.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();coords.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='rgb('+rgb.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.35;g.stroke();}drawnFaces=projected.length;}
   const flows={water:reading.feed,steam:reading.steam,exhaust:reading.steam,blowdown:reading.blowdown};for(const path of paths){if(flows[path.key]<=0)continue;g.fillStyle=path.key==='steam'||path.key==='blowdown'?'#f9ce73':'#95f4e9';for(let j=1;j<path.points.length;j++){const a=P(path.points[j-1]),b=P(path.points[j]);if(!a||!b)continue;let vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy);if(len<22)continue;vx/=len;vy/=len;const x=a.x+(b.x-a.x)*.64,y=a.y+(b.y-a.y)*.64;g.beginPath();g.moveTo(x+vx*6,y+vy*6);g.lineTo(x-vx*5-vy*4,y-vy*5+vx*4);g.lineTo(x-vx*5+vy*4,y-vy*5-vx*4);g.closePath();g.fill();}}
   const used=[];for(const a of tags.map(t=>({t,p:P(t.at)})).filter(x=>x.p&&!tagNodes.get(x.t.id).hidden).sort((a,b)=>a.p.y-b.p.y)){const {t,p}=a,b=tagNodes.get(t.id),bw=b.offsetWidth||62,bh=b.offsetHeight||28;let x=clamp(p.x-bw/2,3,w-bw-3),y=clamp(p.y-bh-10,3,h-bh-3);for(let j=0;j<9&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++){const next=y+bh+5;if(next+bh>h-3){y=clamp(p.y-bh-10,3,h-bh-3);x=clamp(x+(j%2?1:-1)*(bw+6),3,w-bw-3);}else y=next;}used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#dcf4af':'#c3e4e7a0';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();}
   root.dataset.boilerFaces=String(drawnFaces);root.dataset.yaw=yaw.toFixed(3);
 }
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const pt=new Map();let start=1,zoom=distance;canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture?.(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];start=Math.hypot(a.x-b.x,a.y-b.y)||1;zoom=distance;}});
 canvas.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;const old=pt.get(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];autoFit=false;distance=clamp(zoom*start/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),5,45);}else{yaw-=(e.clientX-old.x)*.007;pitch=clamp(pitch+(e.clientY-old.y)*.006,.1,1.1);}queue();});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>pt.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();autoFit=false;distance=clamp(distance*Math.exp(e.deltaY*.0012),5,45);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;observer?.observe(viewport);const trendObserver=typeof ResizeObserver==='function'?new ResizeObserver(plot):null;trendObserver?.observe(trendCanvas);const lifeObserver=typeof MutationObserver==='function'?new MutationObserver(()=>{if(!root.isConnected)shutdown();}):null;lifeObserver?.observe(parent,{childList:true,subtree:false});show();queue();return root;
}
window.SA_BOILER_SCENE={mount,geometry,lessons:LESSONS,initial,level,measured,balance,advance};
})();
