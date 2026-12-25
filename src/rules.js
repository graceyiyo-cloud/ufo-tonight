// 規則：飛碟怎麼來、怎麼掉、抓到與登陸。不碰畫面，可以直接用 Node 執行
// 位置用 u（左右 -1..1）和 h（高度，1 在天上，0 在地上），畫面自己換算成 3D 座標
import { clamp, lerp, rng, pick, TAU } from './util.js';
import { PLATES, MAX_LANDED, CLOTH } from './data.js';

export class Game {
  constructor(night, seed = 1) {
    this.night = night; this.r = rng(seed); this.t = 0; this.id = 0;
    this.ufos = []; this.nets = []; this.landed = []; this.ev = [];
    this.caught = 0; this.count = {}; this.total = night.n; this.sent = 0; this.done = 0; this.touch = 0;
    this.charge = 0; this.need = CLOTH; this.cd = 0; this.burn = 0; this.over = '';
    this.next = 0.6; this.queue = []; this.wave = 0; this.gold = 14; this.lamp = night.lamp ? 4 : Infinity; this.boss = null; this.quiet = 0; this.since = 0;
    if (night.boss) this.boss = this.spawn('bowl', 0, 1.25, { hp: night.boss });
  }
  emit(k, o = {}) { this.ev.push({ k, ...o }); }
  drain() { const e = this.ev; this.ev = []; return e; }
  get flying() { return this.ufos.filter((f) => f.s === 'fly'); }
  get level() { return this.night.endless ? this.t / 120 : 0; }

  spawn(k, u, h = 1.16, o = {}) {
    const P = PLATES[k] || { hp: 1, fall: 1 }, r = this.r;
    const f = { id: ++this.id, k, u, u0: u, h, s: 'fly', hp: P.hp, age: 0, ph: r() * TAU, w: 0.7 + r() * 0.5, aim: false, vis: 1, slot: -1, ...o };
    f.max = f.hp; if (k === 'soy') { f.hop = 0.7 + r() * 0.5; f.go = 0; } if (k === 'glass') f.ph = 0;
    this.ufos.push(f); this.emit('spawn', { f }); return f;
  }
  mix() {
    const m = this.night.endless ? this.menu() : this.night.mix, ks = Object.keys(m); let x = this.r() * ks.reduce((s, k) => s + m[k], 0);
    for (const k of ks) if ((x -= m[k]) <= 0) return k; return ks[0];
  }
  menu() { const t = this.t, m = { dish: 4, tea: 2 }; if (t > 18) m.cow = 1; if (t > 30) m.soy = 2; if (t > 48) m.cake = 1.2; if (t > 66) m.glass = 2; if (t > 85) m.lazy = 0.8; return m; }
  // 下一批：幾個飛碟靠在一起，方便一次圈起來
  batch() {
    const N = this.night, r = this.r; let n = N.grp[this.wave++ % N.grp.length]; if (N.endless) n += Math.floor(this.level * 1.8 * r());
    n = Math.min(n, this.total - this.sent); const c = lerp(-0.72, 0.72, r());
    for (let i = 0; i < n; i++) { const o = n === 1 ? 0 : (i - (n - 1) / 2) * 0.36; this.queue.push({ k: this.mix(), u: clamp(c + o - Math.sign(c) * Math.max(0, Math.abs(c) + (n - 1) * 0.18 - 0.85), -0.88, 0.88), at: this.t + i * 0.28 }); } this.sent += n;
  }

  step(dt) {
    if (this.over) return; this.t += dt; this.cd = Math.max(0, this.cd - dt); if (this.burn > 0 && (this.burn -= dt) <= 0) { this.burn = 0; this.emit('mended'); }
    const N = this.night, E = this.level, gap = N.gap / (1 + E * 0.95 + E * E * 0.35), fly = this.ufos.filter((f) => f.s === 'fly' && f.k !== 'lamp' && f.k !== 'gold' && f.k !== 'bowl');
    this.since += dt; this.quiet = fly.filter((f) => !f.aim).length > 1 ? 0 : this.quiet + dt;
    this.next -= dt; if (this.sent < this.total && fly.length + this.queue.length < 15 && (this.next <= 0 || (this.quiet > 0.45 && this.since > 1.3 && !this.queue.length))) { this.batch(); this.next = gap; this.since = 0; }
    for (const q of this.queue) if (q.at <= this.t) { q.in = true; this.spawn(q.k, q.u); } this.queue = this.queue.filter((q) => !q.in);
    if ((this.lamp -= dt) <= 0) { this.lamp = N.lamp * lerp(0.8, 1.2, this.r()); this.spawn('lamp', lerp(-0.7, 0.7, this.r()), -0.04, { lift: 1 }); } if (N.endless && this.lamp === Infinity && this.t > 55) this.lamp = N.lamp = 9;
    this.gold -= dt; if (this.gold <= 0 && this.landed.length >= 2 && !this.ufos.some((f) => f.k === 'gold')) { this.gold = 13; this.spawn('gold', lerp(-0.6, 0.6, this.r())); }

    const T = N.fall / (1 + E * 0.42 + E * E * 0.14);
    for (const f of this.ufos) if (f.s === 'fly') this.move(f, dt, T);
    for (const n of this.nets) if ((n.t -= dt) <= 0) this.pull(n); this.nets = this.nets.filter((n) => n.t > 0);
    this.ufos = this.ufos.filter((f) => f.s === 'fly');
    if (!this.over && this.sent >= this.total && !this.queue.length && !this.ufos.some((f) => f.k !== 'lamp' && f.k !== 'gold')) { this.over = 'win'; this.emit('win'); }
  }

