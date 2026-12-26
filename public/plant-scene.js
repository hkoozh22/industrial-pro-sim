/* Original software-projected 3D training scene. Geometry is fictional, not OEM CAD. */
(function(){
'use strict';
const V=(x=0,y=0,z=0)=>[x,y,z],add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,k)=>a.map(v=>v*k),dot=(a,b)=>a.reduce((v,x,i)=>v+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(Math.hypot(...a)||1)),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const mat={steel:[154,174,182],chrome:[196,211,214],dark:[80,102,112],pipe:[145,163,168],black:[48,63,70],green:[44,110,92],teal:[20,121,143],blue:[28,100,150],yellow:[186,167,79],panel:[119,140,150],white:[206,220,223],liquid:[32,165,169],glass:[110,179,185],rubber:[48,59,66]};
function face(faces,points,color){if(points.length<3)return;const normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));faces.push({points,color,normal});}
function box(f,x,y,z,w,h,d,color){const a=w/2,b=h/2,c=d/2;const p=[V(x-a,y-b,z-c),V(x+a,y-b,z-c),V(x+a,y+b,z-c),V(x-a,y+b,z-c),V(x-a,y-b,z+c),V(x+a,y-b,z+c),V(x+a,y+b,z+c),V(x-a,y+b,z+c)];for(const s of [[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[0,1,5,4],[3,7,6,2]])face(f,s.map(i=>p[i]),color);}
function cyl(f,a,b,r,c,n=20,r2=r){const axis=unit(sub(b,a));if(Math.hypot(...sub(b,a))<1e-7)return;let u=unit(cross(axis,Math.abs(axis[1])>.9?V(1,0,0):V(0,1,0))),v=unit(cross(axis,u));const ring=(p,rr)=>Array.from({length:n},(_,i)=>add(p,add(mul(u,rr*Math.cos(i*2*Math.PI/n)),mul(v,rr*Math.sin(i*2*Math.PI/n)))));const lo=ring(a,r),hi=ring(b,r2);for(let i=0;i<n;i++){const j=(i+1)%n;face(f,[lo[i],lo[j],hi[j],hi[i]],c);}face(f,[...lo].reverse(),c);face(f,hi,c);}
function ellipsoid(f,x,y,z,rx,ry,rz,c,steps=20,rows=9){const rings=[];for(let j=0;j<=rows;j++){let ph=Math.PI*j/rows;rings.push(Array.from({length:steps},(_,i)=>{let t=2*Math.PI*i/steps;return V(x+rx*Math.sin(ph)*Math.cos(t),y+ry*Math.cos(ph),z+rz*Math.sin(ph)*Math.sin(t));}));}for(let j=0;j<rows;j++)for(let i=0;i<steps;i++){const k=(i+1)%steps;face(f,j===0?[rings[j][i],rings[j+1][i],rings[j+1][k]]:j===rows-1?[rings[j][i],rings[j+1][i],rings[j][k]]:[rings[j][i],rings[j+1][i],rings[j+1][k],rings[j][k]],c);}}
const pipe=(f,a,b,r=.095,color=mat.pipe)=>cyl(f,a,b,r,color,16);
const flange=(f,p,axis,r=.16)=>cyl(f,add(p,mul(axis,-.045)),add(p,mul(axis,.045)),r,mat.dark,20);
function elbow(f,p,r=.105){ellipsoid(f,...p,r,r,r,mat.pipe,12,6);}
function buildGeometry(){const f=[];
 // Fictional vessel, welded seams, legs and instrument support.
 cyl(f,V(-2.45,.72,.15),V(-2.45,3.18,.15),1.02,mat.steel,32);
 ellipsoid(f,-2.45,3.18,.15,1.02,.37,1.02,mat.chrome,28,10);
 ellipsoid(f,-2.45,.72,.15,1.02,.34,1.02,mat.steel,28,9);
 for(const y of [.78,1.62,2.54,3.15])cyl(f,V(-2.45,y-.028,.15),V(-2.45,y+.028,.15),1.035,mat.dark,28);
 for(const [dx,dz] of [[-.65,-.65],[.65,-.65],[-.65,.65],[.65,.65]]){cyl(f,V(-2.45+dx,.08,.15+dz),V(-2.45+dx,.84,.15+dz),.10,mat.dark,12);box(f,-2.45+dx,.045,.15+dz,.33,.08,.33,mat.black);}
 // Top instrument, mounting neck and cable junction.
 cyl(f,V(-2.45,3.49,.15),V(-2.45,3.72,.15),.15,mat.steel,20);flange(f,V(-2.45,3.57,.15),V(0,1,0),.25);
 cyl(f,V(-2.45,3.7,.15),V(-2.45,3.93,.15),.20,mat.blue,20);
 box(f,-2.45,3.85,.37,.29,.19,.14,mat.black);
 box(f,-2.45,3.85,.453,.22,.11,.024,mat.glass);
 // External sight column shows the synthetic reference level.
 const gx=-1.22,gz=.92;
 pipe(f,V(-1.53,1.00,gz),V(gx,1.00,gz),.055);pipe(f,V(-1.53,3.02,gz),V(gx,3.02,gz),.055);
 for(const y of [1.0,3.02]){cyl(f,V(gx,y-.07,gz),V(gx,y+.07,gz),.115,mat.dark,14);box(f,gx-.13,y,gz,.11,.12,.14,mat.chrome);}
 box(f,gx-.14,2.00,gz,.055,2.05,.16,mat.dark);
 box(f,gx+.14,2.00,gz,.055,2.05,.16,mat.dark);
 for(let i=0;i<11;i++)box(f,gx+.19,1+i*.202,gz,.12,.013,.035,mat.chrome);
 // Inlet path through fictional valve and flow instrument, from pump.
 const pipeY=2.42,z=.27;
 pipe(f,V(-2.45,pipeY,-.86),V(-2.45,pipeY+.43,-.86));
 pipe(f,V(-2.45,2.85,-.86),V(-.06,2.85,-.86));elbow(f,V(-2.45,2.85,-.86));
 pipe(f,V(-.06,2.85,-.86),V(-.06,2.85,z));elbow(f,V(-.06,2.85,-.86));elbow(f,V(-.06,2.85,z));
 pipe(f,V(-.06,2.85,z),V(-.06,pipeY,z));elbow(f,V(-.06,pipeY,z));
 pipe(f,V(-.06,pipeY,z),V(2.55,pipeY,z));pipe(f,V(2.55,pipeY,z),V(2.55,.69,z));elbow(f,V(2.55,pipeY,z));
 for(const x of [.16,.87,1.42,1.88])flange(f,V(x,pipeY,z),V(1,0,0));
 // Control valve simplified cast body and diaphragm housing.
 const vx=.55;
 ellipsoid(f,vx,pipeY,z,.31,.26,.25,mat.green,22,10);
 cyl(f,V(vx,pipeY+.14,z),V(vx,pipeY+.42,z),.11,mat.dark,18);
 box(f,vx-.19,pipeY+.43,z,.08,.32,.16,mat.dark);box(f,vx+.19,pipeY+.43,z,.08,.32,.16,mat.dark);
 cyl(f,V(vx,pipeY+.30,z),V(vx,pipeY+.71,z),.045,mat.chrome,14);
 ellipsoid(f,vx,pipeY+.76,z,.37,.15,.37,mat.green,24,8);cyl(f,V(vx,pipeY+.69,z),V(vx,pipeY+.73,z),.38,mat.dark,24);
 box(f,vx+.3,pipeY+.37,z+.17,.23,.25,.18,mat.black);box(f,vx+.3,pipeY+.37,z+.27,.15,.11,.035,mat.glass);
 // Inline measurement body and visible transmitter head.
 const fx=1.62;
 cyl(f,V(fx-.18,pipeY,z),V(fx+.18,pipeY,z),.17,mat.blue,20);
 flange(f,V(fx-.17,pipeY,z),V(1,0,0),.21);flange(f,V(fx+.17,pipeY,z),V(1,0,0),.21);
 pipe(f,V(fx,pipeY,z),V(fx,pipeY+.37,z),.045);
 cyl(f,V(fx,pipeY+.31,z),V(fx,pipeY+.53,z),.16,mat.blue,18);
 box(f,fx,pipeY+.42,z+.15,.21,.12,.10,mat.black);box(f,fx,pipeY+.42,z+.208,.14,.08,.02,mat.glass);
 // Contextual pump/motor and skid. No live motor logic modeled.
 box(f,2.58,.12,.51,1.65,.23,.94,mat.dark);
 cyl(f,V(2.15,.49,.51),V(2.72,.49,.51),.27,mat.black,24);flange(f,V(2.15,.49,.51),V(1,0,0),.31);
 for(let j=0;j<9;j++)cyl(f,V(2.18+j*.06,.49,.51),V(2.20+j*.06,.49,.51),.291,mat.dark,18);
 cyl(f,V(2.72,.49,.51),V(3.03,.49,.51),.21,mat.chrome,20);ellipsoid(f,3.03,.49,.51,.27,.28,.30,mat.teal,20,8);
 pipe(f,V(3.03,.49,.51),V(3.6,.49,.51));pipe(f,V(2.55,.69,z),V(3.03,.69,z));pipe(f,V(3.03,.69,z),V(3.03,.59,.51));
 // Outlet path and supporting structure.
 pipe(f,V(-2.45,.5,.15),V(-2.45,.5,1.56));elbow(f,V(-2.45,.5,1.56));pipe(f,V(-2.45,.5,1.56),V(-4.1,.5,1.56));
 flange(f,V(-3.35,.5,1.56),V(1,0,0));for(const x of [-3.9,-2.9,1.89,2.56]){box(f,x,.16,x<0?1.56:z,.16,.31,.16,mat.dark);box(f,x,.05,x<0?1.56:z,.36,.08,.36,mat.chrome);}
 // Control cabinet and integrated I/O face plate.
 const cx=3.34,cz=-1.70;
 box(f,cx,1.28,cz,.94,2.50,.65,mat.panel);box(f,cx,1.28,cz+.36,.88,2.40,.10,mat.dark);box(f,cx,1.76,cz+.43,.66,.58,.08,mat.black);
 box(f,cx,1.76,cz+.477,.56,.46,.03,mat.glass);
 for(const j of [-.27,-.09,.09,.27]){box(f,cx+j,1.02,cz+.44,.12,.27,.05,mat.black);box(f,cx+j,1.09,cz+.475,.07,.04,.025,mat.green);}
 box(f,cx+.37,.64,cz+.445,.055,.28,.06,mat.chrome);
 for(const zc of [-2.02,-1.36])box(f,cx,.05,zc,.92,.10,.12,mat.black);
 // Pipe rack structure and cable tray behind equipment.
 for(const x of [-4.1,0,4.1]){box(f,x,1.7,-2.75,.13,3.4,.13,mat.dark);box(f,x,.05,-2.75,.41,.09,.41,mat.chrome);}
 box(f,0,3.35,-2.75,8.3,.16,.17,mat.dark);box(f,0,2.94,-2.75,8.3,.10,.17,mat.chrome);
 for(let x=-4;x<4;x+=.42)box(f,x,3.18,-2.75,.055,.14,.42,mat.dark);
 // Low boundary guard and equipment plinths.
 for(const x of [-4.1,-3.3,-2.5,-1.7])cyl(f,V(x,.1,2.1),V(x,.89,2.1),.038,mat.chrome,10);
 pipe(f,V(-4.1,.88,2.1),V(-1.7,.88,2.1),.041,mat.chrome);
 pipe(f,V(-4.1,.49,2.1),V(-1.7,.49,2.1),.038,mat.chrome);
 return f;}
function camera(yaw,pitch,distance){const target=V(-.1,1.72,0);const dir=V(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));const pos=add(target,mul(dir,distance));const forward=unit(sub(target,pos)),right=unit(cross(forward,V(0,1,0))),up=unit(cross(right,forward));return {pos,forward,right,up};}
function project(p,cam,w,h){const v=sub(p,cam.pos),depth=dot(v,cam.forward);if(depth<=.08)return null;const focal=Math.min(w,h)*1.65;return {x:w*.50+dot(v,cam.right)*focal/depth,y:h*.53-dot(v,cam.up)*focal/depth,z:depth};}
function fitDistance(w,h,yaw,pitch){const corners=[V(-3.5,2,.15),V(-2.45,4.08,.15),V(-2.45,.03,1.02),V(-1.10,1.0,.92),V(3.82,1.4,-1.7),V(3.34,2.58,-1.27),V(3.34,.05,-1.27),V(3.65,.5,.51),V(1.75,.08,.51),V(.55,3.4,.27),V(-4.2,.55,1.56)];const mx=Math.max(12,w*.045),my=Math.max(12,h*.055);let d=11.8;for(let i=0;i<18;i++){const c=camera(yaw,pitch,d),all=corners.map(v=>project(v,c,w,h));if(all.every(v=>v&&v.x>=mx&&v.x<=w-mx&&v.y>=my&&v.y<=h-my))return d;d*=1.075;if(d>=24)return 24;}return Math.min(d,24);}
const TAGS=[
 {id:'vessel',tag:'V-101',label:'Process vessel',point:V(-2.45,2.05,1.2),reference:'a29',desc:'Inventory integrates the difference between the fictional inlet and outlet flow.',read:r=>fmt(r.level)+' % · '+fmt(r.volume,0)+' L'},
 {id:'lt',tag:'LT-101',label:'Level transmitter',point:V(-2.45,4.02,.3),reference:'a29',desc:'Compare sensed level and output current with the independent vessel reference.',read:r=>r.ma===null?'No current':fmt(r.ma,2)+' mA'},
 {id:'lv',tag:'LV-101',label:'Inlet control valve',point:V(.55,3.37,.35),reference:'a72',desc:'Modeled actuator travel lags the sample command; actual field valve characteristics vary.',read:r=>r.valveState+' · '+fmt(r.valve)+'%'},
 {id:'fi',tag:'FI-101',label:'Inlet flow observation',point:V(1.62,3.1,.31),reference:'a33',desc:'Calculated inlet flow in the training model; not actual sensor calibration.',read:r=>fmt(r.inflow)+' L/min'},
 {id:'outlet',tag:'FI-102',label:'Outlet flow observation',point:V(-3.41,.68,1.56),reference:'a33',desc:'Inventory-limited outlet flow in the fictional vessel model; demand can exceed the available inventory.',read:r=>fmt(r.outflow)+' L/min'},
 {id:'pump',tag:'P-101',label:'Inlet pump context',point:V(2.74,.91,.65),reference:null,desc:'Sample pump RUN/STOP gates inlet flow in the fictional process model. No motor electrical controls or real pump curve are represented.',read:r=>(r.pump?'RUNNING':'STOPPED')+' · '+fmt(r.inflow)+' L/min'},
 {id:'cabinet',tag:'AI-01',label:'Analog I/O cabinet',point:V(3.34,2.55,-1.34),reference:'w37',desc:'Normalized demonstration count and scaled PV; not the actual input module coding.',read:r=>r.raw===null?'BAD · no sample':fmt(r.raw,0)+' count'},
 {id:'ctrl',tag:'LIC-101',label:'Level control faceplate',point:V(3.34,1.77,-1.118),reference:'a138',desc:'Compare the scaled process variable, setpoint and simulated output command.',read:r=>r.pv===null?'PV BAD':fmt(r.pv)+' % PV'}
];
function fmt(v,d=1){return Number.isFinite(v)?v.toFixed(d):'—';}
function mount(parent,ctx){
 const node=document.createElement('section');node.className='plantScene';node.setAttribute('aria-label','Original interactive three-dimensional process scene');parent.append(node);
 const toolbar=document.createElement('div');toolbar.className='plantSceneTools';node.append(toolbar);
 function button(p,txt,aria,fn){const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=txt;b.setAttribute('aria-label',aria);b.onclick=fn;p.append(b);return b;}
 let yaw=.52,pitch=.36,distance=11.8,needsFit=true,selected='lt',readings={level:50,ma:12,valve:50,valveState:'PART OPEN',inflow:45,outflow:45,outflowDemand:45,excess:0,volume:500,raw:5000,pv:50,pump:true,command:50,setpoint:50,mode:'auto',manual:50,scenario:'healthy',time:0,running:false,lessonId:'baseline',profile:'pi',profileLabel:'PI reference · illustrative',pTerm:0,iTerm:50,dTerm:0,controlPV:50},raf=0,gpu=null,gpuCanvas=null,gpuSequence=0,dead=false;
 const LEFT=button(toolbar,'↶','Orbit left',()=>{yaw-=.22;queue();}),RIGHT=button(toolbar,'↷','Orbit right',()=>{yaw+=.22;queue();});
 button(toolbar,'−','Zoom out',()=>{distance=clamp(distance*1.13,6.5,24);queue();});button(toolbar,'+','Zoom in',()=>{distance=clamp(distance*.88,6.5,24);queue();});
 button(toolbar,'Reset view','Reset plant view',()=>{yaw=.52;pitch=.36;needsFit=true;queue();});
 let expanded=false;const expand=button(toolbar,'Full view','Expand plant view',()=>{expanded=!expanded;node.classList.toggle('plantExpanded',expanded);expand.textContent=expanded?'Close view':'Full view';expand.setAttribute('aria-label',expanded?'Close full plant view':'Expand plant view');expand.setAttribute('aria-pressed',String(expanded));needsFit=true;queue();});expand.setAttribute('aria-pressed','false');node.addEventListener('keydown',e=>{if(e.key==='Escape'&&expanded){e.preventDefault();expand.click();}});
 const mode=document.createElement('small');mode.textContent='ORIGINAL 3D · STANDARD RENDER';toolbar.append(mode);
 const standard=button(toolbar,'Standard 3D','Use standard process renderer',()=>classic('ORIGINAL 3D · STANDARD RENDER'));
 const enhanced=button(toolbar,'Enhanced 3D','Use enhanced process renderer',()=>enableGPU());standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');node.dataset.renderer='canvas';node.dataset.gpuStatus='idle';mode.setAttribute('role','status');
 const lessonStrip=document.createElement('section');lessonStrip.className='plantLessonSelector';node.append(lessonStrip);
 const lessonBar=document.createElement('div');lessonBar.className='plantLessonBar';lessonStrip.append(lessonBar);
 const lessonSelect=document.createElement('select');lessonSelect.setAttribute('aria-label','Select training lesson inside scene');for(const v of ctx.lessonList||[]){const opt=document.createElement('option');opt.value=v.id;opt.textContent=v.title;lessonSelect.append(opt);}lessonSelect.addEventListener('change',()=>{ctx.selectLesson(lessonSelect.value);lessonDetails.open=false;});lessonBar.append(lessonSelect);button(lessonBar,'+5 min','Advance 5 simulated minutes inside scene',()=>ctx.fastAdvance());
 const lessonDetails=document.createElement('details');lessonDetails.className='plantLessonDetails';lessonStrip.append(lessonDetails);const ls=document.createElement('summary');ls.textContent='Lesson instructions and expected observation';lessonDetails.append(ls);const lessonTask=document.createElement('p'),lessonObs=document.createElement('p');lessonDetails.append(lessonTask,lessonObs);
 const termStrip=document.createElement('div');termStrip.className='plantPIDTerms';termStrip.setAttribute('aria-label','Current fictional controller contributions');lessonStrip.append(termStrip);
 const stage=document.createElement('div');stage.className='plantViewport plantLiveViewport';node.append(stage);
 const hud=document.createElement('div');hud.className='plantLiveHUD';hud.setAttribute('aria-label','Live training process readings');stage.append(hud);
 const metricEls={};for(const [key,label] of [['level','V-101 · LEVEL'],['flow','FI-101 · INLET FLOW'],['outflow','FI-102 · OUTLET FLOW'],['pump','P-101 · PUMP'],['valve','LV-101 · VALVE'],['time','SIMULATION TIME']]){const card=document.createElement('div');card.className='plantHUDMetric';card.dataset.plantMetric=key;const small=document.createElement('small');small.textContent=label;card.append(small);const val=document.createElement('strong');card.append(val);hud.append(card);metricEls[key]=val;}
 const world=document.createElement('div');world.className='plantWorld';stage.append(world);
 const canvas=document.createElement('canvas');canvas.className='plantCanvas';canvas.setAttribute('aria-label','Drag to orbit, scroll or pinch to zoom the fictional plant');canvas.setAttribute('role','img');world.append(canvas);
 const overlay=document.createElement('div');overlay.className='plantTags';overlay.setAttribute('aria-label','Plant equipment tags');world.append(overlay);
 const tags=new Map();for(const t of TAGS){const b=button(overlay,t.tag,'Inspect '+t.tag+' '+t.label,()=>{selected=t.id;paintInfo();queue();});b.className='plantTag';b.dataset.plantTag=t.id;const val=document.createElement('small');val.className='plantTagValue';b.append(val);tags.set(t.id,b);}
 const strip=document.createElement('div');strip.className='plantSceneControls';strip.setAttribute('aria-label','Controls inside the training scene');stage.append(strip);
 const section=document.createElement('div');section.className='plantQuickActions';strip.append(section);
 const pumpRun=button(section,'Pump RUNNING','Toggle simulated pump',()=>ctx.setControl('pump',String(!readings.pump)));
 const runBtn=button(section,'Run','Run or pause simulation inside scene',()=>ctx.toggleRun());
 button(section,'+5 s','Advance simulation inside scene 5 seconds',()=>ctx.advance());
 button(section,'Reset','Reset simulation inside scene',()=>ctx.reset());
 const details=document.createElement('details');details.className='plantControlDrawer';strip.append(details);const summary=document.createElement('summary');summary.textContent='Adjust setpoint, load, valve and signal';details.append(summary);
 const grid=document.createElement('div');grid.className='plantControlGrid';details.append(grid);
 const sceneFields={};
 function sceneField(k,label,opts,min,max){const lab=document.createElement('label');lab.textContent=label;const control=document.createElement(opts?'select':'input');if(opts){for(const [v,t] of opts){const o=document.createElement('option');o.value=v;o.textContent=t;control.append(o);}}else{control.type='number';control.min=String(min);control.max=String(max);control.step='1';}lab.append(control);grid.append(lab);control.setAttribute('aria-label','Scene '+label);sceneFields[k]=control;control.addEventListener('change',()=>ctx.setControl(k,control.value));}
 sceneField('setpoint','Setpoint (%)',null,5,95);sceneField('outflow','Outlet demand (L/min)',null,0,90);sceneField('mode','Controller mode',[['auto','AUTO'],['manual','MANUAL']]);sceneField('manual','Manual valve demand (%)',null,0,100);sceneField('scenario','Measurement condition',[['healthy','Healthy'],['bias','Sensor bias +10 pp'],['open','Signal open']]);sceneField('profile','Controller profile',[['p','P only'],['pi','PI reference'],['pid','PID'],['oscillatory','Delayed / oscillatory']]);
 const commands=document.createElement('div');commands.className='plantQuickActions';details.append(commands);button(commands,'Command valve 0%','Command sample valve closed',()=>{ctx.setControl('mode','manual');ctx.setControl('manual','0');});button(commands,'Command valve 100%','Command sample valve open',()=>{ctx.setControl('mode','manual');ctx.setControl('manual','100');});const commandNote=document.createElement('small');commandNote.className='loopNote';commandNote.textContent='Sample demand changes immediately; actual travel changes on the next simulation step.';details.append(commandNote);
 const foot=document.createElement('div');foot.className='plantSceneInfo';node.append(foot);
 const desc=document.createElement('div');foot.append(desc);const h=document.createElement('h3');desc.append(h);const r=document.createElement('strong');r.className='plantReadout';desc.append(r);const cap=document.createElement('p');desc.append(cap);
 const open=button(foot,'Related reference','Open selected equipment reference',()=>{const t=TAGS.find(x=>x.id===selected);if(t.reference)ctx.openReference(t.reference);});
 const note=document.createElement('p');note.className='loopNote';note.textContent='Drag to orbit · pinch or scroll to zoom · tap an equipment tag. Cyan arrows: inlet flow; amber arrows: outlet flow; arrows disappear at zero flow. Original conceptual geometry, not a real plant configuration.';node.append(note);
 const faces=buildGeometry(),g=canvas.getContext('2d');
 function releaseGPU(){if(gpu){gpu.dispose();gpu=null;}if(gpuCanvas){gpuCanvas.remove();gpuCanvas=null;}delete node.dataset.gpuTriangles;delete node.dataset.gpuRevision;delete node.dataset.gpuEnvironment;world.classList.remove('gpuActive');}
 function classic(message){gpuSequence++;releaseGPU();node.dataset.renderer='canvas';node.dataset.gpuStatus=message?.includes('unavailable')?'unavailable':'idle';standard.setAttribute('aria-pressed','true');enhanced.setAttribute('aria-pressed','false');enhanced.disabled=false;mode.textContent=message||'ORIGINAL 3D · STANDARD RENDER';if(node.isConnected)queue();}
 async function enableGPU(){if(gpu||enhanced.disabled||dead)return;const ticket=++gpuSequence;enhanced.disabled=true;node.dataset.gpuStatus='loading';mode.textContent='Loading local enhanced renderer…';try{const m=await import('/lube-gpu.js');if(ticket!==gpuSequence||dead||!node.isConnected)return;const c=document.createElement('canvas');c.className='plantGpuCanvas';c.setAttribute('aria-hidden','true');world.insertBefore(c,canvas);gpuCanvas=c;gpu=m.createPlantRenderer(c,faces,{onLost:()=>classic('Enhanced 3D unavailable — standard view retained.')});if(ticket!==gpuSequence||dead||!node.isConnected){releaseGPU();return;}world.classList.add('gpuActive');queue();}catch{if(ticket===gpuSequence&&!dead)classic('Enhanced 3D unavailable — standard view retained.');}}
 function shutdown(){if(dead)return;dead=true;gpuSequence++;releaseGPU();observer?.disconnect();lifeObserver?.disconnect();if(raf)cancelAnimationFrame(raf);raf=0;}
 if(!g){canvas.hidden=true;enhanced.disabled=true;standard.disabled=true;note.textContent='3D drawing is unavailable in this browser. Use the P&ID view.';return {available:false,update(){},render(){}};}
 function paintInfo(){if(lessonSelect.value!==readings.lessonId)lessonSelect.value=readings.lessonId;lessonTask.textContent='Try: '+(readings.lessonTask||'');lessonObs.textContent='Observe: '+(readings.lessonObserve||'');termStrip.textContent=(readings.profileLabel||'Training profile')+' · P '+fmt(readings.pTerm)+' | I+bias '+fmt(readings.iTerm)+' | D '+fmt(readings.dTerm)+' | Feedback '+fmt(readings.controlPV)+'%';
 const metrics={level:fmt(readings.level)+' % · '+fmt(readings.volume,0)+' L',flow:fmt(readings.inflow)+' L/min',outflow:fmt(readings.outflow)+' L/min'+(Math.abs(readings.outflow-readings.outflowDemand)>.05?' / demand '+fmt(readings.outflowDemand):''),pump:readings.pump?'RUNNING':'STOPPED',valve:readings.valveState+' · '+fmt(readings.valve)+'%',time:(readings.running?'RUNNING':'PAUSED')+' · '+fmt(readings.time,0)+' s'};for(const [key,el] of Object.entries(metricEls)){el.textContent=metrics[key];el.parentElement.classList.toggle('plantStatusOff',key==='pump'&&!readings.pump||key==='valve'&&readings.valveState==='CLOSED');el.parentElement.classList.toggle('plantStatusOn',key==='pump'&&readings.pump||key==='valve'&&readings.valveState==='OPEN');}
 pumpRun.textContent=readings.pump?'Stop pump':'Start pump';pumpRun.setAttribute('aria-pressed',String(readings.pump));runBtn.textContent=readings.running?'Pause':'Run';runBtn.setAttribute('aria-pressed',String(readings.running));for(const [k,f] of Object.entries(sceneFields)){if(document.activeElement!==f)f.value=String(readings[k]);}sceneFields.manual.disabled=readings.mode!=='manual';
 const t=TAGS.find(x=>x.id===selected);h.textContent=t.tag+' · '+t.label;r.textContent=t.read(readings);cap.textContent=t.desc;open.hidden=!t.reference;for(const [id,b] of tags){b.setAttribute('aria-pressed',String(id===selected));b.querySelector('.plantTagValue').textContent=TAGS.find(z=>z.id===id).read(readings);}}
 function paint(){raf=0;if(!node.isConnected){shutdown();return;}if(node.hidden)return;const b=world.getBoundingClientRect(),w=b.width,h=b.height;if(w<10||h<10)return;
 const dpi=Math.min(2,window.devicePixelRatio||1);if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);}
 g.setTransform(dpi,0,0,dpi,0,0);g.clearRect(0,0,w,h);
 if(needsFit){distance=fitDistance(w,h,yaw,pitch);needsFit=false;}
 const cam=camera(yaw,pitch,distance),P=p=>project(p,cam,w,h);
 const dynamic=[];const level=clamp(Number.isFinite(readings.level)?readings.level:0,0,100);if(level>0)cyl(dynamic,V(-1.22,1.01,.985),V(-1.22,1.01+2.02*level/100,.985),.068,mat.liquid,12);
 ellipsoid(dynamic,2.64,.88,.68,.075,.06,.075,readings.pump?[83,226,153]:[218,66,65],14,7);
 ellipsoid(dynamic,.78,2.95,.50,.072,.06,.073,readings.valveState==='CLOSED'?[218,66,65]:readings.valveState==='OPEN'?[83,226,153]:[244,190,84],14,7);
 let faceCount=faces.length+dynamic.length,enhancedFrame=false;if(gpu){try{const stats=gpu.render({frame:cam,w,h,dx:0,dy:0,dynamicFaces:dynamic,pixelRatio:dpi});if(!stats.rendered||stats.triangles<100)throw Error('empty GPU draw');node.dataset.renderer='webgl-pbr';node.dataset.gpuStatus='ready';node.dataset.gpuTriangles=String(stats.triangles);node.dataset.gpuRevision=stats.revision;node.dataset.gpuEnvironment=String(stats.environment);standard.setAttribute('aria-pressed','false');enhanced.setAttribute('aria-pressed','true');enhanced.disabled=false;if(mode.textContent!=='ORIGINAL 3D · ENHANCED LIGHTING')mode.textContent='ORIGINAL 3D · ENHANCED LIGHTING';enhancedFrame=true;}catch{classic('Enhanced 3D unavailable — standard view retained.');}}
 if(!enhancedFrame){const back=g.createLinearGradient(0,0,0,h);back.addColorStop(0,'#152e39');back.addColorStop(.7,'#44606a');back.addColorStop(1,'#253f4b');g.fillStyle=back;g.fillRect(0,0,w,h);
 function path(points,fill,stroke,width=.6){const ps=points.map(P);if(ps.some(x=>!x))return;g.beginPath();ps.forEach((s,i)=>i?g.lineTo(s.x,s.y):g.moveTo(s.x,s.y));g.closePath();if(fill){g.fillStyle=fill;g.fill();}if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke();}}
 path([V(-5,0,-3.9),V(5,0,-3.9),V(5,0,3.9),V(-5,0,3.9)],'#6b8087','#91a1a4',1);
 for(let x=-5;x<=5;x++){const a=P(V(x,.003,-3.9)),b=P(V(x,.003,3.9));if(a&&b){g.strokeStyle='#b4c2c32d';g.lineWidth=.7;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}}
 for(let z=-3;z<=3;z++){const a=P(V(-5,.003,z)),b=P(V(5,.003,z));if(a&&b){g.strokeStyle='#b4c2c32d';g.lineWidth=.7;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();}}
 // Simple projected floor shadows improve visual depth without WebGL.
 for(const [x,z,rx,rz] of [[-2.45,.15,1.35,1.22],[2.58,.51,1.08,.56],[3.34,-1.70,.80,.61]]){const poly=Array.from({length:20},(_,i)=>V(x+rx*Math.cos(i*Math.PI/10),.006,z+rz*Math.sin(i*Math.PI/10)));path(poly,'#18364054',null);}

 const projected=[];for(const item of [...faces,...dynamic]){const ps=item.points.map(P);if(ps.some(x=>!x))continue;const z=ps.reduce((s,v)=>s+v.z,0)/ps.length;projected.push({item,ps,z});}projected.sort((a,b)=>b.z-a.z);
 const light=unit(V(-.45,.88,.6));
 for(const {item,ps} of projected){const center=item.points.reduce((a,b)=>add(a,b),V()).map(n=>n/item.points.length),view=unit(sub(cam.pos,center)),n=dot(item.normal,view)<0?mul(item.normal,-1):item.normal,half=unit(add(light,view));const shade=.62+.43*Math.max(0,dot(n,light)),spec=.23*Math.pow(Math.max(0,dot(n,half)),18);const color=item.color.map(v=>Math.round(clamp(v*shade+spec*95,0,255)));g.beginPath();ps.forEach((s,i)=>i?g.lineTo(s.x,s.y):g.moveTo(s.x,s.y));g.closePath();g.fillStyle='rgb('+color.join(',')+')';g.fill();g.strokeStyle=g.fillStyle;g.lineWidth=.38;g.stroke();}faceCount=projected.length;}
 // Flow markers show only sample direction and activity, not calibrated velocity.
 function flowArrows(a,b,rate,color){
  if(!(rate>.005))return;const p0=P(a),p1=P(b);if(!p0||!p1)return;const dx=p1.x-p0.x,dy=p1.y-p0.y,len=Math.hypot(dx,dy);if(len<8)return;const ux=dx/len,uy=dy/len;g.strokeStyle=color;g.fillStyle=color;g.lineWidth=2.3;g.setLineDash([6,6]);g.lineDashOffset=-(readings.time||0)*.9;g.beginPath();g.moveTo(p0.x,p0.y);g.lineTo(p1.x,p1.y);g.stroke();g.setLineDash([]);
  const count=len>75?2:1;for(let i=0;i<count;i++){const f=.30+i*.35+((readings.time||0)%15)*.006,x=p0.x+dx*f,y=p0.y+dy*f;g.beginPath();g.moveTo(x+ux*6,y+uy*6);g.lineTo(x-ux*5-uy*4,y-uy*5+ux*4);g.lineTo(x-ux*5+uy*4,y-uy*5-ux*4);g.closePath();g.fill();}
 }
 flowArrows(V(2.42,2.57,.27),V(.04,2.57,.27),readings.inflow,'#58e3dd');flowArrows(V(-2.72,.68,1.56),V(-4.08,.68,1.56),readings.outflow,'#ffd17b');node.dataset.inletFlowing=String(readings.inflow>.005);node.dataset.outletFlowing=String(readings.outflow>.005);
 const used=[];const places=TAGS.map(t=>({t,p:P(t.point)})).filter(v=>v.p).sort((a,b)=>a.p.y-b.p.y);
 for(const {t,p} of places){const b=tags.get(t.id);const bw=b.offsetWidth||61,bh=b.offsetHeight||24;let x=clamp(p.x-bw/2,4,w-bw-4),y=clamp(p.y-bh-9,4,h-bh-4);for(let j=0;j<7&&used.some(q=>x<q.x+q.w+4&&x+bw+4>q.x&&y<q.y+q.h+4&&y+bh+4>q.y);j++){y=clamp(y+bh+5,4,h-bh-4);}used.push({x,y,w:bw,h:bh});b.style.left=x+'px';b.style.top=y+'px';g.strokeStyle=t.id===selected?'#ddf8a7':'#d1e2e4a0';g.lineWidth=t.id===selected?1.4:.8;g.beginPath();g.moveTo(p.x,p.y);g.lineTo(x+bw/2,y+bh);g.stroke();g.fillStyle=t.id===selected?'#dcf4a8':'#d1e2e4';g.beginPath();g.arc(p.x,p.y,2.8,0,Math.PI*2);g.fill();}
 node.dataset.yaw=yaw.toFixed(3);node.dataset.zoom=distance.toFixed(3);node.dataset.faceCount=String(faceCount);paintInfo();}
 function queue(){if(!raf)raf=requestAnimationFrame(paint);}
 const pointers=new Map();let startDistance=0,startZoom=distance;
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture?.(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const [a,b]=[...pointers.values()];startDistance=Math.hypot(a.x-b.x,a.y-b.y)||1;startZoom=distance;}});
 canvas.addEventListener('pointermove',e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===2){const [a,b]=[...pointers.values()];distance=clamp(startZoom*startDistance/Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),6.5,24);}
 else{yaw+=-(e.clientX-old.x)*.008;pitch=clamp(pitch+(e.clientY-old.y)*.006,.10,1.10);}queue();});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>pointers.delete(e.pointerId));
 canvas.addEventListener('wheel',e=>{e.preventDefault();distance=clamp(distance*Math.exp(e.deltaY*.0012),6.5,24);queue();},{passive:false});
 const observer=typeof ResizeObserver==='function'?new ResizeObserver(()=>queue()):null;observer?.observe(world);const lifeObserver=typeof MutationObserver==='function'?new MutationObserver(()=>{if(!node.isConnected)shutdown();}):null;lifeObserver?.observe(parent,{childList:true,subtree:false});
 paintInfo();queue();return {available:true,update(r){if(dead)return;readings={...readings,...r};paintInfo();queue();},render:queue,destroy:shutdown};
}
window.SA_PLANT_SCENE={mount,geometry:()=>buildGeometry(),project,camera,fitDistance,primitives:Object.freeze({V,add,sub,mul,dot,cross,unit,clamp,face,box,cyl,ellipsoid,pipe,flange})};
})();