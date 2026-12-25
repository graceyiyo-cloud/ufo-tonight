// 積木與材質：把小零件合併成一個網格，顏色寫在頂點上；花紋都用畫布現場畫
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { gfx } from './gfx.js';
import { TAU, lerp } from './util.js';

const memo = new Map(), keep = (k, f) => { if (!memo.has(k)) { const v = f(); v.keep = true; memo.set(k, v); } return memo.get(k); };
export { keep };
export const col = (c) => new THREE.Color(c);

export const matte = () => keep('matte', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, envMap: gfx.env, envMapIntensity: 0.35 }));
export const gloss = () => keep('gloss', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, envMap: gfx.env, envMapIntensity: 0.75 }));
export const metal = () => keep('metal', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.75, envMap: gfx.env, envMapIntensity: 1.1 }));

const G = {
  ball: (r = 1, s = 18) => keep(`s${s}`, () => new THREE.SphereGeometry(1, s, Math.round(s * 0.7))),
  cap: (l) => keep(`c${l.toFixed(2)}`, () => new THREE.CapsuleGeometry(1, l, 5, 12)),
  cyl: (t, s = 16) => keep(`y${t.toFixed(2)},${s}`, () => new THREE.CylinderGeometry(t, 1, 1, s)),
  tor: (t, a = TAU) => keep(`t${t.toFixed(3)},${a.toFixed(2)}`, () => new THREE.TorusGeometry(1, t, 8, 30, a)),
};
export class Lump {
  constructor() { this.g = []; }
  add(geo, c, p = [0, 0, 0], s = 1, r = [0, 0, 0]) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); g.morphAttributes = {};
    const S = typeof s === 'number' ? [s, s, s] : s; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...S)));
    const n = g.attributes.position.count, a = new Float32Array(n * 3), C = typeof c === 'function' ? null : col(c), P = g.attributes.position; for (let i = 0; i < n; i++) { const q = C || c(P.getX(i), P.getY(i), P.getZ(i)); a[i * 3] = q.r; a[i * 3 + 1] = q.g; a[i * 3 + 2] = q.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); this.g.push(g); return this;
  }
  ball(c, p, s, r) { return this.add(G.ball(), c, p, s, r); }
  cap(c, p, rad, len, r) { return this.add(G.cap(len / rad), c, p, rad, r); }
  cyl(c, p, rad, h, r, top = 1, seg = 16) { return this.add(G.cyl(top, seg), c, p, [rad, h, rad], r); }
  box(c, p, s, r, rad = 0.12) { const m = Math.min(...s), g = keep(`b${s.map((v) => v.toFixed(3))}${rad}`, () => new RoundedBoxGeometry(...s, 2, m * rad * 2)); return this.add(g, c, p, 1, r); }
  tor(c, p, rad, th, r, arc) { return this.add(G.tor(th / rad, arc), c, p, rad, r); }
  // 一根彎彎的管子
  tube(c, pts, rad, seg = 16) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, rad, 7), c); }
  geo() { const g = mergeGeometries(this.g); this.g = []; return g; }
  mesh(m = matte()) { return new THREE.Mesh(this.geo(), m); }
}

