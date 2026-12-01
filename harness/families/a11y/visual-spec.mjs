import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'typeahead-field', story: 'core-typeahead--default',
    exact: async p => p.locator(tid('field')),
    astryx: async p => p.locator('#storybook-root input').first().locator('xpath=..') },
] };
