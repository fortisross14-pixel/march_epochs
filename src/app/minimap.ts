// The little globe in the corner. Always faces where the camera looks.
import * as THREE from 'three';
import { spotted } from '../sim/combat';
import { nearest } from '../sim/geo';
import { cellDir } from '../render/view';
import type { Session } from './session';
const BIO = ['#4a8fb5', '#78bccb', '#7fa83e', '#6b9434', '#3f8a45', '#c9ae4a', '#b9ac5a', '#e0c272', '#6f9468', '#b9b89a', '#eef2f4'].map((h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace)), LW = 256, LH = 128;
export class Minimap {
  private lut: Uint16Array; private img: ImageData; private x: CanvasRenderingContext2D; private off: HTMLCanvasElement; private ox: CanvasRenderingContext2D; private cols: THREE.Color[]; readonly S = 116; private e = new THREE.Vector3(); private f = new THREE.Vector3(); private n = new THREE.Vector3();
  constructor(private s: Session, private cv: HTMLCanvasElement) {
    const g = s.g; this.x = cv.getContext('2d')!; this.off = document.createElement('canvas'); this.off.width = this.off.height = this.S; this.ox = this.off.getContext('2d')!; this.img = this.ox.createImageData(this.S, this.S); this.cols = g.nations.map((_, i) => new THREE.Color().setStyle(i === g.wild ? '#888' : g.civ(i).color, THREE.LinearSRGBColorSpace));
    this.lut = new Uint16Array(LW * LH); let h = 0; for (let y = 0; y < LH; y++) { const la = (y / (LH - 1) - 0.5) * Math.PI; for (let x = 0; x < LW; x++) { const lo = (x / LW) * Math.PI * 2; h = nearest(g.w.geo, Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), h); this.lut[y * LW + x] = h; } }
  }
  private at(x: number, y: number, z: number) { const la = Math.asin(Math.max(-1, Math.min(1, y))), lo = Math.atan2(z, x); return this.lut[Math.round((la / Math.PI + 0.5) * (LH - 1)) * LW + (Math.floor(((lo / (Math.PI * 2) + 1) % 1) * LW) % LW)]; }
  draw() {
    const { g, v } = this.s, S = this.S, d = this.img.data, ex = g.explored[g.me], all = v.all; this.f.copy(v.rig.focus); this.n.copy(v.rig.north); this.e.crossVectors(this.n, this.f); const f = this.f, n = this.n, e = this.e;
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const a = (i + 0.5) / (S / 2) - 1, b = 1 - (j + 0.5) / (S / 2), r = a * a + b * b, k = (j * S + i) * 4; if (r > 1) { d[k + 3] = 0; continue; } const z = Math.sqrt(1 - r), c = this.at(e.x * a + n.x * b + f.x * z, e.y * a + n.y * b + f.y * z, e.z * a + n.z * b + f.z * z); let R, G, B; const sh = 0.55 + 0.5 * z;
      if (!ex[c] && !all) { R = 0.58; G = 0.54; B = 0.66; } else { const q = BIO[g.w.biome[c]]; R = q.r; G = q.g; B = q.b; if (g.w.rough[c] === 2) { R = 0.6; G = 0.54; B = 0.48; } const o = g.owner[c]; if (o >= 0) { const t = this.cols[o], m = g.w.land[c] < 0 ? 0.25 : 0.55; R += (t.r - R) * m; G += (t.g - G) * m; B += (t.b - B) * m; } if (!g.seen[c] && !all) { R *= 0.78; G *= 0.78; B *= 0.84; } }
      d[k] = R * sh * 255; d[k + 1] = G * sh * 255; d[k + 2] = B * sh * 255; d[k + 3] = 255;
    }
    this.ox.putImageData(this.img, 0, 0); const D = 2, W = 150; if (this.cv.width !== W * D) this.cv.width = this.cv.height = W * D; const x = this.x; x.setTransform(D, 0, 0, D, 0, 0); x.clearRect(0, 0, W, W); x.imageSmoothingEnabled = true; const r = W / 2 - 5; x.drawImage(this.off, 5, 5, r * 2, r * 2);
    const pt = (p: THREE.Vector3): [number, number] | null => (p.dot(f) < 0.05 ? null : [W / 2 + p.dot(e) * r, W / 2 - p.dot(n) * r]), P = new THREE.Vector3();
    for (const u of g.units.values()) { if (u.n === g.wild || (!all && u.n !== g.me && (!g.seen[u.c] || !spotted(g, u, g.me)))) continue; const q = pt(P.set(u.x, u.y, u.z)); if (!q) continue; x.fillStyle = u.n === g.me ? '#ffffff' : g.civ(u.n).color; x.fillRect(q[0] - 1.2, q[1] - 1.2, 2.4, 2.4); }
    for (const c of g.cities.values()) { if (!all && !ex[c.c]) continue; const q = pt(cellDir(g, c.c, P)); if (!q) continue; x.fillStyle = '#1d1b1d'; x.beginPath(); x.arc(q[0], q[1], c.cap ? 4.4 : 3.4, 0, 7); x.fill(); x.fillStyle = g.civ(c.n).color; x.beginPath(); x.arc(q[0], q[1], c.cap ? 3.2 : 2.3, 0, 7); x.fill(); }
    for (const [c, main] of this.s.ov.marks()) { const q = pt(cellDir(g, c, P)); if (!q) continue; x.fillStyle = main ? '#ffcf5c' : '#8fe3c4'; x.strokeStyle = '#2a1d14'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(q[0], q[1] - 6); x.lineTo(q[0] + 5, q[1]); x.lineTo(q[0], q[1] + 6); x.lineTo(q[0] - 5, q[1]); x.closePath(); x.fill(); x.stroke(); }
    for (const p of this.s.ov.pulses) { const q = pt(cellDir(g, p.c, P)); if (q) { x.strokeStyle = '#ff5b40'; x.lineWidth = 2; x.beginPath(); x.arc(q[0], q[1], 4 + (p.t % 1) * 12, 0, 7); x.stroke(); } }
    const w = Math.min(0.9, (v.rig.dist * 0.62) / g.R); x.strokeStyle = 'rgba(255,244,214,.85)'; x.lineWidth = 1.3; x.strokeRect(W / 2 - (r * w) / 2, W / 2 - (r * w) / 3.2, r * w, (r * w) / 1.6);
  }
  click(px: number, py: number) { const r = 70, a = (px - 75) / r, b = (75 - py) / r, q = a * a + b * b; if (q > 1) return; const z = Math.sqrt(1 - q); this.s.v.rig.flyTo(new THREE.Vector3().addScaledVector(this.e, a).addScaledVector(this.n, b).addScaledVector(this.f, z)); }
}
