import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'table', story: 'core-table--default',
    exact: async p => p.locator(tid('table')),
    astryx: async p => p.locator('#storybook-root table').first() },
] };
