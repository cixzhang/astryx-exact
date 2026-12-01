import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'button-primary', story: 'core-button--primary',
    exact: async p => p.locator(tid('primary')),
    astryx: async p => p.locator('#storybook-root button').first() },
] };
