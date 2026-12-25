// 外星人：每一種碟子裡坐一種。都是食物做的，臉朝 +z，身高大約 1
import * as THREE from 'three';
import { Lump, keep, matte, gloss, col, lathe, glassMat } from './clay.js';
import { TAU, lerp, smooth } from './util.js';

const INK = '#2f2b36', shadeY = (a, b, y0, y1) => { const A = col(a), B = col(b); return (x, y) => A.clone().lerp(B, smooth((y - y0) / (y1 - y0))); };
const eye = (L, x, y, z, s = 0.07) => L.ball(INK, [x, y, z], [s, s * 1.25, s * 0.6]).ball('#fffdf6', [x - s * 0.28, y + s * 0.5, z + s * 0.48], s * 0.3);
const blush = (L, x, y, z, c = '#e2a097', s = 0.06) => L.ball(c, [x, y, z], [s * 1.25, s * 0.75, s * 0.4]);
const smile = (L, y, z, w = 0.05) => L.tor(INK, [0, y, z], w, 0.011, [0, 0, Math.PI], Math.PI);
const turned = (pts, c, n = 22) => (L, p = [0, 0, 0], s = 1) => L.add(lathe(pts, { seg: 26, n }), c, p, s);

const MADE = {
  dish(b, e) { // 豆豆：剛冒芽的豆子
    turned([[0, 0.98], [0.2, 0.94], [0.33, 0.76], [0.34, 0.54], [0.4, 0.3], [0.34, 0.08], [0.16, 0], [0, 0]], shadeY('#8fae86', '#b9d0a6', 0, 0.9))(b); b.tube('#8fae86', [[0, 0.95, 0], [0.02, 1.1, 0], [-0.02, 1.2, 0]], 0.022).ball('#a9c68f', [0.12, 1.25, 0], [0.14, 0.045, 0.08], [0, 0, 0.4]).ball('#9dbb86', [-0.13, 1.24, 0], [0.13, 0.045, 0.08], [0, 0, -0.5]);
    eye(e, -0.13, 0.68, 0.32); eye(e, 0.13, 0.68, 0.32); blush(e, -0.23, 0.57, 0.27); blush(e, 0.23, 0.57, 0.27); smile(b, 0.6, 0.362);
  },
  tea(b, e) { // 茶包：下半截泡在茶裡，頭上一條線和標籤
    const g = new THREE.SphereGeometry(1, 22, 16), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i), k = y > 0 ? 1 - y * 0.55 : 1; P.setXYZ(i, Math.sign(P.getX(i)) * Math.abs(P.getX(i)) ** 0.72 * k, Math.sign(y) * Math.abs(y) ** 0.8, P.getZ(i) * 0.62 * k); } g.computeVertexNormals();
    b.add(g, shadeY('#b98f66', '#efe3cb', 0.12, 0.62), [0, 0.45, 0], [0.42, 0.46, 0.46]); b.tube('#f4ecdb', [[0, 0.9, 0], [0.05, 1.08, 0.02], [0.2, 1.14, 0.02], [0.3, 1.0, 0.03]], 0.012); b.box('#c58c86', [0.31, 0.9, 0.03], [0.17, 0.2, 0.025], [0, 0, 0.12], 0.2);
    eye(e, -0.13, 0.52, 0.265); eye(e, 0.13, 0.52, 0.265); blush(e, -0.24, 0.42, 0.25); blush(e, 0.24, 0.42, 0.25); smile(b, 0.44, 0.31, 0.04);
  },
  cow(b, e) { // 黑胡椒：一顆皺皺的胡椒粒，一隻大眼睛
    const g = new THREE.IcosahedronGeometry(1, 3), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(P, i), k = 1 + 0.045 * Math.sin(v.x * 9 + v.y * 5) * Math.sin(v.y * 8 - v.z * 6); P.setXYZ(i, v.x * k, v.y * k, v.z * k); } g.computeVertexNormals();
    b.add(g, shadeY('#4e4a55', '#7a7480', 0.05, 0.85), [0, 0.45, 0], [0.43, 0.45, 0.41]); for (const s of [-1, 1]) b.tube('#6b6672', [[s * 0.16, 0.84, 0], [s * 0.2, 1.0, 0], [s * 0.3, 1.08, 0]], 0.018).ball('#c9b27c', [s * 0.31, 1.09, 0], 0.05);
    b.ball('#f4efe2', [0, 0.52, 0.3], [0.2, 0.2, 0.14]); eye(e, 0, 0.52, 0.42, 0.095); b.tor(INK, [0, 0.27, 0.38], 0.045, 0.011, [0, 0, Math.PI], Math.PI);
  },
  soy(b, e) { // 醬醬：便當裡的小魚醬油瓶，紅色瓶蓋、眉毛很兇
    turned([[0, 0.86], [0.09, 0.84], [0.2, 0.72], [0.31, 0.5], [0.3, 0.28], [0.18, 0.1], [0.12, 0.02], [0, 0]], (x, y) => col(y > 0.63 ? '#f1ead8' : y > 0.6 ? '#c9a183' : '#7d5546').lerp(col('#5f4038'), y > 0.6 ? 0 : smooth(1 - y / 0.6) * 0.8), 40)(b, [0, 0.04, 0]);
    b.cyl('#b5575a', [0, 0.95, 0], 0.085, 0.13).tor('#9c464b', [0, 0.9, 0], 0.09, 0.02, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) b.ball('#8d6352', [s * 0.33, 0.36, -0.02], [0.13, 0.06, 0.03], [0, 0, s * 0.7]).ball('#8d6352', [s * 0.13, 0.05, -0.05], [0.16, 0.06, 0.03], [0, 0, s * -0.35]);
    for (const s of [-1, 1]) { b.ball('#fbf6ea', [s * 0.12, 0.49, 0.265], [0.085, 0.09, 0.05]); eye(e, s * 0.11, 0.48, 0.3, 0.05); b.cap(INK, [s * 0.13, 0.6, 0.29], 0.015, 0.09, [0, 0, s * (Math.PI / 2 + 0.42)]); blush(e, s * 0.2, 0.37, 0.24, '#c98074', 0.05); } b.tor('#f3ead9', [0, 0.33, 0.31], 0.04, 0.012, [0, 0, 0], Math.PI);
  },
  cake(b, e) { // 奶油：頂著一顆草莓
    turned([[0, 0.84], [0.1, 0.8], [0.22, 0.68], [0.36, 0.44], [0.4, 0.2], [0.34, 0.03], [0, 0]], shadeY('#efd9cf', '#fbf3e6', 0, 0.6))(b); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; b.ball('#f6e8dc', [Math.cos(a) * 0.35, 0.08, Math.sin(a) * 0.35], [0.12, 0.1, 0.12]); }
    b.ball('#c26a66', [0, 0.93, 0], [0.13, 0.15, 0.13]); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; b.ball('#8fa77c', [Math.cos(a) * 0.06, 1.06, Math.sin(a) * 0.06], [0.06, 0.018, 0.03], [0, -a, 0.3]); }
    eye(e, -0.12, 0.47, 0.32); eye(e, 0.12, 0.47, 0.32); blush(e, -0.22, 0.36, 0.31, '#dd9d97'); blush(e, 0.22, 0.36, 0.31, '#dd9d97'); smile(b, 0.4, 0.4, 0.042);
  },
  glass(b, e) { // 冰塊：三隻眼睛
    b.box(shadeY('#a9c4cf', '#dbe9ec', 0, 0.8), [0, 0.42, 0], [0.68, 0.7, 0.62], [0, 0.1, 0.05], 0.2).box('#cfe2e7', [0.13, 0.86, -0.02], [0.28, 0.26, 0.28], [0.1, 0.6, 0.2], 0.2);
    for (const [x, y] of [[-0.17, 0.46], [0, 0.6], [0.17, 0.46]]) eye(e, x, y, 0.325, 0.058); blush(e, -0.25, 0.32, 0.3, '#c9b3c4'); blush(e, 0.23, 0.32, 0.33, '#c9b3c4'); smile(b, 0.34, 0.325, 0.04);
  },
  lazy(b, e) { // 三兄弟：三顆不同色的豆子擠在一起
    for (const [x, z, s, c] of [[-0.27, -0.02, 0.86, '#c9a1a0'], [0.27, -0.02, 0.8, '#a4b7c6'], [0, 0.1, 1, '#d6c08c']]) { b.ball(c, [x, 0.36 * s, z], [0.24 * s, 0.36 * s, 0.22 * s]); b.cap(c, [x, 0.8 * s, z], 0.016, 0.1).ball('#f3ead9', [x, 0.88 * s, z], 0.04); eye(e, x - 0.075, 0.45 * s, z + 0.2 * s, 0.045); eye(e, x + 0.075, 0.45 * s, z + 0.2 * s, 0.045); b.tor(INK, [x, 0.35 * s, z + 0.222 * s], 0.025, 0.009, [0, 0, Math.PI], Math.PI); }
  },
  gold(b, e) { // 湯圓：白的疊著粉的
    b.ball('#f8efe4', [0, 0.3, 0], [0.4, 0.31, 0.38]).ball('#e7b9b2', [0, 0.72, 0], [0.31, 0.27, 0.3]); b.tor('#c9a85e', [0, 0.52, 0], 0.2, 0.028, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) b.ball('#c9a85e', [s * 0.09, 0.5, 0.24], [0.08, 0.05, 0.03], [0, 0, s * 0.4]);
    eye(e, -0.11, 0.75, 0.27); eye(e, 0.11, 0.75, 0.27); blush(e, -0.2, 0.66, 0.23, '#d18a83'); blush(e, 0.2, 0.66, 0.23, '#d18a83'); smile(b, 0.67, 0.29, 0.042);
  },
  bowl(b, e) { // 大廚：戴廚師帽的芋頭，嘴邊兩撇鬍子
    turned([[0, 0.86], [0.24, 0.82], [0.4, 0.62], [0.45, 0.36], [0.36, 0.1], [0.16, 0], [0, 0]], shadeY('#8a7a92', '#b3a3b6', 0, 0.8))(b); for (const y of [0.2, 0.34]) b.tor('#7b6c84', [0, y, 0], y > 0.3 ? 0.444 : 0.42, 0.008, [Math.PI / 2, 0, 0]);
    b.cyl('#f6f0e4', [0, 0.9, 0], 0.25, 0.2).ball('#fbf7ee', [-0.15, 1.08, 0], 0.17).ball('#fbf7ee', [0.15, 1.08, 0], 0.17).ball('#fbf7ee', [0, 1.12, 0.05], 0.19).ball('#fbf7ee', [0, 1.1, -0.1], 0.17);
    eye(e, -0.15, 0.6, 0.37); eye(e, 0.15, 0.6, 0.37); for (const s of [-1, 1]) b.tube('#4a4250', [[0, 0.46, 0.44], [s * 0.1, 0.44, 0.45], [s * 0.22, 0.49, 0.41], [s * 0.27, 0.56, 0.37]], 0.026, 10); b.ball('#a05a58', [0, 0.38, 0.43], [0.04, 0.03, 0.02]);
  },
};
const SKIN = { dish: '#9dba8f', tea: '#d9c3a2', cow: '#625d69', soy: '#8d6352', cake: '#f3e3d6', glass: '#b9d1da', lazy: '#d6c08c', gold: '#f3e2d6', bowl: '#9a8aa1' };

