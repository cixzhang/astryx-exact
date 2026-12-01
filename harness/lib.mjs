// Shared Playwright harness: a static server, a Chromium, and a result recorder.
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require((process.env.EXACT ?? '../exact') + '/node_modules/playwright-core');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.plan': 'application/octet-stream' };

export function serve(dir, fallback = 'index.html') {
  return new Promise(res => {
    const srv = createServer((req, rsp) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      let f = join(dir, p);
      if (!existsSync(f) || statSync(f).isDirectory()) { if (process.env.LOG404 && extname(p)) console.log('MISS', p); } if (!existsSync(f) || statSync(f).isDirectory()) f = existsSync(join(f, 'index.html')) ? join(f, 'index.html') : join(dir, fallback);
      rsp.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream' });
      rsp.end(readFileSync(f));
    });
    srv.listen(0, '127.0.0.1', () => res({ url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() }));
  });
}

export async function browser() {
  return chromium.launch({ executablePath: process.env.CHROME, args: ['--no-sandbox', '--font-render-hinting=none', '--disable-lcd-text'] });
}

export const tid = id => `[data-testid="${id}"]`;

export class Results {
  constructor(family, surface) { this.family = family; this.surface = surface; this.rows = []; }
  async check(id, rule, title, fn) {
    let pass = false, detail = '';
    try { const r = await fn(); pass = r === true || (r && r.pass === true); detail = typeof r === 'object' && r ? (r.detail ?? '') : (r === true ? '' : String(r)); }
    catch (e) { detail = 'error: ' + String(e.message ?? e).split('\n')[0].slice(0, 300); }
    this.rows.push({ id, rule, title, pass, detail });
    console.log(`${pass ? 'PASS' : 'FAIL'} ${id} [${rule}] ${title}${detail ? ' — ' + detail : ''}`);
  }
  write(dir) { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, `checks-${this.surface}.json`), JSON.stringify({ family: this.family, surface: this.surface, rows: this.rows }, null, 1)); }
}

// The accessibility tree as Chrome exposes it: [{role, name, ignored, props}].
export async function axTree(page) {
  const cdp = await page.context().newCDPSession(page);
  const { nodes } = await cdp.send('Accessibility.getFullAXTree');
  await cdp.detach();
  return nodes.map(n => ({ role: n.role?.value, name: n.name?.value, ignored: n.ignored,
    props: Object.fromEntries((n.properties ?? []).map(p => [p.name, p.value?.value])) }));
}

export const focusedTestId = page => page.evaluate(() => {
  let a = document.activeElement;
  while (a && a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement;
  if (!a || a === document.body) return 'BODY';
  return a.closest('[data-testid]')?.getAttribute('data-testid') ?? a.tagName;
});

export const isOpen = (page, id) => page.evaluate(id => {
  const el = document.querySelector(`[data-testid="${id}"]`);
  if (!el) return false;
  if (el.tagName === 'DIALOG') return el.open;
  try { return el.matches(':popover-open'); } catch { return el.checkVisibility(); }
}, id);

export const rect = (page, id) => page.evaluate(id => {
  const r = document.querySelector(`[data-testid="${id}"]`)?.getBoundingClientRect();
  return r ? { x: r.x, y: r.y, w: r.width, h: r.height, r: r.right, b: r.bottom } : null;
}, id);

export const sleep = ms => new Promise(r => setTimeout(r, ms));
