// 聲音：全部用 WebAudio 現場合成，沒有音檔。碟子是瓷器的叮，飛碟是特雷門琴
import { rng, lerp, clamp } from './util.js';
let C = null, sfx, mus, wet, NB, on = { music: true, sfx: true }, cur = null, timer = 0, humG = null;
const now = () => C.currentTime, R = Math.random;

function boot() {
  C = new (window.AudioContext || window.webkitAudioContext)(); const out = C.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 5; out.connect(C.destination); const g = (v, to = out) => { const n = C.createGain(); n.gain.value = v; n.connect(to); return n; };
  sfx = g(on.sfx ? 0.9 : 0); mus = g(on.music ? 0.5 : 0); const L = C.sampleRate * 2; NB = C.createBuffer(1, L, C.sampleRate); const d = NB.getChannelData(0); for (let i = 0; i < L; i++) d[i] = R() * 2 - 1;
  const rv = C.createConvolver(), n = Math.floor(C.sampleRate * 1.9), ir = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += ((R() * 2 - 1) - y) * lerp(0.7, 0.15, i / n); q[i] = y * (1 - i / n) ** 3; } } rv.buffer = ir; rv.connect(g(0.6)); wet = g(1, rv);
}
export const audio = {
  unlock() { if (!C) { try { boot(); } catch { C = null; return; } if (cur) { const k = cur; cur = null; this.music(k); } } if (C.state === 'suspended' && !document.hidden) C.resume(); },
  set(m, s) { on = { music: m, sfx: s }; if (!C) return; mus.gain.setTargetAtTime(m ? 0.5 : 0, now(), 0.15); sfx.gain.setTargetAtTime(s ? 0.9 : 0, now(), 0.05); },
  hush(h) { if (!C) return; if (h) C.suspend(); else C.resume(); },
  play(k, o = {}) { if (!C || !on.sfx || C.state !== 'running' || !FX[k]) return; FX[k](now() + (o.at || 0), { v: 1, pan: 0, n: 0, ...o }); },
  music(k) { if (k === cur) return; cur = k; if (!C) return; clearInterval(timer); if (k) { const s = new Song(SONGS[k]); timer = setInterval(() => s.tick(), 90); s.tick(); } },
  // 快登陸時的低鳴：v 是危險程度
  hum(v) { if (!C) return; if (!humG) { if (!v) return; humG = C.createGain(); humG.gain.value = 0; humG.connect(sfx); const o = C.createOscillator(), l = C.createOscillator(), lg = C.createGain(), f = C.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = 176; l.frequency.value = 5.5; lg.gain.value = 14; l.connect(lg).connect(o.frequency); f.type = 'lowpass'; f.frequency.value = 700; o.connect(f).connect(humG); o.start(); l.start(); } humG.gain.setTargetAtTime(v * 0.075, now(), 0.12); },
};

