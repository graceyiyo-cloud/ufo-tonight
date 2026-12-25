// 現場：把規則裡的飛碟畫出來，撒網、收盤、登陸、大桌巾、被抓走的動畫都在這裡
import * as THREE from 'three';
import { gfx, free } from './gfx.js';
import { Place, table } from './place.js';
import { Kid, netMat } from './kid.js';
import { Ufo, lantern, plate, beam } from './dish.js';
import { Alien } from './alien.js';
import { keep, canvas, glow, shade, glowTex, glassMat, lathe } from './clay.js';
import { TAU, back, clamp, damp, lerp, smooth } from './util.js';
import { PLATES } from './data.js';

const V = () => new THREE.Vector3(), _a = V(), _b = V(), PITCH = 11 / 57.3, KX = -0.9, TX = 0.98, GROW = 0.7;
const PILE = [[-0.27, 0.14], [0.27, 0.12], [0.0, -0.27]], HIGH = 16;
const gingham = () => keep('gingham', () => { const t = canvas(128, 128, (x) => { x.fillStyle = '#f6efe0'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(181,87,90,.5)'; x.fillRect(0, 0, 64, 128); x.fillRect(0, 0, 128, 64); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });

export class Stage {
  constructor(where, { idle = 0, stack = [], lift = 64 } = {}) {
    this.lift = lift;
    this.P = new Place(where); this.s = this.P.s; this.cam = new THREE.PerspectiveCamera(50, gfx.asp, 0.1, 700); this.g = null; this.map = new Map(); this.tw = []; this.nets = []; this.park = []; this.loose = []; this.cows = []; this.stack = []; this.t = 0; this.shake = 0; this.pitch = PITCH; this.fast = 1; this.ab = null; this.on = {};
    const k = this.kid = new Kid(); k.g.position.set(KX, 0, 0); k.g.rotation.y = Math.PI - 0.42; this.s.add(k.g); this.ks = shade(0.5, 0.45); this.ks.position.x = KX; this.s.add(this.ks);
    this.tb = new THREE.Group(); this.tb.position.set(TX, 0, 0.1); this.tb.scale.setScalar(0.92); this.tb.add(table(), shade(0.95, 0.42)); this.s.add(this.tb); for (const q of stack) this.addPlate(q, true);
    this.sp = sparks(); this.s.add(this.sp.m); this.idle = []; for (let i = 0; i < idle; i++) this.drift(i);
    this.fit = () => this.frame(); this.frame(); gfx.onsize.push(this.fit);
  }
  frame() { this.cam.aspect = gfx.asp; this.cam.position.set(0, 1.7, 9); this.cam.rotation.set(this.pitch, 0, 0); if (this.lift) this.cam.setViewOffset(gfx.w, gfx.h, 0, this.lift, gfx.w, gfx.h); this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld(); this.xr = Math.min(0.86, 1.02 / gfx.asp); }
  // 規則的 u、h 換成 3D 位置
  pos(u, h, slot, out, far = 0) {
    const y = (h > 1 ? 0.74 + (h - 1) * 2.5 : lerp(-0.34, 0.74, h)) - 2 * this.lift / gfx.h, d = lerp(12.5, 18.5, clamp(h)) + far, f = Math.tan(this.cam.fov / 114.6); out.set(u * this.xr * f * gfx.asp * d, y * f * d, -d).applyEuler(new THREE.Euler(PITCH, 0, 0)); out.y += 1.7; out.z += 9;
    if (slot >= 0 && h < 0.34) { const p = this.P.slot(slot), k = smooth((0.34 - h) / 0.34); p.y += 0.12; p.z -= 0.35; out.lerp(p, k); } return out;
  }
  px(v, r) { _a.copy(v).project(this.cam); return { x: (_a.x + 1) / 2 * gfx.w, y: (1 - _a.y) / 2 * gfx.h, r: r * gfx.h / 2 / Math.tan(this.cam.fov / 114.6) / v.distanceTo(this.cam.position) }; }
  // 飛得越高越把碟子往前傾，花紋才看得到
  rise(p, k) { return Math.atan2(p.y - 1.7, 9 - p.z) * k; }
  size(k) { return (k === 'lamp' ? 0.62 : PLATES[k].r * 0.78) * (gfx.asp > 1 ? 0.92 : 1); }

  // ── 首頁：幾個飛碟慢慢飄 ──
  drift(i) { const k = ['dish', 'tea', 'cake', 'soy', 'gold', 'cow', 'glass'][i % 7], o = new Ufo(k); o.g.scale.setScalar(this.size(k)); this.s.add(o.g); const [u, h] = [[-0.12, 0.33], [0.62, 0.52], [0.05, 0.63], [0.7, 0.8], [0.3, 0.93], [-0.62, 0.42], [-0.5, 0.2]][i % 7]; this.idle.push({ o, u, h, ph: i * 1.7, spin: 0 }); }
  poke(x, y) { let hit = null; for (const d of this.idle) { const p = this.px(d.o.g.position, d.o.g.scale.x); if (Math.hypot(p.x - x, p.y - y) < Math.max(40, p.r * 1.1)) hit = d; } if (hit) { hit.spin = 1; hit.o.squash = 0.35; hit.o.al.mood = 'cheer'; clearTimeout(hit.id); hit.id = setTimeout(() => { hit.o.al.mood = 'ride'; }, 1300); } return hit; }

  // ── 桌上的碟子 ──
  spot(n) { const p = PILE[n % 3], l = Math.floor(n / 3) % HIGH; return [p[0] + Math.sin(n * 2.4) * 0.014, 0.565 + l * 0.043, p[1] + Math.cos(n * 1.7) * 0.014]; }
  addPlate(k, quiet) {
    const n = this.stack.length; if (n && n % (HIGH * 3) === 0 && !quiet) { for (const [i, o] of this.live.entries()) this.tween(0.4, (p) => o.scale.setScalar(Math.max(0.001, o.userData.s * (1 - p))), () => o.removeFromParent(), i * 0.006); this.live = []; } this.live = this.live || [];
    const o = plate(k), s = k === 'bowl' ? 0.27 : k === 'soy' ? 0.2 : 0.25; o.scale.setScalar(s); o.userData.s = s; const [x, y, z] = this.spot(n); o.position.set(x, y + (k === 'bowl' ? 0.135 : k === 'cow' ? 0.04 : 0.02), z); o.rotation.y = n * 1.3; o.userData.y = o.position.y; o.userData.n = n; this.tb.add(o); this.stack.push(k); this.live.push(o); return o;
  }

  attach(g) { this.g = g; }
  tween(d, f, end, delay = 0) { const w = { t: -delay, d, f, end }; this.tw.push(w); return w; }

  // ── 點到誰、圈到誰 ──
  aim() { const L = []; for (const [id, o] of this.map) { if (!o.f || o.f.s !== 'fly' || o.f.aim || o.f.h > 1.1) continue; L.push({ id, k: o.f.k, ...this.px(_b.copy(o.o.g.position), o.r) }); } return L; }
  pickAt(x, y) { let best = null, bd = 1; for (const p of this.aim()) { const d = Math.hypot(p.x - x, p.y - y) / (p.k === 'lamp' ? Math.max(24, p.r * 0.9) : p.k === 'bowl' ? p.r : Math.max(46, p.r * 1.35)) + (p.k === 'bowl' ? 0.25 : 0); if (d < bd) { bd = d; best = p.id; } } return best; }
  within(path) {
    const ids = []; for (const p of this.aim()) { let ins = false, near = 1e9; for (let i = 0, j = path.length - 1; i < path.length; j = i++) { const a = path[i], b = path[j]; if ((a[1] > p.y) !== (b[1] > p.y) && p.x < (b[0] - a[0]) * (p.y - a[1]) / (b[1] - a[1]) + a[0]) ins = !ins; if (i) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy || 1, q = clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / l); near = Math.min(near, Math.hypot(p.x - a[0] - q * dx, p.y - a[1] - q * dy)); } } if (ins || near < (p.k === 'lamp' ? 12 : Math.max(26, p.r * 0.8))) ids.push(p.id); } return ids;
  }
  // 螢幕上的一點換成天上的位置（撲空的時候用）
  sky(x, y, d = 15) { return _b.set(x / gfx.w * 2 - 1, 1 - y / gfx.h * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize().multiplyScalar(d).add(this.cam.position).clone(); }

  throwNet(n, at, r) {
    this.kid.toss(); const m = new THREE.Mesh(keep('fxnet', () => { const q = lathe([[0, 1], [0.5, 0.86], [0.86, 0.5], [1, 0], [0.98, -0.25]], { seg: 28, n: 14 }); q.rotateX(Math.PI / 2); return q; }), keep('fxnetM', () => netMat(1, 20, 7))); m.renderOrder = 5; this.s.add(m); const from = this.kid.tip(V()), L = n.ids.map((id) => this.map.get(id)?.o).filter(Boolean), end = at.clone(), R = r || 0.9;
    this.look(end); this.nets.push({ m, t: 0, d: n.loop ? 0.36 : 0.3, from, end, L, R, miss: !L.length });
  }
  look(p) { this.lookT = clamp(Math.atan2(p.x - KX, 9) * -1.2, -0.7, 0.7); this.lookK = 0.5; }

  // ── 規則發生的事 ──
  event(e) {
    const o = e.f && this.map.get(e.f.id);
    if (e.k === 'spawn') { const f = e.f, q = f.k === 'lamp' ? { g: lantern(), update() {}, free() { this.g.removeFromParent(); } } : new Ufo(f.k), s = this.size(f.k); if (f.k === 'bowl') { q.lamps.material.uniforms.n.value = 12; } q.g.scale.setScalar(f.born ? 0.01 : s); this.pos(f.u, f.h, -1, q.g.position); this.s.add(q.g); this.map.set(f.id, { o: q, f, r: s, s: f.born ? 0.2 : 1 }); }
    else if (e.k === 'hit' && o) { o.o.squash = 0.32; this.burst(o.o.g.position, '#fff1cf', 9, 1.6); if (e.f.k === 'cake') { const d = o.o.dome; const w = d.getWorldPosition(V()), q = d.getWorldQuaternion(new THREE.Quaternion()); this.s.add(d); d.position.copy(w); d.quaternion.copy(q); d.scale.setScalar(o.r); const vx = (Math.random() - 0.5) * 3; this.tween(1.1, (p, dt) => { d.position.x += vx * dt; d.position.y += (4 - p * 11) * dt; d.rotation.z += dt * 5; d.scale.setScalar(o.r * (1 - p ** 3)); }, () => { d.removeFromParent(); }); } }
    else if (e.k === 'catch') for (const [i, f] of e.L.entries()) this.reel(f, e.how, i, e.L.length);
    else if (e.k === 'land') this.touch(e); else if (e.k === 'home') this.leave(e.l);
    else if (e.k === 'burn') { this.burst(o.o.g.position, '#ffb067', 18, 2.6); this.kid.bag.visible = false; this.drop(e.f.id); } else if (e.k === 'mended') { this.kid.bag.visible = true; this.burst(this.kid.tip(V()), '#fff1cf', 8, 1.2); }
    else if (e.k === 'cloth') this.spread();
  }
  drop(id) { const o = this.map.get(id); if (!o) return; o.o.free(); this.map.delete(id); }

  // 收盤：網子一束，外星人坐泡泡回家，碟子飛到桌上疊好
  reel(f, how, i, n) {
    const o = this.map.get(f.id); if (!o) return; this.map.delete(f.id); const u = o.o; if (u.warn) u.warn.visible = false; const p0 = u.g.position.clone(), s = u.g.scale.x, wrap = how === 'cloth' ? 0.62 : 0.13, big = f.k === 'bowl', lag = i * 0.07; u.setVis?.(1);
    if (how !== 'cloth') { const b = new THREE.Mesh(keep('fxbag', () => new THREE.SphereGeometry(1, 24, 14)), keep('fxbagM', () => netMat(1, 20, 9))); u.g.add(b); b.scale.setScalar(1.25); this.tween(wrap + 0.1, (p) => { b.scale.set(1.25 - p * 0.15, 0.95 - p * 0.35, 1.25 - p * 0.15); u.squash = Math.sin(p * 14) * 0.12; }, () => b.removeFromParent(), 0); }
    this.tween(0.01, () => {}, () => {
      this.burst(p0, '#fff1cf', big ? 40 : 12, big ? 4 : 2); const pl = plate(f.k); pl.position.copy(p0); pl.scale.setScalar(s); this.s.add(pl); u.spin.visible = false; u.halo.visible = false; u.dome.visible = false; if (u.beam) u.beam.visible = false;
      const bub = new THREE.Mesh(keep('bub', () => new THREE.SphereGeometry(0.62, 28, 20)), glassMat('#fdf6ec')); bub.position.y = big ? 0.85 : 0.36; bub.scale.setScalar(big ? 1.1 : 1); u.tilt.add(bub); u.al.mood = 'bye'; const dx = (Math.random() - 0.5) * 1.2; this.loose.push(u); if (u.cow) this.cowDown(u.cow, p0, s);
      this.tween(2.1, (p) => { u.g.position.set(p0.x + dx * p + Math.sin(p * 9) * 0.12, p0.y + p * p * 5.5 + p * 1.4, p0.z - p * 3); u.g.scale.setScalar(s * (1 - smooth((p - 0.75) / 0.25))); u.lean = Math.sin(p * 9) * 0.12; }, () => { bub.material.dispose(); this.loose = this.loose.filter((q) => q !== u); u.free(); });
      if (f.k === 'lazy') { this.tween(0.3, (p) => pl.scale.setScalar(s * (1 - p)), () => pl.removeFromParent()); }
      const spot = this.stack.length, o2 = this.addPlate(f.k); o2.visible = false; const to = this.tb.localToWorld(o2.position.clone()), ts = o2.userData.s * this.tb.scale.x, up = Math.max(p0.y, to.y + 1.5) + 0.5; void spot;
      this.tween(0.62, (p) => { const q = p * p * (1.6 - 0.6 * p), a = 1 - q; pl.position.set(a * a * p0.x + 2 * a * q * lerp(p0.x, to.x, 0.5) + q * q * to.x, a * a * p0.y + 2 * a * q * up + q * q * to.y, a * a * p0.z + 2 * a * q * lerp(p0.z, to.z, 0.35) + q * q * to.z); pl.scale.setScalar(lerp(s, ts, smooth(p * 1.15))); pl.rotation.set(p * TAU * (i % 2 ? 1 : -1) * (1 - 0) * (p < 1 ? 1 : 0), p * 9, 0); }, () => { pl.removeFromParent(); o2.visible = true; this.jolt = 1; this.jn = o2.userData.n; this.on.stack?.(this.stack.length, i, n); });
    }, wrap + lag);
  }
  cowDown(c, p0, s) {
    const g = new THREE.Group(), pc = c.scale.x * s; this.s.add(g); g.add(c); c.position.set(0, -0.6, 0); c.scale.setScalar(pc); c.rotation.set(0, Math.random() * TAU, 0); const ch = new THREE.Mesh(keep('para', () => { const q = lathe([[0, 0.55], [0.35, 0.5], [0.62, 0.3], [0.72, 0.04]], { seg: 20, n: 12 }); return q; }), keep('paraM', () => { const t = gingham().clone(); t.repeat.set(8, 3); t.needsUpdate = true; return new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide }); })); ch.position.y = 0.35; g.add(ch);
    const x = lerp(-3, 3, Math.random()), z = lerp(-8.4, -10.6, Math.random()), y = this.P.hf(x, z), sh = shade(0.6, 0.4); sh.position.set(x, y + 0.02, z); this.s.add(sh); sh.visible = false;
    this.tween(3.4, (p) => { g.position.set(lerp(p0.x, x, smooth(p)), lerp(p0.y, y + 0.6, p ** 1.15), lerp(p0.z, z, smooth(p))); c.scale.setScalar(lerp(pc, 0.8, p)); c.position.y = -0.6 * lerp(1, 1, p); g.rotation.z = Math.sin(p * 13) * 0.13 * (1 - p); }, () => { g.rotation.z = 0; ch.removeFromParent(); sh.visible = true; c.rotation.y = Math.atan2(-x, 6) + (Math.random() - 0.5) * 1.6; this.on.moo?.(); this.cows.push({ g, sh, t: Math.random() * 9, c }); if (this.cows.length > 5) { const o = this.cows.shift(); o.g.removeFromParent(); o.sh.removeFromParent(); } });
  }

  // 登陸：碟子放在草地上，外星人跳出來看著你
  touch({ f, l, first }) {
    const p = this.P.slot(l.slot), sh = shade(0.5, 0.42); sh.position.copy(p).y += 0.02; sh.position.z -= 0.2; this.s.add(sh); this.shake = 0.5; let al, u = null;
    if (first) { const o = this.map.get(f.id); this.map.delete(f.id); u = o.o; u.setVis?.(1); al = u.al; u.dome.visible = false; if (u.beam) u.beam.visible = false; if (u.warn) u.warn.visible = false; u.halo.material.opacity = 0.18; u.tip = 0.1; const s0 = u.g.scale.x, a0 = u.g.position.clone(), s1 = f.k === 'bowl' ? 0.8 : 0.5, y = p.y + (f.k === 'bowl' ? 0.42 : f.k === 'cake' ? 0.27 : 0.09), w = al.g.getWorldPosition(V()), as = al.g.getWorldScale(V()).x; this.s.add(al.g); al.g.position.copy(w); al.g.scale.setScalar(as); al.g.rotation.set(0, 0, 0); for (const q of al.feet) q.visible = true; if (u.cow) { const c = u.cow; this.tween(0.3, (k) => { c.position.y = lerp(-1.1, -0.05, k); c.position.x = lerp(0, 1.5, k); c.scale.setScalar(lerp(0.62, 1.1, k)); }); u.cow = null; }
      this.tween(0.35, (k) => { u.g.position.set(lerp(a0.x, p.x, k), lerp(a0.y, y, k * k), lerp(a0.z, p.z - 0.55, k)); u.g.scale.setScalar(lerp(s0, s1, k)); }, () => { u.squash = 0.25; this.burst(p, '#efe0cc', 10, 1.4); }); this.tween(0.5, (k) => { al.g.position.set(lerp(w.x, p.x, k), lerp(w.y, p.y, k) + Math.sin(k * Math.PI) * 0.8, lerp(w.z, p.z + 0.12, k)); al.g.scale.setScalar(lerp(as, GROW, k)); }, () => { al.mood = 'wait'; }, 0.12);
    } else { al = new Alien('dish'); al.g.position.copy(p); al.g.scale.setScalar(0.01); this.s.add(al.g); al.mood = 'wait'; this.tween(0.4, (k) => al.g.scale.setScalar(GROW * back(k)), null, 0.5); }
    this.park.push({ id: l.id, u, al, sh, p });
  }
  // 被喜餅盤接回家
  leave(l) { const i = this.park.findIndex((q) => q.id === l.id); if (i < 0) return; const [q] = this.park.splice(i, 1); q.al.mood = 'bye'; const y0 = q.al.g.position.y, u = q.u; this.tween(1.7, (k) => { const h = smooth(k) * k * 9; q.al.g.position.y = y0 + h; q.al.g.rotation.y = k * 5; if (u) u.g.position.y = y0 + h - 0.12; q.sh.material.opacity = 0.4 * (1 - k); if (u) u.g.position.z = lerp(q.p.z - 0.55, q.p.z, smooth(k * 4)); }, () => { q.al.g.removeFromParent(); u?.free(); q.sh.removeFromParent(); }, 0.35); }

  burst(p, c, n, v) { this.sp.add(p, c, n, v); }

  // 大桌巾：從桌子那邊掀起來，蓋滿天空，再打成一包
  spread() {
    const N = 22, g = new THREE.PlaneGeometry(1, 1, N, N), t = gingham().clone(); t.repeat.set(7, 9); t.needsUpdate = true; const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide, emissive: '#6b4a4c', emissiveIntensity: 0.35 })); m.frustumCulled = false; m.renderOrder = 6; this.s.add(m); const P = g.attributes.position, f = Math.tan(this.cam.fov / 114.6), T = [], e = new THREE.Euler(PITCH, 0, 0), o = this.tb.position.clone().setY(1), c = V().set(0, 0.25 * f * 11, -11).applyEuler(e).add(this.cam.position);
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) T.push(V().set((i / N - 0.5) * 2.25 * f * Math.max(gfx.asp, 0.5) * 11, lerp(1.12, -0.5, j / N) * f * 11, -11).applyEuler(e).add(this.cam.position));
    this.kid.toss(); this.tween(1.25, (p) => { const a = clamp(p / 0.4), b = smooth((p - 0.46) / 0.24), d = smooth((p - 0.72) / 0.28); for (let i = 0; i < T.length; i++) { const v = 1 - Math.floor(i / (N + 1)) / N, x = (i % (N + 1)) / N - 0.5, k = back(clamp(a * 1.7 - v * 0.7)) * (a > 0 ? 1 : 0), q = T[i]; _a.lerpVectors(o, q, k); _a.z += Math.sin(v * 9 + x * 7 - p * 22) * 0.35 * k * (1 - b); if (b > 0) { const r = 0.75 + 0.35 * Math.sin(i * 1.7); _b.set(c.x + x * r * 2.2, c.y + (v - 0.5) * r * 2.6 + (v > 0.9 ? 0.6 : 0), c.z + Math.cos(i * 2.3) * 0.7); _a.lerp(_b, b); if (d > 0) { _b.sub(c).multiplyScalar(1 - d * 0.9).add(c).lerp(o, d); _a.copy(_b); _a.y += Math.sin(d * Math.PI) * 0.9; } } P.setXYZ(i, _a.x, _a.y, _a.z); } P.needsUpdate = true; g.computeVertexNormals(); }, () => { free(m); });
  }

  // ── 結局 ──
  cheer() { this.kid.mode = 'win'; this.burst(_b.set(TX, 1.5, 0), '#ffe7a6', 30, 2.4); return new Promise((r) => this.tween(1.5, () => {}, r)); }
  abduct() {
    for (const id of [...this.map.keys()]) this.drop(id); const B = new Ufo('bowl'), k = this.kid; B.g.scale.setScalar(1.25); this.s.add(B.g); const bm = beam(0.45, 1.05, 4.6, '#ffeec6'); this.s.add(bm); const pool = glow('#ffe9b8', 3, 0); pool.position.set(KX, 0.2, 0.2); this.s.add(pool); k.say('oh'); k.look = 0; for (const q of this.park) q.al.mood = 'cheer'; k.net.visible = true; const L = (this.live || []).slice(-24), p0 = L.map((o) => o.position.clone()), star = glow('#fff3d6', 0.01, 1); this.s.add(star); const end = V(); let boom = false;
    return new Promise((res) => { this.tween(5.2, (p, dt) => {
      const t = p * 5.2, by = 5.0 + Math.sin(t * 2) * 0.08; this.P.dim(lerp(1, 0.62, smooth(t / 1.2)) + (t > 3.9 ? 0.38 * smooth((t - 3.9) / 0.6) : 0)); this.pitch = lerp(PITCH, PITCH + 0.06, smooth((t - 1) / 2)); const go = smooth((t - 4.05) / 0.75);
      B.g.position.set(KX + go * go * 9, lerp(13, by, back(clamp(t / 1.25))) + go * go * 13, -0.2 - go * 34); B.g.scale.setScalar(1.25 * (1 - go * 0.8)); if (t > 3.62 && !boom) { boom = true; B.squash = 0.4; this.on.gulp?.(); } bm.position.set(KX, B.g.position.y - 0.55, -0.1); bm.material.uniforms.t.value = t; bm.material.uniforms.a.value = 0.6 * smooth((t - 1.1) / 0.35) * (1 - smooth((t - 3.55) / 0.25)); pool.material.opacity = bm.material.uniforms.a.value * 0.55;
      if (t > 1.45) { if (k.mode !== 'lift') { k.mode = 'lift'; k.net.visible = false; this.on.lift?.(); } const q = clamp((t - 1.45) / 2.15), y = q * q * (0.6 + 0.4 * q) * 4.35; k.g.position.y = y; k.g.rotation.y += dt * (0.8 + q * 3.5); k.g.rotation.z = Math.sin(t * 3) * 0.22 * q; k.g.scale.setScalar(Math.max(0.001, 1 - smooth((q - 0.86) / 0.14))); k.pot.position.y = 0.42 + smooth(q * 3) * (0.16 + Math.sin(t * 7) * 0.05); this.ks.material.opacity = 0.45 * (1 - q);
        for (const [i, o] of L.entries()) { const w = clamp((t - 1.6 - (L.length - i) * 0.035) / 1.7); if (w <= 0) continue; const a = w * 7 + i, r = Math.sin(w * Math.PI) * 0.6; const tx = KX - TX, ty = 4.6; o.position.set(lerp(p0[i].x, tx, smooth(w)) + Math.cos(a) * r, lerp(p0[i].y, ty, w * w), p0[i].z + Math.sin(a) * r); o.rotation.x = Math.sin(a) * 0.8 * w; o.scale.setScalar(Math.max(0.001, o.userData.s * (1 - smooth((w - 0.85) / 0.15)))); } }
      B.update(dt); if (t > 4.78) { end.copy(B.g.position); B.g.visible = false; star.position.copy(end); const z = (t - 4.78) / 0.42; star.scale.setScalar(Math.sin(clamp(z) * Math.PI) * 5); }
    }, () => { B.free(); free(bm); star.removeFromParent(); res(); }); });
  }
  hurry() { this.fast = 4; }

  update(dt) {
    dt *= this.fast; this.t += dt; const g = this.g, t = this.t; this.P.update(dt);
    if (g) for (const [id, o] of this.map) {
      const f = o.f, G = o.o.g; if (f.k !== 'lamp') o.o.up = this.rise(G.position, f.k === 'bowl' ? 0.35 : 0.9); if (f.s === 'gone') { this.drop(id); continue; } const x0 = G.position.x; this.pos(f.u, f.h, f.slot, G.position, f.k === 'bowl' ? 4 : f.k === 'lamp' ? 1.5 : 0); if (f.k === 'lamp') { G.rotation.z = Math.sin(t * 0.9 + f.ph) * 0.08; o.o.g.halo.material.opacity = 0.55 + Math.sin(t * 7 + f.ph) * 0.07; }
      if (o.s < 1) { o.s = Math.min(1, o.s + dt * 3.5); G.scale.setScalar(o.r * back(o.s)); } if (dt > 0 && f.k !== 'lamp') o.o.lean = damp(o.o.lean, clamp((x0 - G.position.x) / dt * 0.09, -0.45, 0.45), 8, dt); if (f.k === 'glass') o.o.setVis(f.vis); if (f.k === 'bowl') o.o.lamps.material.uniforms.on.value = Math.ceil(f.hp / f.max * 12); o.o.update(dt);
      // 快落地時底下亮起一道光，提醒你先抓它
      if (f.k !== 'lamp' && f.h < 0.36 && f.k !== 'gold') { if (!o.o.warn) { o.o.warn = beam(0.34, 0.62, 1.5, '#ffcaa8'); o.o.warn.position.y = -0.08; G.add(o.o.warn); o.o.warn.visible = f.k !== 'cow'; } const k = smooth((0.36 - f.h) / 0.2); o.o.warn.material.uniforms.a.value = k * (0.3 + 0.18 * Math.sin(t * 11)); o.o.warn.material.uniforms.t.value = t; o.o.halo.material.color.set('#ffb59c'); o.o.halo.material.opacity = 0.3 + 0.3 * k * (0.6 + 0.4 * Math.sin(t * 11)); }
    }
    for (const d of this.idle) { this.pos(d.u + Math.sin(t * 0.35 + d.ph) * 0.09, d.h + Math.sin(t * 0.5 + d.ph * 1.7) * 0.025, -1, d.o.g.position); d.spin = Math.max(0, d.spin - dt * 1.1); d.o.spin.rotation.y += dt * d.spin * 16; d.o.lean = Math.cos(t * 0.35 + d.ph) * -0.09; d.o.setVis?.(1); d.o.up = this.rise(d.o.g.position, 0.9); d.o.update(dt); }
    for (const n of this.nets) { n.t += dt; const p = clamp(n.t / n.d), e = 1 - (1 - p) ** 2; if (n.L.length) { n.end.set(0, 0, 0); for (const u of n.L) n.end.add(u.g.position); n.end.multiplyScalar(1 / n.L.length); } n.m.position.lerpVectors(n.from, n.end, e); n.m.position.y += Math.sin(p * Math.PI) * 0.7; n.m.lookAt(_a.copy(n.end).sub(n.from).add(n.m.position)); n.m.rotateZ(n.t * 5); let s = n.R * lerp(0.14, 1.1, e); if (n.miss && n.t > n.d) { const q = (n.t - n.d) / 0.3; n.m.position.y -= q * q * 1.6; s *= 1 - q * 0.8; } n.m.scale.set(s, s, s * lerp(1.5, 0.9, p)); if (n.t > n.d + (n.miss ? 0.3 : 0)) { n.m.removeFromParent(); n.dead = true; } } this.nets = this.nets.filter((n) => !n.dead);
    const run = this.tw; this.tw = []; for (const w of run) { w.t += dt; if (w.t < 0) { this.tw.push(w); continue; } const p = Math.min(1, w.t / w.d); w.f(p, dt); if (p < 1) this.tw.push(w); else w.end?.(); }
    for (const u of this.loose) u.update(dt); for (const q of this.park) { q.al.update(dt); q.al.g.rotation.y = damp(q.al.g.rotation.y, Math.atan2(KX - q.p.x, -q.p.z) * 0.6, 4, dt); q.u?.lamps && (q.u.lamps.material.uniforms.t.value = t); if (q.u) { q.u.squash *= Math.exp(-dt * 9); q.u.tilt.scale.set(1 + q.u.squash, 1 - q.u.squash, 1 + q.u.squash); } } for (const c of this.cows) { c.t += dt; c.c.rotation.x = Math.max(0, Math.sin(c.t * 0.5)) * 0.08; }
    // 疊碟子時整疊輕輕晃一下
    if (this.jolt > 0.01) { this.jolt *= Math.exp(-dt * 7); for (const o of this.live || []) if (o.userData.n % 3 === this.jn % 3) { const h = o.userData.y - 0.56; o.position.y = o.userData.y - Math.abs(Math.sin(t * 28)) * this.jolt * h * 0.05; o.rotation.z = Math.sin(t * 24 + h * 3) * this.jolt * 0.05; } }
    if ((this.lookK = (this.lookK || 0) - dt) < 0) { const low = g && [...this.map.values()].filter((o) => o.f.k !== 'lamp').sort((a, b) => a.f.h - b.f.h)[0]; this.lookT = low ? clamp((low.o.g.position.x - KX) * -0.13, -0.6, 0.6) : Math.sin(t * 0.4) * 0.3; } this.kid.look = damp(this.kid.look, this.lookT || 0, 5, dt); this.kid.update(dt); this.sp.update(dt);
    this.shake *= Math.exp(-dt * 7); this.cam.position.set(Math.sin(t * 61) * 0.05 * this.shake, 1.7 + Math.sin(t * 73) * 0.06 * this.shake, 9); this.cam.rotation.x = this.pitch; this.cam.updateMatrixWorld();
  }
  // 先畫一次會用到的材質，玩到一半才不會頓一下
  warm() { const L = ['dish', 'tea', 'cow', 'glass'].map((k) => new Ufo(k)), n = new THREE.Mesh(new THREE.SphereGeometry(0.1), netMat(1)), l = lantern(), b = beam(0.1, 0.2, 0.3), w = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshLambertMaterial({ map: gingham(), side: THREE.DoubleSide })); for (const o of [...L.map((u) => u.g), n, l, b, w]) { o.position.set(0, 4, -6); this.s.add(o); } this.sp.add(_a.set(0, 4, -6), '#000', 1, 0); this.render(); for (const u of L) u.free(); for (const o of [n, b, w]) { o.removeFromParent(); o.material.dispose(); } l.removeFromParent(); }
  render() { gfx.r.render(this.s, this.cam); }
  free() { gfx.onsize = gfx.onsize.filter((f) => f !== this.fit); for (const o of this.map.values()) o.o.free(); for (const o of [...this.loose, ...this.idle.map((d) => d.o), ...this.park.map((q) => q.u).filter(Boolean)]) o.free(); for (const d of this.idle) clearTimeout(d.id); this.map.clear(); free(this.s); gfx.r.renderLists.dispose(); }
}

