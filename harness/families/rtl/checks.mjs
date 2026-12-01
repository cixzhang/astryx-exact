// RTL / i18n suite: design:bidirectionality and architecture:internationalization on Exact's web host.
import { serve, browser, tid, rect, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('rtl', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('title'), { timeout: 20000 }); await sleep(400); return p; }
const close = p => p.context().close();
const txt = async (p, id) => (await p.textContent(tid(id))).trim();
async function toArabic(p) { await p.click(tid('lang-ar')); await p.waitForFunction(() => document.querySelector('[data-testid="title"]').textContent.includes('الإعدادات'), null, { timeout: 8000 }); await sleep(300); }

await R.check('RT-01', 'design:bidirectionality DR1 · DR3', 'Under an Arabic strings table the page turns right to left: Back sits at the right (inline start)', async () => {
  const p = await fresh(); await toArabic(p); const dir = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="root"]')).direction);
  const back = await rect(p, 'back'), next = await rect(p, 'next'); await close(p);
  return { pass: dir === 'rtl' && back.x > next.x, detail: `direction ${dir}; Back x ${back.x.toFixed(0)}, Next x ${next.x.toFixed(0)}` }; });
await R.check('RT-02', 'architecture:internationalization INV4', 'Changing the language at runtime is live (no reload)', async () => {
  const p = await fresh(); await p.evaluate(() => { window.__m = 1; }); const a = await txt(p, 'title'); await p.click(tid('lang-de')); await sleep(800);
  const c = await txt(p, 'title'); const same = await p.evaluate(() => window.__m === 1); await close(p); return { pass: a !== c && c === 'Einstellungen' && same, detail: `"${a}" → "${c}", same page ${same}` }; });
await R.check('RT-03', 'design:bidirectionality DR4', 'A directional icon (Back) mirrors in right to left', async () => {
  const p = await fresh(); const a0 = await p.locator(tid('back-icon')).screenshot(); await toArabic(p); const a1 = await p.locator(tid('back-icon')).screenshot();
  const flipped = await p.evaluate(async ([x, y]) => { const load = s => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
    const [A, B] = await Promise.all([load(x), load(y)]); const w = A.width, h = A.height; const c = new OffscreenCanvas(w, h), g = c.getContext('2d');
    g.translate(w, 0); g.scale(-1, 1); g.drawImage(A, 0, 0); const fa = g.getImageData(0, 0, w, h).data; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.drawImage(B, 0, 0); const fb = g.getImageData(0, 0, w, h).data;
    let d = 0; for (let i = 0; i < fa.length; i += 4) if (Math.abs(fa[i] - fb[i]) > 60) d++; return d / (w * h); }, [a0.toString('base64'), a1.toString('base64')]);
  await close(p); return { pass: flipped < 0.08, detail: `share of pixels differing between the RTL glyph and the mirrored LTR glyph: ${(flipped * 100).toFixed(1)}%` }; });
await R.check('RT-04', 'design:bidirectionality DR2 · DR5', 'A left-to-right code chip stays left to right inside right-to-left text', async () => {
  const p = await fresh(); await toArabic(p); const d = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="chip"]')).direction); await close(p); return { pass: d === 'ltr', detail: `chip direction ${d}` }; });
await R.check('RT-05', 'architecture:internationalization INV8', 'Numbers and dates follow the shown language (German: 1.234,5)', async () => {
  const p = await fresh(); const n0 = await txt(p, 'num'), d0 = await txt(p, 'date'); await p.click(tid('lang-de')); await sleep(800); const n1 = await txt(p, 'num'), d1 = await txt(p, 'date'); await close(p);
  return { pass: n0 === '1,234.5' && n1 === '1.234,5' && d0 !== d1, detail: `en ${n0} / ${d0}; de ${n1} / ${d1}` }; });
await R.check('RT-06', 'architecture:internationalization INV8 (Arabic)', 'Under Arabic, numbers use the Arabic locale\'s format', async () => {
  const p = await fresh(); await toArabic(p); const n = await txt(p, 'num'); await close(p); const ref = new Intl.NumberFormat('ar', { maximumFractionDigits: 1 }).format(1234.5);
  return { pass: n === ref, detail: `shown "${n}", Intl ar "${ref}"` }; });
await R.check('RT-07', 'design:bidirectionality DR1 (logical properties)', 'One-sided spacing can be written once, in logical terms (padding-inline-start)', async () => {
  const j = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8'); const refused = /f11-logical\/: exit 1[\s\S]*?padding-inline-start/.test(j);
  return { pass: !refused, detail: refused ? 'refused: "CSS\'s logical padding-inline-start is not admitted: write padding-left in a left-to-right flow"' : 'compiles' }; });
await R.check('RT-08', 'design:bidirectionality DR3', 'The trailing action (Next), placed with the only margin Contract admits (margin-left=auto), sits at the inline end in both directions', async () => {
  const p = await fresh(); const ltr = await rect(p, 'next'); await toArabic(p); const rtl = await rect(p, 'next'); await close(p);
  return { pass: ltr.r > 900 && rtl.x < 100, detail: `ltr Next at x ${ltr.x.toFixed(0)}–${ltr.r.toFixed(0)}; rtl at ${rtl.x.toFixed(0)}–${rtl.r.toFixed(0)}` }; });
R.write(out); await b.close(); s.close();
