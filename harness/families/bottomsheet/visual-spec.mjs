import { tid } from '../../lib.mjs';
export default { viewport: { width: 390, height: 844 }, parts: [
  { name: 'sheet', story: 'core-bottomsheet--text-only',
    exact: async p => { await p.click(tid('open-sheet')); await p.waitForTimeout(700); return p.locator(tid('sheet')); },
    astryx: async p => { await p.waitForTimeout(700); await p.evaluate(() => { const d = document.querySelector('dialog[open]'); const e = [...d.querySelectorAll('*')].find(x => getComputedStyle(x).backgroundColor !== 'rgba(0, 0, 0, 0)' && x.getBoundingClientRect().width > 300); e?.setAttribute('data-x-part', 'sheet'); }); return p.locator('[data-x-part=sheet]'); } },
] };
