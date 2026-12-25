// 玩一晚：手勢（點、圈）、畫面上的數字和提示、暫停、結束
import { Vector3 } from 'three';
import { gfx } from './gfx.js';
import { Game } from './rules.js';
import { Stage } from './stage.js';
import { audio } from './audio.js';
import { icon } from './icons.js';
import { HINT, MAX_LANDED, NIGHTS, feast, nightOf } from './data.js';
import { S, save } from './store.js';
import { $, buzz, el } from './ui.js';
import { clamp, wait } from './util.js';

const HUD = $('#hud'), PAD = $('#pad'), X = PAD.getContext('2d');
const V = new Vector3();
export const fails = {}; // 同一晚連續被抓走，飛碟會慢慢降得慢一點

export class Play {
  constructor(k, done) {
    this.k = k; this.done = done; const N = nightOf(k), ease = Math.min(3, fails[k] || 0); this.night = { ...N, fall: N.fall * (1 + ease * 0.1), gap: N.gap * (1 + ease * 0.06) };
    this.g = new Game(this.night, (Math.random() * 1e9) | 0); this.st = new Stage(N.at); this.st.attach(this.g); this.on = false; this.paused = false; this.over = false; this.hold = 1.35; this.pt = new Map(); this.buf = null; this.tip = null; this.run = 0; this.runT = 0; this.dirty = true;
    this.st.on = { stack: (n, i) => { audio.play('plate', { n: Math.min(9, this.run + i), pan: 0.35 }); this.bump = 1; }, moo: () => audio.play('moo'), lift: () => audio.play('lift'), gulp: () => { audio.play('gulp'); buzz(S.vib, 60); } };
    this.build(); this.bind(); audio.music(N.boss ? 'boss' : N.at);
  }
  build() {
    const N = this.night; HUD.innerHTML = `<div class="top"><button class="ic" data-a="pause" aria-label="暫停">${icon('pause', 22)}</button><div class="count" aria-live="off">${icon('plates', 24, 1.6)}<b>0</b>${N.endless ? '' : `<small></small>`}</div><div class="land" role="img"></div></div><div class="pop"></div><div class="tip" role="status" hidden></div><button class="cloth" data-a="cloth" aria-label="大桌巾" disabled><span></span></button>`;
    HUD.hidden = false; HUD.className = ''; this.b = $('.count b', HUD); this.of = $('.count small', HUD); this.ld = $('.land', HUD); this.cl = $('.cloth', HUD); this.tp = $('.tip', HUD); this.pop = $('.pop', HUD); this.ld.innerHTML = Array.from({ length: MAX_LANDED }, () => `<i>${icon('alien', 24, 1.7)}</i>`).join('');
    HUD.onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (a === 'pause') this.ask?.(); else if (a === 'cloth') this.cloth(); };
    const i = NIGHTS.findIndex((n) => n.k === this.k); this.pop.append(el(`<div class="name"><p>${i < 0 ? '吃到不能吃' : `第 ${i + 1} 晚`}</p><h2>${N.name}</h2></div>`)); this.size(); this.draw();
  }
  size() { const r = Math.min(devicePixelRatio || 1, 2); PAD.width = gfx.w * r; PAD.height = gfx.h * r; this.r = r; }
  bind() {
    this.fit = () => this.size(); gfx.onsize.push(this.fit); PAD.hidden = false; const P = this.pt, xy = (e) => [e.clientX, e.clientY];
    PAD.onpointerdown = (e) => { audio.unlock(); if (this.ended) { this.st.hurry(); return; } if (this.paused || this.over || (e.pointerType === 'mouse' && e.button)) return; try { PAD.setPointerCapture(e.pointerId); } catch { /* 模擬的手指抓不住也沒關係 */ } P.set(e.pointerId, { p: [xy(e)], l: 0, id: this.st.pickAt(...xy(e)) }); };
    PAD.onpointermove = (e) => { const q = P.get(e.pointerId); if (!q || q.shut) return; const L = e.getCoalescedEvents?.() || []; for (const v of L.length ? L : [e]) this.trace(q, xy(v)); };
    PAD.onpointerup = (e) => { const q = P.get(e.pointerId); P.delete(e.pointerId); if (!q || q.shut) return; if (q.l < 16) { const [x, y] = q.p[0]; this.tap(q.id ?? this.st.pickAt(x, y), x, y); } else this.loop(q.p); }; PAD.onpointercancel = (e) => P.delete(e.pointerId);
  }
  // 手指畫線：太長就從尾巴收掉；碰到自己畫過的線就當作圈好了
  trace(q, v) {
    const a = q.p[q.p.length - 1], d = Math.hypot(v[0] - a[0], v[1] - a[1]); if (d < 3) return; q.p.push(v); q.l += d; const max = Math.min(gfx.w, 560) * 2.1; let l = 0; for (let i = q.p.length - 1; i > 0; i--) { l += Math.hypot(q.p[i][0] - q.p[i - 1][0], q.p[i][1] - q.p[i - 1][1]); if (l > max) { q.p.splice(0, i); break; } if (l > 170 && Math.hypot(q.p[i - 1][0] - v[0], q.p[i - 1][1] - v[1]) < 24) { q.shut = true; this.loop(q.p.slice(i - 1)); return; } }
  }
  tap(id, x, y) { if (!this.g.ready()) { if (this.g.burn > 0) audio.play('no'); this.buf = { id, x, y, t: 0.32 }; return; } this.toss(id == null ? [] : [id], false, x, y); }
  loop(p) { let x = 0, y = 0; for (const q of p) { x += q[0] / p.length; y += q[1] / p.length; } const r = Math.max(...p.map((q) => Math.hypot(q[0] - x, q[1] - y))); if (!this.g.ready()) { if (this.g.burn > 0) audio.play('no'); this.buf = { p, x, y, r, t: 0.4 }; return; } this.toss(this.st.within(p), true, x, y, r); this.ghost = { p, t: 0.3 }; }
  toss(ids, loop, x, y, r = 0) { if (!this.on) return; const n = this.g.toss(ids, loop); if (!n) return; const d = 15, wr = r ? clamp(r / gfx.h * 2 * Math.tan(25 / 57.3) * d, 0.8, 3.2) : 0.95; this.st.throwNet(n, this.st.sky(x, y, d), wr); audio.play(loop ? 'loop' : 'toss', { pan: x / gfx.w * 1.4 - 0.7 }); }
  cloth() { if (!this.on || this.paused) return; if (!this.g.cloth()) return; audio.play('cloth'); buzz(S.vib, [20, 40, 30]); this.told('cloth'); }

  pause(p) { this.paused = p; audio.hum(0); HUD.classList.toggle('rest', p); if (p) this.pt.clear(); }

  frame(dt) {
    if (this.dead) return; const g = this.g; if (!this.paused) {
      if (this.hold > 0 && (this.hold -= dt) <= 0) { this.on = true; $('.name', HUD)?.remove(); } if (this.on && !this.over) g.step(dt);
      for (const e of g.drain()) this.event(e); if (this.buf && (this.buf.t -= dt) <= 0) this.buf = null; if (this.buf && g.ready()) { const b = this.buf; this.buf = null; if (b.p) { this.toss(this.st.within(b.p), true, b.x, b.y, b.r); this.ghost = { p: b.p, t: 0.3 }; } else this.toss(b.id == null || !this.st.map.has(b.id) ? [] : [b.id], false, b.x, b.y); }
      if ((this.runT -= dt) < 0) this.run = 0; this.st.update(dt); this.hints(dt); let low = 0; for (const f of g.ufos) if (f.k !== 'lamp' && f.k !== 'gold') low = Math.max(low, clamp((0.36 - f.h) / 0.3)); audio.hum(this.over ? 0 : low);
    }
    this.st.render(); this.ink(dt); if (this.dirty) this.draw();
  }
  event(e) {
    const st = this.st, pan = e.f ? e.f.u * 0.7 : 0; st.event(e); this.dirty = true;
    if (e.k === 'catch') { const n = e.L.length; this.runT = 1.6; audio.play('bag', { pan }); audio.play('bye', { n: n % 4, pan: e.L[0].u * 0.7 }); this.run += n; buzz(S.vib, n > 1 ? 24 : 12); if (n > 1 && e.how !== 'tap') { const w = feast(n); this.shout(w, e.L); audio.play('feast', { n }); this.told('loop'); } this.told('tap'); for (const f of e.L) this.told(f.k); if (this.g.charge >= this.g.need) this.full(); }
    else if (e.k === 'hit') { audio.play('hit', { pan }); buzz(S.vib, 10); } else if (e.k === 'land') { if (e.first) { audio.play('land', { pan }); buzz(S.vib, 40); } } else if (e.k === 'home') audio.play('home'); else if (e.k === 'burn') { audio.play('burn', { pan }); buzz(S.vib, 60); this.say('網子燒破了，補一下', 1.3); } else if (e.k === 'mended') audio.play('mend');
    else if (e.k === 'spawn') { const k = e.f.k; if (k === 'bowl') audio.play('bowl'); if (HINT[k] && !S.hint[k]) this.say(HINT[k], 4.5, k === 'lamp' ? k : ''); } else if (e.k === 'win') this.end(true); else if (e.k === 'lose') this.end(false);
  }
  full() { if (this.wasFull) return; this.wasFull = true; audio.play('full'); if (!S.hint.cloth) this.say(HINT.cloth, 5); }
  shout(w, L) { let x = 0, y = 0; const A = L.map((f) => this.st.px(this.st.pos(f.u, f.h, -1, V), 1)); for (const p of A) { x += p.x / A.length; y += p.y / A.length; } this.pop.querySelector('.shout')?.remove(); const n = el(`<b class="shout">${w}</b>`); n.style.left = `${clamp(x, 90, gfx.w - 90)}px`; n.style.top = `${clamp(y, 130, gfx.h * 0.7)}px`; this.pop.append(n); setTimeout(() => n.remove(), 1100); }

  // ── 提示：第一次遇到才說 ──
  told(k) { if (S.hint[k]) return; S.hint[k] = 1; save(); if (this.tip === k) this.say('', 0); }
  say(s, t, once) { this.tp.textContent = s; this.tp.hidden = !s; this.tipT = t; if (once) { S.hint[once] = 1; save(); } if (!s) this.tip = null; }
  hints(dt) {
    if (this.tipT > 0 && (this.tipT -= dt) <= 0) this.say('', 0); if (!this.on || this.over) return; const L = this.st.aim().filter((p) => p.k !== 'lamp' && p.y > 60); this.ring = null;
    if (!S.hint.tap && L.length) { if (this.tip !== 'tap') { this.say(HINT.tap, 99); this.tip = 'tap'; } const p = L.sort((a, b) => b.y - a.y)[0]; this.ring = [p]; }
    else if (S.hint.tap && !S.hint.loop && L.length > 1) { for (const a of L) for (const b of L) if (a.id < b.id && Math.hypot(a.x - b.x, a.y - b.y) < 190) this.ring = this.ring || [a, b]; if (this.ring && this.tip !== 'loop') { this.say(HINT.loop, 99); this.tip = 'loop'; } if (this.g.t > 40) this.told('loop'); }
    else if (this.tip === 'loop' && !this.ring) this.say('', 0);
  }

  draw() {
    this.dirty = false; const g = this.g, n = g.landed.length; this.b.textContent = g.caught; if (this.of) { const left = g.total - g.done; this.of.textContent = left > 0 ? `還有 ${left}` : ''; } this.ld.setAttribute('aria-label', `登陸 ${n} 個，滿 ${MAX_LANDED} 個會被抓走`); [...this.ld.children].forEach((c, i) => c.classList.toggle('on', i < n)); this.ld.classList.toggle('hot', n >= MAX_LANDED - 1);
    const p = g.charge / g.need; this.cl.style.setProperty('--p', p); const ok = p >= 1; if (this.cl.disabled === ok) { this.cl.disabled = !ok; if (!ok) this.wasFull = false; }
  }
  // 手指畫的線、提示的圈
  ink(dt) {
    X.setTransform(this.r, 0, 0, this.r, 0, 0); X.clearRect(0, 0, gfx.w, gfx.h); X.lineCap = X.lineJoin = 'round'; const rope = (p, a, shut) => { X.beginPath(); p.forEach((v, i) => (i ? X.lineTo(v[0], v[1]) : X.moveTo(v[0], v[1]))); if (shut) X.closePath(); X.globalAlpha = a; X.setLineDash([]); X.lineWidth = 7; X.strokeStyle = 'rgba(61,58,73,.28)'; X.stroke(); X.lineWidth = 4.5; X.strokeStyle = '#f6efe0'; X.stroke(); X.lineWidth = 4.5; X.setLineDash([2, 9]); X.strokeStyle = '#c98f88'; X.stroke(); X.setLineDash([]); X.globalAlpha = 1; };
    for (const q of this.pt.values()) if (!q.shut && q.l > 10) rope(q.p, 1); if (this.ghost) { this.ghost.t -= dt; if (this.ghost.t <= 0) this.ghost = null; else rope(this.ghost.p, this.ghost.t / 0.3, true); }
    if (this.ring && !this.paused && !this.pt.size) { this.rt = (this.rt || 0) + dt; const L = this.ring, t = this.rt; X.strokeStyle = '#f6efe0'; X.lineWidth = 3; if (L.length === 1) { const p = L[0], k = (t * 0.9) % 1, r = Math.max(p.r, 34); X.globalAlpha = 1 - k; X.beginPath(); X.arc(p.x, p.y, r * (1.05 + k * 0.45), 0, 7); X.stroke(); X.globalAlpha = 1; } else { const [a, b] = L, k = Math.min(1, (t % 1.9) / 1.2), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, w = Math.hypot(a.x - b.x, a.y - b.y) / 2 + 58, an = Math.atan2(b.y - a.y, b.x - a.x); X.save(); X.translate(cx, cy); X.rotate(an); X.setLineDash([9, 9]); X.beginPath(); X.ellipse(0, 0, w, 62, 0, -1.5, -1.5 + k * 6.283); X.stroke(); X.setLineDash([]); const h = -1.5 + k * 6.283; X.fillStyle = '#f6efe0'; X.beginPath(); X.arc(Math.cos(h) * w, Math.sin(h) * 62, 9, 0, 7); X.fill(); X.restore(); } }
  }
  async end(win) {
    this.over = true; this.ring = null; this.pt.clear(); this.say('', 0); HUD.classList.add('done'); audio.hum(0); const g = this.g; if (win) { audio.play('win', { at: 0.5 }); await wait(700); if (this.dead) return; await this.st.cheer(); fails[this.k] = 0; } else { this.ended = true; audio.music(null); audio.play('bowl', { at: 0.1 }); await this.st.abduct(); this.st.fast = 1; fails[this.k] = (fails[this.k] || 0) + 1; }
    if (this.dead) return; this.gone = true; this.done({ win, k: this.k, stars: g.stars, caught: g.caught, landed: g.landed.length, count: g.count, left: g.total - g.done });
  }
  close() { this.dead = true; audio.hum(0); PAD.hidden = true; HUD.hidden = true; HUD.innerHTML = ''; PAD.onpointerdown = PAD.onpointermove = PAD.onpointerup = PAD.onpointercancel = null; gfx.onsize = gfx.onsize.filter((f) => f !== this.fit); this.st.free(); }
}
