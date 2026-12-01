// Forms suite: Field, TextInput, CheckboxInput and FieldStatus rules on Exact's web host.
import { serve, browser, tid, axTree, focusedTestId, rect, sleep, Results } from '../../lib.mjs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('forms', 'web');
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('name-input'), { timeout: 20000 }); return p; }
const close = p => p.context().close();
const node = async (p, role, name) => (await axTree(p)).find(n => !n.ignored && n.role === role && (name == null || n.name === name));
const descOf = (p, id) => p.evaluate(id => { const e = document.querySelector(`[data-testid="${id}"]`); return (e.getAttribute('aria-describedby') || '').split(/\s+/).map(i => document.getElementById(i)?.textContent?.trim() ?? '').join(' | '); }, id);

await R.check('FO-01', 'component:Field AR1', 'The text input is named by its visible label', async () => {
  const p = await fresh(); const n = await node(p, 'textbox', 'Name *') ?? await node(p, 'textbox', 'Name'); await close(p); return { pass: !!n, detail: `textbox name: ${n?.name ?? 'not found'}` }; });
await R.check('FO-02', 'component:Field AR1 (native association)', 'Pressing the label focuses its field (a native label association)', async () => {
  const p = await fresh(); await p.click(tid('name-label')); const f = await focusedTestId(p); await close(p); return { pass: f === 'name-input', detail: `focus after label press: ${f}` }; });
await R.check('FO-03', 'component:Field AR2', 'The description stays out of the name and is referenced as a description', async () => {
  const p = await fresh(); const n = await node(p, 'textbox'); const d = await descOf(p, 'name-input'); await close(p);
  return { pass: !String(n?.name).includes('Your full name') && d.includes('Your full name'), detail: `name "${n?.name}", described by "${d}"` }; });
await R.check('FO-04', 'component:TextInput AR2', 'aria-required is set when required; aria-invalid is set after a failed submit', async () => {
  const p = await fresh(); const req = await p.getAttribute(tid('name-input'), 'aria-required'); const inv0 = await p.getAttribute(tid('name-input'), 'aria-invalid');
  await p.click(tid('submit')); await sleep(200); const inv1 = await p.getAttribute(tid('name-input'), 'aria-invalid'); await close(p);
  return { pass: req === 'true' && inv0 !== 'true' && inv1 === 'true', detail: `required ${req}; invalid before ${inv0}, after ${inv1}` }; });
await R.check('FO-05', 'component:Field AR3 · FieldStatus AR1', 'Status text is announced through a live region that exists before the error appears', async () => {
  const p = await fresh(); const before = await p.evaluate(() => !!document.querySelector('[data-testid="name-status"][aria-live]'));
  await p.click(tid('submit')); await sleep(200); const after = await p.evaluate(() => { const e = document.querySelector('[data-testid="name-status"]'); return e?.getAttribute('aria-live') && e.textContent.includes('Name is required'); });
  await close(p); return { pass: before && !!after, detail: `region before error ${before}; holds message after ${!!after}` }; });
await R.check('FO-06', 'component:TextInput AR4 · FieldStatus AR3 · AR4', 'An error shows a glyph as well as colour, and the glyph is hidden from assistive technology', async () => {
  const p = await fresh(); await p.click(tid('submit')); await sleep(200);
  const g = await p.evaluate(() => { const e = document.querySelector('[data-testid="name-status-glyph"]'); return e ? { vis: e.getBoundingClientRect().width > 0, hidden: e.getAttribute('aria-hidden') === 'true' || e.getAttribute('alt') === '' } : null; });
  await close(p); return { pass: !!g && g.vis && g.hidden, detail: JSON.stringify(g) }; });
await R.check('FO-07', 'component:Field (status in description)', 'After a failed submit the error is part of the field\'s description', async () => {
  const p = await fresh(); await p.click(tid('submit')); await sleep(200); const d = await descOf(p, 'name-input'); await close(p); return { pass: d.includes('Name is required'), detail: `described by "${d}"` }; });
await R.check('FO-08', 'component:FieldStatus AR6 · Field', 'A submit with an empty required field moves focus to that field', async () => {
  const p = await fresh(); await p.click(tid('submit')); await sleep(200); const f = await focusedTestId(p); await close(p); return { pass: f === 'name-input', detail: `focus: ${f}` }; });
