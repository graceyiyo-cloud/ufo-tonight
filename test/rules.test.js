// 規則與難度：node test/rules.test.js
import assert from 'node:assert/strict';
import { Game, play } from '../src/rules.js';
import { CARDS, CLOTH, ENDLESS, FEAST, HINT, MAX_LANDED, NIGHTS, ORDER, PLACES, PLATES, feast } from '../src/data.js';
import { stamped } from '../tools/stamp.mjs';
let n = 0; const ok = (name, f) => { f(); n++; console.log('✓', name); }, DT = 1 / 60;
const quiet = { k: 't', n: 0, fall: 10, gap: 99, grp: [1], mix: { dish: 1 }, endless: true, name: '', at: 'hill' }, lab = (o = {}) => { const g = new Game({ ...quiet, ...o }, 3); g.sent = g.total = 99; g.night.endless = false; g.queue.push({ k: 'dish', u: 0, at: 1e9 }); return g; }, go = (g, s) => { const E = []; for (let t = 0; t < s && !g.over; t += DT) { g.step(DT); E.push(...g.drain()); } return E; };

ok('資料齊全：名稱、文字、場景、比例', () => {
  for (const k of ORDER) for (const f of ['name', 'who', 'note']) assert.ok(PLATES[k][f], `${k}.${f}`); for (const N of NIGHTS) { assert.ok(PLACES[N.at] && N.name && N.n > 0); for (const k in N.mix) assert.ok(PLATES[k], k); } assert.equal(new Set(NIGHTS.map((x) => x.k)).size, 12); for (const c of CARDS) assert.ok(c.from && c.text); assert.ok(HINT.tap && HINT.loop);
  assert.deepEqual([1, 2, 3, 4, 5, 7, 8, 12].map(feast), ['', '好事成雙', '兩菜一湯', '兩菜一湯', '四菜一湯', '四菜一湯', '滿漢全席', '滿漢全席']); assert.equal(FEAST.length, 4);
});
ok('點一下就抓到，會記數、會集桌巾', () => { const g = lab(), f = g.spawn('dish', 0, 0.8); assert.ok(g.toss([f.id])); go(g, 0.5); assert.equal(g.caught, 1); assert.equal(g.charge, 1); });
ok('同一個飛碟不會被兩張網子重複抓', () => { const g = lab(), f = g.spawn('dish', 0, 0.8); g.toss([f.id]); g.cd = 0; const m = g.toss([f.id]); assert.equal(m.ids.length, 0); go(g, 0.6); assert.equal(g.caught, 1); });
ok('網子飛出去以後，飛碟不會搶先落地', () => { const g = lab(), f = g.spawn('dish', 0, 0.012); g.toss([f.id]); go(g, 0.6); assert.equal(g.caught, 1); assert.equal(g.landed.length, 0); });
ok('蛋糕盤要抓兩次', () => { const g = lab(), f = g.spawn('cake', 0, 0.8); g.toss([f.id]); go(g, 0.6); assert.equal(g.caught, 0); g.toss([f.id]); go(g, 0.6); assert.equal(g.caught, 1); });
ok('轉盤散成三個小碟，總數跟著加', () => { const g = lab(), t = g.total, f = g.spawn('lazy', 0, 0.8); g.toss([f.id]); go(g, 0.5); assert.equal(g.flying.length, 3); assert.equal(g.total, t + 3); });
ok('天燈會燒破網子，補好以前不能丟', () => { const g = lab(), f = g.spawn('lamp', 0, 0.5, { lift: 1 }); g.toss([f.id]); const E = go(g, 0.7); assert.ok(E.some((e) => e.k === 'burn')); assert.equal(g.ready(), false); assert.equal(g.caught, 0); go(g, 1.6); assert.ok(g.ready()); });
ok('天燈自己飛走，不算登陸', () => { const g = lab(); g.spawn('lamp', 0, 0, { lift: 1 }); go(g, 16); assert.equal(g.landed.length, 0); assert.equal(g.ufos.length, 0); });
ok(`${MAX_LANDED} 個登陸就被抓走，少一個還沒事`, () => { const g = lab(); for (let i = 0; i < MAX_LANDED - 1; i++) g.spawn('dish', i / 5, 0.05); go(g, 3); assert.equal(g.landed.length, MAX_LANDED - 1); assert.equal(g.over, ''); assert.equal(new Set(g.landed.map((l) => l.slot)).size, MAX_LANDED - 1, '站的位置不能重疊'); g.spawn('dish', 0, 0.05); const E = go(g, 3); assert.equal(g.over, 'lose'); assert.ok(E.some((e) => e.k === 'lose')); });
ok('喜餅盤帶一個外星人回家；沒抓到會飛走', () => { const g = lab(); g.spawn('dish', 0, 0.02); g.spawn('dish', 0.4, 0.02); go(g, 1); assert.equal(g.landed.length, 2); let f = g.spawn('gold', 0, 0.6); g.toss([f.id]); go(g, 0.6); assert.equal(g.landed.length, 1); f = g.spawn('gold', 0, 0.4); go(g, 14); assert.equal(g.landed.length, 1); assert.ok(!g.ufos.includes(f)); });
ok('大桌巾集滿才能用，一次收光，不碰天燈', () => { const g = lab(); for (const k of ['dish', 'tea', 'cake', 'glass']) g.spawn(k, 0, 0.7); const l = g.spawn('lamp', 0, 0.5, { lift: 1 }); assert.equal(g.cloth(), false); g.charge = CLOTH; assert.ok(g.cloth()); assert.equal(g.caught, 4); go(g, 0.1); assert.ok(g.ufos.includes(l)); assert.equal(g.charge, 0); });
ok('大碗公：燈全暗才收得走，放著不管會帶三個下來', () => { const g = new Game({ ...NIGHTS[3], n: 1 }, 2); for (let i = 0; i < 60 * 80 && !g.over; i++) { const f = g.flying.find((q) => q.k !== 'bowl' && q.k !== 'gold'); if (f && g.ready()) g.toss([f.id]); g.step(DT); } assert.equal(g.landed.length, 3); assert.equal(g.over, 'win'); });
ok('抓完就過關，零登陸三顆星', () => { const g = play(NIGHTS[0], 5, 'quick'); assert.equal(g.over, 'win'); assert.equal(g.stars, 3); assert.equal(g.caught, NIGHTS[0].n); assert.equal(g.done, g.total); });
ok('完全不動手一定會被抓走', () => { for (const N of [...NIGHTS, ENDLESS]) { const g = new Game({ ...N }, 9); go(g, 120); assert.equal(g.over, 'lose', N.name); } });

