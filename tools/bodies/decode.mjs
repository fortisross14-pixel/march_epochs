// node tools/bodies/decode.mjs art-src/bodies/tunic.glb OUT  (needs @gltf-transform/core, @gltf-transform/extensions, meshoptimizer)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const d = await io.read(process.argv[2]);
for (const t of d.getRoot().listTextures()) { console.log('tex', t.getMimeType(), t.getSize()); fs.writeFileSync(process.argv[3] + '.' + t.getMimeType().split('/')[1], t.getImage()); }
for (const e of d.getRoot().listExtensionsUsed()) if (/meshopt|quantiz/i.test(e.extensionName)) e.dispose();
const out = { pos: [], uv: [], idx: [] };
for (const n of d.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const w = n.getWorldMatrix(); for (const p of m.listPrimitives()) { const base = out.pos.length / 3, P = p.getAttribute('POSITION'), U = p.getAttribute('TEXCOORD_0'), v = []; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, v); out.pos.push(w[0]*v[0]+w[4]*v[1]+w[8]*v[2]+w[12], w[1]*v[0]+w[5]*v[1]+w[9]*v[2]+w[13], w[2]*v[0]+w[6]*v[1]+w[10]*v[2]+w[14]); U.getElement(i, v); out.uv.push(v[0], v[1]); } for (const i of p.getIndices().getArray()) out.idx.push(base + i); } }
fs.writeFileSync(process.argv[3] + '.json', JSON.stringify(out)); console.log('verts', out.pos.length / 3, 'tris', out.idx.length / 3);
