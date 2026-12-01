// Motion suite: spec:AST-090 exit motion and design:reduced-motion on Exact's web host.
import { serve, browser, tid, focusedTestId, rect, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('motion', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('toggle'), { timeout: 20000 }); await sleep(600); return p; }
const close = p => p.context().close();
const panels = p => p.evaluate(() => document.querySelectorAll('[data-testid="panel"]').length);
const anims = (p, id) => p.evaluate(id => [...document.querySelectorAll(`[data-testid="${id}"]`)].flatMap(e => e.getAnimations()).filter(a => a.playState === 'running').length, id);

await R.check('MO-01', 'spec:AST-090 FR3 · FR2', 'Closing plays an exit: the panel stays while it leaves, then is gone', async () => {
  const p = await fresh(); await p.click(tid('toggle')); await sleep(500); await p.click(tid('toggle')); await sleep(60);
  const during = await panels(p); const a = await anims(p, 'panel'); await sleep(600); const after = await panels(p); await close(p);
  return { pass: during === 1 && a > 0 && after === 0, detail: `panel present 60 ms into the close ${during === 1} (animating ${a}), gone after ${after === 0}` }; });
await R.check('MO-02', 'spec:AST-090 FR4', 'A leaving panel takes no input', async () => {
  const p = await fresh(); await p.click(tid('toggle')); await sleep(500); const r = await rect(p, 'panel-button'); await p.click(tid('toggle')); await sleep(40);
  await p.mouse.click(r.x + r.w / 2, r.y + r.h / 2); await sleep(400); const o = (await p.textContent(tid('out'))).trim(); await close(p);
  return { pass: o.startsWith('presses=0'), detail: o }; });
await R.check('MO-03', 'spec:AST-090 FR10 · design:reduced-motion DR3', 'Under reduced motion the panel closes at once', async () => {
  const p = await fresh({ reducedMotion: 'reduce' }); await p.click(tid('toggle')); await sleep(300); await p.click(tid('toggle')); await sleep(40);
  const n = await panels(p); const mode = (await p.textContent(tid('out'))).trim(); await close(p); return { pass: n === 0, detail: `panels 40 ms after close: ${n}; ${mode}` }; });
await R.check('MO-04', 'design:reduced-motion DR1', 'Under reduced motion the entrance has no travel', async () => {
  const p = await fresh({ reducedMotion: 'reduce' }); await p.click(tid('toggle')); await sleep(30); const a = await anims(p, 'panel'); await close(p); return { pass: a === 0, detail: `running animations on entry: ${a}` }; });
await R.check('MO-05', 'spec:AST-090 FR8', 'Reopening during the exit resolves without a flash: one panel, no leftover copy', async () => {
  const p = await fresh(); await p.click(tid('toggle')); await sleep(500); await p.click(tid('toggle')); await sleep(80); await p.click(tid('toggle')); await sleep(30);
  const n = await panels(p); await sleep(500); const n2 = await panels(p); await close(p); return { pass: n <= 1 && n2 === 1, detail: `panels right after reopen ${n}, settled ${n2}` }; });
await R.check('MO-06', 'spec:AST-090 FR6', 'Focus leaves with the close: focus is on the toggle right after a close begins', async () => {
  const p = await fresh(); await p.click(tid('toggle')); await sleep(400); await p.focus(tid('panel-button')); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Enter'); await sleep(40);
  const f = await focusedTestId(p); await close(p); return { pass: f === 'toggle', detail: `focus ${f}` }; });
await R.check('MO-07', 'design:motion (draft) · layout transitions', 'Removing a row moves its siblings with a layout transition', async () => {
  const p = await fresh(); await p.click(tid('remove-Kick')); await sleep(40); const a = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length); await close(p);
  return { pass: a > 0, detail: `running animations after removal: ${a}` }; });
await R.check('MO-08', 'spec:AST-090 FR2 · theme motion tokens', 'Each theme\'s motion durations reach the component (y2k and gothic differ from neutral)', async () => {
  const r = JSON.parse(readFileSync((process.env.RESULTS ?? 'results') + '/imports/report.json', 'utf8')); const differ = Object.keys(r.missing_per_theme).filter(k => k.startsWith('motion-differs'));
  return { pass: differ.length === 0, detail: differ.length ? `forma-motion-axis refuses a per-theme duration or easing: ${differ.map(k => k.split(':')[1]).join(', ')} stay at neutral's values` : 'all motion tokens vary' }; });
R.write(out); await b.close(); s.close();