// 難度：反應慢、會恍神的人也過得了；亂點的人不行
const rate = (N, who, m = 40) => { let w = 0, t = 0; for (let i = 0; i < m; i++) { const g = play(N, i * 37 + 11, who); w += g.over === 'win'; t = Math.max(t, g.t); } return [w / m, t]; }; let blind = 0;
ok('每一晚：慢的人過關率、一局長度、亂點不會穩贏', () => { for (const [i, N] of NIGHTS.entries()) { const [s, t] = rate(N, 'slow'), [p] = rate(N, 'plain', 20), [b] = rate(N, 'blind', 30); blind += b / 12; console.log(`   第 ${N.k} 晚 慢 ${Math.round(s * 100)}%　普通 ${Math.round(p * 100)}%　亂點 ${Math.round(b * 100)}%　最長 ${Math.round(t)} 秒`); assert.ok(s >= (i < 4 ? 0.95 : 0.8), `第 ${N.k} 晚太難 ${s}`); assert.ok(p >= 0.95); assert.ok(b <= 0.4, `第 ${N.k} 晚亂點也會過 ${b}`); assert.ok(t < 75); } assert.ok(blind < 0.15); });
ok('流水席一定會結束，亂點撐不久', () => { for (const w of ['slow', 'plain', 'quick', 'blind']) for (let i = 0; i < 4; i++) { const g = play(ENDLESS, i * 5 + 2, w); assert.equal(g.over, 'lose'); if (w === 'blind') assert.ok(g.t < 70); if (w === 'slow') assert.ok(g.caught > 25); } });
if (process.argv[2] !== 'nostamp') ok('index.html 和 sw.js 的版本號跟內容一致', () => assert.ok(stamped(), '改完要 npm run build'));
console.log(`\n${n} 項通過`);
