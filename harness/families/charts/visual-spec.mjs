import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'bar-chart', story: 'charts-marks-bar--default',
    exact: async p => p.locator(tid('chart')),
    astryx: async p => p.locator('#storybook-root svg[role=img], #storybook-root svg').first() },
] };
