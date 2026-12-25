// 三個地方：山坡、頂樓、海邊。天空、遠景、地面和擺設
import * as THREE from 'three';
import { Lump, keep, matte, metal, canvas, col, glow, shade, lathe } from './clay.js';
import { cow } from './dish.js';
import { TAU, lerp, rng, smooth } from './util.js';

// 每個地方的天色，由地平線往上。light 是打在東西上的光
const TONE = {
  hill:  { sky: ['#efc4ad', '#cf9fa6', '#8d809f', '#565a80'], fog: '#c79ea6', key: '#ffe9cf', up: '#f6e4dc', low: '#7f8a86', moon: [0.1, 0.36, 1.25] },
  roof:  { sky: ['#e3b5a8', '#ab92a8', '#6d6c94', '#444a70'], fog: '#a88fa6', key: '#ffe3c6', up: '#ece0e2', low: '#807c92', moon: [0.115, 0.42, 1.0] },
  beach: { sky: ['#d9c3bd', '#a5a5b8', '#66779c', '#3f4f77'], fog: '#a3a4b7', key: '#f6ecd8', up: '#e6e6ea', low: '#8b8c9a', moon: [0.05, 0.3, 1.25] },
};

function sky(T) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: col(T.sky[0]) }, b: { value: col(T.sky[1]) }, c: { value: col(T.sky[2]) }, d: { value: col(T.sky[3]) }, t: { value: 0 } },
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform vec3 a,b,c,d;uniform float t;varying vec3 p;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 q){return n(q)*.55+n(q*2.1+3.)*.28+n(q*4.3+7.)*.17;}
void main(){vec3 r=normalize(p);float e=asin(clamp(r.y,-1.,1.)),z=atan(r.x,-r.z);
vec3 k=mix(a,b,smoothstep(-.02,.13,e));k=mix(k,c,smoothstep(.09,.33,e));k=mix(k,d,smoothstep(.3,.72,e));
float w=smoothstep(.52,.8,fb(vec2(z*2.6+t*.006,e*13.)))*smoothstep(-.02,.06,e)*(1.-smoothstep(.2,.42,e));k=mix(k,mix(a,vec3(1.,.95,.9),.35),w*.34);
vec2 g=vec2(z,e)*26.,i=floor(g),f=fract(g)-.5;float s=h(i);vec2 o=(vec2(h(i+3.),h(i+9.))-.5)*.7;float big=step(.93,s);float l=length(f-o);
float st=step(.6,s)*smoothstep(.05+.05*big,.0,l)*(.55+.45*sin(t*(1.+s*2.)+s*60.))*smoothstep(.1,.42,e);k+=st*vec3(1.,.93,.82)*(.5+.4*big);
gl_FragColor=vec4(k,1.);
#include <colorspace_fragment>
}` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 24), m); s.renderOrder = -20; s.frustumCulled = false; return s;
}
function moon([az, el, r]) {
  const g = new THREE.Group(), d = 120, y = Math.sin(el) * d, q = Math.cos(el) * d; g.position.set(Math.sin(az) * q, y, -Math.cos(az) * q); const t = canvas(256, 256, (x) => { x.fillStyle = '#fdf3dc'; x.beginPath(); x.arc(128, 128, 126, 0, TAU); x.fill(); const R = rng(4); x.fillStyle = 'rgba(214,190,160,.33)'; for (const [a, b, c] of [[90, 86, 30], [150, 70, 20], [168, 140, 34], [100, 160, 26], [70, 128, 13], [140, 196, 15], [128, 116, 11]]) { x.beginPath(); x.ellipse(a, b, c, c * (0.8 + R() * 0.3), R() * 3, 0, TAU); x.fill(); } });
  const m = new THREE.Mesh(new THREE.CircleGeometry(r * 4.6, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); const h = glow('#ffe9c6', r * 34, 0.34), h2 = glow('#fff2d8', r * 15, 0.3); h.position.z = -0.5; h2.position.z = -0.3; for (const o of [m, h, h2]) { o.renderOrder = -15; g.add(o); } g.lookAt(0, 1.7, 9); return g;
}
// 一層遠山（或其他剪影）：f(x) 給高度，由上到下漸漸融進霧裡
function ridge(z, f, top, bot, w = 90, base = -4) {
  const n = 160, P = [], C = [], I = [], A = col(top), B = col(bot); for (let i = 0; i <= n; i++) { const x = (i / n - 0.5) * w, y = f(x); P.push(x, y, 0, x, base, 0); C.push(A.r, A.g, A.b, B.r, B.g, B.b); if (i) { const a = i * 2; I.push(a - 2, a - 1, a, a, a - 1, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.position.z = z; m.renderOrder = -10; return m;
}
// 地面：越遠越融進霧色
function ground(near, far, fog, hf = () => 0, { w = 60, z0 = 10, z1 = -46, nx = 60, nz = 70, tint } = {}) {
  const P = [], C = [], I = [], N = col(near), F = col(far), G = col(fog), q = new THREE.Color(), R = rng(3); for (let j = 0; j <= nz; j++) { const k = (j / nz) ** 1.6, z = lerp(z0, z1, k); for (let i = 0; i <= nx; i++) { const x = (i / nx - 0.5) * w * (0.35 + k * 1.3); P.push(x, hf(x, z), z); q.copy(N).lerp(F, smooth((6 - z) / 16)).lerp(G, smooth((-10 - z) / 40) * 0.75); if (tint) tint(q, x, z, R); C.push(q.r, q.g, q.b); if (i && j) { const a = j * (nx + 1) + i; I.push(a - nx - 2, a - nx - 1, a, a - nx - 2, a, a - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const N2 = g.attributes.normal; if (N2.getY(5) < 0) { for (let i = 0; i < I.length; i += 3) [I[i], I[i + 1]] = [I[i + 1], I[i]]; g.setIndex(I); g.computeVertexNormals(); } return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }));
}
// 草：一把一把插在地上，隨風搖
function grass(n, area, hf, [root, tip], h = 0.2, skip = () => false) {
  const g = new THREE.InstancedBufferGeometry(), b = [-0.5, 0, 0, 0.5, 0, 0, -0.3, 0.55, 0, 0.3, 0.55, 0, 0, 1, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(b, 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]); const o = [], s = [], R = rng(11); let k = 0; while (k < n) { const u = R(), z = lerp(area[0], area[1], u ** 0.8), x = (R() - 0.5) * (area[2] + (area[0] - z) * 1.1); if (skip(x, z)) { k += 0.2; continue; } o.push(x, hf(x, z), z); s.push(h * (0.5 + R() * 0.8), R() * TAU, R()); k++; }
  g.instanceCount = o.length / 3; g.setAttribute('o', new THREE.InstancedBufferAttribute(new Float32Array(o), 3)); g.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(s), 3));
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, a: { value: col(root) }, b: { value: col(tip) } }, vertexShader: 'attribute vec3 o,s;uniform float t;varying float y;varying float k;void main(){y=position.y;k=s.z;float c=cos(s.y),d=sin(s.y);vec3 p=vec3(position.x*.05*c,position.y*s.x,position.x*.05*d);float w=sin(t*1.6+o.x*.9+o.z*.7)*.06+sin(t*2.7+s.y)*.02+(s.z-.5)*.1;p.x+=w*y*y*s.x*5.;gl_Position=projectionMatrix*viewMatrix*vec4(o+p,1.);}', fragmentShader: 'uniform vec3 a,b;varying float y,k;void main(){gl_FragColor=vec4(mix(a,b,y)*(.9+.2*k),1.);\n#include <colorspace_fragment>\n}' });
  const M = new THREE.Mesh(g, m); M.frustumCulled = false; return M;
}

export const SLOTS = [[0.12, -3.5], [-2.3, -4.4], [2.3, -4.6], [-0.3, -6.3], [1.25, -5.7], [-3.1, -7.0], [3.2, -7.2], [0.9, -8.2], [-1.6, -8.4], [2.3, -8.8], [-3.9, -9.0], [4.2, -9.0]];

const MAKE = {
  hill(g, T, up) {
    const hf = (x, z) => Math.sin(x * 0.21 + 1) * 0.22 * smooth((-2 - z) / 8) + Math.sin(z * 0.33 + x * 0.1) * 0.16 * smooth((-4 - z) / 8) - smooth((-14 - z) / 18) * 0.5; g.hf = hf;
    g.add(ridge(-88, (x) => 7.5 + Math.sin(x * 0.075 + 0.6) * 3.2 + Math.sin(x * 0.19) * 1.1, '#b795a8', T.sky[0], 150), ridge(-70, (x) => 4.2 + Math.sin(x * 0.11 + 2.4) * 2 + Math.sin(x * 0.27 + 1) * 0.6, '#a08da2', '#d2aaa6', 130), ridge(-52, (x) => 1.5 + Math.sin(x * 0.15 + 4.4) * 1 + Math.sin(x * 0.4) * 0.25, '#8b8d9a', '#b79ba0', 110));
    g.add(ground('#7f9a86', '#93a68f', T.fog, hf)); const gr = grass(7000, [7.2, -15, 7], hf, ['#728d7a', '#a7b897'], 0.15, (x, z) => (Math.abs(x) < 1.75 && z > -0.9 && z < 0.8)); g.add(gr); up.push((dt, t) => { gr.material.uniforms.t.value = t; });
    // 山坡上的小屋和樹
    const L = new Lump(); L.box('#efe2cd', [0, 0.7, 0], [2.2, 1.4, 1.6], [0, 0, 0], 0.05).box('#b07d72', [-0.62, 1.72, 0], [1.75, 0.12, 2.0], [0, 0, 0.6], 0.2).box('#a37267', [0.62, 1.72, 0], [1.75, 0.12, 2.0], [0, 0, -0.6], 0.2).box('#efe2cd', [0, 1.55, 0], [1.3, 0.6, 1.5], [0, 0, 0], 0.05).box('#b07d72', [0.75, 2.2, 0], [0.26, 0.8, 0.26]).box('#8d6f5c', [-0.6, 0.45, 0.81], [0.42, 0.9, 0.05]); const h = L.mesh(); h.position.set(4.5, hf(4.5, -17) - 0.05, -17); h.rotation.y = -0.35; const win = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.5), new THREE.MeshBasicMaterial({ color: '#ffe0a0' })); win.position.set(0.42, 0.85, 0.82); h.add(win); const wg = glow('#ffd68f', 3.2, 0.5); wg.position.set(0.42, 0.85, 1.1); h.add(wg); g.add(h);
    const tree = (x, z, s, c) => { const q = new Lump(); q.cyl('#8d6f5c', [0, 0.45, 0], 0.09, 0.9).ball(c, [0, 1.35, 0], [0.62, 0.68, 0.6]).ball(c, [0.38, 1.1, 0.1], 0.42).ball(c, [-0.38, 1.05, 0], 0.4); const m = q.mesh(); m.position.set(x, hf(x, z) - 0.05, z); m.scale.setScalar(s); g.add(m); }; tree(6.7, -18, 1.5, '#8a9f88'); tree(-6, -15, 1.5, '#8fa58c'); tree(-7.6, -17, 1.9, '#7f9684'); tree(-4.9, -21, 1.2, '#94a792'); tree(2.6, -22, 1.2, '#94a792');
    const F = new Lump(); for (let i = -9; i < 10; i++) F.box('#d8c6ab', [i * 1.15, 0.32, 0], [0.12, 0.7, 0.08]); F.box('#cdb99c', [0, 0.45, 0.02], [21, 0.09, 0.05]).box('#cdb99c', [0, 0.22, 0.02], [21, 0.09, 0.05]); const f = F.mesh(); f.position.set(0, -0.12, -12.5); g.add(f);
    const herd = [[-3.6, -9.6, 0.9], [3.7, -10.4, -1.9]].map(([x, z, r], i) => { const c = cow(); c.scale.setScalar(0.95); c.position.set(x, hf(x, z), z); c.rotation.y = r; const s = shade(0.7, 0.4); s.position.set(x, hf(x, z) + 0.02, z); g.add(c, s); return { c, r, i }; }); up.push((dt, t) => { for (const { c, r, i } of herd) { c.rotation.y = r + Math.sin(t * 0.3 + i * 2) * 0.25; c.rotation.x = Math.max(0, Math.sin(t * 0.45 + i * 3)) * 0.07; } });
    const D = new Lump(), R = rng(8); for (let i = 0; i < 46; i++) { const x = (R() - 0.5) * 9, z = lerp(5.4, -9, R()); if (Math.abs(x) < 1.8 && z > -1) continue; const c = ['#f3ead9', '#e2b0a8', '#e8cf9b'][i % 3], y = hf(x, z) + 0.14 + R() * 0.07; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; D.ball(c, [x + Math.cos(a) * 0.03, y, z + Math.sin(a) * 0.03], [0.026, 0.016, 0.026]); } D.ball('#d3a45f', [x, y + 0.012, z], 0.018); } g.add(D.mesh());
  },
  roof(g, T, up) {
    g.hf = () => 0; // 遠方的樓
    const city = (z, n, h0, h1, top, bot, seed, wn, win) => { const R = rng(seed), t = canvas(1024, 256, (x, w, h) => { x.clearRect(0, 0, w, h); let a = 0; while (a < w) { const bw = 34 + R() * 60, bh = h * lerp(h0, h1, R()); const q = x.createLinearGradient(0, h - bh, 0, h); q.addColorStop(0, top); q.addColorStop(1, bot); x.fillStyle = q; x.fillRect(a, h - bh, bw - 2, bh); if (R() < 0.45) x.fillRect(a + bw * 0.3, h - bh - 9, bw * 0.3, 10); if (R() < 0.3) x.fillRect(a + bw * 0.6, h - bh - 22, 2, 24); for (let y = h - bh + 9; y < h - 8; y += 12) for (let i = a + 6; i < a + bw - 9; i += 10) if (R() < win) { x.fillStyle = R() < 0.8 ? wn : '#f7d3c4'; x.globalAlpha = 0.4 + R() * 0.55; x.fillRect(i, y, 5, 6); x.globalAlpha = 1; } a += bw; } }); const m = new THREE.Mesh(new THREE.PlaneGeometry(z * 1.7, z * 0.425), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.set(0, z * 0.2 - 3.2, -z); m.renderOrder = -10 + 60 / z; g.add(m); };
    city(75, 1, 0.3, 0.66, '#97859f', '#bd9da5', 5, '#f3d7a8', 0.18); city(48, 1, 0.22, 0.52, '#77718f', '#988397', 9, '#ffdf9f', 0.3);
    // 頂樓地磚
    const tile = canvas(512, 512, (x, w, h) => { const R = rng(2); x.fillStyle = '#a98f8a'; x.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const k = R(); x.fillStyle = `rgb(${184 + k * 14 | 0},${146 + k * 12 | 0},${132 + k * 12 | 0})`; x.beginPath(); x.roundRect(i * 64 + 2, j * 64 + 2, 60, 60, 4); x.fill(); } for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(120,98,104,.1)'; x.beginPath(); x.arc(R() * w, R() * h, 10 + R() * 40, 0, TAU); x.fill(); } }); tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(6, 6); const fl = new THREE.Mesh(new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tile })); fl.position.z = -2; g.add(fl);
    const W = new Lump(); W.box('#cfc3bb', [0, 0.42, -11], [30, 0.95, 0.35], [0, 0, 0], 0.08).box('#ded3c9', [0, 0.93, -11], [30, 0.13, 0.5], [0, 0, 0], 0.2); for (let i = -9; i < 10; i++) W.box('#beb1ad', [i * 1.6, 0.45, -10.8], [0.05, 0.72, 0.04]); g.add(W.mesh());
    // 不鏽鋼水塔
    const S = new Lump(), M = new Lump(); for (const [x, z, s] of [[-3.2, -9.4, 1], [-5.2, -9.6, 0.92]]) { S.add(lathe([[0, 1.95], [0.3, 1.9], [0.72, 1.7], [0.8, 1.55], [0.8, 0.2], [0.74, 0.1], [0, 0.08]], { seg: 32, n: 40 }), '#c5ccd0', [x, 0.75, z], s); for (const y of [0.45, 0.8, 1.15, 1.45]) S.tor('#aeb7bd', [x, 0.75 + y * s, z], 0.8 * s, 0.018, [Math.PI / 2, 0, 0]); for (const a of [-0.5, 0.5]) for (const b of [-0.5, 0.5]) M.box('#8f8791', [x + a, 0.4, z + b], [0.09, 0.8, 0.09]); M.box('#8f8791', [x, 0.8, z], [1.4, 0.08, 1.4]); } g.add(S.mesh(metal()), M.mesh());
    // 晾衣繩：衣服、褲子、碟巾
    const P = new Lump(); for (const x of [1.2, 6.5]) P.cyl('#9b8a86', [x, 1.25, -8.6], 0.05, 2.5).cyl('#9b8a86', [x, 2.3, -8.6], 0.03, 0.8, [Math.PI / 2, 0, 0]); g.add(P.mesh()); const cl = []; for (const [i, [c, w, h]] of [['#e8d9c3', 0.95, 0.9], ['#d3a49e', 0.7, 0.75], ['#a9bcb4', 1.0, 0.62], ['#efe6d6', 0.6, 0.95], ['#b9b0c6', 0.85, 0.7]].entries()) { const q = new THREE.PlaneGeometry(w, h, 6, 6); q.translate(0, -h / 2, 0); const m = new THREE.Mesh(q, new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide })); m.position.set(1.65 + i * 1.03, 2.28 - Math.sin((i + 0.5) / 5 * Math.PI) * 0.14, -8.6); g.add(m); cl.push(m); } up.push((dt, t) => { for (const [i, m] of cl.entries()) { m.rotation.x = Math.sin(t * 1.3 + i * 0.7) * 0.14 + 0.08; m.rotation.y = Math.sin(t * 0.9 + i) * 0.1; } });
    g.add(new Lump().tube('#8f8791', [[1.2, 2.34, -8.6], [3.85, 2.18, -8.6], [6.5, 2.34, -8.6]], 0.012, 20).mesh());
    // 保麗龍箱種的蔥、盆栽、天線
    const B = new Lump(), R = rng(6); for (const [x, z, r] of [[-3.1, -7.4, 0.1], [-2.0, -9.9, 0], [3.4, -9.8, 0.05]]) { B.box('#f1ede4', [x, 0.22, z], [1.05, 0.42, 0.6], [0, r, 0], 0.12).box('#7c6459', [x, 0.42, z], [0.92, 0.05, 0.47], [0, r, 0]); for (let i = 0; i < 16; i++) { const a = x + (R() - 0.5) * 0.8, b = z + (R() - 0.5) * 0.34, h = 0.34 + R() * 0.26; B.tube(i % 3 ? '#8fa882' : '#a5ba90', [[a, 0.42, b], [a + (R() - 0.5) * 0.08, 0.42 + h * 0.6, b], [a + (R() - 0.5) * 0.3, 0.42 + h, b]], 0.02, 6); } } for (const [x, z, s, c] of [[5.6, -7.6, 1, '#8fa58c'], [-5.4, -6.7, 0.8, '#94a98c']]) { B.add(lathe([[0, 0.5], [0.34, 0.5], [0.36, 0.44], [0.26, 0], [0, 0]], { seg: 20, n: 24 }), '#b98070', [x, 0, z], s); for (let i = 0; i < 9; i++) { const a = i * 0.7; B.ball(c, [x + Math.cos(a) * 0.24 * s, (0.8 + (i % 3) * 0.2) * s, z + Math.sin(a) * 0.2 * s], [0.24 * s, 0.22 * s, 0.24 * s]); } }
    B.cyl('#8f8791', [7.4, 1.9, -10.6], 0.035, 3.6); for (const [i, w] of [0.9, 0.75, 0.6, 0.5].entries()) B.cyl('#8f8791', [7.4, 3.6 - i * 0.22, -10.6], 0.018, w, [0, 0, Math.PI / 2]); g.add(B.mesh());
    // 一串小燈泡
    const lit = []; for (const [a, b] of [[[-7.5, 2.5, -10.6], [0, 1.75, -10.8]], [[0, 1.75, -10.8], [7.4, 2.9, -10.6]]]) { const pts = []; for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([lerp(a[0], b[0], k), lerp(a[1], b[1], k) - Math.sin(k * Math.PI) * 0.4, lerp(a[2], b[2], k)]); } g.add(new Lump().tube('#6b6478', pts, 0.012, 30).mesh()); for (let i = 1; i < 10; i++) { const q = new THREE.Mesh(keep('bulb', () => new THREE.SphereGeometry(0.055, 10, 8)), keep('bulbM', () => new THREE.MeshBasicMaterial({ color: '#ffe6b0' }))); q.position.set(pts[i][0], pts[i][1] - 0.07, pts[i][2]); const h = glow('#ffcf8a', 0.75, 0.5); q.add(h); g.add(q); lit.push(h); } } g.add(new Lump().cyl('#8f8791', [0, 1.3, -10.8], 0.03, 0.95).mesh()); up.push((dt, t) => { for (const [i, h] of lit.entries()) h.material.opacity = 0.42 + Math.sin(t * 1.7 + i * 1.3) * 0.1; });
  },
  beach(g, T, up) {
    const hf = (x, z) => (z > -8 ? Math.sin(x * 0.5 + z * 0.3) * 0.05 * smooth((-1.5 - z) / 3) : 0) - smooth((-8.2 - z) / 3) * 0.55; g.hf = hf; g.add(ground('#cbb6a0', '#cdbba9', T.fog, hf, { z1: -13, tint: (q, x, z, R) => { const w = smooth((-7.6 - z) / 1.6); q.lerp(col('#a3978f'), w * 0.7); q.multiplyScalar(0.97 + R() * 0.05); } }));
    // 海：月光在水面碎開，岸邊有一道浪花
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(260, 200, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, uniforms: { t: { value: 0 }, a: { value: col('#8596ab') }, b: { value: col(T.sky[0]) }, m: { value: col('#fff0d2') }, mx: { value: 0.05 } }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform float t,mx;uniform vec3 a,b,m;varying vec3 w;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){float d=-w.z-9.;float far=smoothstep(2.,75.,d);vec3 k=mix(a,mix(a,b,.72),far);float s=n(vec2(w.x*.9,w.z*2.4+t*.7))*.6+n(vec2(w.x*2.2-t*.4,w.z*5.))*.4;k*=.94+.12*s;
float ang=atan(w.x,9.-w.z)-mx;float gl=exp(-ang*ang*70.)*smoothstep(.56,.74,n(vec2(w.x*1.5/(1.+far*3.),w.z*3.2/(1.+far*5.)-t*1.1))+.1*far);k=mix(k,m,gl*.8);
float e=d-.4-sin(w.x*.7+t*.5)*.25-sin(t*.8)*.35-n(vec2(w.x*1.7,t*.3))*.3;float f=smoothstep(.0,.08,e)*(1.-smoothstep(.12,.55,e));k=mix(k,vec3(.98,.95,.9),f*.75);float f2=smoothstep(1.8,1.9,e)*(1.-smoothstep(1.95,2.3,e))*step(.42,n(vec2(w.x*1.1,3.+t*.2)));k=mix(k,vec3(.96,.94,.92),f2*.4);
gl_FragColor=vec4(k,smoothstep(-.02,.05,e)*mix(.88,1.,smoothstep(0.,3.,e)));
#include <colorspace_fragment>
}` })); sea.position.set(0, -0.3, -100); g.add(sea); up.push((dt, t) => { sea.material.uniforms.t.value = t; });
    g.add(ridge(-130, (x) => (x < -18 ? 2.5 + Math.sin(x * 0.09) * 2.2 + Math.sin(x * 0.21) * 0.8 : -2 + 0), '#8c93ab', '#b3aebb', 200, -2));
    // 岬角、燈塔和掃過去的光
    const L = new Lump(); L.ball('#8b9186', [0, -0.7, 0], [6.5, 2.3, 3]).ball('#96998c', [3.4, -0.6, -0.5], [5, 2.9, 3]).ball('#7f8780', [-3.4, -0.9, 0.4], [3, 1.4, 1.6]); L.cyl('#f3ead9', [0.6, 3.2, 0], 0.72, 3.6, [0, 0, 0], 0.68, 24); for (const y of [2.35, 3.65]) L.cyl('#b5716c', [0.6, y, 0], 0.69 - (y - 1.4) * 0.07, 0.5, [0, 0, 0], 0.95, 24); L.cyl('#5d5a6c', [0.6, 5.05, 0], 0.66, 0.12).cyl('#5d5a6c', [0.6, 5.8, 0], 0.46, 0.4, [0, 0, 0], 0.1); const h = L.mesh(); h.position.set(5.6, 0, -27); g.add(h); const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.55, 14), new THREE.MeshBasicMaterial({ color: '#fff0c4' })); lamp.position.set(0.6, 5.38, 0); h.add(lamp); const lg = glow('#ffe6ac', 5, 0.7); lg.position.copy(lamp.position); h.add(lg);
    const ray = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.6).translate(-12, 0, 0), new THREE.MeshBasicMaterial({ map: canvas(256, 64, (x, w, hh) => { for (let i = 0; i < w; i++) { const k = i / w, q = x.createLinearGradient(0, 0, 0, hh), wd = Math.min(0.5, 0.5 * (1 - k) + 0.03); q.addColorStop(0.5 - wd, 'rgba(255,240,200,0)'); q.addColorStop(0.5, `rgba(255,240,200,${k ** 1.5 * 0.6})`); q.addColorStop(0.5 + wd, 'rgba(255,240,200,0)'); x.fillStyle = q; x.fillRect(i, 0, 1, hh); } }), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); ray.position.copy(lamp.position); h.add(ray); up.push((dt, t) => { const a = t * 0.55; ray.rotation.y = a; ray.material.opacity = 0.35 + 0.65 * Math.abs(Math.cos(a)); lg.material.opacity = 0.5 + 0.45 * Math.max(0, -Math.sin(a)) ** 6; });
    // 海平線上的漁火
    const bo = []; for (const [i, x] of [-26, -17, -7, 8, 15].entries()) { const q = glow(i % 2 ? '#e8f4e4' : '#fff0c8', 2.6, 0.8); q.position.set(x, 0.9, -84); g.add(q); const d = glow('#fff3d6', 0.9, 1); d.position.copy(q.position); g.add(d); bo.push(q); } up.push((dt, t) => { for (const [i, q] of bo.entries()) q.material.opacity = 0.6 + Math.sin(t * 2.1 + i * 2) * 0.15; });
    // 陽傘、沙堡、漂流木、海星、螃蟹
    const B = new Lump(); B.cyl('#e9dcc6', [-3.0, 1.1, -7.2], 0.05, 2.3, [0, 0, 0.12]); const um = new Lump(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const s = new THREE.SphereGeometry(1, 6, 8, a, TAU / 8, 0, Math.PI * 0.42); um.add(s, i % 2 ? '#f3ead9' : '#cf9791', [0, 0, 0], [1.5, 0.95, 1.5]); } um.ball('#b98a5e', [0, 0.97, 0], 0.06); const U = um.mesh(keep('umb', () => { const m = matte().clone(); m.side = THREE.DoubleSide; m.keep = true; return m; })); U.position.set(-3.12, 1.45, -7.2); U.rotation.z = 0.12; g.add(U);
    B.add(lathe([[0, 0.42], [0.28, 0.42], [0.36, 0], [0, 0]], { seg: 24, n: 24 }), '#d8c4ac', [2.75, 0, -5.2]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; B.box('#d8c4ac', [2.75 + Math.cos(a) * 0.24, 0.47, -5.2 + Math.sin(a) * 0.24], [0.1, 0.12, 0.1]); } B.add(lathe([[0, 0.72], [0.15, 0.72], [0.2, 0.4], [0, 0.4]], { seg: 20, n: 24 }), '#d2bda4', [2.75, 0, -5.2]).cyl('#8d6f5c', [2.75, 0.86, -5.2], 0.012, 0.32).box('#b5716c', [2.85, 0.97, -5.2], [0.18, 0.11, 0.015]);
    B.tube('#a08a78', [[-3.4, 0.1, -3.4], [-2.8, 0.16, -3.6], [-2.1, 0.08, -3.5]], 0.09).tube('#a08a78', [[-2.9, 0.15, -3.55], [-2.8, 0.36, -3.4]], 0.045); const R = rng(9); for (const [x, z, c] of [[2.7, -2.6, '#d59a86'], [-1.9, 2.2, '#cf9791'], [1.9, 2.6, '#d9b48a']]) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + x; B.ball(c, [x + Math.cos(a) * 0.09, 0.03, z + Math.sin(a) * 0.09], [0.085, 0.028, 0.042], [0, -a, 0]); } for (let i = 0; i < 34; i++) { const x = (R() - 0.5) * 9, z = lerp(4.6, -7.4, R()); B.ball(['#efe4d4', '#b9aaa0', '#d9b7ab', '#a9b4b0'][i % 4], [x, hf(x, z) + 0.015, z], [0.03 + R() * 0.045, 0.022, 0.03 + R() * 0.03], [0, R() * 3, 0]); } g.add(B.mesh());
    const C = new Lump(); C.ball('#c9786a', [0, 0.1, 0], [0.15, 0.09, 0.11]); for (const s of [-1, 1]) { C.ball('#c9786a', [s * 0.2, 0.15, 0.08], [0.06, 0.05, 0.045]).cap('#c9786a', [s * 0.05, 0.2, 0.05], 0.01, 0.05).ball('#2f2b36', [s * 0.05, 0.245, 0.05], 0.02); for (let i = 0; i < 3; i++) C.cap('#b86a5e', [s * 0.16, 0.05, -0.05 + i * 0.05], 0.012, 0.09, [0, 0, s * 0.9]); } const c = C.mesh(); g.add(c); up.push((dt, t) => { const k = t * 0.16 % 2, x = k < 1 ? k : 2 - k; c.position.set(lerp(1.5, 3.4, smooth(x)), 0.01 + Math.abs(Math.sin(t * 9)) * 0.015, -1.9); c.rotation.y = 0.2; });
  },
};

