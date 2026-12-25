// 介面小工具
import { icon } from './icons.js';
export const $ = (s, r = document) => r.querySelector(s);
export const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const stars = (n, s = 16) => `<span class="stars" role="img" aria-label="${n} 顆星">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">${icon('star', s, 1.6)}</i>`).join('')}</span>`;
export const buzz = (on, p) => { if (on) try { navigator.vibrate?.(p); } catch { /* 有些瀏覽器不給震動 */ } };
