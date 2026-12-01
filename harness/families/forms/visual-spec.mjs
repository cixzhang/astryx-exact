import { tid } from '../../lib.mjs';
export default {
  parts: [
    { name: 'textinput', story: 'core-textinput--default',
      exact: async p => p.locator(tid('name-input')),
      astryx: async p => p.locator('#storybook-root input').locator('xpath=..') },
    { name: 'checkbox', story: 'core-checkboxinput--default',
      exact: async p => p.locator(tid('field-agree')),
      astryx: async p => p.locator('#storybook-root label').first().locator('xpath=ancestor::*[.//input[@type="checkbox"]][1]') },
  ],
};
