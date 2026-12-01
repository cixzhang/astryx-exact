import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'list', story: 'core-list--reorderable',
    exact: async p => p.locator(tid('list')),
    astryx: async p => p.locator('#storybook-root ul, #storybook-root [role=list], #storybook-root [role=listbox]').first() },
] };
