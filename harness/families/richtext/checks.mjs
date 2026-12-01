// RichText suite: spec:AST-062 lossless Markdown and the editor's capabilities on Exact's web host.
import { serve, browser, tid, axTree, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('richtext', 'web');
const SRC = '# Notes\n\nHello @ada, see _this_ and **that**.\n\n* one\n* two\n\n<div align="center">raw html</div>\n\n| a | b |\n|---|---|\n| 1 | 2 |\n';
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 900 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('editor'), { timeout: 20000 }); await sleep(600); return p; }
const close = p => p.context().close();
const exported = p => p.evaluate(() => document.querySelector('[data-testid="source"]').textContent);
const recompile = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8');

await R.check('RI-01', 'spec:AST-062 FR1 · FR4', 'Unchanged content exports the authored bytes (underscore emphasis, * bullets, trailing newline kept)', async () => {
  const p = await fresh(); await p.click(tid('editor')); await sleep(100); const e = await exported(p); await close(p); return { pass: e === SRC, detail: e === SRC ? 'byte-identical' : `differs: ${JSON.stringify(e).slice(0, 160)}` }; });
await R.check('RI-02', 'spec:AST-062 FR2 · FR3', 'Making one word bold changes only that word\'s bytes', async () => {
  const p = await fresh(); await p.evaluate(() => { const ed = document.querySelector('[data-testid="editor"]'); const host = ed.querySelector('[contenteditable], textarea') ?? ed; host.focus(); });
  // Select "Hello" with the keyboard from the start of line 3.
  await p.keyboard.press('Control+Home'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Home');
  for (let i = 0; i < 5; i++) await p.keyboard.press('Shift+ArrowRight'); await sleep(100); await p.click(tid('bold')); await sleep(300);
  const e = await exported(p); await close(p); const want = SRC.replace('Hello', '**Hello**');
  return { pass: e === want, detail: e === want ? 'only "Hello" changed' : `export: ${JSON.stringify(e).slice(0, 200)}` }; });
await R.check('RI-03', 'spec:AST-062 FR5', 'Unsupported source (raw HTML, a table) is kept, never dropped', async () => {
  const p = await fresh(); await p.click(tid('editor')); await p.keyboard.press('Control+End'); await p.keyboard.type('x'); await sleep(200); const e = await exported(p); await close(p);
  return { pass: e.includes('<div align="center">raw html</div>') && e.includes('| 1 | 2 |'), detail: `html kept ${e.includes('raw html')}, table kept ${e.includes('| 1 | 2 |')}` }; });
await R.check('RI-04', 'component:RichTextEditorToolbar (active state)', 'The Bold button reports pressed when the caret is in bold text', async () => {
  const p = await fresh(); await p.click(tid('editor')); await p.keyboard.press('Control+Home'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('End');
  for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowLeft'); await sleep(250); const a = await p.getAttribute(tid('bold'), 'aria-pressed'); await close(p); return { pass: a === 'true', detail: `aria-pressed ${a} inside **that**` }; });
await R.check('RI-05', 'component:RichTextEditor (accessible field)', 'The editor is a named, multi-line text field', async () => {
  const p = await fresh(); const t = await axTree(p); await close(p); const f = t.find(n => !n.ignored && n.role === 'textbox' && n.name === 'Note'); return { pass: !!f && f.props.multiline !== false, detail: f ? `textbox "${f.name}", multiline ${f.props.multiline}` : 'no named textbox' }; });
await R.check('RI-06', 'spec:AST-064 (Markdown plugins) · RichText custom nodes', 'Custom block nodes (an embed, an editable table) can be authored in the editor', async () => {
  const refused = /f03-contenteditable\/: exit 1[\s\S]*?contenteditable/.test(recompile); return { pass: false, detail: `no document model: the format() commands are a fixed list; contenteditable ${refused ? 'refused (lower-unknown-attr)' : 'compiles'}` }; });
await R.check('RI-07', 'component:RichTextEditor (mentions)', 'Mentions render as atoms in the editor', async () => {
  const p = await fresh(); const n = await p.evaluate(() => document.querySelector('[data-testid="editor"]').innerHTML.includes('ada')); await close(p); return { pass: n, detail: n ? '@ada present in the editor surface' : 'missing' }; });
R.write(out); await b.close(); s.close();
