// 畫面切換、返回鍵、首頁、菜單、收藏、結果
import { initGfx, run, gfx } from './gfx.js';
import { Stage } from './stage.js';
import { Play } from './play.js';
import { audio } from './audio.js';
import { icon } from './icons.js';
import { portrait, postcard } from './card.js';
import { CARDS, ENDLESS, NIGHTS, ORDER, PLACES, PLATES, nightOf } from './data.js';
import { S, nextCard, nextNight, open, save, stars as sum, wipe } from './store.js';
import { $, buzz, stars } from './ui.js';
import { wait } from './util.js';

const UI = $('#ui'), SHEET = $('#sheet'), CUR = $('#curtain');
let room = null, play = null, screen = '', again = false, seq = 0, busy = false;

// ── 網址與返回鍵 ──
// 每筆紀錄記住深度 d。遊戲前面墊一筆 rest（暫停），所以玩到一半按返回會先暫停，再按一次才回菜單
const st = () => history.state || {}, depth = () => st().d || 0;
const nav = {
  push(h, o = {}) { history.pushState({ d: depth() + 1, ...o }, '', h); route(); }, swap(h, o = {}) { history.replaceState({ d: depth(), ...o }, '', h); route(); },
  up(h = '#home') { if (depth()) history.back(); else nav.swap(h); }, go(k) { history.pushState({ d: depth() + 1, rest: 1 }, '', '#play'); history.pushState({ d: depth() + 1, live: 1, k }, '', '#play'); start(k); },
};
addEventListener('popstate', () => { if (!history.state) history.replaceState({ d: 0 }, '', location.hash || '#home'); route(); });

async function lower() { CUR.hidden = false; void CUR.offsetWidth; CUR.classList.add('on'); await wait(330); }
function raise() { CUR.classList.remove('on'); clearTimeout(CUR.t); CUR.t = setTimeout(() => { if (!CUR.classList.contains('on')) CUR.hidden = true; }, 380); }
const unsheet = () => { SHEET.hidden = true; SHEET.innerHTML = ''; SHEET.className = ''; };
function sheet(h, cls = '') { SHEET.className = cls; SHEET.innerHTML = h; SHEET.hidden = false; SHEET.scrollTop = 0; SHEET.querySelector('.btn')?.focus({ preventScroll: true, focusVisible: false }); return SHEET; }
const dropPlay = () => { if (play) { play.close(); play = null; } };

async function route() {
  const [name, arg] = location.hash.slice(1).split('/'), s = st();
  if (name === 'play') {
    if (!play) { if (busy) return; return depth() ? history.back() : nav.swap('#menu'); }
    if (s.rest) { if (play.over) return history.back(); play.pause(true); return pauseSheet(); }
    if (again) { again = false; return start(play.k); } unsheet(); play.pause(false); return;
  }
  const my = ++seq; if (play || !room) { if (play) await lower(); if (my !== seq) return; unsheet(); UI.innerHTML = ''; screen = ''; dropPlay(); makeRoom(); await wait(30); if (my !== seq) return; raise(); }
  if (name === 'menu') { unsheet(); if (screen !== 'menu') menu(); } else if (name === 'album') { if (screen !== 'album') album(); if (arg) look(arg); else unsheet(); }
  else { if (screen !== 'home') home(); if (name === 'settings') settings(!!s.ask); else { unsheet(); if (name !== 'home') history.replaceState({ d: depth() }, '', '#home'); } }
}
function makeRoom() { if (room) return; const n = nextNight(); room = new Stage(n ? n.at : 'beach', { idle: 5, stack: S.last.slice(-39), lift: gfx.asp < 1 ? Math.round(gfx.h * 0.115) : 60 }); room.kid.g.rotation.y = 0.62; room.kid.look = 0.2; }
const dropRoom = () => { if (room) { room.free(); room = null; } };

async function start(k) {
  const my = ++seq; busy = true; await lower(); if (my !== seq) { busy = false; return; } unsheet(); UI.innerHTML = ''; screen = ''; dropPlay(); dropRoom(); play = new Play(k, result); play.ask = () => history.back(); play.st.warm(); play.frame(0); await wait(40); busy = false; if (my !== seq) return; raise();
}

