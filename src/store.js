// 進度：每晚的星星、看過的碟子、明信片、設定。只存在自己的裝置上
import { NIGHTS, CARDS } from './data.js';
const KEY = 'ufo-tonight.v1', blank = () => ({ n: {}, seen: {}, cards: [], best: 0, hint: {}, music: true, sfx: true, vib: true, last: [] });
export const S = blank();
try { const q = JSON.parse(localStorage.getItem(KEY)); if (q && typeof q === 'object') Object.assign(S, q); } catch { /* 讀不到就從頭開始 */ }
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* 無痕模式存不進去，照樣能玩 */ } };
export const wipe = () => { const { music, sfx, vib } = S; for (const k of Object.keys(S)) delete S[k]; Object.assign(S, blank(), { music, sfx, vib }); save(); };
export const open = (k) => { const i = NIGHTS.findIndex((n) => n.k === k); return k === 'feast' ? !!S.n['4'] : i === 0 || !!S.n[NIGHTS[i - 1]?.k]; };
export const nextNight = () => NIGHTS.find((n) => !S.n[n.k]) || null;
export const stars = () => NIGHTS.reduce((a, n) => a + (S.n[n.k] || 0), 0);
export const total = () => Object.values(S.seen).reduce((a, b) => a + b, 0);
// 還沒收到的明信片先寄
export const nextCard = () => { const L = CARDS.filter((c) => !S.cards.includes(c.k)); return L[0] || CARDS[Math.floor(Math.random() * CARDS.length)]; };