const pan = (p) => { const n = C.createStereoPanner(); n.pan.value = clamp(p, -1, 1); return n; };
function send(g, p, to, rv) { const P = pan(p); g.connect(P).connect(to); if (rv) { const w = C.createGain(); w.gain.value = rv; P.connect(w).connect(wet); } }
function tone(t, { f, f2 = f, d = 0.2, v = 0.2, type = 'sine', a = 0.004, p = 0, to = sfx, rv = 0, cv, vib = 0, lp }) {
  const o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (cv) cv.forEach(([q, h]) => o.frequency.linearRampToValueAtTime(h, t + q * d)); else if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  if (vib) { const l = C.createOscillator(), lg = C.createGain(); l.frequency.value = 6; lg.gain.value = f * vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + d + 0.05); } g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); if (d > a) g.gain.exponentialRampToValueAtTime(0.0006, t + d);
  if (lp) { const F = C.createBiquadFilter(); F.type = 'lowpass'; F.frequency.value = lp; o.connect(F).connect(g); } else o.connect(g); send(g, p, to, rv); o.start(t); o.stop(t + d + 0.05);
}
function hiss(t, { f = 1000, f2 = f, q = 0.8, d = 0.2, v = 0.2, a = 0.005, type = 'bandpass', p = 0, to = sfx, rv = 0 }) { const s = C.createBufferSource(), F = C.createBiquadFilter(), g = C.createGain(); s.buffer = NB; F.type = type; F.Q.value = q; F.frequency.setValueAtTime(f, t); if (f2 !== f) F.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0006, t + d); s.connect(F).connect(g); send(g, p, to, rv); s.start(t, R() * 1.5); s.stop(t + d + 0.05); }
// 瓷器：幾個不成整數倍的泛音，很快就停
const china = (t, f, v, p = 0, d = 0.5) => { for (const [k, a, l] of [[1, 1, 1], [2.32, 0.5, 0.6], [4.25, 0.26, 0.34], [6.63, 0.12, 0.2]]) tone(t, { f: f * k, d: d * l, v: v * a, p, rv: 0.25, a: 0.002 }); hiss(t, { f: 5200, d: 0.02, v: v * 0.5, p }); };
const bell = (t, f, v, d = 0.9, p = 0, to = sfx) => { tone(t, { f, d, v, p, to, rv: 0.5 }); tone(t, { f: f * 2.76, d: d * 0.32, v: v * 0.28, p, to }); };
const SC = [0, 2, 4, 7, 9], hz = (m) => 440 * 2 ** ((m - 69) / 12), step = (n) => hz(76 + SC[n % 5] + 12 * (Math.floor(n / 5) % 2));
// 外星人說話：兩三個短短的音，帶一點「嗡」
const chat = (t, b, L, v, p, d = 0.11) => L.forEach((k, i) => { const f = b * k; tone(t + i * d * 1.15, { f: f * 0.8, cv: [[0.35, f], [1, f * 0.72]], d, v, p, type: 'triangle', a: 0.02, rv: 0.2 }); tone(t + i * d * 1.15, { f: f * 1.6, cv: [[0.35, f * 2], [1, f * 1.4]], d, v: v * 0.3, p, type: 'square', lp: 2400, a: 0.02 }); });

