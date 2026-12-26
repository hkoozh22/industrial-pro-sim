/* Original installation details for a fictional instrument-training bay.
 * Decorative physical context only, no live tubing or operating instructions. */
import * as THREE from 'three';
const material=(color,metal,rough)=>new THREE.MeshStandardMaterial({color,metalness:metal,roughness:rough});
export function addInstrumentInstallation(scene){
 const group=new THREE.Group();group.name='ORIGINAL_INSTALLED_INSTRUMENT_DETAIL';scene.add(group);
 const stainless=material(0xadb8b9,.86,.27),brushed=material(0x82949a,.72,.37),galv=material(0x778a90,.66,.42),black=material(0x253138,.14,.72),blue=material(0x245478,.32,.43),frame=material(0x47585d,.52,.42),white=material(0xc6ccc7,.1,.52),orange=material(0xbd6c18,.2,.48),paint=material(0x536b64,.25,.46);
 const all=[];function mesh(geo,mat,p,rotation=null){let m=new THREE.Mesh(geo,mat);m.position.set(...p);if(rotation)m.rotation.set(...rotation);m.castShadow=true;m.receiveShadow=true;group.add(m);all.push(m);return m;}
 function box(w,h,d,p,mat){return mesh(new THREE.BoxGeometry(w,h,d),mat,p);}
 function rod(a,b,r,mat=stainless,segments=16){let p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),d=q.clone().sub(p);let m=mesh(new THREE.CylinderGeometry(r,r,d.length(),segments),mat,p.add(q).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());return m;}
 function curved(points,r,mat=stainless){let c=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'centripetal',.35);return mesh(new THREE.TubeGeometry(c,64,r,10,false),mat,[0,0,0]);}
 function ferrule(a,b,r=.024){rod(a,b,r,brushed,6);}
 function screw(p,axis='z',r=.012){const d=axis==='x'?[.016,0,0]:axis==='y'?[0,.016,0]:[0,0,.016];rod(p,p.map((v,i)=>v+d[i]),r,stainless,6);}
 // Detailed protected visual sample lines from the original DP manifold to the
 // isolated mock training terminal support. Generic, non-operational layout.
 const left=[[-3.705,1.085,6.40],[-3.705,.99,6.40],[-3.73,.89,6.37],[-3.86,.86,6.21],[-4.09,.89,5.93],[-4.26,1.03,5.78],[-4.26,1.38,5.78],[-4.24,1.58,5.80]];
 const right=[[-3.535,1.085,6.40],[-3.535,1.00,6.40],[-3.51,.91,6.34],[-3.75,.80,6.12],[-3.96,.80,5.91],[-4.06,1.03,5.69],[-4.06,1.40,5.69],[-4.05,1.58,5.70]];
 curved(left,.0068);curved(right,.0068);
 mesh(new THREE.TorusGeometry(.139,.0065,10,64),stainless,[-3.62,1.53,6.572]);mesh(new THREE.TorusGeometry(.111,.0032,8,64),black,[-3.62,1.53,6.584]);
 ferrule([-3.705,1.03,6.40],[-3.705,1.09,6.40],.018);ferrule([-3.535,1.03,6.40],[-3.535,1.09,6.40],.018);
 // Original support, two capped mock connectors and small visual tube clamps.
 box(.36,.065,.12,[-4.15,1.60,5.75],frame);
 for(const [x,z] of [[-4.24,5.80],[-4.05,5.70]]){
  rod([x,1.50,z],[x,1.62,z],.024,stainless,12);ferrule([x,1.55,z],[x,1.60,z],.034);
  box(.066,.058,.055,[x,1.65,z],galv);rod([x-.045,1.66,z],[x+.045,1.66,z],.012,black,10);
 }
 for(const [x,y,z] of [[-4.26,1.15,5.78],[-4.06,1.14,5.69],[-3.78,.84,6.13]]){
  box(.08,.035,.08,[x+.025,y,z-.025],frame);screw([x+.063,y,z],'x',.008);
 }
 // Original weatherproof junction box with stepped lid, hinge, latches and
 // flexible cable dressing. No exact field conductor arrangement is provided.
 box(.07,1.36,.07,[-3.01,.78,6.16],galv);box(.30,.08,.30,[-3.01,.12,6.16],frame);
 for(const dx of [-.10,.10])for(const dz of [-.10,.10])screw([-3.01+dx,.17,6.16+dz],'y',.015);
 box(.33,.36,.17,[-3.01,1.25,6.16],grayMaterial());box(.32,.34,.035,[-3.01,1.25,6.26],white);box(.29,.31,.009,[-3.01,1.25,6.285],black);
 box(.27,.29,.025,[-3.01,1.25,6.299],grayMaterial());
 function grayMaterial(){return paint;}
 for(const dx of [-.12,.12])for(const dy of [-.12,.12])screw([-3.01+dx,1.25+dy,6.314],'z',.012);
 for(const yy of [1.14,1.34])box(.025,.08,.035,[-3.182,yy,6.27],galv);box(.035,.11,.04,[-2.837,1.25,6.28],black);
 for(const x of [-3.10,-2.92]){ferrule([x,1.035,6.16],[x,1.085,6.16],.020);rod([x,1.015,6.16],[x,1.04,6.16],.015,black);}
 curved([[-3.427,1.54,6.40],[-3.35,1.54,6.40],[-3.29,1.47,6.37],[-3.28,1.21,6.28],[-3.18,.99,6.21],[-3.10,1.015,6.16]],.011,black);
 // Display plate of the box; original text, not a manufacturer identity.
 function label(t,p,w,h){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#d7d9d4';x.fillRect(0,0,512,128);x.strokeStyle='#464e51';x.lineWidth=4;x.strokeRect(2,2,508,124);x.fillStyle='#23343b';x.font='bold 52px Arial';x.textAlign='center';x.fillText(t,256,83);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const m=new THREE.MeshBasicMaterial({map:tex});return mesh(new THREE.PlaneGeometry(w,h),m,p);}
 label('JB-501L',[-3.01,1.29,6.316],.21,.058);
 // Grounded anchor plates and compact cable tray support around the stand.
 for(const x of [-3.82,-3.42])for(const z of [6.15,6.45])screw([x,.304,z],'y',.018);
 box(.36,.045,.12,[-3.62,1.24,6.24],frame);
 // Small separate service marker, no OEM mark.
 label('TRAINING I/O',[-3.01,1.18,6.316],.19,.041);
 // Original visual pipe clamps on the adjacent feedwater context.
 for(const y of [1.94,2.02])rod([-4.96,y,5.18],[-4.54,y,5.18],.015,galv);
 return {group,count:all.length,dispose(){for(const m of all){m.geometry.dispose();if(m.material.map){m.material.map.dispose();m.material.dispose();}}for(const mat of [stainless,brushed,galv,black,blue,frame,white,orange,paint])mat.dispose();scene.remove(group);}};
}
