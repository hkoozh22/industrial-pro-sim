/* Original procedural industrial materials. No external image files or source assets.
   Visual texture only; no operating guidance or plant-specific appearance is asserted. */
import * as THREE from 'three';

function seedRand(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const fade=t=>t*t*(3-2*t);
function hash(x,y,seed){let h=Math.imul(x+seed,374761393)^Math.imul(y+seed*7,668265263);h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
function noise(x,y,n,seed){
 const s=x*n,t=y*n,ix=Math.floor(s),iy=Math.floor(t),u=fade(s-ix),v=fade(t-iy),a=hash((ix+n)%n,(iy+n)%n,seed),b=hash((ix+1)%n,(iy+n)%n,seed),c=hash((ix+n)%n,(iy+1)%n,seed),d=hash((ix+1)%n,(iy+1)%n,seed);
 return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
}
function canvas(size){let c=document.createElement('canvas');c.width=c.height=size;return c;}
function tex(c,color=false,repeat=[1,1],anisotropy=4){const t=new THREE.CanvasTexture(c);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);t.anisotropy=anisotropy;return t;}
export function makeIndustrialSurfaces(renderer){
 const cache=new Map(),owned=new Set();
 const an=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 function build(kind,repeat){
  const key=kind+':'+repeat.join(',');if(cache.has(key))return cache.get(key);
  const size=kind==='concrete'||kind==='gravel'?512:256;
  const c=canvas(size),b=canvas(size),r=canvas(size),cg=c.getContext('2d'),bg=b.getContext('2d'),rg=r.getContext('2d');
  const ci=cg.createImageData(size,size),bi=bg.createImageData(size,size),ri=rg.createImageData(size,size);
  let seed={concrete:511,gravel:117,paint:629,cast:319,metal:221,insulation:971,rubber:87,mark:193}[kind]||87;
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,low=noise(u,v,4,seed),mid=noise(u,v,17,seed+2),fine=hash(x,y,seed+17),k=4*(y*size+x);
    let col=238,rough=150,bump=128,tint=[1,1,1];
    if(kind==='concrete'){
      const aggregate=mid>.77?14:0,stain=Math.max(0,noise(u,v,3,seed+55)-.60)*45;
      col=220+18*(low-.5)+14*(mid-.5)+(fine-.5)*20+aggregate-stain;
      rough=205+20*(mid-.5)+10*(fine-.5);bump=128+35*(mid-.5)+22*(fine-.5);tint=[1,.99,.965];
    }else if(kind==='gravel'){
      const speck=noise(u,v,64,seed+9);
      col=190+28*(low-.5)+40*(speck-.5)+38*(fine-.5);rough=220;bump=128+75*(speck-.5)+35*(fine-.5);tint=[1,.97,.90];
    }else if(kind==='metal'){
      const brushed=noise(u*.23,v,80,seed+20);
      col=245+6*(low-.5)+8*(brushed-.5)+5*(fine-.5);rough=143+24*(brushed-.5);bump=128+9*(brushed-.5)+4*(fine-.5);
    }else if(kind==='insulation'){
      const sweep=Math.pow(Math.max(0,Math.cos(v*Math.PI*16)),28);
      col=238+10*(low-.5)+8*(mid-.5)-15*sweep+6*(fine-.5);rough=166+15*(mid-.5)+15*sweep;bump=128-12*sweep+8*(fine-.5);tint=[1,.995,.98];
    }else if(kind==='cast'){
      col=222+14*(mid-.5)+18*(fine-.5);rough=207+16*(fine-.5);bump=128+62*(fine-.5)+20*(mid-.5);
    }else if(kind==='paint'){
      const nick=fine>.997&&mid>.52?18:0;
      col=243+10*(low-.5)+7*(mid-.5)+7*(fine-.5)-nick;rough=153+20*(mid-.5)+nick;bump=128+17*(fine-.5);
    }else if(kind==='rubber'){
      col=225+10*(mid-.5)+8*(fine-.5);rough=222;bump=128+13*(fine-.5);
    }else if(kind==='mark'){
      const worn=Math.max(0,noise(u,v,8,seed+3)-.76)*80;
      col=241-worn+10*(fine-.5);rough=185+20*(mid-.5);bump=128+13*(fine-.5);
    }
    for(let i=0;i<3;i++){ci.data[k+i]=clamp(col*tint[i],0,255);bi.data[k+i]=clamp(bump,0,255);ri.data[k+i]=clamp(rough,0,255);}
    ci.data[k+3]=bi.data[k+3]=ri.data[k+3]=255;
  }
  cg.putImageData(ci,0,0);bg.putImageData(bi,0,0);rg.putImageData(ri,0,0);
  const result={map:tex(c,true,repeat,an),bumpMap:tex(b,false,repeat,an),roughnessMap:tex(r,false,repeat,an)};for(const t of Object.values(result))owned.add(t);cache.set(key,result);return result;
 }
 function apply(mat,kind,repeat=[1,1],bump=.01){
  if(!mat?.isMeshStandardMaterial)return false; const m=build(kind,repeat);
  mat.map=m.map;mat.bumpMap=m.bumpMap;mat.roughnessMap=m.roughnessMap;mat.bumpScale=bump;mat.roughness=({metal:.64,insulation:.78,paint:.74,cast:.93,concrete:.95,gravel:.98,rubber:.95,mark:.88})[kind]??mat.roughness;mat.needsUpdate=true;return true;
 }
 function skin(mat){
  const name=String(mat.name||'');
  if(/CONCRETE_FLOOR/.test(name))return apply(mat,'concrete',[10,12],.025);
  if(/CONCRETE_BASE/.test(name))return apply(mat,'concrete',[2,2],.015);
  if(/PIPE_INSULATION/.test(name))return apply(mat,'insulation',[3,2],.010);
  if(/STAINLESS|GALVANIZED/.test(name))return apply(mat,'metal',[2,4],.004);
  if(/CAST_IRON|DARK_IRON|STEEL_STRUCTURE|BURNER_BODY/.test(name))return apply(mat,'cast',[2,2],.013);
  if(/PAINT_|TRANSMITTER_BLUE|CABINET|FURNACE_CLADDING/.test(name))return apply(mat,'paint',[2,2],.006);
  if(/RUBBER|GASKET|CABLE/.test(name))return apply(mat,'rubber',[2,2],.004);
  if(/SAFETY_YELLOW|STRIPE_BLACK|WATER_MARK|FUEL_MARK/.test(name))return apply(mat,'mark',[2,2],.004);
  return false;
 }
 // Distinct, deterministic original contact dirt patches. Not a process leak depiction.
 function contactDecals(scene,points){
  const c=canvas(128),g=c.getContext('2d'),rand=seedRand(24751),rad=g.createRadialGradient(64,64,4,64,64,62);
  rad.addColorStop(0,'rgba(35,29,22,.36)');rad.addColorStop(.45,'rgba(46,39,29,.23)');rad.addColorStop(1,'rgba(46,39,29,0)');g.fillStyle=rad;g.fillRect(0,0,128,128);
  for(let i=0;i<1800;i++){let x=rand()*128,y=rand()*128,dist=Math.hypot(x-64,y-64)/64;if(dist>1)continue;g.fillStyle='rgba(39,31,21,'+(rand()*.12*(1-dist)).toFixed(3)+')';g.fillRect(x,y,1+rand()*2,1+rand()*2);}
  const texture=tex(c,true,[1,1],an);owned.add(texture);
  const geo=new THREE.PlaneGeometry(1,1);geo.rotateX(-Math.PI/2);
  const mat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new THREE.InstancedMesh(geo,mat,points.length);const d=new THREE.Object3D();
  for(let i=0;i<points.length;i++){const [x,z,sx,sz]=points[i];d.position.set(x,.006,z);d.rotation.set(0,0,0);d.scale.set(sx,1,sz);d.updateMatrix();mesh.setMatrixAt(i,d.matrix);}
  mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();scene.add(mesh);return mesh;
 }
 function dispose(){for(const t of owned)t.dispose();owned.clear();cache.clear();}
 return {apply,skin,contactDecals,dispose};
}