const FX = {
  tap(t) { china(t, 1240, 0.05, 0, 0.18); }, back(t) { china(t, 930, 0.05, 0, 0.18); }, no(t) { tone(t, { f: 250, f2: 200, d: 0.14, v: 0.12, type: 'triangle' }); },
  toss(t, { pan: p }) { hiss(t, { f: 600, f2: 1900, d: 0.2, v: 0.13, q: 0.7, a: 0.05, p }); }, loop(t, { pan: p }) { hiss(t, { f: 500, f2: 2300, d: 0.32, v: 0.17, q: 0.6, a: 0.08, p }); hiss(t + 0.05, { f: 900, f2: 300, d: 0.3, v: 0.06, q: 1, p }); },
  bag(t, { pan: p }) { hiss(t, { f: 1500, f2: 700, d: 0.09, v: 0.13, q: 0.8, p }); tone(t, { f: 340, f2: 620, d: 0.09, v: 0.1, type: 'triangle', p }); }, plate(t, { n, pan: p }) { china(t, step(n), 0.085, p); },
  bye(t, { n, pan: p }) { chat(t + 0.08, 620 + n * 60, [1, 1.3, 1.1].slice(0, 2 + (R() < 0.5)), 0.05, p); }, hit(t, { pan: p }) { china(t, 1480, 0.1, p, 0.4); tone(t, { f: 520, f2: 820, d: 0.12, v: 0.07, p }); },
  land(t, { pan: p }) { tone(t, { f: 130, f2: 58, d: 0.22, v: 0.42, p }); hiss(t, { f: 420, f2: 180, d: 0.2, v: 0.2, p }); china(t + 0.03, 620, 0.06, p, 0.3); chat(t + 0.42, 430, [1, 0.8, 1.25], 0.075, p, 0.13); }, home(t) { [659, 784, 988, 1319].forEach((f, i) => bell(t + i * 0.08, f, 0.08, 0.7)); chat(t + 0.3, 700, [1, 1.3], 0.05, 0); },
  burn(t) { hiss(t, { f: 1800, f2: 500, d: 0.5, v: 0.2, q: 0.5, a: 0.03 }); tone(t, { f: 420, f2: 180, d: 0.35, v: 0.1, type: 'triangle' }); }, mend(t) { china(t, 880, 0.05); china(t + 0.08, 1175, 0.05); }, full(t) { [784, 988, 1175, 1568].forEach((f, i) => bell(t + i * 0.07, f, 0.09, 0.8, i * 0.2 - 0.3)); },
  cloth(t) { hiss(t, { f: 300, f2: 1500, d: 0.55, v: 0.32, q: 0.4, a: 0.2 }); hiss(t + 0.5, { f: 1500, f2: 260, d: 0.45, v: 0.22, q: 0.5, a: 0.08 }); [523, 659, 784, 1047].forEach((f, i) => bell(t + 0.1 + i * 0.09, f, 0.08, 1)); }, feast(t, { n }) { for (let i = 0; i < Math.min(5, n); i++) bell(t + i * 0.06, step(i + 2), 0.07, 0.7, i * 0.15 - 0.3); },
  moo(t) { tone(t, { f: 150, cv: [[0.25, 205], [0.8, 190], [1, 140]], d: 0.75, v: 0.13, type: 'sawtooth', lp: 720, a: 0.08, rv: 0.3 }); }, go(t) { [523, 784].forEach((f, i) => bell(t + i * 0.12, f, 0.1, 0.8)); },
  bowl(t) { tone(t, { f: 90, cv: [[0.5, 150], [1, 110]], d: 1.6, v: 0.24, type: 'triangle', vib: 0.03, a: 0.3, rv: 0.4 }); tone(t, { f: 880, cv: [[0.4, 523], [1, 440]], d: 1.5, v: 0.07, vib: 0.025, a: 0.2, rv: 0.6 }); }, lift(t) { tone(t, { f: 260, cv: [[0.3, 420], [0.5, 380], [1, 1180]], d: 2.1, v: 0.13, vib: 0.03, a: 0.2, rv: 0.6 }); chat(t + 0.2, 520, [1, 1.2, 1.4, 1.6], 0.05, -0.3, 0.16); chat(t + 0.5, 640, [1, 1.2, 1.4], 0.05, 0.4, 0.16); },
  gulp(t) { tone(t, { f: 300, f2: 90, d: 0.16, v: 0.3 }); china(t + 0.08, 520, 0.09, 0, 0.7); hiss(t + 0.45, { f: 400, f2: 3800, d: 0.65, v: 0.2, a: 0.4, q: 0.8 }); bell(t + 1.22, 2093, 0.08, 1.4, 0.6); },
  win(t) { [523, 659, 784, 1047, 1319].forEach((f, i) => { china(t + i * 0.1, f, 0.09, (i - 2) * 0.2, 0.8); }); bell(t + 0.55, 1568, 0.1, 1.6); }, star(t, { n }) { bell(t, [784, 988, 1319][n], 0.15, 1); china(t, [784, 988, 1319][n] * 2, 0.04); }, print(t) { for (let i = 0; i < 9; i++) hiss(t + i * 0.055, { f: 2600 + (i % 2) * 500, d: 0.035, v: 0.07, q: 2 }); }, mail(t) { hiss(t, { f: 900, f2: 2600, d: 0.25, v: 0.12, q: 0.6, a: 0.08 }); tone(t + 0.26, { f: 160, f2: 70, d: 0.14, v: 0.35 }); },
};

