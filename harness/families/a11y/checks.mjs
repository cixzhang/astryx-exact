// Accessibility suite: spec:AST-075 owned-field combobox (Typeahead) on Exact's web host.
import { serve, browser, tid, axTree, focusedTestId, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('a11y', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('field'), { timeout: 20000 }); await sleep(400); return p; }
const close = p => p.context().close();
const attr = (p, n) => p.evaluate(n => document.querySelector('[data-testid="field"]').getAttribute(n), n);
const recompile = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8');

await R.check('AX-01', 'spec:AST-075 FR1', 'ArrowDown moves the active option while focus stays in the field (aria-activedescendant names it); none while no option is active', async () => {
  const p = await fresh(); await p.focus(tid('field')); await p.keyboard.type('ap'); await sleep(150); const none = await attr(p, 'aria-activedescendant');
  await p.keyboard.press('ArrowDown'); await sleep(100); await p.keyboard.press('ArrowDown'); await sleep(100);
  const ad = await attr(p, 'aria-activedescendant'); const f = await focusedTestId(p); const ok = await p.evaluate(id => !!document.getElementById(id), ad); await close(p);
  return { pass: (none === null || none === '') && ad === 'opt-1' && ok && f === 'field', detail: `before: ${JSON.stringify(none)}; after 2× ArrowDown: ${ad} (rendered ${ok}); focus ${f}` }; });
await R.check('AX-02', 'spec:AST-075 FR2', 'aria-expanded follows the list, and aria-controls names the listbox only while it is shown', async () => {
  const p = await fresh(); const e0 = await attr(p, 'aria-expanded'), c0 = await attr(p, 'aria-controls'); await p.focus(tid('field')); await p.keyboard.type('b'); await sleep(150);
  const e1 = await attr(p, 'aria-expanded'), c1 = await attr(p, 'aria-controls'); await close(p);
  return { pass: e0 === 'false' && (c0 === null || c0 === '') && e1 === 'true' && c1 === 'fruit-list', detail: `closed expanded=${e0} controls=${JSON.stringify(c0)}; open expanded=${e1} controls=${c1}` }; });
await R.check('AX-03', 'spec:AST-075 FR3', 'Roles: a named combobox, a named listbox of options, aria-selected on the active option', async () => {
  const p = await fresh(); await p.focus(tid('field')); await p.keyboard.type('b'); await p.keyboard.press('ArrowDown'); await sleep(150); const t = await axTree(p); await close(p);
  const cb = t.find(n => !n.ignored && n.role === 'combobox'), lb = t.find(n => !n.ignored && n.role === 'listbox'), sel = t.filter(n => !n.ignored && n.role === 'option' && n.props.selected === true);
  return { pass: cb?.name === 'Fruit' && lb?.name === 'Fruit' && sel.length === 1, detail: `combobox "${cb?.name}", listbox "${lb?.name}", selected options ${sel.length}` }; });
await R.check('AX-04', 'spec:AST-075 FR3 (aria-autocomplete)', 'A textarea field (a chat composer with mentions) can declare aria-autocomplete="list", as FR3 requires for textareas', async () => {
  const refused = /f12-activedescendant\/: exit 1[\s\S]*?aria-autocomplete/.test(recompile); return { pass: !refused, detail: refused ? 'refused: "aria-autocomplete is ARIA\'s, and Contract does not carry it yet"' : 'compiles' }; });
await R.check('AX-05', 'spec:AST-075 FR4', 'Enter picks the active option; Escape hides the list', async () => {
  const p = await fresh(); await p.focus(tid('field')); await p.keyboard.type('bl'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await sleep(150);
  const picked = (await p.textContent(tid('picked'))).trim(); await p.keyboard.type('x'); await p.fill(tid('field'), 'c'); await sleep(100); await p.keyboard.press('Escape'); await sleep(100);
  const shown = await p.isVisible(tid('listbox')).catch(() => false); await close(p); return { pass: picked === 'Blueberry' && !shown, detail: `picked ${picked}; list after Escape ${shown}` }; });
await R.check('AX-06', 'spec:AST-075 FR6', 'Pointer: hovering an option makes it active without moving focus; pressing picks it and the field keeps focus', async () => {
  const p = await fresh(); await p.focus(tid('field')); await p.keyboard.type('a'); await sleep(150); await p.hover(tid('opt-1')); await sleep(100);
  const ad = await attr(p, 'aria-activedescendant'); await p.click(tid('opt-1')); await sleep(150); const f = await focusedTestId(p); const picked = (await p.textContent(tid('picked'))).trim(); await close(p);
  return { pass: ad === 'opt-1' && f === 'field' && picked !== '', detail: `active after hover ${ad}; picked ${picked}; focus ${f}` }; });
await R.check('AX-07', 'spec:AST-075 FR7 · spec:AST-086 FR9', 'A new query\'s result count is announced politely', async () => {
  const p = await fresh(); await p.focus(tid('field')); await p.keyboard.type('b'); await sleep(150); const c = (await p.textContent(tid('count'))).trim(); const live = await p.getAttribute(tid('count'), 'aria-live'); await close(p);
  return { pass: c === '2 results' && live === 'polite', detail: `"${c}" in a ${live} region (authored: one region per field, where the spec asks for the shared announcer)` }; });
await R.check('AX-08', 'component:MultiSelector (aria-multiselectable)', 'A multi-select listbox can declare aria-multiselectable', async () => {
  const refused = /f12-activedescendant\/: exit 1[\s\S]*?aria-multiselectable/.test(recompile); return { pass: !refused, detail: refused ? 'refused: "aria-multiselectable is ARIA\'s, and Contract does not carry it yet"' : 'compiles' }; });
R.write(out); await b.close(); s.close();
