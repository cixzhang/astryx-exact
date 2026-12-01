// BottomSheet suite on Exact's web host at a phone width (390 x 844).
import { serve, browser, tid, axTree, focusedTestId, rect, sleep, Results } from '../../lib.mjs';
import { execFileSync } from 'node:child_process';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('bottomsheet', 'web');
const VIEW = { width: 390, height: 844 };
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: VIEW, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('open-sheet'), { timeout: 20000 }); await sleep(800); return p; }
const close = p => p.context().close();
const vis = async (p, id) => p.isVisible(tid(id)).catch(() => false);
const agent = (...ops) => execFileSync('bun', ['exact.mjs', 'agent', 'web', '--size', '390x844', ...ops], { cwd: (process.env.HARNESS ?? 'harness') + '/families/bottomsheet', encoding: 'utf8', timeout: 240000 });

await R.check('BS-01', 'component:BottomSheet (presentation)', 'At phone width the sheet attaches to the bottom edge at a partial (medium) height', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); const r = await rect(p, 'sheet'); await close(p);
  return { pass: !!r && Math.abs(r.b - 844) < 2 && r.h < 844 * 0.8 && r.h > 844 * 0.3, detail: r ? `sheet y ${r.y.toFixed(0)}–${r.b.toFixed(0)}, height ${r.h.toFixed(0)} of 844` : 'no sheet' }; });
await R.check('BS-02', 'family:overlay-dismissal FR2 · FR9', 'Escape closes the sheet and focus returns to the opener', async () => {
  const p = await fresh(); await p.focus(tid('open-sheet')); await p.keyboard.press('Enter'); await sleep(700); const o = await vis(p, 'sheet');
  await p.keyboard.press('Escape'); await sleep(700); const c = !(await vis(p, 'sheet')); const f = await focusedTestId(p); await close(p);
  return { pass: o && c && f === 'open-sheet', detail: `opened ${o}, closed ${c}, focus ${f}` }; });
await R.check('BS-03', 'component:BottomSheet AR3', 'The page under the sheet is hidden from assistive technology while the sheet is up', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); const t = await axTree(p); await close(p);
  const exposed = t.some(n => !n.ignored && n.name === 'Hand-built sheet' && n.role === 'button'); return { pass: !exposed, detail: `page button exposed: ${exposed}` }; });
await R.check('BS-04', 'component:BottomSheet AR1', 'The sheet body is a keyboard scroll path: it takes focus and scrolls with the arrow keys', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); await p.focus(tid('sheet-body')); const f = await focusedTestId(p);
  const y0 = await p.evaluate(() => document.querySelector('[data-testid="sheet-body"]').scrollTop); await p.keyboard.press('PageDown'); await sleep(300);
  const y1 = await p.evaluate(() => document.querySelector('[data-testid="sheet-body"]').scrollTop); await close(p);
  return { pass: f === 'sheet-body' && y1 > y0, detail: `focus ${f}, scrollTop ${y0} → ${y1}` }; });
await R.check('BS-05', 'component:BottomSheet AR4 · BottomSheetSwitcher AR3', 'A sheet over a sheet: closing the top one returns focus to its opener in the sheet below', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); await p.focus(tid('open-more')); await p.keyboard.press('Enter'); await sleep(700);
  const two = await vis(p, 'sheet2'); await p.keyboard.press('Escape'); await sleep(700); const f = await focusedTestId(p); const one = await vis(p, 'sheet'); await close(p);
  return { pass: two && one && f === 'open-more', detail: `second opened ${two}, first still up ${one}, focus ${f}` }; });
await R.check('BS-06', 'component:BottomSheet (snap points)', 'A presented sheet can be dragged between its snap points (medium → large)', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); const r0 = await rect(p, 'sheet');
  await p.mouse.move(195, r0.y + 8); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(195, r0.y + 8 - 30 * i); await sleep(20); } await p.mouse.up(); await sleep(800);
  const r1 = await rect(p, 'sheet'); await close(p); return { pass: r1.h > r0.h + 50, detail: `height ${r0.h.toFixed(0)} → ${r1.h.toFixed(0)} (Exact docs: on a narrow web window the sheet stays at its height, no drag between heights)` }; });
await R.check('BS-07', 'component:BottomSheet (snap points, hand-built)', 'Through Exact\'s driver: a hand-built sheet\'s handle drag snaps to the next height', async () => {
  const o = agent('tap open-hand', 'clock settle', 'tap handle drag 0 -260', 'clock settle', 'state height'); const h = +o.trim().split('\n').pop();
  return { pass: h === 400 || h === 600, detail: `height after drag: ${h}` }; });
await R.check('BS-08', 'WCAG 2.2 SC 2.5.7 (non-drag alternative)', 'Resizing has a non-drag alternative (a button sets the next height)', async () => {
  const p = await fresh(); await p.click(tid('open-hand')); await sleep(300); await p.click(tid('grow')); await sleep(600); const t = await p.textContent(tid('h')); await close(p);
  return { pass: t.includes('400'), detail: t.trim() }; });
await R.check('BS-09', 'family:overlay-dismissal FR10 (info sheet backdrop)', 'A press on the dimmed page above the sheet dismisses it', async () => {
  const p = await fresh(); await p.click(tid('open-sheet')); await sleep(700); await p.mouse.click(195, 60); await sleep(700); const c = !(await vis(p, 'sheet')); await close(p);
  return { pass: c, detail: `closed by a press above it: ${c}` }; });
R.write(out); await b.close(); s.close();