// ── 首頁 ──
function home() {
  screen = 'home'; audio.music('home'); UI.innerHTML = `<div class="home"><h1 class="sign">今晚有飛碟</h1><nav class="dishes"><button class="dish" data-go="#album">收藏</button><button class="dish main" data-go="#menu">開始</button><button class="dish pink" data-go="#settings">設定</button></nav></div>`;
  $('.dishes').onclick = (e) => { const b = e.target.closest('.dish'); if (!b) return; audio.play('tap'); nav.push(b.dataset.go); };
}
$('#c').addEventListener('pointerdown', (e) => { if (screen === 'home' && room?.poke(e.clientX, e.clientY)) { audio.play('plate', { n: 3 + (Math.random() * 5 | 0), pan: e.clientX / gfx.w - 0.5 }); audio.play('bye', { n: 2, pan: 0 }); buzz(S.vib, 10); } });

// ── 菜單：像小吃店的點菜單 ──
const RING = '<svg class="ring" viewBox="0 0 120 44" preserveAspectRatio="none" aria-hidden="true"><path d="M14 27C9 12 40 4 68 5c28 1 47 8 46 19-1 12-30 17-58 16C28 39 4 34 9 20 12 11 30 6 48 5"/></svg>';
function menu() {
  screen = 'menu'; audio.music('home'); const nx = nextNight()?.k, row = (n, qty) => { const ok = open(n.k), v = S.n[n.k] || 0; return `<button class="row${ok ? '' : ' off'}${n.k === nx ? ' next' : ''}" data-k="${n.k}" ${ok ? '' : 'disabled'}><span class="nm">${n.name}${n.k === nx ? RING : ''}</span><span class="qty">${qty}</span><span class="st">${!ok ? icon('lock', 16) : n.endless ? '' : stars(v, 15)}</span></button>`; };
  UI.innerHTML = `<div class="page"><section class="slip"><header><button class="ic flat" data-a="up" aria-label="返回">${icon('chevron-left', 24)}</button><h2>今晚菜單</h2><p class="sum" aria-label="${sum()} 顆星">${icon('star', 16)}${sum()}<small>／${NIGHTS.length * 3}</small></p></header><div class="cols" aria-hidden="true"><i></i><b>品名</b><b>碟數</b><b>星星</b></div>${Object.entries(PLACES).map(([p, t]) => `<div class="grp"><h3>${t}</h3><div>${NIGHTS.filter((n) => n.at === p).map((n) => row(n, n.n + (n.boss ? 1 : 0))).join('')}</div></div>`).join('')}<div class="grp last"><h3>無限</h3><div>${row(ENDLESS, S.best ? `最多 ${S.best}` : '吃到飽')}</div></div></section></div>`;
  UI.onclick = (e) => { if (screen !== 'menu') return; if (e.target.closest('[data-a=up]')) { audio.play('back'); return nav.up(); } const b = e.target.closest('.row'); if (b && !b.disabled && !busy) { audio.play('go'); nav.go(b.dataset.k); } }; $('.row.next')?.scrollIntoView({ block: 'nearest' });
}

