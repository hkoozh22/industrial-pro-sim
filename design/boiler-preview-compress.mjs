import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {dedup,prune,weld,draco} from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.encoder':await draco3d.createEncoderModule(),'draco3d.decoder':await draco3d.createDecoderModule()});
const doc=await io.read(process.argv[2]);await doc.transform(weld(),dedup(),prune({keepAttributes:true}),draco({method:'edgebreaker',quantizePosition:14,quantizeNormal:10,quantizeTexcoord:12}));await io.write(process.argv[3],doc);
