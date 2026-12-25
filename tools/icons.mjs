// 從本機的 Lucide 套件挑出要用的圖示，寫成 src/icons.js。用法：node tools/icons.mjs <lucide/dist/esm/icons 的位置>
import fs from 'fs'; import { pathToFileURL } from 'url';
const dir = process.argv[2], out = {};
const use = ['x', 'pause', 'play', 'house', 'settings', 'music', 'volume-2', 'vibrate', 'star', 'chevron-left', 'chevron-right', 'rotate-ccw', 'lock', 'trash-2', 'arrow-right', 'infinity', 'log-out', 'share-2'];
for (const n of use) { const m = (await import(pathToFileURL(`${dir}/${n}.js`))); out[n] = m.__iconNode.map(([t, a]) => `<${t} ${Object.entries(a).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join(''); }
// 自己畫的：同樣是 24 格、圓角線條
out.saucer = '<path d="M7.2 11.2C7.2 7.800 9.300 5.500 12 5.500s4.800 2.300 4.800 5.700"/><path d="M12 11c5.500 0 9.500 1.300 9.500 3s-4 3.500-9.500 3.500S2.500 15.700 2.500 14s4-3 9.500-3Z"/><path d="M7 14.300h.01M12 15h.01M17 14.300h.01"/>'.replace(/(\.\d)00/g, '$1');
out.alien = '<path d="M12 6.500c3.800 0 6.300 2.500 6.300 6.100 0 4-3 7.900-6.300 7.900s-6.300-3.900-6.300-7.900c0-3.600 2.500-6.100 6.300-6.100Z"/><path d="M9.300 13.200v1M14.700 13.200v1"/><path d="M9 6.900 7.500 3.500M15 6.900l1.500-3.400"/>'.replace(/(\.\d)00/g, '$1');
out.plates = '<ellipse cx="12" cy="7" rx="8.500" ry="2.800"/><path d="M3.500 7c0 2 2.500 3.600 5 4.200h7c2.500-.6 5-2.200 5-4.200"/><path d="M4.500 13c1 1.300 2.500 2.100 4 2.400h7c1.500-.3 3-1.100 4-2.400"/><path d="M4.500 17.200c1 1.300 2.500 2.100 4 2.400h7c1.500-.3 3-1.100 4-2.400"/>'.replace(/(\.\d)00/g, '$1');
fs.writeFileSync(new URL('../src/icons.js', import.meta.url), `// 圖示：Lucide（ISC 授權）加上幾個自己畫的。由 tools/icons.mjs 產生\nconst P = ${JSON.stringify(out, null, 1)};\nexport const icon = (n, s = 22, w = 1.8) => \`<svg viewBox="0 0 24 24" width="\${s}" height="\${s}" fill="none" stroke="currentColor" stroke-width="\${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${P[n]}</svg>\`;\n`);
