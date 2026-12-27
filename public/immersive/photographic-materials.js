/* Photographed CC0 surfaces and HDR sky from Poly Haven; exact provenance in
 * assets/realism/sources.json. All files are local, no runtime third-party fetch. */
import * as THREE from 'three';
import {HDRLoader} from '/vendor/three-r185/addons/loaders/HDRLoader.js';
const ROOT='/immersive/assets/realism/';
export async function loadPhotographicMaterials(renderer){
 const loader=new THREE.TextureLoader(),an=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 const kinds=['floor','base','road'],records=new Map(),clones=new Map(),resources=new Set();
 const items=await Promise.all(kinds.map(async kind=>{const [color,normal,arm]=await Promise.all(['color','normal','arm'].map(role=>loader.loadAsync(ROOT+kind+'-'+role+'.webp')));color.colorSpace=THREE.SRGBColorSpace;normal.colorSpace=THREE.NoColorSpace;arm.colorSpace=THREE.NoColorSpace;return [kind,{color,normal,arm}];}));
 for(const [k,v] of items){records.set(k,v);for(const t of Object.values(v))resources.add(t);}
 function maps(kind,repeat){const key=kind+':'+repeat.join(',');if(clones.has(key))return clones.get(key);const orig=records.get(kind);if(!orig)return null;const t={};for(const [role,texture] of Object.entries(orig)){const q=texture.clone();q.wrapS=q.wrapT=THREE.RepeatWrapping;q.repeat.set(...repeat);q.anisotropy=an;q.channel=0;q.needsUpdate=true;t[role]=q;resources.add(q);}clones.set(key,t);return t;}
 function apply(mat,kind,repeat,scale){const m=maps(kind,repeat);if(!m||!mat?.isMeshStandardMaterial)return false;mat.map=m.color;mat.normalMap=m.normal;mat.normalMapType=THREE.TangentSpaceNormalMap;mat.normalScale.set(scale,scale);mat.bumpMap=null;mat.roughnessMap=m.arm;mat.aoMap=m.arm;mat.aoMapIntensity=.58;mat.roughness=1;mat.metalness=0;mat.color.set(0xffffff);mat.needsUpdate=true;return true;}
 function skin(mat){const name=String(mat.name||'');if(/CONCRETE_FLOOR/.test(name))return apply(mat,'floor',[6.4,8],.74);if(/CONCRETE_BASE/.test(name))return apply(mat,'base',[1,1],.54);return false;}
 function dispose(){for(const t of resources)t.dispose();resources.clear();records.clear();clones.clear();}
 return {skin,apply,dispose};
}
export async function loadPhotographicSky(renderer){
 const t=await new HDRLoader().setDataType(THREE.FloatType).loadAsync(ROOT+'day-sky.hdr');
 // The original sky is unclipped; limit only the solar-core outlier at runtime
 // because a separate directional sun supplies direct shadows. Retain all sky colour.
 const src=t.image.data,out=new Uint16Array(src.length);
 for(let i=0;i<src.length;i+=4){for(let c=0;c<3;c++)out[i+c]=THREE.DataUtils.toHalfFloat(Math.min(32,Math.max(0,src[i+c])));out[i+3]=THREE.DataUtils.toHalfFloat(1);}
 t.image.data=out;t.type=THREE.HalfFloatType;t.colorSpace=THREE.LinearSRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;t.needsUpdate=true;
 const pm=new THREE.PMREMGenerator(renderer);const env=pm.fromEquirectangular(t);pm.dispose();return {sky:t,environment:env,dispose(){env.dispose();t.dispose();}};
}