// ── 音樂：慵懶的巴薩諾瓦，特雷門琴吹口哨 ──
const N = hz, CH = { Fm7: [41, 56, 60, 63, 68], F: [41, 57, 60, 64, 67], Gm: [43, 58, 62, 65, 69], C7: [36, 55, 58, 64, 69], Am: [45, 55, 60, 64, 67], D7: [38, 54, 60, 64, 69], Bb: [46, 57, 62, 65, 69], Dm: [38, 57, 60, 65, 69], Em: [40, 55, 59, 62, 67], A7: [45, 55, 61, 64, 71], G: [43, 57, 59, 62, 66], E7: [40, 56, 59, 62, 67], Cm: [36, 55, 58, 63, 67], C: [36, 55, 59, 64, 67] };
const SONGS = {
  home: { bpm: 82, prog: 'F Dm Gm C7 Am D7 Gm C7', den: 0.42, sc: [72, 74, 76, 77, 79, 81, 84, 86], v: 0.9, soft: 1 }, hill: { bpm: 100, prog: 'F Dm Gm C7 F Bb Am C7', den: 0.56, sc: [72, 74, 77, 79, 81, 84, 86, 89], v: 1 },
  roof: { bpm: 104, prog: 'Dm Gm C7 F Bb Em A7 Dm', den: 0.56, sc: [69, 72, 74, 76, 77, 81, 84, 86], v: 1 }, beach: { bpm: 96, prog: 'C Am Dm G C Am Dm G', den: 0.52, sc: [72, 74, 76, 79, 81, 84, 86, 88], v: 1 }, boss: { bpm: 112, prog: 'Dm Dm Gm A7 Dm Bb Em A7', den: 0.5, sc: [69, 72, 74, 76, 77, 81, 82, 84], v: 1.05 },
};
class Song {
  constructor(o) { this.o = o; this.t = now() + 0.15; this.i = 0; this.r = rng(R() * 1e9 | 0); this.pr = o.prog.split(' '); this.motif(); }
  motif() { const r = this.r, m = []; let p = 2 + (r() * 3 | 0); for (let i = 0; i < 16; i++) { const s = i % 4 === 0 || i % 8 === 3; if (r() < (s ? 0.9 : i % 2 ? 0.3 : 0.5) * this.o.den) { p = clamp(p + (r() * 5 | 0) - 2, 0, 7); m.push([p, 1 + (r() * 3 | 0)]); } else m.push(null); } this.m = m; }
  tick() {
    const o = this.o, st = 30 / o.bpm; while (this.t < now() + 0.35) {
      const i = this.i, t = this.t + (i % 2 ? st * 0.09 : 0), bar = Math.floor(i / 8), c = CH[this.pr[bar % 8]], b = i % 8, v = o.v; if (i % 128 === 0 && i) this.motif();
      if (b === 0 || b === 4) tone(t, { f: N(b ? c[0] + 7 : c[0]), d: st * 2.6, v: 0.19 * v, type: 'triangle', lp: 460, a: 0.012, to: mus }); if (b === 3) tone(t, { f: N(c[0] + 7), d: st * 0.9, v: 0.12 * v, type: 'triangle', lp: 460, a: 0.012, to: mus });
      // 吉他的切分
      if ([0, 3, 6].includes(b) && !(bar % 2 && b === 0) || (bar % 2 && b === 1)) for (let k = 1; k < 5; k++) { tone(t + k * 0.008, { f: N(c[k]), d: 0.42, v: 0.042 * v, p: -0.25, to: mus, type: 'triangle', rv: 0.2, lp: 2200 }); }
      if (!o.soft) { if (b % 2 === 0) hiss(t, { f: 7200, d: 0.035, v: 0.022 * v, q: 0.8, to: mus, p: 0.3 }); if ([0, 3, 6].includes(b) !== (bar % 2 === 1)) hiss(t, { f: 2100, d: 0.028, v: 0.05 * v, q: 3, to: mus, p: 0.35 }); }
      const q = this.m[i % 16], sing = bar % 16 < 12 || bar % 2; if (q && sing) { let n = o.sc[q[0]]; if (b === 0) { let bd = 99; for (const x of c.slice(1)) for (const oc of [12, 24]) if (Math.abs(x + oc - n) < bd) { bd = Math.abs(x + oc - n); n = x + oc; } } const d = st * (0.9 + q[1] * 0.8); if (bar % 16 < 8) tone(t, { f: N(n) * 0.97, cv: [[0.12, N(n)], [1, N(n)]], d, v: 0.062 * v, vib: 0.011, a: 0.05, p: 0.12, to: mus, rv: 0.5 }); else { tone(t, { f: N(n), d: 0.5, v: 0.1 * v, p: 0.2, to: mus, rv: 0.35 }); tone(t, { f: N(n) * 3.9, d: 0.07, v: 0.03 * v, p: 0.2, to: mus }); } }
      this.t += st; this.i++;
    }
  }
}
