// Visual side-by-side: the Exact render and Astryx's own Storybook render of the same part,
// per theme × scheme, cropped to the part, with a pixel-difference overlay.
// Usage: node visual.mjs <family dir> <exact dist> <out dir> [themes]
import { serve, browser, tid, sleep } from './lib.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [famDir, dist, outDir, onlyThemes] = process.argv.slice(2);
const spec = (await import(join(process.cwd(), famDir, 'visual-spec.mjs'))).default;
const THEMES = (onlyThemes ?? 'neutral,stone,matcha,y2k,gothic,chocolate,butter').split(',');
const SCHEMES = ['light', 'dark'];
const VIEW = spec.viewport ?? { width: 1024, height: 768 };
const exact = await serve(dist);
const sb = await serve((process.env.ASTRYX ?? '../astryx') + '/apps/storybook/dist', 'iframe.html');
const b = await browser();
mkdirSync(outDir, { recursive: true });

async function shotExact(part, theme, scheme) {
  const ctx = await b.newContext({ viewport: VIEW, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(exact.url); await page.waitForSelector(tid('theme-' + theme), { timeout: 20000 });
  await page.click(tid('theme-' + theme)); await sleep(150);
  const loc = await part.exact(page); await sleep(400);
  const png = await loc.screenshot({ animations: 'disabled' }); const st = await styleOf(loc); await ctx.close(); return [png, st];
}
async function shotAstryx(part, theme, scheme) {
  const ctx = await b.newContext({ viewport: VIEW, deviceScaleFactor: 1, colorScheme: scheme, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(`${sb.url}iframe.html?id=${part.story}&viewMode=story&globals=astryxTheme:${theme};colorMode:${scheme}`);
  await page.waitForSelector('#storybook-root *', { timeout: 30000 }); await sleep(500);
  const loc = await part.astryx(page); await sleep(500);
  const png = await loc.screenshot({ animations: 'disabled' }); const st = await styleOf(loc); await ctx.close(); return [png, st];
}
// The theme-driven values of the part's own box: the theming comparison reads these.
const styleOf = loc => loc.evaluate(e0 => { const painted = el => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)'; const e = painted(e0) ? e0 : ([...e0.querySelectorAll('*')].find(painted) ?? e0); const c = getComputedStyle(e);
  const norm = v => { const m = v.match(/rgba?\(([^)]+)\)/); if (!m) return v; const [r, g, b, a = '1'] = m[1].split(',').map(x => x.trim()); return `${r},${g},${b},${(+a).toFixed(2)}`; };
  return { background: norm(c.backgroundColor), color: norm(c.color), radius: c.borderTopLeftRadius, shadow: c.boxShadow !== 'none' }; });
// Pixel difference in a page canvas: both images placed at top-left; a pixel differs when any
// channel moves by more than 24 of 255. Returns the share that differs, and an overlay PNG.
async function diff(a, b2) {
  const page = await b.newPage();
  const r = await page.evaluate(async ([a, b2]) => {
    const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = 'data:image/png;base64,' + src; });
    const [A, B] = await Promise.all([load(a), load(b2)]);
    const w = Math.max(A.width, B.width), h = Math.max(A.height, B.height);
    const get = img => { const c = new OffscreenCanvas(w, h); const x = c.getContext('2d'); x.fillStyle = '#ff00ff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const da = get(A), db = get(B); const c = new OffscreenCanvas(w, h); const x = c.getContext('2d'); const o = x.createImageData(w, h);
    let bad = 0;
    for (let i = 0; i < da.length; i += 4) {
      const d = Math.max(Math.abs(da[i] - db[i]), Math.abs(da[i + 1] - db[i + 1]), Math.abs(da[i + 2] - db[i + 2]));
      const g = (da[i] + da[i + 1] + da[i + 2]) / 3;
      if (d > 24) { bad++; o.data[i] = 230; o.data[i + 1] = 0; o.data[i + 2] = 60; o.data[i + 3] = 255; }
      else { o.data[i] = o.data[i + 1] = o.data[i + 2] = 255 - (255 - g) * 0.25; o.data[i + 3] = 255; }
    }
    x.putImageData(o, 0, 0); const blob = await c.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const v of buf) s += String.fromCharCode(v);
    return { share: bad / (w * h), w, h, aw: A.width, ah: A.height, bw: B.width, bh: B.height, overlay: btoa(s) };
  }, [a.toString('base64'), b2.toString('base64')]);
  await page.close(); return r;
}

const rows = [];
for (const part of spec.parts) for (const theme of THEMES) for (const scheme of SCHEMES) {
  const key = `${part.name}__${theme}__${scheme}`;
  let e = null, a = null, es = null, as = null, err = '';
  try { [e, es] = await shotExact(part, theme, scheme); writeFileSync(join(outDir, key + '__exact.png'), e); } catch (x) { err += 'exact: ' + String(x.message).split('\n')[0]; }
  try { [a, as] = await shotAstryx(part, theme, scheme); writeFileSync(join(outDir, key + '__astryx.png'), a); } catch (x) { err += ' astryx: ' + String(x.message).split('\n')[0]; }
  const tokens = es && as ? { exact: es, astryx: as, match: es.background === as.background && es.color === as.color && es.radius === as.radius && es.shadow === as.shadow } : null;
  let d = null;
  if (e && a) { d = await diff(e, a); writeFileSync(join(outDir, key + '__diff.png'), Buffer.from(d.overlay, 'base64')); delete d.overlay; }
  rows.push({ part: part.name, story: part.story, theme, scheme, ...d, tokens, err });
  console.log(key, d ? `${(d.share * 100).toFixed(1)}% differ (exact ${d.aw}x${d.ah}, astryx ${d.bw}x${d.bh}) tokens ${tokens?.match ? 'match' : JSON.stringify(tokens)}` : err);
}
writeFileSync(join(outDir, 'visual.json'), JSON.stringify(rows, null, 1));
await b.close(); exact.close(); sb.close();
