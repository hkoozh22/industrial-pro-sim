import * as THREE from 'three';
// Original virtual training bay. Shapes only; not a real terminal layout or energized cabinet.
export function createSignalCabinets(scene){
 const bay=new THREE.Group();bay.name='SIM_SIGNAL_TRAINING_BAY';bay.visible=false;scene.add(bay);
 const paint=new THREE.MeshStandardMaterial({color:0x8d9d9e,roughness:.64,metalness:.28});
 // Deterministic original subtle paint microtexture; no external cabinet asset.
 const texCanvas=document.createElement('canvas');texCanvas.width=128;texCanvas.height=128;
 const tc=texCanvas.getContext('2d'),im=tc.createImageData(128,128);
 let seed=73;for(let i=0;i<im.data.length;i+=4){seed=(seed*1664525+1013904223)>>>0;const x=220+(seed%29);im.data[i]=im.data[i+1]=im.data[i+2]=x;im.data[i+3]=255;}tc.putImageData(im,0,0);
 const texture=new THREE.CanvasTexture(texCanvas);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(3,7);paint.map=texture;paint.bumpMap=texture;paint.bumpScale=.002;
 const steel=new THREE.MeshStandardMaterial({color:0x52636b,roughness:.47,metalness:.48});
 const dark=new THREE.MeshStandardMaterial({color:0x243239,roughness:.75});
 const rail=new THREE.MeshStandardMaterial({color:0xb4bcb9,roughness:.39,metalness:.52});
 const block=new THREE.MeshStandardMaterial({color:0xd6d4c7,roughness:.72});
 const blue=new THREE.MeshStandardMaterial({color:0x247fab,roughness:.58});
 const led=new THREE.MeshBasicMaterial({color:0x67dda4});
 const station={};
 function box(g,w,h,d,x,y,z,m){const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);mesh.position.set(x,y,z);mesh.receiveShadow=true;g.add(mesh);return mesh;}
 function screw(g,x,y,z){const a=new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,.008,10),rail);a.rotation.x=Math.PI/2;a.position.set(x,y,z);g.add(a);box(g,.018,.003,.003,x,y,z+.005,dark);}
 function label(g,w,h,x,y,z,lines,bg='#263942',fg='#f1f6f6'){
  const c=document.createElement('canvas');c.width=512;c.height=Math.round(512*h/w);const ctx=c.getContext('2d');const tx=new THREE.CanvasTexture(c);tx.colorSpace=THREE.SRGBColorSpace;
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:tx}));plane.position.set(x,y,z);g.add(plane);
  const draw=(rows,back=bg,ink=fg)=>{ctx.fillStyle=back;ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=ink;ctx.textBaseline='middle';ctx.textAlign='center';const rh=c.height/rows.length;rows.forEach((s,i)=>{ctx.font='600 '+Math.floor(Math.min(rh*.55,512/(s.length*.56)))+'px monospace';ctx.fillText(s,256,(i+.5)*rh);});tx.needsUpdate=true;};draw(lines);return draw;
 }
 for(const [id,x,title] of [['mc',7.25,'MC-SIM'],['plc',9.05,'PLC-SIM']]){
  const g=new THREE.Group();g.position.set(x,1.35,6.8);g.name='training-cabinet-'+id;bay.add(g);
  box(g,1.06,.10,.50,0,-1.24,0,steel);box(g,.97,2.18,.08,0,0,-.22,paint);for(const xx of [-.49,.49])box(g,.08,2.2,.48,xx,0,0,paint);for(const yy of [-1.06,1.06])box(g,1.0,.08,.49,0,yy,0,paint);
  box(g,.88,1.94,.045,0,-.01,-.145,rail);
  for(const xx of [-.36,.36]){box(g,.14,1.66,.10,xx,-.07,-.04,dark);for(let j=0;j<14;j++)box(g,.16,.025,.12,xx,.67-j*.106,-.025,steel);}
  box(g,.80,.19,.035,0,.89,.225,steel);const plate=label(g,.76,.16,0,.89,.25,[title,'TRAINING ONLY']);
  for(const xx of [-.415,.415])for(const yy of [-.91,.72])screw(g,xx,yy,.19);
  for(let yy of [.49,.04,-.41])box(g,.62,.045,.055,0,yy,-.065,steel);
  if(id==='mc'){
   for(let i=0;i<12;i++){let x=-.255+i*.046;for(const y of [.50,.05,-.40]){box(g,.042,.17,.12,x,y,.04,block);box(g,.022,.028,.008,x,y+.04,.105,dark);box(g,.022,.028,.008,x,y-.04,.105,steel);box(g,.016,.003,.004,x,y-.04,.111,dark);}}
  }else{
   box(g,.22,.32,.18,-.18,.43,.02,steel);box(g,.24,.31,.19,.085,.43,.02,dark);box(g,.13,.31,.19,.27,.43,.02,blue);
   label(g,.19,.09,-.18,.45,.115,['CPU','VIRTUAL']);label(g,.22,.09,.085,.45,.12,['AI-SIM','CHANNEL A']);
   for(let i=0;i<6;i++)box(g,.028,.027,.008,-.01+i*.034,.33,.13,i===0?led:rail);
   for(let i=0;i<8;i++)box(g,.065,.19,.12,-.24+i*.068,-.43,.04,block);
  }
  box(g,.66,.25,.045,0,-.75,.12,steel);const screen=label(g,.61,.20,0,-.75,.145,['VIRTUAL SIGNAL','12.32 mA'],'#14353c','#bbf2d2');
  // The large blue training badge is intentionally not an actual terminal.
  const socket=new THREE.Mesh(new THREE.SphereGeometry(.065,24,16),blue.clone());socket.position.set(0,-.16,.23);socket.name='virtual-training-link-'+id;socket.userData.trainingSegment=id==='mc'?'s2':'s3';g.add(socket);
  const banner=label(g,.50,.11,0,-.29,.24,['VIRTUAL LINK']);
  for(const yy of [-.78,.78])box(g,.09,.13,.10,-.48,yy,.235,steel);
  const doorPivot=new THREE.Group();doorPivot.position.set(-.52,0,.255);g.add(doorPivot);box(doorPivot,1.02,2.20,.055,.51,0,0,paint);box(doorPivot,.06,.32,.08,.94,0,.055,steel);label(doorPivot,.72,.18,.51,.70,.035,[title,'SIM SIGNAL CABINET']);doorPivot.rotation.y=-1.95;
  station[id]={g,door:doorPivot,socket,screen,plate,banner,open:true};
 }
 function sync(s){led.color.set(s.complete?0x67dda4:0xefad4c);for(const [id,o] of Object.entries(station)){
   const seg=s.segments.find(x=>x.id===o.socket.userData.trainingSegment);
   o.socket.material.color.set(seg.connected?0x2e9e79:0xd49a43);
   const value=s.complete?s.commandMa.toFixed(2)+' mA':'NO DATA';o.screen([s.complete?'GOOD · SIM':'OPEN PATH · SIM',value],s.complete?'#14353c':'#584020',s.complete?'#bbf2d2':'#fff0cf');
 }}
 function show(id){bay.visible=!!station[id];for(const [key,o] of Object.entries(station))o.g.visible=key===id;}
 function toggle(id){const o=station[id];if(!o)return;o.open=!o.open;o.door.rotation.y=o.open?-1.95:0;return o.open;}
 function markers(id){const o=station[id];return bay.visible&&o?.open?[o.socket]:[];}
 return {sync,show,toggle,markers};
}
