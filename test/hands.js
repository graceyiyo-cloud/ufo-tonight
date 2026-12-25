// 放進網頁裡的假手指：真的在畫面上點、畫圈，不直接呼叫規則。測試用
window.hands = {
  ev(t, x, y, id = 1) { document.querySelector('#pad').dispatchEvent(new PointerEvent(t, { clientX: x, clientY: y, pointerId: id, bubbles: true, pointerType: 'touch', isPrimary: true })); },
  tap(x, y) { this.ev('pointerdown', x, y); this.ev('pointerup', x, y); },
  circle(L) { const m = 44, x0 = Math.min(...L.map((p) => p.x)) - m, x1 = Math.max(...L.map((p) => p.x)) + m, y0 = Math.min(...L.map((p) => p.y)) - m, y1 = Math.max(...L.map((p) => p.y)) + m, at = (a) => [(x0 + x1) / 2 + Math.cos(a) * (x1 - x0) / 2 * 1.2, (y0 + y1) / 2 + Math.sin(a) * (y1 - y0) / 2 * 1.2]; this.ev('pointerdown', ...at(0)); for (let i = 1; i <= 26; i++) this.ev('pointermove', ...at(i / 26 * 6.28)); this.ev('pointerup', ...at(6.28)); },
  // 快轉 sec 秒；gap 是每隔幾秒動一次手（0 就是不動手）
  run(sec, gap = 0.7, loops = true, stop = () => false) {
    const P = window.__ufo.play; let t = 0, w = 0; while (t < sec && !P.over && !stop(P)) { P.frame(1 / 30); t += 1 / 30; w += 1 / 30; if (!gap || w < gap || !P.g.ready() || !P.on) continue; w = 0; const c = document.querySelector('.cloth'); if (!c.disabled && P.g.flying.length > 2) { c.click(); continue; }
      const L = P.st.aim().filter((p) => p.k !== 'lamp' && p.y > 50).sort((a, b) => b.y - a.y); if (!L.length) continue; const n = L.filter((p) => Math.hypot(p.x - L[0].x, p.y - L[0].y) < 150); if (loops && n.length > 1) this.circle(n); else this.tap(L[0].x, L[0].y); } return { over: P.over, t: P.g.t, caught: P.g.caught, landed: P.g.landed.length };
  },
};