await R.check('FO-09', 'component:CheckboxInput AR1', 'The checkbox is a native checkbox with its name and checked state', async () => {
  const p = await fresh(); const n0 = await node(p, 'checkbox', 'Accept terms and conditions'); await p.click(tid('agree')); await sleep(150); const n1 = await node(p, 'checkbox', 'Accept terms and conditions'); await close(p);
  return { pass: n0?.props.checked === 'false' && n1?.props.checked === 'true', detail: `checked ${n0?.props.checked} → ${n1?.props.checked}` }; });
await R.check('FO-10', 'component:CheckboxInput AR1 (mixed)', 'A "select all" checkbox can expose the mixed state', async () => {
  const p = await fresh(); const n = await node(p, 'checkbox', 'Select all'); await close(p); return { pass: n?.props.checked === 'mixed', detail: `checked = ${n?.props.checked}` }; });
await R.check('FO-11', 'component:CheckboxInput AR2', 'Space toggles the checkbox and focus stays on it', async () => {
  const p = await fresh(); await p.focus(tid('agree')); await p.keyboard.press('Space'); await sleep(150);
  const c = await p.isChecked(tid('agree')); const f = await focusedTestId(p); await close(p); return { pass: c && f === 'agree', detail: `checked ${c}, focus ${f}` }; });
await R.check('FO-12', 'component:CheckboxInput (label press)', 'Pressing the checkbox\'s label toggles it', async () => {
  const p = await fresh(); await p.click(tid('agree-label')); await sleep(150); const c = await p.isChecked(tid('agree')); await close(p); return { pass: c, detail: `checked after label press: ${c}` }; });
await R.check('FO-13', 'component:CheckboxInput AR3', 'Keyboard focus on the checkbox is visibly marked', async () => {
  const p = await fresh(); await p.focus(tid('name-input')); await p.keyboard.press('Shift+Tab'); await p.focus(tid('agree')); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab'); await sleep(100);
  const st = await p.evaluate(() => { const e = document.querySelector('[data-testid="agree"]'); const c = getComputedStyle(e); return { fv: e.matches(':focus-visible'), outline: c.outlineStyle + ' ' + c.outlineWidth, shadow: c.boxShadow }; });
  await close(p); return { pass: st.fv && (st.outline.split(' ')[0] !== 'none' || st.shadow !== 'none'), detail: JSON.stringify(st) }; });
await R.check('FO-14', 'spec:AST-085 FR1 · TextInput AR3 · family:input-fields FR4', 'A disabled field with a reason stays reachable by keyboard so the reason can be read', async () => {
  const p = await fresh(); await p.focus(tid('name-input')); let reached = false; for (let i = 0; i < 4 && !reached; i++) { await p.keyboard.press('Tab'); reached = (await focusedTestId(p)) === 'email-input'; }
  await close(p); return { pass: reached, detail: reached ? 'reachable' : 'skipped by Tab (native disabled)' }; });
await R.check('FO-15', 'family:input-fields FR12 · TextInput AR6', 'The search field asks for a Search key and turns autocorrection off', async () => {
  const p = await fresh(); const a = await p.evaluate(() => { const e = document.querySelector('[data-testid="search-input"]'); return { type: e.type, hint: e.getAttribute('enterkeyhint'), autocorrect: e.getAttribute('autocorrect'), spellcheck: e.getAttribute('spellcheck') }; });
  await close(p); return { pass: a.type === 'search' && a.hint === 'search' && a.autocorrect === 'off' && a.spellcheck === 'false', detail: JSON.stringify(a) }; });
await R.check('FO-16', 'family:input-fields FR1', 'The field keeps its inline size between the default and error states', async () => {
  const p = await fresh(); const w0 = (await rect(p, 'name-input')).w; await p.click(tid('submit')); await sleep(200); const w1 = (await rect(p, 'name-input')).w; await close(p); return { pass: Math.abs(w0 - w1) < 0.5, detail: `${w0} → ${w1}` }; });
await R.check('FO-17', 'family:input-fields (Enter submits)', 'Enter in the field submits', async () => {
  const p = await fresh(); await p.focus(tid('name-input')); await p.keyboard.press('Enter'); await sleep(200); const t = await p.textContent(tid('name-status')); await close(p); return { pass: t.includes('Name is required'), detail: `status "${t.trim()}"` }; });
R.write(out); await b.close(); s.close();