export class Place {
  constructor(k) {
    const T = TONE[k]; this.k = k; this.s = new THREE.Scene(); this.up = []; this.t = 0; const g = this.g = new THREE.Group(); this.s.add(g); this.s.fog = null; const sk = sky(T); this.up.push((dt, t) => { sk.material.uniforms.t.value = t; }); g.add(sk, moon(T.moon));
    this.hemi = new THREE.HemisphereLight(T.up, T.low, 1.75); this.key = new THREE.DirectionalLight(T.key, 1.7); this.key.position.set(T.moon[0] * 14 - 2, 7, 5); this.rim = new THREE.DirectionalLight('#ffd9c0', 0.8); this.rim.position.set(2, 3, -8); this.s.add(this.hemi, this.key, this.rim); this.base = [1.75, 1.7, 0.8]; MAKE[k](g, T, this.up); this.hf = g.hf;
  }
  dim(k) { this.hemi.intensity = this.base[0] * k; this.key.intensity = this.base[1] * k; this.rim.intensity = this.base[2] * k; }
  slot(i) { const [x, z] = SLOTS[i % SLOTS.length]; return new THREE.Vector3(x, this.hf(x, z), z); }
  update(dt) { this.t += dt; for (const f of this.up) f(dt, this.t); }
}
// 摺疊小桌，放收來的碟子
export function table() { const L = new Lump(); L.cyl('#c49a72', [0, 0.52, 0], 0.66, 0.05, [0, 0, 0], 1, 40).tor('#a97f5c', [0, 0.52, 0], 0.66, 0.024, [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + 0.6; L.cyl('#a97f5c', [Math.cos(a) * 0.45, 0.25, Math.sin(a) * 0.45], 0.03, 0.54, [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]); } return L.mesh(); }