export function canvas(w, h, f) { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

// 轉盤拉坏：pts 是 [半徑, 高度] 的輪廓（正面中心 → 口沿 → 背面中心），lobe 是花瓣數
export function lathe(pts, { seg = 48, n = 30, lobe = 0, deep = 0.05, sharp } = {}) {
  const cv = new THREE.SplineCurve(pts.map(([x, y]) => new THREE.Vector2(x, y))), L = (sharp ? pts.map(([x, y]) => new THREE.Vector2(x, y)) : cv.getSpacedPoints(n)).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  const g = new THREE.LatheGeometry(L, seg), P = g.attributes.position, nn = g.attributes.normal, ix = g.index; let R = 0;
  // 輪廓是由上往下畫的，要把面翻到外側
  for (let i = 0; i < nn.count; i++) nn.setXYZ(i, -nn.getX(i), -nn.getY(i), -nn.getZ(i)); for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); }
  for (const p of L) R = Math.max(R, p.x);
  if (lobe) { for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = Math.hypot(x, z), k = 1 + (Math.abs(Math.cos(Math.atan2(z, x) * lobe / 2)) - 0.6) * deep * 2 * (r / R) ** 3; P.setX(i, x * k); P.setZ(i, z * k); } g.computeVertexNormals(); }
  // 半徑對應到貼圖的哪裡（正面）
  const acc = [0]; for (let i = 1; i < L.length; i++) acc.push(acc[i - 1] + L[i].distanceTo(L[i - 1])); const len = acc[acc.length - 1], rim = L.findIndex((p) => p.x === R);
  g.userData = { len, rim: rim / (L.length - 1), at: (r) => { for (let i = 1; i <= rim; i++) if (L[i].x >= r) return lerp(i - 1, i, (r - L[i - 1].x) / Math.max(1e-6, L[i].x - L[i - 1].x)) / (L.length - 1); return rim / (L.length - 1); } };
  return g;
}
// 在碟子上畫花紋。ring 畫圈線，band 塗一圈，around 繞著畫 n 個圖案（單位是碟子的長度，不會變形）
export function glazeTex(g, base, draw, W = 1024, H = 384) {
  const { at, len, rim } = g.userData; const t = canvas(W, H, (x) => {
    x.fillStyle = base; x.fillRect(0, 0, W, H); const o = {
      x, W, H, rim: rim * H, band: (a, b, c) => { x.fillStyle = c; const y = at(a) * H; x.fillRect(0, y, W, at(b) * H - y); }, ring: (r, w, c) => { x.fillStyle = c; x.fillRect(0, at(r) * H - w * H / len / 2, W, w * H / len); }, under: (c) => { x.fillStyle = c; x.fillRect(0, rim * H, W, H); }, lip: (w, c) => { x.fillStyle = c; x.fillRect(0, rim * H - w * H / len / 2, W, w * H / len); },
      around: (n, r, f, off = 0) => { for (let i = 0; i < n; i++) for (const w of [0, i + off < 0.6 ? 1 : 0]) { x.save(); x.translate(((i + off) / n + w) * W, at(r) * H); x.scale(W / (TAU * r), H / len); f(x, i); x.restore(); } },
    }; draw(o);
  }); t.flipY = false; t.wrapS = THREE.RepeatWrapping; return t;
}
export const ceramic = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.2, envMap: gfx.env, envMapIntensity: 0.7, side: THREE.DoubleSide, ...o });

// 玻璃罩：邊緣亮、中間透，左上有一道反光
export const glassMat = (c = '#f4f6f2', a = 1) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { c: { value: col(c) }, a: { value: a } },
  vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: 'uniform vec3 c;uniform float a;varying vec3 n,v;void main(){vec3 N=normalize(n);float f=pow(1.-abs(dot(N,normalize(v))),2.2);float s=smoothstep(.93,.985,dot(N,normalize(vec3(-.55,.62,.62))))+.5*smoothstep(.975,.995,dot(N,normalize(vec3(.6,.25,.75))));gl_FragColor=vec4(c*(.85+.3*s),(f*.62+.07+s*.75)*a);\n#include <colorspace_fragment>\n}',
});
// 柔柔的一團光
export const glowTex = () => keep('glow', () => canvas(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 2.2})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }));
export const glow = (c, s, o = 0.6) => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending })); m.scale.setScalar(s); return m; };
export const shade = (r, o = 0.35, sz = 0.6) => { const m = new THREE.Mesh(keep('plane', () => new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#2d2a3c', transparent: true, opacity: o, depthWrite: false })); m.scale.set(r, 1, r * sz); m.position.y = 0.012; m.renderOrder = 1; return m; };
