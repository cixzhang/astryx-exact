// Table suite on Exact's web host.
import { serve, browser, tid, axTree, focusedTestId, rect, sleep, Results } from '../../lib.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('table', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('table'), { timeout: 20000 }); await sleep(800); return p; }
const close = p => p.context().close();
const agent = (...ops) => execFileSync('bun', ['exact.mjs', 'agent', 'web', ...ops], { cwd: (process.env.HARNESS ?? 'harness') + '/families/table', encoding: 'utf8', timeout: 240000 });

await R.check('TA-01', 'component:Table · TableHeader/TableBody/TableRow/TableHeaderCell/TableCell AR1', 'Native table semantics: table, rows, column headers, row headers and cells', async () => {
  const p = await fresh(); const t = await axTree(p); await close(p);
  const c = r => t.filter(n => !n.ignored && n.role === r).length;
  const roles = { table: c('table'), row: c('row'), columnheader: c('columnheader'), rowheader: c('rowheader'), cell: c('cell') };
  return { pass: roles.table >= 1 && roles.columnheader === 4 && roles.rowheader === 5 && roles.cell >= 15, detail: JSON.stringify(roles) }; });
await R.check('TA-02', 'component:Table FR5', 'A sortable column has a sort control; activating it sorts and updates aria-sort', async () => {
  const p = await fresh(); const a0 = await p.getAttribute(tid('h-age'), 'aria-sort'); await p.click(tid('sort-age')); await sleep(200);
  const a1 = await p.getAttribute(tid('h-age'), 'aria-sort'); const first = await p.evaluate(() => document.querySelector('tbody tr')?.textContent);
  await p.click(tid('sort-age')); await sleep(200); const a2 = await p.getAttribute(tid('h-age'), 'aria-sort'); await close(p);
  return { pass: a1 === 'ascending' && a2 === 'descending' && first.includes('Bob'), detail: `aria-sort ${a0} → ${a1} → ${a2}; first row "${first}"` }; });
await R.check('TA-03', 'component:Table (sticky header)', 'The header row stays at the top while the table body scrolls', async () => {
  const p = await fresh(); const y0 = (await rect(p, 'h-name')).y; await p.evaluate(() => { document.querySelector('[data-testid="port"]').scrollTop = 120; }); await sleep(200);
  const y1 = (await rect(p, 'h-name')).y; await close(p); return { pass: Math.abs(y1 - y0) < 1, detail: `header y ${y0.toFixed(0)} → ${y1.toFixed(0)}` }; });
await R.check('TA-04', 'component:Table columnResize plugin', 'Through Exact\'s driver: dragging the column grip widens the column', async () => {
  const o = agent('tap grip drag 60 0 mouse', 'clock settle', 'state nameWidth'); const w = +o.trim().split('\n').pop();
  return { pass: w > 220, detail: `width 200 → ${w}` }; });
await R.check('TA-04b', 'component:Table columnResize plugin', 'A plain browser mouse drag on the grip widens the column', async () => {
  const p = await fresh(); const g = await rect(p, 'grip'); await p.mouse.move(g.x + 3, g.y + 10); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(g.x + 3 + 6 * i, g.y + 10); await sleep(20); } await p.mouse.up(); await sleep(200);
  const w = (await p.textContent(tid('w'))).trim(); await close(p); return { pass: +w > 220, detail: `width 200 → ${w}` }; });
await R.check('TA-05', 'component:Table columnResize plugin (keyboard)', 'The grip is a focusable separator with a value; ArrowRight widens the column', async () => {
  const p = await fresh(); await p.focus(tid('grip')); await p.keyboard.press('ArrowRight'); await sleep(150);
  const w = (await p.textContent(tid('w'))).trim(); const v = await p.getAttribute(tid('grip'), 'aria-valuenow'); await close(p);
  return { pass: w === '210' && v === '210', detail: `width ${w}, aria-valuenow ${v}` }; });
await R.check('TA-06', 'component:Table FR20 · virtualization FR5', 'A windowed table exposes its true row count and each row\'s index (aria-rowcount / aria-rowindex)', async () => {
  const j = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8'); const refused = /f02-table-virtual\/: exit 1[\s\S]*?aria-rowcount/.test(j);
  return { pass: !refused, detail: refused ? 'compile refusal: "aria-rowcount is ARIA\'s, and Contract does not carry it yet"' : 'compiles' }; });
await R.check('TA-07', 'architecture:list-windowing FR3 · FR4', 'The 10,000-row table mounts only a window of rows and can scroll to the last row', async () => {
  const p = await fresh(); const n0 = await p.evaluate(() => document.querySelectorAll('[data-testid^="r-"]').length);
  await p.evaluate(() => { const g = document.querySelector('[data-testid="grid"]'); (g.querySelector('[data-exact-scroll]') ?? g).scrollTop = 1e7; g.scrollTop = 1e7; }); await sleep(600);
  const last = await p.isVisible(tid('r-9999')); await close(p); return { pass: n0 < 200 && last, detail: `rows mounted ${n0}; last row visible after scroll ${last}` }; });
await R.check('TA-08', 'design:bidirectionality DR3 · DR5', 'Right to left: the sticky row-header column sits at the inline start (the right edge)', async () => {
  const p = await fresh(); await p.click(tid('dir-rtl')); await sleep(200); const t = await rect(p, 'table'); const h = await rect(p, 'h-name'); await close(p);
  return { pass: Math.abs(h.r - t.r) < 2, detail: `table ${t.x.toFixed(0)}–${t.r.toFixed(0)}, Name header ${h.x.toFixed(0)}–${h.r.toFixed(0)}` }; });
R.write(out); await b.close(); s.close();