// 小火花
function sparks() {
  const N = 220, P = new Float32Array(N * 3), C = new Float32Array(N * 3), A = new Float32Array(N), v = [], life = new Float32Array(N); for (let i = 0; i < N; i++) v.push(V()); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('al', new THREE.BufferAttribute(A, 1)); let k = 0; const c = new THREE.Color();
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { m: { value: glowTex() }, s: { value: 1 } }, vertexShader: 'attribute vec3 color;attribute float al;varying vec3 c;varying float a;uniform float s;void main(){c=color;a=al;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=s*(.35+.65*al)/-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform sampler2D m;varying vec3 c;varying float a;void main(){float k=texture2D(m,gl_PointCoord).a;gl_FragColor=vec4(c,k*a);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; m.renderOrder = 7;
  return { m, add(p, col, n, s) { c.set(col); for (let i = 0; i < n; i++) { const j = k++ % N, a = Math.random() * TAU, b = Math.random() * 2 - 1, q = s * (0.4 + Math.random() * 0.8); P.set([p.x, p.y, p.z], j * 3); C.set([c.r, c.g, c.b], j * 3); v[j].set(Math.cos(a) * q, b * q + 0.7, Math.sin(a) * q * 0.6); life[j] = 0.5 + Math.random() * 0.5; A[j] = 1; } }, update(dt) { m.material.uniforms.s.value = gfx.h * gfx.r.getPixelRatio() * 0.34; let any = false; for (let i = 0; i < N; i++) if (A[i] > 0) { any = true; A[i] = Math.max(0, A[i] - dt / life[i]); v[i].y -= dt * 2.4; P[i * 3] += v[i].x * dt; P[i * 3 + 1] += v[i].y * dt; P[i * 3 + 2] += v[i].z * dt; } m.visible = any; if (any) for (const n of ['position', 'color', 'al']) g.attributes[n].needsUpdate = true; } };
}