  move(f, dt, T) {
    f.age += dt; const v = dt / (T * PLATES[f.k === 'lamp' ? 'dish' : f.k].fall), A = f.age;
    if (f.k === 'lamp') { f.h += dt / 11; f.u = f.u0 + Math.sin(A * 0.8 + f.ph) * 0.06; if (f.h > 1.22) f.s = 'gone'; return; }
    if (f.k === 'bowl') { // 大碗公先停在上面，等小碟子都派完了才自己下來
      const empty = this.sent >= this.total && !this.queue.length; f.h = f.sink || empty ? f.h - dt / 22 : Math.max(0.77, f.h - dt * 0.22); if (empty) f.sink = true;
      f.u = Math.sin(A * 0.5) * 0.42 * clamp(f.h * 2);
    } else if (f.k === 'soy') { // 停、衝、停、衝
      if (f.go > 0) { const s = Math.min(dt, f.go); f.go -= s; f.u += f.vu * s; f.h -= f.vh * s; } else { f.h -= v * 0.25; if ((f.hop -= dt) <= 0) { const to = clamp(f.u + (this.r() < 0.5 ? -1 : 1) * lerp(0.25, 0.55, this.r()), -0.85, 0.85); f.go = 0.3; f.vu = (to - f.u) / 0.3; f.vh = 1.12 / T * 1.35 / 0.3; f.hop = 1.35; } }
    } else {
      f.h -= v; const tea = f.k === 'tea', a = tea ? 0.3 : 0.07, w = tea ? 1.35 : f.w; f.u = clamp(f.u0 + Math.sin(A * w + f.ph) * a, -0.92, 0.92);
      if (f.spread) { f.spread = Math.max(0, f.spread - dt * 1.7); f.u0 += f.dir * dt * 0.62 * f.spread; f.h += dt * 0.12 * f.spread; }
      if (f.k === 'glass') { const p = A % 3.1; f.vis = p < 1.7 ? clamp((1.7 - p) / 0.25) : clamp((p - 2.85) / 0.25); if (A < 1.4) f.vis = 1; }
      if (f.k === 'gold' && f.h < 0.28) { f.h += v * 1.5; f.up = true; } if (f.up) { f.h += v * 4; if (f.h > 1.2) f.s = 'gone'; return; }
    }
    if (f.aim) f.h = Math.max(f.h, 0.03);
    if (f.slot < 0 && f.h < 0.34 && f.k !== 'gold') f.slot = this.slot();
    if (f.h <= 0) this.land(f);
  }
  slot() { const used = new Set([...this.landed.map((l) => l.slot), ...this.ufos.filter((f) => f.s === 'fly').map((f) => f.slot)]); for (let i = 0; i < 12; i++) if (!used.has(i)) return i; return 11; }
  land(f) {
    f.s = 'land'; f.h = 0; this.done++; this.touch++;
    const n = f.k === 'bowl' ? 3 : 1; for (let i = 0; i < n && this.landed.length < MAX_LANDED; i++) { const l = { id: `${f.id}.${i}`, k: f.k, slot: i ? this.slot() : f.slot }; this.landed.push(l); this.emit('land', { f, l, first: !i }); }
    if (this.landed.length >= MAX_LANDED) { this.over = 'lose'; this.emit('lose'); }
  }

