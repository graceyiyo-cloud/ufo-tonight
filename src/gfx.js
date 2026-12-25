// 繪圖核心：畫布、環境反光、逐格更新、把場景拍成圖片
import * as THREE from 'three';
export const gfx = { r: null, w: 1, h: 1, asp: 1, env: null, onsize: [] };

export function initGfx(canvas) {
  const r = gfx.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.setClearColor(0x6f6c86, 1);
  gfx.env = envMap(r); const fit = () => { gfx.w = innerWidth; gfx.h = innerHeight; gfx.asp = gfx.w / gfx.h; r.setSize(gfx.w, gfx.h, false); for (const f of gfx.onsize) f(); }; addEventListener('resize', fit); fit();
}
// 陶瓷上的反光：一個有柔光箱的小房間
function envMap(r) {
  const s = new THREE.Scene(), add = (c, k, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color('#8c88a0'); add('#fff4e0', 5, -5, 6, 5, 5, 4); add('#ffd9c8', 2.2, 7, 2, 3, 3, 7); add('#cfe0e6', 1.4, 0, 9, -4, 9, 5); add('#5b5a70', 1, 0, -7, 0, 20, 20);
  const p = new THREE.PMREMGenerator(r), t = p.fromScene(s, 0.03).texture; p.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); return t;
}

let fn = null, last = 0, held = false;
export function run(f) { fn = f; last = performance.now(); const go = (t) => { requestAnimationFrame(go); if (document.hidden) { last = t; return; } const dt = Math.min(0.05, Math.max(0, (t - last) / 1000)); last = t; if (!held) fn(dt, t / 1000); }; requestAnimationFrame(go); }

export function free(o) { o.traverse((n) => { if (n.geometry && !n.geometry.keep) n.geometry.dispose(); for (const m of [].concat(n.material || [])) if (!m.keep) { for (const k in m) if (m[k]?.isTexture && !m[k].keep) m[k].dispose(); m.dispose(); } }); o.removeFromParent(); }

// 拍一張：回傳 dataURL
export function snap(scene, cam, w, h, clear = null) {
  const r = gfx.r, rt = new THREE.WebGLRenderTarget(w, h, { samples: 4, colorSpace: THREE.SRGBColorSpace }), buf = new Uint8Array(w * h * 4), al = r.getClearAlpha();
  if (clear === null) r.setClearAlpha(0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, w, h, buf); r.setRenderTarget(null); r.setClearAlpha(al); rt.dispose();
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = ((h - 1 - j) * w + i) * 4, b = (j * w + i) * 4, k = buf[a + 3] / 255 || 1; im.data[b] = buf[a] / k; im.data[b + 1] = buf[a + 1] / k; im.data[b + 2] = buf[a + 2] / k; im.data[b + 3] = buf[a + 3]; }
  x.putImageData(im, 0, 0); return c.toDataURL(clear === null ? 'image/png' : 'image/jpeg', 0.9);
}
