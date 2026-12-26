/* Original conceptual oil-circulation measurement station. No real equipment connection or machine-specific limits. */
(function(){
'use strict';
const engine=window.SA_PLANT_SCENE;if(!engine?.primitives)return;
const {V,add,sub,mul,dot,unit,clamp,face,box,cyl,pipe,flange}=engine.primitives;
const c={steel:[154,179,186],silver:[209,223,224],dark:[48,74,84],blue:[48,99,128],green:[37,121,103],gold:[190,145,54],oil:[223,174,63],teal:[37,158,158],pad:[90,112,119]};
const LESSONS=[
 {id:'baseline',title:'Aligned circulation observations',r:{pump:'RUNNING',level:63,up:4.2,down:3.9,dp:.30,flow:24,oil:45,metal:68},prompt:'Compare two pressure observations with the independent differential reading. All three use the same fictional measurement basis and time.'},
 {id:'filter',title:'Higher filter differential observation',r:{pump:'RUNNING',level:61,up:4.3,down:3.2,dp:1.1,flow:20,oil:46,metal:71},prompt:'Compare differential pressure and recorded flow with the baseline. A change is evidence for review, not proof of a blocked filter or an instruction to operate equipment.'},
 {id:'mismatch',title:'Independent DP versus pressure difference',r:{pump:'RUNNING',level:63,up:4.2,down:3.9,dp:1.2,flow:24,oil:45,metal:68},prompt:'The independent differential indication differs from the arithmetic PT difference. Compare tap identity, pressure basis, timing and instrument evidence before attributing a cause.'},
 {id:'missing',title:'Missing pressure observation',r:{pump:'RUNNING',level:63,up:4.2,down:null,dp:.30,flow:24,oil:45,metal:68},prompt:'A missing downstream PT value means the calculated pressure difference cannot be established. Do not substitute zero; the recorded PDT value remains a separate observation.'},
 {id:'stopped',title:'Recorded pump stopped',r:{pump:'STOPPED',level:65,up:.1,down:.1,dp:0,flow:0,oil:42,metal:55},prompt:'A recorded pump state and zero flow are separate observations. No isolation, permissive, restart or mechanical condition can be inferred from this fictional snapshot.'},
 {id:'bearing',title:'Oil versus bearing metal temperature',r:{pump:'RUNNING',level:63,up:4.2,down:3.9,dp:.30,flow:24,oil:45,metal:88},prompt:'Compare oil supply temperature and bearing metal temperature as distinct channels. No universal alarm or safe temperature is asserted.'}
];
const fields=[
 ['level','Reservoir level sample','%',0,100,.1],
 ['up','Filter upstream pressure sample','bar g',-1,30,.1],
 ['down','Filter downstream pressure sample','bar g',-1,30,.1],
 ['dp','Independent filter differential sample','bar',-30,30,.01],
 ['flow','Supply flow sample','L/min',0,300,.1],
 ['oil','Oil supply temperature sample','°C',-30,200,.1],
 ['metal','Bearing metal temperature sample','°C',-30,250,.1]
];
const fmt=(v,unit,n=2)=>Number.isFinite(v)?Number(v.toFixed(n))+' '+unit:'Not observed';
const difference=r=>Number.isFinite(r.up)&&Number.isFinite(r.down)?r.up-r.down:null;
const residual=r=>Number.isFinite(r.dp)&&Number.isFinite(difference(r))?r.dp-difference(r):null;
const TAGS=[
 {id:'level',tag:'LT-401',label:'Reservoir liquid level',at:V(-3.55,1.91,.87),ref:'a29',read:r=>fmt(r.level,'%',1),desc:'Recorded level is a percentage of the illustrative scale. It is not an oil volume calculation or a minimum safe level.'},
 {id:'pump',tag:'P-401',label:'Recorded pump status',at:V(-1.98,1.04,-.80),ref:'a246',read:r=>r.pump||'Not observed',desc:'Sample status is an observation rather than a start/stop command. It does not establish actual flow, readiness or isolation.'},
 {id:'up',tag:'PT-401A',label:'Filter upstream pressure',at:V(-.85,2.22,-.40),ref:'a23',read:r=>fmt(r.up,'bar g'),desc:'Fictional gauge pressure at the upstream filter tap. Compare with a downstream observation using the same reference and time.'},
 {id:'down',tag:'PT-401B',label:'Filter downstream pressure',at:V(.57,2.22,-.40),ref:'a23',read:r=>fmt(r.down,'bar g'),desc:'Fictional gauge pressure at the downstream filter tap. Blank data remains not observed.'},
 {id:'dp',tag:'PDT-401',label:'Independent filter differential',at:V(-.12,2.60,-.95),ref:'a22',read:r=>fmt(r.dp,'bar'),desc:'Independent differential observation. Compare it with PT-401A minus PT-401B; agreement is not proof of calibration or condition.'},
 {id:'flow',tag:'FT-401',label:'Supply flow observation',at:V(2.16,1.78,-.10),ref:'a201',read:r=>fmt(r.flow,'L/min',1),desc:'Independent measured supply flow sample. Pump status and the drawn flow path do not establish actual oil flow.'},
 {id:'oil',tag:'TT-401A',label:'Supply oil temperature',at:V(1.27,1.95,.60),ref:'w10',read:r=>fmt(r.oil,'°C',1),desc:'Oil temperature at a fictional supply point, separate from bearing metal temperature.'},
 {id:'metal',tag:'TT-401B',label:'Bearing metal temperature',at:V(3.56,2.52,.10),ref:'a248',read:r=>fmt(r.metal,'°C',1),desc:'Separate bearing temperature sample. No OEM alarm or trip threshold is defined.'}
];
function trace(f,points,r=.08,color=c.oil){for(let i=1;i<points.length;i++)pipe(f,points[i-1],points[i],r,color);}
function sensor(f,x,y,z,color=c.blue){cyl(f,V(x,y-.38,z),V(x,y-.16,z),.04,c.silver,12);cyl(f,V(x,y-.16,z),V(x,y,z),.125,color,16);cyl(f,V(x,y,z),V(x,y+.08,z),.15,c.silver,16);}
function geometry(){const f=[];
 box(f,0,.10,0,8.5,.20,3.3,c.dark);
 for(const x of [-3.6,-.4,3.6])for(const z of [-1.35,1.35])box(f,x,.02,z,.30,.1,.28,c.steel);
 // Rectangular reservoir + side sight indicator, not a vessel design.
 box(f,-3.28,.88,.31,1.57,1.38,1.52,c.blue);box(f,-3.28,1.61,.31,1.70,.12,1.67,c.steel);
 box(f,-3.61,.88,1.08,.21,1.10,.10,c.dark);box(f,-3.61,.88,1.141,.126,1.01,.035,c.silver);
 cyl(f,V(-3.62,1.65,.31),V(-3.62,1.82,.31),.19,c.dark,20);
 // Motor and pump assembly on a bed.
 box(f,-1.86,.36,-.72,1.62,.23,.92,c.pad);cyl(f,V(-2.55,.77,-.72),V(-1.76,.77,-.72),.32,c.green,26);
 for(let i=0;i<6;i++){let x=-2.45+i*.12;cyl(f,V(x,.77,-.72),V(x+.025,.77,-.72),.35,c.steel,20);}
 cyl(f,V(-1.76,.77,-.72),V(-1.42,.77,-.72),.12,c.silver,20);cyl(f,V(-1.43,.77,-.72),V(-1.10,.77,-.72),.36,c.blue,26);
 box(f,-1.30,.90,-.72,.42,.56,.46,c.blue);
 // Filter with visible inlet/outlet tap context.
 box(f,-.12,.30,-.38,1.36,.24,.91,c.pad);
 for(const x of [-.41,.22]){cyl(f,V(x,.45,-.38),V(x,1.53,-.38),.30,c.steel,24);cyl(f,V(x,1.48,-.38),V(x,1.65,-.38),.36,c.dark,24);cyl(f,V(x,.43,-.38),V(x,.55,-.38),.36,c.silver,24);}
 box(f,-.12,1.72,-.38,1.18,.22,.48,c.blue);
 // Cooler jacket with end flanges and conceptual fins.
 box(f,1.18,.43,.64,1.57,.20,.99,c.pad);cyl(f,V(.58,1.02,.64),V(1.77,1.02,.64),.41,c.steel,28);
 for(let i=0;i<9;i++)cyl(f,V(.65+i*.12,1.02,.64),V(.68+i*.12,1.02,.64),.44,c.silver,22);
 for(const x of [.55,1.78])cyl(f,V(x-.035,1.02,.64),V(x+.035,1.02,.64),.48,c.blue,26);
 // Flow measurement body and bearing/shaft context.
 cyl(f,V(1.91,1.35,-.10),V(2.48,1.35,-.10),.25,c.blue,24);box(f,2.18,1.64,-.10,.32,.32,.32,c.dark);
 box(f,3.50,.38,.1,1.26,.35,1.20,c.pad);cyl(f,V(2.98,1.29,.1),V(4.04,1.29,.1),.54,c.green,30);
 cyl(f,V(2.70,1.29,.1),V(4.26,1.29,.1),.17,c.silver,26);
 for(const x of [3.02,3.98])cyl(f,V(x-.04,1.29,.1),V(x+.04,1.29,.1),.57,c.steel,28);
 // Supply and return paths show original simplified topology only.
 trace(f,[V(-2.52,.76,.31),V(-2.27,.76,.31),V(-2.27,.76,-.72),V(-1.44,.76,-.72)]);
 trace(f,[V(-1.25,1.17,-.72),V(-1.25,1.78,-.72),V(-.72,1.78,-.72),V(-.72,1.78,-.38)]);
 trace(f,[V(.47,1.78,-.38),V(.78,1.78,-.38),V(.78,1.78,.64),V(.78,1.42,.64)]);
 trace(f,[V(1.77,1.02,.64),V(1.93,1.02,.64),V(1.93,1.35,.64),V(1.93,1.35,-.10)]);
 trace(f,[V(2.48,1.35,-.10),V(2.74,1.35,-.10),V(2.74,1.80,-.10),V(3.44,1.80,-.10),V(3.44,1.8,.1)]);
 trace(f,[V(3.52,.77,.1),V(3.52,.55,1.35),V(-3.28,.55,1.35),V(-3.28,.55,1.05)],.067,c.teal);
 for(const [x,y,z] of [[-.85,2.22,-.40],[.57,2.22,-.40],[-.12,2.60,-.95],[1.27,1.95,.60],[3.56,2.52,.10]])sensor(f,x,y,z,x===1.27||x===3.56?c.gold:c.blue);
 trace(f,[V(-.85,1.83,-.40),V(-.85,2.14,-.95),V(-.34,2.14,-.95),V(-.34,2.36,-.95)],.026,c.teal);
 trace(f,[V(.57,1.83,-.40),V(.57,2.14,-.95),V(.10,2.14,-.95),V(.10,2.36,-.95)],.026,c.teal);
 return f;}
function mount(parent,ctx){
 const root=document.createElement('section');root.className='plantScene lubeScene';root.setAttribute('aria-label','Oil circulation instrumentation practice');parent.append(root);
 const node=(p,tag,cl='',text='')=>{const e=document.createElement(tag);if(cl)e.className=cl;if(text)e.textContent=text;p.append(e);return e;};
 const btn=(p,text,aria,fn)=>{const e=node(p,'button','chip',text);e.type='button';e.setAttribute('aria-label',aria);e.onclick=fn;return e;};
 let yaw=.48,pitch=.40,distance=12,autoFit=true,frame=0,expanded=false,selected='dp',reading={...LESSONS[0].r},gpu=null,gpuCanvas=null,gpuSequence=0,dead=false;
 const intro=node(root,'div','lubeIntro');node(intro,'div','plantLessonKicker','AUXILIARY SYSTEM · READ-ONLY PRACTICE');node(intro,'h3','','Oil circulation & bearing instrumentation');node(intro,'p','','Original educational skid. Recorded pump state and readings are editable samples, not operating commands, limits or hydraulic predictions.');
 const tools=node(root,'div','plantSceneTools');btn(tools,'↶','Orbit oil skid left',()=>{yaw-=.22;queue();});btn(tools,'↷','Orbit oil skid right',()=>{yaw+=.22;queue();});btn(tools,'−','Zoom oil skid out',()=>{autoFit=false;distance=clamp(distance*1.12,8,24);queue();});btn(tools,'+','Zoom oil skid in',()=>{autoFit=false;distance=clamp(distance*.88,8,24);queue();});btn(tools,'Reset view','Reset oil skid view',()=>{yaw=.48;pitch=.40;autoFit=true;queue();});
 const expand=btn(tools,'Full view','Expand oil skid view',()=>{expanded=!expanded;autoFit=true;root.classList.toggle('plantExpanded',expanded);expand.textContent=expanded?'Close view':'Full view';expand.setAttribute('aria-label',expanded?'Close oil skid view':'Expand oil skid view');queue();});
 const rendererBar=node(root,'div','lubeRendererBar'),standard=btn(rendererBar,'Standard 3D','Use standard 3D renderer',()=>classic('Standard 3D — no GPU download required.')),
 enhanced=btn(rendererBar,'Enhanced 3D','Use enhanced 3D renderer',()=>enableGPU());
 standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');
 const renderStatus=node(rendererBar,'span','lubeRenderStatus','Standard 3D — GPU preview available on demand.');renderStatus.setAttribute('role','status');root.dataset.renderer='canvas';root.dataset.gpuStatus='idle';
 const course=node(root,'div','plantLessonSelector'),bar=node(course,'div','plantLessonBar'),lesson=node(bar,'select');lesson.setAttribute('aria-label','Lubrication training lesson');
 for(const l of LESSONS){const o=node(lesson,'option','',l.title);o.value=l.id;}const prompt=node(course,'p','plantPIDTerms',LESSONS[0].prompt);
 const viewport=node(root,'div','plantViewport'),canvas=node(viewport,'canvas','plantCanvas');canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Original oil reservoir, pump, filter, cooler and bearing measurement train; drag to orbit');
 const tagLayer=node(viewport,'div','plantTags'),tags=new Map();
 for(const t of TAGS){const b=btn(tagLayer,t.tag,'Inspect lubrication '+t.tag,()=>{selected=t.id;show();queue();});b.className='plantTag';node(b,'small','plantTagValue');tags.set(t.id,b);}
 const info=node(root,'div','plantSceneInfo'),inner=node(info,'div'),title=node(inner,'h3'),value=node(inner,'strong','plantReadout'),desc=node(inner,'p');
 btn(info,'Related reference','Open selected lubrication reference',()=>{const t=TAGS.find(t=>t.id===selected);ctx.openReference(t.ref);});
 const measurements=node(root,'div','lubeReadouts');function metric(label,key){let a=node(measurements,'div','lubeMetric');node(a,'small','',label);let v=node(a,'strong','','—');v.dataset.lubeMetric=key;return v;}
 const derived=metric('Arithmetic PT difference','difference'),res=metric('PDT minus PT difference','residual'),temp=metric('Bearing metal minus supply oil','temperature');
 const status=node(root,'p','lubeStatus');status.setAttribute('role','status');
 const inputs=node(root,'div','lubeInputs'),records={};
 const pumpHolder=node(inputs,'label','lubeField');node(pumpHolder,'span','','Recorded pump status');const pump=node(pumpHolder,'select');pump.setAttribute('aria-label','Recorded pump status');for(const item of ['RUNNING','STOPPED','Not observed']){let o=node(pump,'option','',item);o.value=item;}pump.value=reading.pump;
 for(const [key,name,u,lo,hi,step] of fields){const label=node(inputs,'label','lubeField');node(label,'span','',name+' ('+u+')');const a=node(label,'input');a.type='number';a.min=lo;a.max=hi;a.step=step;a.value=reading[key]??'';a.setAttribute('aria-label',name);records[key]=a;}
 const note=node(root,'p','loopNote','Input bounds define the fictional practice only; empty or out-of-bounds readings are not interpreted as zero. Pressure difference requires same reference and time. No trip, restart, isolation or filter replacement instruction.');
 const link=node(root,'a','ref','SKF — circulating oil systems and bearing lubrication ↗');link.href='https://www.skf.com/africa/en/products/rolling-bearings/principles/bearing-selection-process/lubrication/selecting-a-suitable-oil';link.target='_blank';link.rel='noopener noreferrer';
 function show(){const t=TAGS.find(t=>t.id===selected);title.textContent=t.tag+' · '+t.label;value.textContent=t.read(reading);desc.textContent=t.desc;
  for(const a of TAGS){const b=tags.get(a.id);b.querySelector('.plantTagValue').textContent=a.read(reading);b.setAttribute('aria-pressed',String(a.id===selected));}
  let diff=difference(reading),delta=residual(reading);derived.textContent=fmt(diff,'bar');res.textContent=fmt(delta,'bar');
  temp.textContent=fmt(Number.isFinite(reading.metal)&&Number.isFinite(reading.oil)?reading.metal-reading.oil:null,'°C change',1);
  root.dataset.calculatedDifference=Number.isFinite(diff)?Number(diff.toFixed(3)).toString():'unknown';
  root.dataset.pumpObservation=reading.pump||'Not observed';
  status.textContent=Number.isFinite(diff)?'Arithmetic comparison only — not a diagnosis or acceptance criterion.':'PT difference unavailable: one or both pressure observations are not valid.';
 }
 function update(){let r={pump:pump.value==='Not observed'?null:pump.value};for(const [key,,u,lo,hi] of fields){const a=records[key],n=Number(a.value);r[key]=a.value.trim()!==''&&Number.isFinite(n)&&n>=lo&&n<=hi?n:null;a.setAttribute('aria-invalid',String(a.value.trim()!==''&&r[key]===null));}reading=r;show();queue();}
 function apply(l){for(const [k,a] of Object.entries(records))a.value=l.r[k]??'';pump.value=l.r.pump||'Not observed';prompt.textContent=l.prompt;update();}
 lesson.onchange=()=>{const l=LESSONS.find(q=>q.id===lesson.value);if(l)apply(l);};pump.onchange=update;Object.values(records).forEach(a=>a.oninput=update);
 btn(bar,'Reset sample','Reset lubrication sample',()=>{lesson.value='baseline';apply(LESSONS[0]);});
 const g=canvas.getContext('2d'),base=geometry();
 function releaseGPU(){if(gpu){gpu.dispose();gpu=null;}if(gpuCanvas){gpuCanvas.remove();gpuCanvas=null;}delete root.dataset.gpuTriangles;delete root.dataset.gpuRevision;delete root.dataset.gpuEnvironment;viewport.classList.remove('gpuActive');}
 function classic(message){gpuSequence++;releaseGPU();root.dataset.renderer='canvas';root.dataset.gpuStatus=message?.includes('unavailable')?'unavailable':'idle';standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');enhanced.disabled=false;renderStatus.textContent=message||'Standard 3D.';if(root.isConnected)queue();}
 async function enableGPU(){if(gpu||enhanced.disabled||dead)return;const ticket=++gpuSequence;enhanced.disabled=true;root.dataset.gpuStatus='loading';renderStatus.textContent='Loading local enhanced renderer…';try{const module=await import('/lube-gpu.js');if(ticket!==gpuSequence||dead||!root.isConnected)return;const c=document.createElement('canvas');c.className='lubeGpuCanvas';c.setAttribute('aria-hidden','true');viewport.insertBefore(c,canvas);gpuCanvas=c;gpu=module.createOilRenderer(c,base,{onLost:()=>classic('Enhanced 3D unavailable — standard view retained.')});if(ticket!==gpuSequence||dead||!root.isConnected){releaseGPU();return;}viewport.classList.add('gpuActive');queue();}catch{if(ticket===gpuSequence&&!dead)classic('Enhanced 3D unavailable — standard view retained.');}}
 function shutdown(){if(dead)return;dead=true;gpuSequence++;releaseGPU();observer?.disconnect();lifeObserver?.disconnect();if(frame)cancelAnimationFrame(frame);frame=0;}
 const bounds=[];for(const x of [-4.35,4.35])for(const y of [0,2.7])for(const z of [-1.7,1.7])bounds.push(V(x,y,z));
 function framedCamera(d,w,h){const cam=engine.camera(yaw,pitch,d);cam.pos=add(cam.pos,V(0,-.65,0));const q=bounds.map(v=>engine.project(v,cam,w,h));if(q.some(v=>!v))return null;const x0=Math.min(...q.map(v=>v.x)),x1=Math.max(...q.map(v=>v.x)),y0=Math.min(...q.map(v=>v.y)),y1=Math.max(...q.map(v=>v.y));return {cam,x0,x1,y0,y1};}
 function fit(w,h){let d=9.5;while(d<24){const f=framedCamera(d,w,h);if(f&&f.x1-f.x0<=w*.86&&f.y1-f.y0<=h*.78)return d;d*=1.06;}return 24;}
 function draw(){frame=0;if(!root.isConnected){shutdown();return;}if(!g)return;const b=viewport.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;let dpi=Math.min(2,devicePixelRatio||1);if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);}g.setTransform(dpi,0,0,dpi,0,0);g.clearRect(0,0,w,h);
   if(autoFit)distance=fit(w,h);const frameBounds=framedCamera(distance,w,h);if(!frameBounds)return;const {cam,x0,x1,y0,y1}=frameBounds,dx=w*.50-(x0+x1)/2,dy=h*.52-(y0+y1)/2;
   const P=v=>{const p=engine.project(v,cam,w,h);return p?{x:p.x+dx,y:p.y+dy,z:p.z}:null},faces=base.slice();
   root.dataset.lubeWidthRatio=((x1-x0)/w).toFixed(3);root.dataset.lubeHeightRatio=((y1-y0)/h).toFixed(3);root.dataset.lubeFit=String(autoFit);
   if(Number.isFinite(reading.level)&&reading.level>0){let ht=reading.level/100;box(faces,-3.61,.38+ht*.50,1.17,.12,ht,.035,c.oil);}
   box(faces,-1.84,1.18,-.72,.15,.12,.18,reading.pump==='RUNNING'?c.green:reading.pump==='STOPPED'?c.gold:c.steel);
   let drawnFaces=faces.length,enhancedFrame=false;
   if(gpu){try{const stats=gpu.render({frame:cam,w,h,dx,dy,dynamicFaces:faces.slice(base.length),pixelRatio:dpi});if(!stats.rendered||stats.triangles<100)throw Error('empty GPU draw');root.dataset.renderer='webgl-pbr';root.dataset.gpuStatus='ready';root.dataset.gpuTriangles=String(stats.triangles);root.dataset.gpuRevision=stats.revision;root.dataset.gpuEnvironment=String(stats.environment);standard.setAttribute('aria-pressed','false');enhanced.setAttribute('aria-pressed','true');enhanced.disabled=false;if(renderStatus.textContent!=='Enhanced 3D · physically based materials & depth shadows')renderStatus.textContent='Enhanced 3D · physically based materials & depth shadows';enhancedFrame=true;}catch{classic('Enhanced 3D unavailable — standard view retained.');}}
   if(!enhancedFrame){const grad=g.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#102833');grad.addColorStop(1,'#4d6b73');g.fillStyle=grad;g.fillRect(0,0,w,h);
   function poly(ps,color){const q=ps.map(P);if(q.some(p=>!p))return;g.beginPath();q.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle=color;g.fill();}
   poly([V(-4.75,0,-2.25),V(4.75,0,-2.25),V(4.75,0,2.25),V(-4.75,0,2.25)],'#627a81');
   for(let x=-4;x<=4;x++){const a=P(V(x,.005,-2.25)),b=P(V(x,.005,2.25));if(a&&b){g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.strokeStyle='#a0b5b62b';g.stroke();}}
   const projected=[];for(const f of faces){const coords=f.points.map(P);if(coords.some(x=>!x))continue;projected.push({f,coords,z:coords.reduce((a,x)=>a+x.z,0)/coords.length});}projected.sort((a,b)=>b.z-a.z);
   const light=unit(V(-.4,.9,.55));for(const {f,coords} of projected){const center=f.points.reduce((a,b)=>add(a,b),V()).map(n=>n/f.points.length),view=unit(sub(cam.pos,center)),n=dot(f.normal,view)<0?mul(f.normal,-1):f.normal,half=unit(add(light,view));const shade=.64+.41*Math.max(0,dot(n,light)),spec=.21*Math.pow(Math.max(0,dot(n,half)),18),rgb=f.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();coords.forEach((p,i)=>i?g.lineTo(p.x,p.y):g.moveTo(p.x,p.y));g.closePath();g.fillStyle='rgb('+rgb.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.35;g.stroke();}drawnFaces=projected.length;}
   const used=[];for(const a of TAGS.map(t=>({t,p:P(t.at)})).filter(x=>x.p).sort((a,b)=>a.p.y-b.p.y)){const {t,p}=a,b=tags.get(t.id),bw=b.offsetWidth||62,bh=b.offsetHeight||28;let x=clamp(p.x-bw/2,3,w-bw-3),y=clamp(p.y-bh-10,3,h-bh-3);for(let j=0;j<9&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++){const next=y+bh+5;if(next+bh>h-3){y=clamp(p.y-bh-10,3,h-bh-3);x=clamp(x+(j%2?1:-1)*(bw+6),3,w-bw-3);}else y=next;}used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#dcf4af':'#c3e4e7a0';g.lineWidth=1;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();}
   root.dataset.lubeFaces=String(drawnFaces);root.dataset.yaw=yaw.toFixed(3);
 }
 function queue(){if(!frame)frame=requestAnimationFrame(draw);}
 const pt=new Map();let start=1,zoom=distance;canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture?.(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];start=Math.hypot(a.x-b.x,a.y-b.y)||1;zoom=distance;}});
 canvas.addEventListener('pointermove',e=>{if(!pt.has(e.pointerId))return;const old=pt.get(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pt.size===2){const [a,b]=[...pt.values()];autoFit=false;distance=clamp(zoom*start/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),8,24);}else{yaw-=(e.clientX-old.x)*.007;pitch=clamp(pitch+(e.clientY-old.y)*.006,.1,1.1);}queue();});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,e=>pt.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();autoFit=false;distance=clamp(distance*Math.exp(e.deltaY*.0012),8,24);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(queue):null;observer?.observe(viewport);const lifeObserver=typeof MutationObserver==='function'?new MutationObserver(()=>{if(!root.isConnected)shutdown();}):null;lifeObserver?.observe(parent,{childList:true,subtree:false});show();queue();return root;
}
window.SA_LUBE_SCENE={mount,geometry,lessons:LESSONS,difference,residual};
})();