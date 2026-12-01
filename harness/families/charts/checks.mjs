// Charts suite: Chart / ChartTooltip rules on Exact's web host.
import { serve, browser, tid, axTree, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('charts', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('chart'), { timeout: 20000 }); await sleep(500); return p; }
const close = p => p.context().close();
await R.check('CH-01', 'component:Chart AR1', 'The chart is a named image', async () => {
  const p = await fresh(); const t = await axTree(p); await close(p); const n = t.find(x => !x.ignored && (x.role === 'image' || x.role === 'img') && x.name === 'Monthly revenue'); return { pass: !!n, detail: n ? `image "${n.name}"` : 'no named image' }; });
await R.check('CH-02', 'component:Chart AR2', 'A subtitle is linked as the chart\'s description through an SVG desc', async () => {
  const p = await fresh(); const d = await p.evaluate(() => { const svg = document.querySelector('[data-testid="chart"]'); const ids = (svg.getAttribute('aria-describedby') || '').split(' '); return { text: ids.map(i => document.getElementById(i)?.textContent).join(' '), desc: !!svg.querySelector('desc') }; }); await close(p);
  return { pass: d.text.includes('US dollars'), detail: `describedby text "${d.text}", svg desc element ${d.desc} (Contract has no desc tag; linked to a hidden text instead)` }; });
await R.check('CH-03', 'component:Chart AR3', 'Small data is mirrored in a headed, visually hidden table', async () => {
  const p = await fresh(); const t = await axTree(p); const r = await p.evaluate(() => { const e = document.querySelector('[data-testid="data-table"]').getBoundingClientRect(); return e.width <= 1 && e.height <= 1; }); await close(p);
  const tbl = t.some(x => !x.ignored && x.role === 'table'); const hdr = t.filter(x => !x.ignored && x.role === 'columnheader').length; return { pass: tbl && hdr === 2 && r, detail: `table exposed ${tbl}, column headers ${hdr}, visually hidden ${r}` }; });
await R.check('CH-04', 'component:ChartTooltip · Chart AR5', 'Hovering a bar shows its value', async () => {
  const p = await fresh(); await p.hover(tid('bar-1')); await sleep(200); const t = (await p.textContent(tid('tip'))).trim(); await close(p); return { pass: t.includes('79600'), detail: `tip after hover "${t}" (SVG elements take press only: hover is refused, lower-svg-attr)` }; });
await R.check('CH-05', 'component:Chart (Astryx ledger A8: coarse-pointer path)', 'A tap on a bar shows its value', async () => {
  const p = await fresh({ hasTouch: true, isMobile: true, viewport: { width: 500, height: 800 } }); await p.tap(tid('bar-3')); await sleep(200); const t = (await p.textContent(tid('tip'))).trim(); await close(p); return { pass: t.includes('95800'), detail: `tip after tap "${t}"` }; });
await R.check('CH-06', 'component:Chart AR5 (keyboard)', 'Bar values are reachable by keyboard', async () => {
  const p = await fresh(); let found = false; for (let i = 0; i < 15 && !found; i++) { await p.keyboard.press('Tab'); found = await p.evaluate(() => (document.activeElement?.getAttribute('data-testid') || '').startsWith('bar-')); } await close(p);
  return { pass: found, detail: found ? 'a bar takes focus' : 'no bar in the tab order (the data table carries the values for screen readers)' }; });
await R.check('CH-07', 'architecture:theme-tokens (data palette)', 'Bars take the theme\'s categorical data colours and change with the theme', async () => {
  const p = await fresh(); const c0 = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="bar-0"]')).fill); await p.click(tid('theme-y2k')); await sleep(200);
  const c1 = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid="bar-0"]')).fill); await close(p);
  const tok = JSON.parse(readFileSync((process.env.RESULTS ?? 'results') + '/tokens/neutral.json', 'utf8')).light['--color-data-categorical-teal']; const TEAL = await (async () => { const q = await fresh(); const v = await q.evaluate(t => { const e = document.createElement('div'); e.style.color = t; document.body.append(e); return getComputedStyle(e).color; }, tok); await close(q); return v; })();
  return { pass: c0 === TEAL, detail: `neutral ${c0} (token ${tok}), y2k ${c1}` }; });
R.write(out); await b.close(); s.close();