  // 撒網：ids 是這次要抓的飛碟（空的就是撲空）
  ready() { return !this.over && this.cd <= 0 && this.burn <= 0; }
  toss(ids, loop = false) {
    if (!this.ready()) return null; const hit = this.ufos.filter((f) => f.s === 'fly' && !f.aim && f.h < 1.12 && ids.includes(f.id));
    for (const f of hit) f.aim = true; const n = { ids: hit.map((f) => f.id), t: loop ? 0.36 : 0.3, loop }; this.nets.push(n); this.cd = !hit.length ? 0.5 : loop ? 0.45 : 0.24; this.emit('toss', { n }); return n;
  }
  pull(n) {
    const got = [], lamp = []; for (const id of n.ids) { const f = this.ufos.find((q) => q.id === id && q.s === 'fly'); if (!f) continue; f.aim = false; if (f.k === 'lamp') { f.s = 'burnt'; lamp.push(f); } else if (this.hit(f, 1)) got.push(f); }
    if (lamp.length) { this.burn = 1.3; this.emit('burn', { f: lamp[0] }); } if (got.length) this.bag(got, n.loop ? 'loop' : 'tap');
  }
  hit(f, d) { f.hp -= d; if (f.hp > 0) { this.emit('hit', { f }); return false; } f.s = 'caught'; return true; }
  bag(L, how) {
    for (const f of L) {
      this.count[f.k] = (this.count[f.k] || 0) + 1; this.caught++; if (f.k !== 'gold') this.done++; if (how !== 'cloth') this.charge = Math.min(this.need, this.charge + 1);
      if (f.k === 'gold' && this.landed.length) this.emit('home', { l: this.landed.pop() });
      if (f.k === 'lazy') { this.total += 3; this.sent += 3; for (let i = -1; i <= 1; i++) this.spawn('dish', clamp(f.u + i * 0.07, -0.88, 0.88), Math.max(f.h, 0.3) + 0.03, { spread: 1, dir: i || 0.01, born: f.id }); }
    }
    if (L.length > 1 && how === 'loop') this.charge = Math.min(this.need, this.charge + (L.length - 1) * 0.5);
    this.emit('catch', { L, how });
  }
  // 大桌巾：把天上的全部包起來
  cloth() {
    if (this.over || this.charge < this.need) return false; this.charge = 0; if (this.night.endless) this.need = this.need + 3; this.emit('cloth'); const got = [];
    for (const f of this.ufos) { if (f.s !== 'fly') continue; f.aim = false; if (f.k === 'lamp') continue; if (this.hit(f, f.k === 'bowl' ? 3 : 9)) got.push(f); } this.nets = []; if (got.length) this.bag(got, 'cloth'); return true;
  }
  get stars() { return this.over !== 'win' ? 0 : !this.landed.length ? 3 : this.landed.length <= 2 ? 2 : 1; }
}

// 模擬玩家：wait 兩次動作的間隔、miss 點歪的機率、doze 恍神的機率
export const PLAYERS = {
  slow:  { wait: [0.85, 1.35], miss: 0.16, doze: 0.05, cloth: 2.2 },
  plain: { wait: [0.55, 0.95], miss: 0.09, doze: 0.025, cloth: 1.2, loop: 0.5 },
  quick: { wait: [0.32, 0.5], miss: 0.03, doze: 0, cloth: 0.5, loop: 0.9 },
};
export class Bot {
  constructor(g, p, seed = 7) { this.g = g; this.p = PLAYERS[p]; this.r = rng(seed); this.t = 1; this.c = 0; }
  step(dt) {
    const g = this.g, p = this.p, r = this.r; if (g.charge >= g.need) { if ((this.c += dt) > p.cloth && g.flying.length >= 3) { g.cloth(); this.c = 0; } } if ((this.t -= dt) > 0 || !g.ready()) return;
    const L = g.flying.filter((f) => !f.aim && f.h < 1 && f.k !== 'lamp' && (f.vis > 0.35 || r() < 0.2)).sort((a, b) => a.h + (a.k === 'bowl') * 0.3 - b.h - (b.k === 'bowl') * 0.3); if (!L.length) { this.t = 0.15; return; }
    this.t = lerp(...p.wait, r()); if (r() < p.doze) this.t += 2.5; const f = L[0];
    if (p.loop && r() < p.loop) { const near = L.filter((q) => Math.hypot(q.u - f.u, (q.h - f.h) * 1.5) < 0.4); if (near.length > 1) { this.t += 0.35; g.toss(r() < p.miss ? [] : near.map((q) => q.id), true); return; } }
    g.toss(r() < p.miss ? [] : [f.id]);
  }
}
// 亂點的人：不看畫面，在天空到處點
export class Blind {
  constructor(g, seed = 5) { this.g = g; this.r = rng(seed); }
  step() { const g = this.g; if (!g.ready()) return; if (g.charge >= g.need) g.cloth(); const u = this.r() * 2 - 1, h = this.r(); const f = g.flying.filter((q) => Math.hypot((q.u - u) * 165, (q.h - h) * 530) < 46)[0]; g.toss(f ? [f.id] : []); }
}
export function play(night, seed, who) { const g = new Game({ ...night }, seed), b = who === 'blind' ? new Blind(g, seed + 99) : new Bot(g, who, seed + 99); let k = 0; while (!g.over && k++ < 60000) { b.step(1 / 60); g.step(1 / 60); g.drain(); } return g; }
