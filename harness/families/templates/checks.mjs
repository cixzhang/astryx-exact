// Templates / composition suite: component APIs and composition rules, by compiling and running probes.
import { Results } from '../../lib.mjs';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const out = process.argv[3]; const R = new Results('templates', 'web');
const H = (process.env.HARNESS ?? 'harness');
const cb = dir => execFileSync('python3', [`${H}/cb.py`, dir], { encoding: 'utf8' });
const test = dir => { try { return execFileSync('bun', ['exact.mjs', 'test', 'web'], { cwd: dir, encoding: 'utf8', timeout: 300000 }); } catch (e) { return String(e.stdout ?? '') + String(e.stderr ?? ''); } };
const recompile = readFileSync((process.env.RESULTS ?? 'results') + '/nov9-recompile.txt', 'utf8');

await R.check('TE-01', 'architecture:component-size-cascade INV4 · INV7', 'A group provides its size to the buttons placed in its slot (ButtonGroup → Button)', async () => {
  const o = test(`${H}/refusals/context-through-slot`); return { pass: /1 passed/.test(o), detail: (o.match(/text of "sz" is "[^"]+", expected "[^"]+"/) ?? ['slotted item reads the group\'s size'])[0] + ' — slot content keeps its caller\'s providers' }; });
await R.check('TE-02', 'architecture:component-size-cascade INV3 · INV4', 'An explicit size prop wins over the provider; without it the provider applies', async () => {
  const o = test(`${H}/families/templates/probes/explicit-wins`); return { pass: /1 passed/.test(o), detail: 'with the prop declared option<string> and resolved by match (props have no defaults)' }; });
await R.check('TE-03', 'architecture:component-size-cascade INV5 · architecture:public-component-api INV4', 'A component declares a local default for an optional prop', async () => {
  const refused = /f13-prop-default\/: exit 1[\s\S]*?a prop has no default/.test(recompile); return { pass: !refused, detail: refused ? 'refused: "a prop has no default: pass it at every use, or declare option<…> and match"' : 'compiles' }; });
await R.check('TE-04', 'architecture:icon-resolution-and-component-slots INV2', 'A component declares more than one named slot (start content, end content)', async () => {
  const o = cb(`${H}/families/templates/probes/named-slots`); return { pass: /OK/.test(o), detail: /syntax-duplicate-declaration/.test(o) ? 'refused: one unnamed slot per component (syntax-duplicate-declaration)' : o.trim().split('\n')[1] ?? '' }; });
await R.check('TE-05', 'architecture:public-component-api INV5', 'A component accepts the caller\'s DOM props (test id, aria-describedby) and forwards them', async () => {
  const o = cb(`${H}/families/templates/probes/passthrough`); return { pass: /OK/.test(o), detail: /type-unknown-prop/.test(o) ? 'refused: type-unknown-prop — every forwarded attribute must be declared as a prop' : 'compiles' }; });
await R.check('TE-06', 'family:layout-primitives FR2', 'Layout spacing follows writing direction (logical inline start/end)', async () => {
  const refused = /f11-logical\/: exit 1/.test(recompile); return { pass: !refused, detail: refused ? 'refused: logical properties are not admitted' : 'compiles' }; });
await R.check('TE-07', 'architecture:template-authoring (draft) · composition', 'A page composes header, sections and rows from components with an action prop and a slot', async () => {
  const o = cb(`${H}/families/templates/probes/compose`); return { pass: /OK/.test(o), detail: 'compiles: props, an action prop and one slot' }; });
R.write(out);
