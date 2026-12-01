// Theming suite: architecture:theme-application rules and token fidelity for the seven published themes.
import { serve, browser, tid, sleep, Results } from '../../lib.mjs';
import { readFileSync } from 'node:fs';
const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser(); const R = new Results('theming', 'web');
const THEMES = ['neutral', 'stone', 'matcha', 'y2k', 'gothic', 'chocolate', 'butter'];
const tok = t => JSON.parse(readFileSync(`${process.env.RESULTS ?? 'results'}/tokens/${t}.json`, 'utf8'));
const report = JSON.parse(readFileSync(`${process.env.RESULTS ?? 'results'}/imports/report.json`, 'utf8'));
async function fresh(opts = {}) { const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts }); const p = await ctx.newPage(); await p.goto(s.url); await p.waitForSelector(tid('primary'), { timeout: 20000 }); await sleep(400); return p; }
const close = p => p.context().close();
// Chrome's computed colour for a token value, so the two compare exactly.
const norm = (p, v) => p.evaluate(v => { const e = document.createElement('div'); e.style.color = v; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; }, v);
const bg = (p, id) => p.evaluate(id => getComputedStyle(document.querySelector(`[data-testid="${id}"]`)).backgroundColor, id);

await R.check('TH-01', 'architecture:theme-tokens (import)', 'Every published theme imports through Exact\'s own Astryx importer', async () => {
  const c = report.counted; const ok = THEMES.every(t => c[t]?.mapped > 0);
  return { pass: ok, detail: THEMES.map(t => `${t} ${c[t].mapped}/${c[t].source}`).join(', ') + ' tokens mapped; the rest are motion tiers and a line style Forma has no kind for' }; });
await R.check('TH-02', 'architecture:theme-tokens (fidelity)', 'In each theme × scheme, the accent and surface tokens reach components with Astryx\'s exact values', async () => {
  const bad = [];
  for (const scheme of ['light', 'dark']) { const p = await fresh({ colorScheme: scheme });
    for (const t of THEMES) { await p.click(tid('theme-' + t)); await sleep(120);
      const want = await norm(p, tok(t)[scheme]['--color-accent']), got = await bg(p, 'primary');
      const wantCard = await norm(p, tok(t)[scheme]['--color-background-card']), gotCard = await bg(p, 'card');
      if (want !== got) bad.push(`${t}/${scheme} accent ${got} ≠ ${want}`); if (wantCard !== gotCard) bad.push(`${t}/${scheme} card ${gotCard} ≠ ${wantCard}`); }
    await close(p); }
  return { pass: bad.length === 0, detail: bad.length ? bad.slice(0, 4).join('; ') : '28 of 28 value checks match' }; });
await R.check('TH-03', 'architecture:theme-application INV1', 'The nearest theme wins: a region held in another theme takes that theme\'s values', async () => {
  const p = await fresh(); const want = await norm(p, tok('gothic').light['--color-accent']); const got = await bg(p, 'pinned-primary'); const page = await bg(p, 'primary'); await close(p);
  return { pass: got === want && page !== got, detail: `pinned ${got} (gothic ${want}); page ${page}` }; });
await R.check('TH-04', 'architecture:theme-application INV4 · runtime switch', 'Switching theme at runtime restyles without a reload', async () => {
  const p = await fresh(); const a = await bg(p, 'primary'); await p.evaluate(() => { window.__mark = 1; }); await p.click(tid('theme-butter')); await sleep(150);
  const c = await bg(p, 'primary'); const same = await p.evaluate(() => window.__mark === 1); await close(p); return { pass: a !== c && same, detail: `${a} → ${c}, same page ${same}` }; });
await R.check('TH-05', 'architecture:theme-application INV7', 'Light and dark follow the system scheme live', async () => {
  const p = await fresh({ colorScheme: 'light' }); const a = await bg(p, 'card'); await p.emulateMedia({ colorScheme: 'dark' }); await sleep(200); const c = await bg(p, 'card'); await close(p);
  return { pass: a !== c, detail: `card ${a} → ${c}` }; });
await R.check('TH-06', 'architecture:theme-tokens (role colours per theme)', 'A theme can set the platform roles (page background, accent colour) per theme', async () => {
  const d = report.missing_per_theme['role-overrides-dropped'] ?? []; return { pass: d.length === 0, detail: d.length ? `forma-role-axis: ${d.join(', ')} cannot vary by theme` : 'roles vary' }; });
await R.check('TH-07', 'architecture:component-theming-surface', 'A theme\'s component-level styles reach components', async () => {
  return { pass: false, detail: 'Exact\'s importer reads resolved tokens only; each published theme also ships component style maps (about 3–31 component entries per theme, e.g. y2k\'s secondary Button treatment) that it does not map: an author would have to translate each into Contract by hand' }; });
await R.check('TH-08', 'architecture:icon-resolution-and-component-slots', 'A theme\'s icon set reaches components', async () => {
  return { pass: false, detail: 'every published theme ships an icon registry; the importer maps none of it (Forma has icon tokens, so each icon would have to be declared by hand)' }; });
await R.check('TH-09', 'architecture:theme-tokens (typography)', 'Theme typography is inherited from the container', async () => {
  return { pass: false, detail: 'forma-inherited-axis: a type or family token that varies by theme must be written on every text node, not on its container' }; });
R.write(out); await b.close(); s.close();
