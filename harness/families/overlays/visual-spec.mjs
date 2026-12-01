import { tid } from '../../lib.mjs';
const firstButton = p => p.locator('#storybook-root button').first();
export default {
  parts: [
    { name: 'dialog', story: 'core-dialog--default',
      exact: async p => { await p.click(tid('open-dialog')); return p.locator(tid('main-dialog')); },
      astryx: async p => { await firstButton(p).click(); return p.locator('dialog[open]').first(); } },
    { name: 'menu', story: 'core-dropdownmenu--default',
      exact: async p => { await p.click(tid('menu-trigger')); return p.locator(tid('actions-menu')); },
      astryx: async p => { await firstButton(p).click(); return p.locator('[popover]:popover-open').first(); } },
    { name: 'popover', story: 'core-popover--default',
      exact: async p => { await p.click(tid('popover-trigger')); return p.locator(tid('info-popover')); },
      astryx: async p => { await firstButton(p).click(); return p.locator('[popover]:popover-open').first(); } },
    { name: 'tooltip', story: 'core-tooltip--default',
      exact: async p => { await p.focus(tid('tip-trigger')); return p.locator(tid('tip')); },
      astryx: async p => { await p.keyboard.press('Tab'); return p.locator('[role=tooltip]').first(); } },
    { name: 'toast', story: 'core-toast--default',
      exact: async p => { await p.click(tid('toast-trigger')); return p.locator(tid('toast')); },
      astryx: async p => { await firstButton(p).click(); await p.waitForTimeout(400);
        await p.evaluate(() => { const r = document.querySelector('[role=region]'); const all = [...r.querySelectorAll('*')].filter(e => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' && e.getBoundingClientRect().width > 50; }); all[0]?.setAttribute('data-x-part', 'toast'); });
        return p.locator('[data-x-part=toast]'); } },
  ],
};
