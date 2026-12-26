// Shared look: warm lambert with baked colours, limb animation, glow, hit flash and per-cell visibility.
import * as THREE from 'three';

/** Uniforms shared by every material in the world. */
export const U = {
  uTime: { value: 0 }, uCells: { value: null as THREE.DataTexture | null }, uCellsW: { value: 256 }, uMist: { value: new THREE.Color('#c3b9d3') }, uSeason: { value: 0 },
  uFocus: { value: new THREE.Vector3(0, 0, 1) }, uSun: { value: new THREE.Vector3(1, 0, 0) }, uRim: { value: new THREE.Color('#ffcf9a') }, uFar: { value: 0 },
};
export const CELL_GLSL = /* glsl */`
uniform sampler2D uCells; uniform float uCellsW;
vec4 cellAt(float c){ float x = mod(c, uCellsW), y = floor(c / uCellsW); return texture2D(uCells, (vec2(x, y) + 0.5) / uCellsW); }`;
const ANIM = /* glsl */`
attribute vec2 aData; attribute vec3 aPivot;
#ifdef USE_INSTANCING
attribute vec4 iAnim; attribute vec2 iFx;
#endif
uniform float uTime; varying float vGlow; varying vec2 vFx; varying float vCut;
void limbs(inout vec3 p, inout vec3 n){
#ifdef USE_INSTANCING
  vec4 A = iAnim;
#else
  vec4 A = vec4(uTime * 5.0, 0.0, 0.0, 0.0);
#endif
  vCut = A.y < 0.0 ? -A.y - p.y : 9.0; A.y = max(A.y, 0.0); // a building under way is only drawn up to this height
  float id = floor(aData.x + 0.5), a = 0.0, sw = sin(A.x), atk = max(A.z, 0.0), rec = max(-A.z, 0.0), part = clamp(1.0 - (aData.x - id) / 0.45, 0.0, 1.0), push = 0.0;
  vec3 q = p - aPivot; bool rx = false, rz = false, ry = false;
  if (id == 1.0) { a = sw * 0.75 * A.y; rx = true; } else if (id == 2.0) { a = -sw * 0.75 * A.y; rx = true; }
  else if (id == 3.0 && A.z > 1.0) { float h = A.z - 1.0; a = mix(0.62, -2.15, smoothstep(0.05, 0.42, h)); a = mix(a, 0.62, smoothstep(0.5, 0.62, h)); rx = true; } // raise the tool, bring it down
  else if (id == 3.0) { a = -sw * 0.35 * A.y + (atk > 0.0 ? mix(-1.9, 0.75, smoothstep(0.0, 0.42, atk)) * (1.0 - smoothstep(0.55, 1.0, atk)) : 0.0); rx = true; }
  else if (id == 17.0) { a = sw * 0.1 * A.y + (atk > 0.0 ? mix(-1.45, 0.12, smoothstep(0.0, 0.42, atk)) * (1.0 - smoothstep(0.55, 1.0, atk)) : 0.0); rx = true; } // both hands: up over the head and down in front
  else if (id == 4.0) { a = sw * 0.35 * A.y; rx = true; } else if (id == 5.0) { a = A.x * 1.4; rx = true; }
  else if (id == 6.0) { a = uTime * (id + 1.0) * 1.1 + A.w; rz = true; } else if (id == 11.0) { a = uTime * 1.7; ry = true; } else if (id == 12.0) { a = uTime * 0.8 + A.w; rz = true; }
  else if (id == 13.0 || id == 14.0 || id == 16.0) { a = mix((id == 16.0 ? 0.36 : 0.72) + sw * 0.05 * A.y, 0.0, smoothstep(0.0, 0.03, rec)) - 0.12 * smoothstep(0.4, 1.0, rec); rx = true; if (id == 14.0) q *= 1.0 - smoothstep(0.15, 0.3, rec); } // the bow comes up to shoot; the arrow leaves
  else if (id == 15.0) { float th = smoothstep(0.0, 0.32, atk) * (1.0 - smoothstep(0.55, 1.0, atk)); a = -sw * 0.14 * A.y + th * 1.32; push = th; rx = true; } // level the spear and thrust
  else if (id == 8.0) { a = sin(uTime * 1.3 + A.w) * 0.25; rx = true; }
  else if (id == 9.0 || id == 10.0) { a = sin(uTime * 11.0 + A.w * 7.0) * 0.6 * (id == 9.0 ? 1.0 : -1.0); rz = true; }
  else if (id == 7.0) { float w = sin(q.x * 16.0 - uTime * 5.5 + A.w * 6.0) * q.x * 0.28; q.z += w; q.y -= q.x * 0.08; p = q + aPivot; }
  a *= part; if (rx || ry || rz) { float s = sin(a), c = cos(a); mat2 R = mat2(c, s, -s, c); if (rx) { q.yz = R * q.yz; n.yz = R * n.yz; } else if (rz) { q.xy = R * q.xy; n.xy = R * n.xy; } else { q.xz = R * q.xz; n.xz = R * n.xz; } p = q + aPivot; }
  p.z += push * 0.1 * part; p.y += push * 0.05 * part;
  p.y += abs(cos(A.x)) * A.y * 0.022; p.z -= rec * 0.07;
}`;
export type Kind = 'model' | 'plant';
/** kind "plant": instances carry iCell and grow out of the mist when explored; they also sway and take snow. */
export function modelMaterial(kind: Kind = 'model', opt: { transparent?: boolean; opacity?: number } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...opt });
  m.onBeforeCompile = (s) => patch(s, kind, false); m.customProgramCacheKey = () => 'mdl-' + kind; return m;
}
export function modelDepth(kind: Kind = 'model') {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => patch(s, kind, true); m.customProgramCacheKey = () => 'dep-' + kind; return m;
}
function patch(s: THREE.WebGLProgramParametersWithUniforms, kind: Kind, depth: boolean) {
  Object.assign(s.uniforms, U);
  const plant = kind === 'plant';
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${plant ? `attribute vec2 aData; attribute float iCell; uniform float uTime, uSeason; varying float vGlow; varying vec2 vFx; varying float vVis; varying float vSnow; varying float vLeaf; ${CELL_GLSL}` : ANIM}`);
  const head = plant ? `vec4 cel = cellAt(iCell); float grow = smoothstep(0.2, 0.55, cel.r) * (1.0 - step(0.5, cel.b)); vVis = cel.r; vLeaf = cel.a * smoothstep(0.24, 0.32, position.y) * step(aData.x, 0.5);` : '';
  const move = plant ? `transformed.xz += sin(uTime * 1.2 + iCell) * 0.022 * transformed.y * step(aData.x, 0.5); transformed *= grow;` : 'limbs(transformed, nDummy);';
  if (!plant && depth) s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vCut;\nvoid main() { if (vCut < 0.0) discard;');
  if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `${head} vec3 nDummy = vec3(0.0, 1.0, 0.0); vec3 transformed = vec3(position); ${move}`);
  else {
    s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 objectNormal = vec3(normal); ${head} vec3 preT = vec3(position); { ${plant ? 'vec3 transformed = preT;' + move.replace('transformed *= grow;', 'transformed *= grow;') + ' preT = transformed;' : 'limbs(preT, objectNormal);'} }`);
    s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = preT; vGlow = aData.y; ${plant ? 'vFx = vec2(0.0); vSnow = cel.g * smoothstep(0.1, 0.7, objectNormal.y) * step(0.1, position.y);' : '\n#ifdef USE_INSTANCING\nvFx = iFx;\n#else\nvFx = vec2(0.0);\n#endif\n'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vGlow; varying vec2 vFx; uniform vec3 uMist, uRim; uniform float uTime; ${plant ? 'varying float vVis; varying float vSnow; varying float vLeaf;' : 'varying float vCut;'}`);
    if (plant) s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (vLeaf * 0.62 > fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))))) discard;');
    if (!plant) s.fragmentShader = s.fragmentShader.replace('void main() {', 'void main() { if (vCut < 0.0) discard;');
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${plant ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93, 0.96, 1.0), vSnow * 0.9);' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.66, 0.38), step(vCut, 0.035) * 0.85);'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `
      outgoingLight = mix(outgoingLight, diffuseColor.rgb * 1.55, clamp(vGlow, 0.0, 1.0));
      outgoingLight = mix(outgoingLight, vec3(1.0, 0.93, 0.85), clamp(vFx.x, 0.0, 1.0) * 0.75);
      outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.33))) * vec3(0.62, 0.66, 0.8), ${plant ? '(1.0 - smoothstep(0.55, 0.95, vVis)) * 0.55' : 'clamp(vFx.y, 0.0, 1.0) * 0.6'});
      ${plant ? 'outgoingLight = mix(uMist, outgoingLight, smoothstep(0.25, 0.5, vVis));' : ''}
      #include <opaque_fragment>`);
  }
}
/** An instanced batch that grows as needed. Fill it every frame between begin() and end(). */
export class Batch {
  mesh: THREE.InstancedMesh; top = 1; n = 0; last = 0; anim: THREE.InstancedBufferAttribute; fx: THREE.InstancedBufferAttribute; private geo: THREE.BufferGeometry;
  constructor(private parent: THREE.Object3D, geo: THREE.BufferGeometry, private mat: THREE.Material, private dep: THREE.Material | null, private cap = 16, private shadow?: [number, number, number]) { this.geo = geo; this.mesh = null!; this.anim = null!; this.fx = null!; geo.computeBoundingBox(); this.top = Math.max(0.2, geo.boundingBox!.max.y); this.make(cap); }
  private make(cap: number) {
    const old = this.mesh, oa = this.anim, of = this.fx; const g = this.geo.clone(); // shares nothing heavy: attributes are cloned once per growth
    for (const k of Object.keys(this.geo.attributes)) g.setAttribute(k, this.geo.attributes[k]);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.fx = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);
    this.anim.setUsage(THREE.DynamicDrawUsage); this.fx.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iAnim', this.anim); g.setAttribute('iFx', this.fx);
    this.mesh = new THREE.InstancedMesh(g, this.mat, cap); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = !!this.dep; this.mesh.receiveShadow = true; if (this.dep) this.mesh.customDepthMaterial = this.dep;
    const sh = this.shadow; if (sh) { g.setDrawRange(0, sh[0]); this.mesh.onBeforeShadow = () => g.setDrawRange(sh[1], sh[2]); this.mesh.onAfterShadow = () => g.setDrawRange(0, sh[0]); } // the light only needs the simple version
    if (old) { (this.mesh.instanceMatrix.array as Float32Array).set(old.instanceMatrix.array as Float32Array); (this.anim.array as Float32Array).set(oa.array as Float32Array); (this.fx.array as Float32Array).set(of.array as Float32Array); this.parent.remove(old); old.dispose(); }
    this.cap = cap; this.parent.add(this.mesh);
  }
  begin() { this.last = this.n; this.n = 0; }
  add(m: THREE.Matrix4, phase: number, walk: number, atk: number, seed: number, flash: number, dim: number) {
    if (this.n >= this.cap) this.make(this.cap * 2);
    const i = this.n++; m.toArray(this.mesh.instanceMatrix.array, i * 16); const a = this.anim.array, f = this.fx.array; a[i * 4] = phase; a[i * 4 + 1] = walk; a[i * 4 + 2] = atk; a[i * 4 + 3] = seed; f[i * 2] = flash; f[i * 2 + 1] = dim;
  }
  end() {
    this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (!this.n) return;
    for (const [a, s] of [[this.mesh.instanceMatrix, 16], [this.anim, 4], [this.fx, 2]] as [THREE.InstancedBufferAttribute, number][]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * s); a.needsUpdate = true; }
  }
  dispose() { this.parent.remove(this.mesh); this.mesh.dispose(); this.mesh.geometry.dispose(); }
}