// ── 收藏：碗櫥和明信片 ──
function album() {
  screen = 'album'; const n = ORDER.filter((k) => S.seen[k]).length; UI.innerHTML = `<div class="page cover"><section class="album"><header><button class="ic flat" data-a="up" aria-label="返回">${icon('chevron-left', 24)}</button><h2>碗櫥</h2><p class="sum">${n}<small>／${ORDER.length}</small></p></header><div class="shelves">${ORDER.map((k) => { const c = S.seen[k]; return `<button class="cell" data-k="${k}" ${c ? '' : 'disabled'} aria-label="${c ? `${PLATES[k].name}，收過 ${c} 個` : '還沒收到'}"><img alt="" src="${portrait(k, !c)}"><span>${c ? PLATES[k].name : '？'}</span></button>`; }).join('')}</div><header class="two"><h2>明信片</h2><p class="sum">${S.cards.length}<small>／${CARDS.length}</small></p></header><div class="cards">${CARDS.map((c, i) => (S.cards.includes(c.k) ? `<button class="pc r${i % 3}" data-k="card-${c.k}" aria-label="${c.from}寄來的明信片"><img alt="" src="${postcard(c.k)}"></button>` : `<div class="pc none r${i % 3}"><span>被抓走才會收到</span></div>`)).join('')}</div></section></div>`;
  UI.onclick = (e) => { if (screen !== 'album') return; if (e.target.closest('[data-a=up]')) { audio.play('back'); return nav.up(); } const b = e.target.closest('button[data-k]'); if (b) { audio.play('tap'); nav.push(`#album/${b.dataset.k}`); } };
}
const front = (c) => `<figure class="post"><img alt="${c.from}寄回來的照片" src="${postcard(c.k)}"><figcaption><i class="mark" aria-hidden="true"><b>${c.from}</b></i><p>${c.text}</p></figcaption></figure>`;
function look(k) {
  const c = k.startsWith('card-') && CARDS.find((q) => q.k === k.slice(5)), P = PLATES[k]; if (c ? !S.cards.includes(c.k) : !P || !S.seen[k]) return nav.swap('#album');
  sheet(c ? `<div class="card bare">${front(c)}<button class="btn sub" data-a="up">收好</button></div>` : `<div class="card plate"><img alt="" src="${portrait(k)}"><h2>${P.name}</h2><p class="who">駕駛：${P.who}</p><p>${P.note}</p><p class="num">收過 ${S.seen[k]} 個</p><button class="btn sub" data-a="up">放回去</button></div>`, 'soft'); SHEET.onclick = (e) => { if (e.target === SHEET || e.target.closest('[data-a=up]')) { audio.play('back'); nav.up('#album'); } };
}

// ── 設定、暫停 ──
const TOG = [['music', '音樂', 'music'], ['sfx', '音效', 'volume-2'], ['vib', '震動', 'vibrate']];
const toggles = () => `<div class="togs">${TOG.map(([k, t, i]) => `<button class="tog${S[k] ? ' on' : ''}" data-t="${k}" role="switch" aria-checked="${!!S[k]}">${icon(i, 22)}<span>${t}</span></button>`).join('')}</div>`;
function flip(e) { const b = e.target.closest('[data-t]'); if (!b) return false; const k = b.dataset.t; S[k] = !S[k]; save(); audio.set(S.music, S.sfx); b.classList.toggle('on', S[k]); b.setAttribute('aria-checked', S[k]); audio.play('tap'); if (k === 'vib') buzz(S.vib, 30); return true; }
function settings(ask) {
  sheet(ask ? `<div class="card"><h2>清除進度？</h2><p>星星、碗櫥和明信片都會清空，救不回來。</p><div class="acts"><button class="btn sub" data-a="up">不要</button><button class="btn red" data-a="wipe">清除</button></div></div>` : `<div class="card"><h2>設定</h2>${toggles()}<button class="link" data-a="ask">${icon('trash-2', 18)}清除進度</button><button class="btn" data-a="up">好了</button></div>`, 'soft');
  SHEET.onclick = (e) => { if (flip(e)) return; const a = e.target.closest('[data-a]')?.dataset.a || (e.target === SHEET ? 'up' : ''); if (!a) return; audio.play(a === 'up' ? 'back' : 'tap'); if (a === 'up') nav.up(); else if (a === 'ask') nav.push('#settings', { ask: 1 }); else if (a === 'wipe') { wipe(); dropRoom(); makeRoom(); history.go(-depth()); } };
}
function pauseSheet() {
  const N = nightOf(play.k); sheet(`<div class="card"><h2>${N.name}</h2>${toggles()}<button class="btn" data-a="on">${icon('play', 20)}繼續</button><div class="acts"><button class="btn sub" data-a="again">${icon('rotate-ccw', 18)}重來</button><button class="btn sub" data-a="out">${icon('log-out', 18)}菜單</button></div></div>`, 'soft');
  SHEET.onclick = (e) => { if (flip(e)) return; const a = e.target.closest('[data-a]')?.dataset.a; if (!a) return; audio.play('tap'); if (a === 'out') return history.back(); again = a === 'again'; history.forward(); };
}

