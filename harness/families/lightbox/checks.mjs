// Lightbox suite on Exact's web host (gestures through Exact's driver where noted).
import { serve, browser, tid, axTree, focusedTestId, sleep, Results } from '../../lib.mjs';
import { execFileSync } from 'node:child_process';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('lightbox', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('thumb-0'), { timeout: 20000 }); await sleep(800); return p; }
const close = p => p.context().close();
const out_ = async p => (await p.textContent(tid('out'))).trim();
const agent = (...ops) => execFileSync('bun', ['exact.mjs', 'agent', 'web', ...ops], { cwd: (process.env.HARNESS ?? 'harness') + '/families/lightbox', encoding: 'utf8', timeout: 240000 });
const lastState = (o, name) => { const m = [...o.matchAll(new RegExp(`^(-?[\\d.]+)$`, 'gm'))]; return m.length ? +m[m.length - 1][1] : NaN; };

await R.check('LB-01', 'component:Lightbox AR4', 'The viewer is a modal dialog named by the photo\'s alt text, and the photo carries that alt', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); const t = await axTree(p);
  const d = t.find(n => !n.ignored && n.role === 'dialog'); const img = t.find(n => !n.ignored && n.role === 'image' && n.name === 'Blue to green gradient'); await close(p);
  return { pass: d?.name === 'Blue to green gradient' && !!img && d?.props.modal === true, detail: `dialog "${d?.name}", modal ${d?.props.modal}, image alt found ${!!img}` }; });
await R.check('LB-02', 'component:Lightbox AR3', 'Escape closes the viewer and focus returns to the thumbnail that opened it', async () => {
  const p = await fresh(); await p.focus(tid('thumb-1')); await p.keyboard.press('Enter'); await sleep(300); await p.keyboard.press('Escape'); await sleep(300);
  const open = await p.evaluate(() => document.querySelector('[data-testid="viewer"]').open); const f = await focusedTestId(p); await close(p);
  return { pass: !open && f === 'thumb-1', detail: `open ${open}, focus ${f}` }; });
await R.check('LB-03', 'component:Lightbox AR3 · AR4', 'ArrowRight pages to the next photo and the new position is announced', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); await p.keyboard.press('ArrowRight'); await sleep(200);
  const o = await out_(p); const a = (await p.textContent(tid('announce'))).trim(); await close(p); return { pass: o.startsWith('page=1') && a === '2 of 3', detail: `${o}; announced "${a}"` }; });
await R.check('LB-04', 'component:Lightbox AR3 (zoom keys)', '+ zooms in and 0 returns to the fitted size', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); await p.keyboard.press('+'); await sleep(150); const z = await out_(p);
  await p.keyboard.press('0'); await sleep(150); const f = await out_(p); await close(p); return { pass: z.includes('scale=1.5') && f.includes('scale=1'), detail: `${z} → ${f}` }; });
await R.check('LB-05', 'component:Lightbox AR1 · AR2', 'Next and Previous buttons page without any drag or swipe', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); await p.click(tid('next')); await sleep(150); const a = await out_(p);
  await p.click(tid('prev')); await sleep(150); const c = await out_(p); await close(p); return { pass: a.startsWith('page=1') && c.startsWith('page=0'), detail: `${a} → ${c}` }; });
await R.check('LB-06', 'component:Lightbox AR1 (double-click zoom)', 'Double-click zooms in and double-click again returns to fitted', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); await p.dblclick(tid('handle')); await sleep(200); const a = await out_(p);
  await p.dblclick(tid('handle')); await sleep(200); const c = await out_(p); await close(p); return { pass: a.includes('scale=2') && c.includes('scale=1'), detail: `${a} → ${c}` }; });
await R.check('LB-07', 'component:Lightbox (pinch zoom)', 'Through Exact\'s driver: a pinch zooms the photo', async () => {
  const o = agent('tap thumb-0', 'clock settle', 'tap handle pinch 1.8', 'clock settle', 'state scale'); const v = lastState(o); return { pass: v > 1.2, detail: `scale ${v}` }; });
await R.check('LB-08', 'component:Lightbox ORD1', 'Through Exact\'s driver: a drag on a zoomed photo pans it and does not page', async () => {
  const o = agent('tap thumb-0', 'clock settle', 'tap handle pinch 2', 'clock settle', 'tap handle drag -150 0', 'clock settle', 'state page'); const v = lastState(o); return { pass: v === 0, detail: `page ${v}` }; });
await R.check('LB-09', 'component:Lightbox (swipe paging)', 'Through Exact\'s driver: a quick horizontal drag (swipe) on the fitted photo pages to the next one', async () => {
  const o = agent('tap thumb-0', 'clock settle', 'tap stage drag -150 0 over 80', 'clock settle', 'state page'); const v = lastState(o); return { pass: v === 1, detail: `page ${v}` }; });
await R.check('LB-10', 'component:Lightbox AR3 (focus contained)', 'Tab stays inside the open viewer', async () => {
  const p = await fresh(); await p.click(tid('thumb-0')); await sleep(300); let esc = false;
  for (let i = 0; i < 8; i++) { await p.keyboard.press('Tab'); esc ||= await p.evaluate(() => { const a = document.activeElement; return a !== document.body && !document.querySelector('[data-testid="viewer"]').contains(a); }); }
  await close(p); return { pass: !esc, detail: esc ? 'focus left the viewer' : 'contained' }; });
R.write(out); await b.close(); s.close();