export class Alien {
  constructor(k) {
    const B = keep(`al-${k}`, () => { const b = new Lump(), e = new Lump(); MADE[k](b, e); return { b: Object.assign(b.geo(), { keep: true }), e: Object.assign(e.geo(), { keep: true }), limb: Object.assign(new Lump().cap(SKIN[k], [0, -0.13, 0], 0.045, 0.18).ball(SKIN[k], [0, -0.26, 0], 0.062).geo(), { keep: true }), foot: Object.assign(new Lump().ball(SKIN[k], [0, 0, 0.03], [0.09, 0.055, 0.12]).geo(), { keep: true }) }; });
    this.k = k; this.g = new THREE.Group(); this.in = new THREE.Group(); this.g.add(this.in); this.body = new THREE.Mesh(B.b, k === 'glass' ? gloss() : matte()); this.eyes = new THREE.Mesh(B.e, gloss()); this.in.add(this.body, this.eyes);
    this.arm = [-1, 1].map((s) => { const m = new THREE.Mesh(B.limb, matte()); m.position.set(s * 0.36, 0.42, 0.04); m.rotation.z = s * 0.5; this.in.add(m); return m; }); this.feet = [-1, 1].map((s) => { const m = new THREE.Mesh(B.foot, matte()); m.position.set(s * 0.15, 0.03, 0.08); this.g.add(m); return m; });
    this.t = Math.random() * 9; this.blink = 1 + Math.random() * 3; this.mood = 'ride'; this.y0 = this.k === 'gold' ? 0.72 : 0.55;
  }
  // mood：ride 坐在碟子裡、wait 站著看你、cheer 歡呼、bye 揮手回家
  update(dt) {
    const t = (this.t += dt), [L, R] = this.arm, up = (s, a) => s * a; if ((this.blink -= dt) < 0) this.blink = 2 + Math.random() * 3.5; const c = this.blink < 0.12 ? 0.1 : 1; this.eyes.scale.y = c; this.eyes.position.y = this.y0 * (1 - c);
    let hop = 0, a = 0.5, b = 0.5, sq = Math.sin(t * 2.6) * 0.02; if (this.mood === 'cheer') { const p = (t * 2.3) % 1; hop = Math.sin(p * Math.PI) * 0.22; sq = (0.5 - hop * 2.2) * -0.12; a = b = 2.5 + Math.sin(t * 16) * 0.25; } else if (this.mood === 'bye') { b = 2.4 + Math.sin(t * 11) * 0.45; } else if (this.mood === 'wait') { this.in.rotation.z = Math.sin(t * 1.5) * 0.05; a = 0.45 + Math.sin(t * 1.5) * 0.08; b = 0.45 - Math.sin(t * 1.5) * 0.08; } else { this.in.rotation.z = Math.sin(t * 1.9) * 0.06; }
    this.in.position.y = 0.05 + hop; for (const f of this.feet) f.position.y = 0.03 + hop; this.in.scale.set(1 - sq, 1 + sq, 1 - sq); L.rotation.z = up(-1, a); R.rotation.z = up(1, b);
  }
}
export { glassMat };
