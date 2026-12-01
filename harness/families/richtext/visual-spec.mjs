import { tid } from '../../lib.mjs';
export default { parts: [
  { name: 'editor', story: 'richtext-richtexteditor--default',
    exact: async p => p.locator(tid('editor')),
    astryx: async p => p.locator('#storybook-root [contenteditable]').first() },
] };