// ── 結果：贏了印收據，輸了收到明信片 ──
function result(r) {
  const fresh = Object.keys(r.count).filter((k) => !S.seen[k]), feast = r.k === 'feast', rec = feast && r.caught > S.best, prev = S.n[r.k] || 0; for (const k in r.count) S.seen[k] = (S.seen[k] || 0) + r.count[k]; S.last = [...S.last, ...Object.entries(r.count).flatMap(([k, n]) => Array(Math.min(n, 12)).fill(k))].slice(-39); if (rec) S.best = r.caught;
  if (r.win) { S.n[r.k] = Math.max(prev, r.stars); save(); receipt(r, fresh); } else { const c = nextCard(), got = !S.cards.includes(c.k); if (got) S.cards.push(c.k); save(); letter(r, c, feast, rec); }
}
function receipt(r, fresh) {
  const i = NIGHTS.findIndex((n) => n.k === r.k), nx = NIGHTS[i + 1], D = new Date(), rows = ORDER.filter((k) => r.count[k]); audio.play('print');
  sheet(`<div class="bill" role="dialog" aria-label="收盤"><div class="paper"><h2>收盤</h2><p class="meta">第 ${i + 1} 晚　${NIGHTS[i].name}<br>${D.getMonth() + 1} 月 ${D.getDate()} 日　${PLACES[NIGHTS[i].at]}</p><dl>${rows.map((k) => `<div><dt>${PLATES[k].name}${fresh.includes(k) ? '<em>新</em>' : ''}</dt><dd>${r.count[k]}</dd></div>`).join('')}<div class="tot"><dt>合計</dt><dd>${r.caught} 碟</dd></div>${r.landed ? `<div><dt>外星人留下來</dt><dd>${r.landed} 個</dd></div>` : ''}</dl><div class="big">${stars(r.stars, 38)}</div></div><div class="acts">${nx ? `<button class="btn" data-a="next">下一晚${icon('arrow-right', 20)}</button>` : `<button class="btn" data-a="out">菜單</button>`}<div class="pair"><button class="btn sub" data-a="again">${icon('rotate-ccw', 18)}再一次</button>${nx ? `<button class="btn sub" data-a="out">菜單</button>` : ''}</div></div></div>`, 'top'); [...SHEET.querySelectorAll('.big i.on')].forEach((_, n) => audio.play('star', { n, at: 0.75 + n * 0.22 })); acts(r, nx);
}
function letter(r, c, feast, rec) {
  audio.play('mail'); sheet(`<div class="card bare lose" role="dialog" aria-label="被外星人抓走了"><h2>被抓走了</h2>${front(c)}<p class="sub">${feast ? (rec ? `新紀錄，收了 ${r.caught} 碟` : `收了 ${r.caught} 碟，最多 ${S.best} 碟`) : r.left > 0 ? `收了 ${r.caught} 碟，還差 ${r.left} 個` : `收了 ${r.caught} 碟`}</p><div class="acts"><button class="btn" data-a="again">${icon('rotate-ccw', 18)}再玩一次</button><button class="btn sub" data-a="out">菜單</button></div></div>`); acts(r);
}
function acts(r, nx) { SHEET.onclick = (e) => { const a = e.target.closest('[data-a]')?.dataset.a; if (!a || busy) return; audio.play(a === 'out' ? 'back' : 'go'); if (a === 'out') { SHEET.onclick = null; return history.go(-2); } const k = a === 'next' ? nx.k : r.k; history.replaceState({ ...st(), k }, '', '#play'); start(k); }; }

// ── 開始 ──
initGfx($('#c')); audio.set(S.music, S.sfx);
addEventListener('pointerdown', () => audio.unlock(), true); addEventListener('keydown', (e) => { audio.unlock(); if (e.key === 'Escape' || (e.key === 'p' && play)) { if (play && !play.gone) { if (play.paused) history.forward(); else if (!play.over) history.back(); } else if (depth()) history.back(); } else if (e.key === ' ' && play && !play.paused && play.on && !play.over) { e.preventDefault(); play.cloth(); } });
document.addEventListener('visibilitychange', () => { const h = document.hidden; audio.hush(h); if (h && play && !play.paused && !play.over && st().live) history.back(); });
addEventListener('contextmenu', (e) => e.preventDefault()); $('#c').addEventListener('webglcontextrestored', () => location.reload());
run((dt) => { if (play) play.frame(dt); else if (room) { room.update(dt); if (screen !== 'album') room.render(); } });
if (!history.state) history.replaceState({ d: 0 }, '', location.hash || '#home'); route();
if ('serviceWorker' in navigator && isSecureContext && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
window.__ufo = { get play() { return play; }, get room() { return room; }, get busy() { return busy; }, gfx, S, save }; // 測試用
