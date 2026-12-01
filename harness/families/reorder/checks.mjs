// Reorder suite: design:ordered-collection-reordering rules on Exact's web host.
import { serve, browser, tid, focusedTestId, rect, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
// Exact's own driver: its drags are what Exact's tests use.
const agent = (...ops) => execFileSync('bun', ['exact.mjs', 'agent', 'web', ...ops], { cwd: (process.env.HARNESS ?? 'harness') + '/families/reorder', encoding: 'utf8', timeout: 240000 });
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('reorder', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('grip-Trash'), { timeout: 20000 }); return p; }
const close = p => p.context().close();
const order = async p => (await p.textContent(tid('order'))).trim();
const START = 'Inbox,Sent,Drafts,Archive,Spam,Trash';

async function dragGrip(p, from, toRow, { hold = false, steps = 12 } = {}) {
  const g = await rect(p, `grip-${from}`), t = await rect(p, `row-${toRow}`);
  await p.mouse.move(g.x + g.w / 2, g.y + g.h / 2); await p.mouse.down(); await sleep(50);
  const y0 = g.y + g.h / 2, y1 = t.y + t.h * 0.8;
  for (let i = 1; i <= steps; i++) { await p.mouse.move(g.x + g.w / 2, y0 + (y1 - y0) * i / steps); await sleep(20); } await sleep(150);
  if (!hold) { await p.mouse.up(); await sleep(400); }
}
await R.check('RO-01', 'design:ordered-collection-reordering DR1 · DR4', 'Dragging a row by its handle moves it, and the drop commits once', async () => {
  const p = await fresh(); await dragGrip(p, 'Inbox', 'Drafts'); const o = await order(p); const d = (await p.textContent(tid('drops'))).trim(); await close(p);
  return { pass: o !== START && o.indexOf('Inbox') > o.indexOf('Sent') && d === '1', detail: `order "${o}", drops ${d}` }; });
await R.check('RO-02', 'design:ordered-collection-reordering DR1', 'Dragging the row body (not the handle) does not reorder', async () => {
  const p = await fresh(); const r = await rect(p, 'row-Inbox'), t = await rect(p, 'row-Drafts');
  await p.mouse.move(r.x + 200, r.y + r.h / 2); await p.mouse.down(); await p.mouse.move(r.x + 200, t.y + t.h * 0.8, { steps: 12 }); await p.mouse.up(); await sleep(300);
  const o = await order(p); await close(p); return { pass: o === START, detail: `order "${o}"` }; });
await R.check('RO-03', 'design:ordered-collection-reordering DR3', 'During the drag, placement is previewed before the collection changes', async () => {
  const p = await fresh(); const y0 = (await rect(p, 'row-Sent')).y; await dragGrip(p, 'Inbox', 'Drafts', { hold: true });
  const y1 = (await rect(p, 'row-Sent')).y; const mid = await order(p); await p.mouse.up(); await close(p);
  return { pass: mid === START && Math.abs(y1 - y0) > 4, detail: `order unchanged mid-drag ${mid === START}; neighbour moved ${(y1 - y0).toFixed(0)} px` }; });
await R.check('RO-04', 'design:ordered-collection-reordering DR7', 'Keyboard: with the handle focused, ArrowDown moves the row down', async () => {
  const p = await fresh(); await p.focus(tid('grip-Inbox')); await p.keyboard.press('ArrowDown'); await sleep(250); const o = await order(p); await close(p);
  return { pass: o.startsWith('Sent,Inbox'), detail: `order "${o}"` }; });
await R.check('RO-05', 'design:ordered-collection-reordering DR7 · spec:AST-086 FR6', 'A keyboard move is announced once', async () => {
  const p = await fresh(); await p.focus(tid('grip-Inbox')); await p.keyboard.press('ArrowDown'); await sleep(250); const a = (await p.textContent(tid('announce'))).trim(); await close(p);
  return { pass: a === 'Inbox moved down', detail: `live region: "${a}"` }; });
await R.check('RO-06', 'design:ordered-collection-reordering DR7', 'Focus stays on the moved row\'s handle after a keyboard move', async () => {
  const p = await fresh(); await p.focus(tid('grip-Inbox')); await p.keyboard.press('ArrowDown'); await sleep(250); const f = await focusedTestId(p); await close(p);
  return { pass: f === 'grip-Inbox', detail: `focus ${f}` }; });
await R.check('RO-01d', 'design:ordered-collection-reordering DR1 · DR4', 'Through Exact\'s driver: a mouse drag on the handle moves the row (commit once)', async () => {
  const o = agent('tap "grip-Inbox" drag 0 100 mouse', 'clock settle', 'state items', 'state drops'); const items = o.match(/\[".*"\]/)?.[0] ?? ''; const drops = o.trim().split('\n').pop();
  return { pass: items.startsWith('["Sent"') && drops.trim() === '1', detail: `items ${items}, drops ${drops.trim()}` }; });
await R.check('RO-07d', 'design:ordered-collection-reordering DR1 (touch)', 'Through Exact\'s driver: a finger drag on the handle moves the row', async () => {
  const o = agent('tap "grip-Inbox" drag 0 100', 'clock settle', 'state items'); const items = o.match(/\[".*"\]/)?.[0] ?? '';
  return { pass: items.startsWith('["Sent"'), detail: `items ${items}` }; });
await R.check('RO-07', 'design:ordered-collection-reordering DR1 (touch)', 'A touch drag on the handle reorders', async () => {
  const p = await fresh({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } }); const cdp = await p.context().newCDPSession(p);
  const g = await rect(p, 'grip-Inbox'), t = await rect(p, 'row-Drafts'); const x = g.x + g.w / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: g.y + g.h / 2 }] }); await sleep(600);
  for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: g.y + g.h / 2 + (t.y + t.h * 0.8 - g.y - g.h / 2) * i / 12 }] }); await sleep(30); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400); const o = await order(p); await close(p);
  return { pass: o !== START, detail: `order "${o}"` }; });
await R.check('RO-08', 'design:ordered-collection-reordering DR6', 'A horizontal list can be reordered along its own axis', async () => {
  const j = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8'); const refused = /f05-reorder-horizontal\/: exit 1[\s\S]*?lower-collection-reorder/.test(j);
  return { pass: !refused, detail: refused ? 'compile refusal lower-collection-reorder: "reordering is vertical"' : 'compiles' }; });
await R.check('RO-09', 'design:ordered-collection-reordering DR8 · design:reduced-motion DR1', 'Under reduced motion the final order appears directly, with no travel', async () => {
  const p = await fresh({ reducedMotion: 'reduce' }); await p.focus(tid('grip-Inbox')); await p.keyboard.press('ArrowDown');
  const n = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length); await close(p); return { pass: n === 0, detail: `running animations right after the move: ${n}` }; });
R.write(out); await b.close(); s.close();
