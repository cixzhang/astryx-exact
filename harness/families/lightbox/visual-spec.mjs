import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'viewer-controls', story: 'core-lightbox--default',
    exact: async p => { await p.click(tid('thumb-0')); await p.waitForTimeout(400); return p.locator(tid('close')); },
    astryx: async p => { await p.locator('#storybook-root button').first().click(); await p.waitForTimeout(600); return p.locator('dialog[open] button[aria-label]').first(); } },
] };
