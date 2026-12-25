// 主角：頭上戴一口搪瓷鍋防外星人，穿條紋睡衣和藍白拖，拿一支長長的網子。臉朝 +z，身高大約 1.5
import * as THREE from 'three';
import { Lump, keep, matte, gloss, canvas, lathe, col } from './clay.js';
import { gfx } from './gfx.js';
import { TAU, damp, lerp, smooth, back } from './util.js';

const SKIN = '#efcfb4', INK = '#2f2b36', HAIR = '#4d4149';
const pajama = () => keep('pajama', () => { const t = canvas(256, 64, (x, w, h) => { x.fillStyle = '#f0e6d4'; x.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#a9bcb4' : '#c8a994'; x.fillRect(i * 16 + 4, 0, 6, h); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const cloth = () => keep('pajamaM', () => new THREE.MeshStandardMaterial({ map: pajama(), roughness: 0.92, envMap: gfx.env, envMapIntensity: 0.25 }));
const netTex = () => keep('netTex', () => { const t = canvas(64, 64, (x) => { x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 64); x.moveTo(64, 0); x.lineTo(0, 64); x.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
export const netMat = (o = 0.9, rx = 22, ry = 8) => { const t = netTex().clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return new THREE.MeshBasicMaterial({ map: t, color: '#fbf3df', alphaTest: 0.35, transparent: o < 1, opacity: o, side: THREE.DoubleSide }); };

const part = (k, f, m = matte) => { const g = keep(`kid-${k}`, () => { const L = new Lump(); f(L); return L.geo(); }); return new THREE.Mesh(g, m()); };
const sleeve = (k, pts) => new THREE.Mesh(keep(`kid-${k}`, () => lathe(pts, { seg: 18, n: 12 })), cloth());
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

export class Kid {
  constructor() {
    const g = this.g = new THREE.Group(), R = this.root = new THREE.Group(); g.add(R);
    this.hip = at(new THREE.Group(), 0, 0.44, 0); R.add(this.hip); this.tor = new THREE.Group(); this.hip.add(this.tor);
    this.tor.add(new THREE.Mesh(keep('kid-tor', () => { const q = lathe([[0, 0.5], [0.1, 0.49], [0.17, 0.43], [0.215, 0.26], [0.245, 0.06], [0.235, -0.03], [0.1, -0.08], [0, -0.08]], { seg: 28, n: 22 }); q.scale(1, 1, 0.84); return q; }), cloth()));
    this.tor.add(part('collar', (L) => { L.tor('#c8a994', [0, 0.455, 0], 0.125, 0.026, [Math.PI / 2, 0, 0]); for (const y of [0.34, 0.2, 0.07]) L.ball('#8d6f5c', [0, y, 0.165 + (0.34 - y) * 0.12], 0.018); }));
    // 頭
    this.head = at(new THREE.Group(), 0, 0.5, 0); this.tor.add(this.head);
    this.head.add(part('head', (L) => {
      L.ball(SKIN, [0, 0.27, 0], [0.315, 0.29, 0.29]); for (const s of [-1, 1]) L.ball(SKIN, [s * 0.31, 0.24, 0], [0.05, 0.075, 0.05]).ball('#e0a99a', [s * 0.19, 0.17, 0.215], [0.055, 0.034, 0.03]); L.ball(SKIN, [0, 0.225, 0.29], [0.026, 0.02, 0.02]);
      L.add(new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI * 0.62), HAIR, [0, 0.3, -0.03], [0.345, 0.31, 0.32], [-0.2, 0, 0]); for (let i = -3; i <= 3; i++) L.ball(HAIR, [i * 0.077, 0.385 - Math.abs(i) * 0.006, 0.255 - i * i * 0.012], [0.052, 0.075, 0.045]);
    }));
    this.face = part('eyes', (L) => { for (const s of [-1, 1]) L.ball(INK, [s * 0.115, 0.245, 0.265], [0.034, 0.045, 0.022]).ball('#fffdf6', [s * 0.115 - 0.01, 0.262, 0.284], 0.012); }, gloss); this.head.add(this.face);
    this.mouth = { smile: part('m1', (L) => L.tor(INK, [0, 0.155, 0.272], 0.034, 0.009, [-0.25, 0, Math.PI], Math.PI)), oh: part('m2', (L) => L.ball('#8c4a48', [0, 0.14, 0.262], [0.034, 0.045, 0.02])), flat: part('m3', (L) => L.cap(INK, [0, 0.145, 0.272], 0.008, 0.05, [0, 0, Math.PI / 2])) }; for (const k in this.mouth) this.head.add(this.mouth[k]); this.say('smile');
    // 搪瓷鍋：倒扣在頭上，兩隻耳朵
    this.pot = at(new THREE.Group(), 0, 0.42, -0.02); this.pot.rotation.x = -0.12; this.head.add(this.pot);
    this.pot.add(part('pot', (L) => { L.add(lathe([[0, 0.31], [0.24, 0.31], [0.31, 0.285], [0.345, 0.2], [0.352, 0.0], [0.375, -0.012], [0.372, -0.032], [0.34, -0.03]], { seg: 40, n: 34 }), (x, y) => col(y < 0.006 ? '#4c6488' : '#9fbfb2')); L.tor('#f3ead9', [0, 0.1, 0], 0.351, 0.007, [Math.PI / 2, 0, 0]).tor('#f3ead9', [0, 0.13, 0], 0.351, 0.004, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) L.tor('#4c6488', [s * 0.35, 0.16, 0], 0.075, 0.018, [Math.PI / 2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2], Math.PI); L.ball('#6d8f84', [0.18, 0.302, 0.1], [0.05, 0.012, 0.035]); }, gloss));
    // 手腳
    this.arm = [-1, 1].map((s) => { const a = at(new THREE.Group(), s * 0.185, 0.4, 0); a.add(sleeve('sl', [[0, 0.05], [0.07, 0.03], [0.082, -0.05], [0.08, -0.2], [0.05, -0.22], [0, -0.22]])); const e = at(new THREE.Group(), 0, -0.18, 0); e.add(sleeve('sl2', [[0, 0.04], [0.066, 0.02], [0.074, -0.08], [0.08, -0.16], [0.055, -0.165], [0, -0.16]])); e.add(part('hand', (L) => L.ball(SKIN, [0, -0.205, 0], [0.058, 0.064, 0.055]).ball(SKIN, [0, -0.19, 0.045], [0.022, 0.034, 0.024]))); a.add(e); this.tor.add(a); return { a, e, s }; });
    this.leg = [-1, 1].map((s) => { const l = at(new THREE.Group(), s * 0.115, 0, 0); l.add(sleeve('lg', [[0, 0.06], [0.095, 0.03], [0.1, -0.1], [0.095, -0.34], [0.06, -0.35], [0, -0.34]])); l.add(part('foot', (L) => { L.cap(SKIN, [0, -0.34, 0], 0.045, 0.05).ball(SKIN, [0, -0.39, 0.045], [0.066, 0.042, 0.11]); L.box('#f6f1e6', [0, -0.425, 0.04], [0.15, 0.03, 0.28], [0, 0, 0], 0.45).box('#5b7aa8', [0, -0.438, 0.04], [0.152, 0.014, 0.282], [0, 0, 0], 0.45); for (const q of [-1, 1]) L.tube('#5b7aa8', [[0, -0.352, 0.12], [q * 0.045, -0.35, 0.07], [q * 0.074, -0.405, 0.0]], 0.013, 8); })); this.hip.add(l); return l; });
    // 網子
    this.net = at(new THREE.Group(), 0, -0.2, 0.02); this.net.add(part('pole', (L) => { L.cyl('#b98f66', [0, 0.55, 0], 0.021, 1.75).cyl('#8d6f5c', [0, -0.2, 0], 0.027, 0.2).tor('#8d6f5c', [0, 1.72, 0], 0.3, 0.018); })); this.bag = new THREE.Mesh(keep('kid-bag', () => { const q = lathe([[0, -0.5], [0.12, -0.47], [0.24, -0.3], [0.29, -0.1], [0.3, 0]], { seg: 24, n: 12 }); q.rotateX(Math.PI / 2); return q; }), keep('kidnet', () => netMat(1, 18, 6))); this.bag.position.y = 1.72; this.net.add(this.bag); this.arm[1].e.add(this.net);
    this.t = 0; this.blink = 2; this.sw = 9; this.mode = 'watch'; this.look = 0; this.k = { hx: -0.2, hy: 0, aL: 0.3, aLx: 0, eL: -0.3, aR: 0.25, aRx: -1.0, eR: -0.7, nx: 1.3, nz: 0, y: 0, rz: 0, lL: 0, lR: 0, tx: 0 };
  }
  say(m) { for (const k in this.mouth) this.mouth[k].visible = k === m; }
  toss() { this.sw = 0; }
  // mode：watch 抬頭看天、win 跳起來、lift 被光吸起來、sit 坐著、stand 站好、work 手在前面、sleep
  update(dt) {
    const t = (this.t += dt), k = this.k, T = { hx: -0.3, hy: this.look, aL: 0.22, aLx: 0.1, eL: -0.35, aR: 0.3, aRx: -0.85, eR: -0.75, nx: 1.35, nz: -0.1, y: 0, rz: 0, lL: 0, lR: 0, tx: 0 }, m = this.mode; this.sw += dt;
    if ((this.blink -= dt) < 0) this.blink = 2 + Math.random() * 3; const shut = m === 'sleep' || this.blink < 0.11; this.face.scale.y = shut ? 0.14 : 1; this.face.position.y = shut ? 0.21 : 0; const br = Math.sin(t * 2.1) * 0.012; let q = 9;
    if (m === 'win') { const p = (t * 1.8) % 1; T.y = Math.sin(p * Math.PI) * 0.3; T.aL = 2.6; T.aR = 2.5; T.aRx = 0; T.eL = 0; T.eR = 0; T.nx = 3.0; T.hx = -0.15; T.lL = 0.2; T.lR = -0.2; q = 22; }
    else if (m === 'lift') { T.aL = 1.7 + Math.sin(t * 9) * 0.7; T.aR = 1.7 - Math.sin(t * 9.7) * 0.7; T.aRx = 0; T.eR = -0.2; T.lL = Math.sin(t * 8.4) * 0.8; T.lR = -Math.sin(t * 8.9) * 0.8; T.hx = 0.1 + Math.sin(t * 5) * 0.2; T.tx = 0.25; q = 20; }
    else if (m === 'sit') { T.lL = T.lR = -1.45; T.hx = 0; T.aL = 0.2; T.aR = 0.2; T.aRx = -0.5; T.aLx = -0.5; T.eR = T.eL = -0.5; T.y = -0.33; }
    else if (m === 'stand') { T.hx = 0; T.aRx = 0; T.eR = T.eL = -0.15; T.nx = 0; T.aR = 0.25; } else if (m === 'peace') { T.hx = 0; T.aR = 2.2; T.aRx = -0.2; T.eR = -0.9; T.aL = 0.4; T.eL = -0.2; T.rz = 0.06; } else if (m === 'work') { T.hx = 0.3; T.aLx = -1.0; T.aRx = -1.0; T.eL = T.eR = -0.5 + Math.sin(t * 6) * 0.1; T.aL = T.aR = 0.05; } else if (m === 'pour') { T.hx = 0.15; T.aRx = -1.25; T.eR = -0.25; T.aR = 0.1; T.aLx = -0.1; } else if (m === 'sleep') { T.aRx = 0; T.aR = 0.2; T.eR = 0; T.eL = 0; T.hx = 0; } else if (m === 'sing') { T.hx = -0.25; T.aRx = -1.5; T.eR = -1.6; T.aR = 0.1; T.aL = 1.5 + Math.sin(t * 3) * 0.2; T.eL = 0; T.rz = Math.sin(t * 3) * 0.06; }
    for (const n in T) k[n] = damp(k[n], T[n], q, dt);
    // 揮網：往後拉一下、甩出去、收回來
    const s = this.sw; let w = 0; if (s < 0.42) w = s < 0.07 ? -smooth(s / 0.07) * 0.35 : s < 0.2 ? lerp(-0.35, 1, back((s - 0.07) / 0.13)) : 1 - smooth((s - 0.2) / 0.22); const [L, R] = this.arm;
    this.root.position.y = k.y; this.root.rotation.z = k.rz; this.tor.rotation.set(k.tx + w * 0.22, this.look * 0.35 + w * 0.1, 0); this.tor.scale.y = 1 + br; this.head.rotation.set(k.hx - w * 0.12, k.hy * 0.65, k.hy * -0.08); L.a.rotation.set(k.aLx, 0, -k.aL); L.e.rotation.set(k.eL, 0, 0); R.a.rotation.set(k.aRx - w * 1.25, 0, k.aR); R.e.rotation.set(k.eR + w * 0.6, 0, 0); this.net.rotation.set(k.nx + w * 0.5, 0, k.nz); this.leg[0].rotation.x = k.lL; this.leg[1].rotation.x = k.lR; this.bag.scale.z = 1 + w * 0.5;
  }
  tip(v) { return this.bag.getWorldPosition(v); }
}
