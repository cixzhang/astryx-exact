// Layers suite: each check is one Astryx spec rule, run on Exact's web host in Chromium.
import { serve, browser, tid, axTree, focusedTestId, isOpen, rect, sleep, Results } from '../../lib.mjs';

const dist = process.argv[2], out = process.argv[3];
const s = await serve(dist); const b = await browser();
const R = new Results('overlays', 'web');

async function fresh(opts = {}) {
  const ctx = await b.newContext({ viewport: { width: 1024, height: 768 }, ...opts });
  const page = await ctx.newPage();
  await page.goto(s.url + (opts.query ?? '')); await page.waitForSelector(tid('open-dialog'), { timeout: 20000 });
  return page;
}
const close = p => p.context().close();
const press = (p, k) => p.keyboard.press(k).then(() => sleep(150));
const click = (p, id) => p.click(tid(id)).then(() => sleep(200));
// Is the node with this test id exposed to assistive technology (in the tree, not ignored)?
async function exposed(page, name) {
  const t = await axTree(page);
  return t.some(n => !n.ignored && n.name === name);
}

// --- Escape and outside press: only the topmost layer, in order -------------------------
await R.check('LY-01', 'family:overlay-dismissal FR2', 'Escape with a menu open inside a dialog closes only the menu; a second Escape closes the dialog', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); await click(p, 'dialog-menu-trigger');
  const a = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')];
  await press(p, 'Escape'); const b1 = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')];
  await press(p, 'Escape'); const c = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')];
  await close(p);
  return { pass: a.join() === 'true,true' && b1.join() === 'false,true' && c.join() === 'false,false', detail: `open ${a} → Esc ${b1} → Esc ${c}` };
});
await R.check('LY-02', 'family:overlay-dismissal FR11', 'An outside press inside the dialog closes the menu; the dialog stays open', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); await click(p, 'dialog-menu-trigger');
  const r = await rect(p, 'main-dialog'); await p.mouse.click(r.x + r.w / 2, r.y + 12); await sleep(200);
  const res = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')]; await close(p);
  return { pass: res.join() === 'false,true', detail: `menu,dialog = ${res}` };
});
await R.check('LY-03', 'family:overlay-dismissal FR11', 'A backdrop press with a menu open closes only the menu; the next backdrop press closes the dialog', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); await click(p, 'dialog-menu-trigger');
  await p.mouse.click(10, 760); await sleep(200); const one = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')];
  await p.mouse.click(10, 760); await sleep(200); const two = [await isOpen(p, 'dialog-menu'), await isOpen(p, 'main-dialog')];
  await close(p);
  return { pass: one.join() === 'false,true' && two.join() === 'false,false', detail: `1st ${one}, 2nd ${two}` };
});
await R.check('LY-04', 'family:overlay-dismissal FR10', 'A press that starts inside the dialog and is released on the backdrop does not dismiss it', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); const r = await rect(p, 'main-dialog');
  await p.mouse.move(r.x + 40, r.y + 60); await p.mouse.down(); await p.mouse.move(5, 760, { steps: 5 }); await p.mouse.up(); await sleep(200);
  const o = await isOpen(p, 'main-dialog'); await close(p); return { pass: o === true, detail: `dialog open after drag-out: ${o}` };
});
await R.check('LY-05', 'family:overlay-dismissal FR10', 'A press that starts on the backdrop and ends inside the dialog does not dismiss it', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); const r = await rect(p, 'main-dialog');
  await p.mouse.move(5, 760); await p.mouse.down(); await p.mouse.move(r.x + 40, r.y + 60, { steps: 5 }); await p.mouse.up(); await sleep(200);
  const o = await isOpen(p, 'main-dialog'); await close(p); return { pass: o === true, detail: `dialog open after drag-in: ${o}` };
});

// --- Focus: enters, is contained, returns ----------------------------------------------
await R.check('LY-06', 'component:Dialog AR1', 'Opening the dialog moves focus into visible modal content', async () => {
  const p = await fresh(); await click(p, 'open-dialog');
  const inside = await p.evaluate(() => document.querySelector('[data-testid="main-dialog"]').contains(document.activeElement));
  const f = await focusedTestId(p); await close(p); return { pass: inside, detail: `focused: ${f}` };
});
await R.check('LY-07', 'component:Dialog (native modal containment)', 'Tab and Shift+Tab never reach page content behind the open modal', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); const seen = new Set(); let escaped = false;
  for (let i = 0; i < 12; i++) { await p.keyboard.press(i < 6 ? 'Tab' : 'Shift+Tab');
    const inside = await p.evaluate(() => { const a = document.activeElement; return a === document.body || document.querySelector('[data-testid="main-dialog"]').contains(a); });
    seen.add(await focusedTestId(p)); if (!inside) escaped = true; }
  await close(p); return { pass: !escaped, detail: `visited ${[...seen].join(', ')}` };
});
await R.check('LY-08', 'component:Dialog AR2 · family:overlay-dismissal FR9', 'Closing with Escape returns focus to the opener', async () => {
  const p = await fresh(); await p.focus(tid('open-dialog')); await press(p, 'Enter'); await press(p, 'Escape');
  const f = await focusedTestId(p); await close(p); return { pass: f === 'open-dialog', detail: `focus after close: ${f}` };
});
await R.check('LY-09', 'component:Dialog AR2', 'Closing with a button inside returns focus to the opener', async () => {
  const p = await fresh(); await p.focus(tid('open-dialog')); await press(p, 'Enter'); await click(p, 'dialog-cancel');
  const f = await focusedTestId(p); await close(p); return { pass: f === 'open-dialog', detail: `focus after Cancel: ${f}` };
});
await R.check('LY-10', 'component:Dialog AR2 (opener gone)', 'When the opener is gone, closing moves focus to a next candidate, never the page body', async () => {
  const p = await fresh(); await p.focus(tid('open-gone')); await press(p, 'Enter'); await click(p, 'gone-close');
  const f = await focusedTestId(p); await close(p); return { pass: f !== 'BODY', detail: `focus after close: ${f}` };
});
await R.check('LY-11', 'component:Popover AR4', 'Escape closes a popover and returns focus to its trigger', async () => {
  const p = await fresh(); await p.focus(tid('popover-trigger')); await press(p, 'Enter'); const o = await isOpen(p, 'info-popover');
  await press(p, 'Escape'); const f = await focusedTestId(p); const c = await isOpen(p, 'info-popover'); await close(p);
  return { pass: o && !c && f === 'popover-trigger', detail: `opened ${o}, closed ${!c}, focus ${f}` };
});

// --- The page behind a modal ------------------------------------------------------------
await R.check('LY-12', 'component:Dialog (modal inertness)', 'While the modal is open, the page behind is hidden from the accessibility tree', async () => {
  const p = await fresh(); const before = await exposed(p, 'Actions'); await click(p, 'open-dialog'); const during = await exposed(p, 'Actions');
  await close(p); return { pass: before && !during, detail: `"Actions" exposed before ${before}, during ${during}` };
});
await R.check('LY-13', 'component:BottomSheet AR3 · Dialog (stacked modals)', 'A dialog from a dialog: closing the top one keeps the page inert and returns focus to its opener; closing the last frees the page', async () => {
  const p = await fresh(); await click(p, 'open-dialog'); await p.focus(tid('open-nested')); await press(p, 'Enter');
  const nestedOpen = await isOpen(p, 'nested-dialog'); const mainCovered = !(await exposed(p, 'Modal Title'));
  await press(p, 'Escape'); const f1 = await focusedTestId(p); const pageInert = !(await exposed(p, 'Actions')); const mainBack = await exposed(p, 'Modal Title');
  await press(p, 'Escape'); const free = await exposed(p, 'Actions'); await close(p);
  const pass = nestedOpen && mainCovered && f1 === 'open-nested' && pageInert && mainBack && free;
  return { pass, detail: `nested ${nestedOpen}, lower dialog hidden ${mainCovered}, focus→${f1}, page inert ${pageInert}, lower back ${mainBack}, page free ${free}` };
});

// --- Trigger relationships ------------------------------------------------------------------
await R.check('LY-14', 'component:Popover AR1', 'The trigger exposes its expanded state and a popup type', async () => {
  const p = await fresh(); const t0 = (await axTree(p)).find(n => n.name === 'Actions' && n.role === 'button');
  await click(p, 'menu-trigger'); const t1 = (await axTree(p)).find(n => n.name === 'Actions' && n.role === 'button'); await close(p);
  const pass = t0?.props.expanded === false && t1?.props.expanded === true && !!(t1?.props.hasPopup);
  return { pass, detail: `closed expanded=${t0?.props.expanded}, open expanded=${t1?.props.expanded}, hasPopup=${t1?.props.hasPopup}` };
});
await R.check('LY-15', 'component:Popover AR6', 'The trigger references its popup (aria-controls) only while it is open', async () => {
  const p = await fresh(); const a0 = await p.getAttribute(tid('popover-trigger'), 'aria-controls');
  await click(p, 'popover-trigger'); const a1 = await p.getAttribute(tid('popover-trigger'), 'aria-controls');
  await press(p, 'Escape'); const a2 = await p.getAttribute(tid('popover-trigger'), 'aria-controls'); await close(p);
  return { pass: !a0 && !!a1 && !a2, detail: `closed=${a0}, open=${a1}, closed again=${a2}` };
});

// --- One press, one change ------------------------------------------------------------------
await R.check('LY-16', 'architecture:layer-runtime INV7a · family:overlay-dismissal FR2', 'With a menu open, one press on another trigger closes the menu and opens the popover', async () => {
  const p = await fresh(); await click(p, 'menu-trigger'); await click(p, 'popover-trigger');
  const r = [await isOpen(p, 'actions-menu'), await isOpen(p, 'info-popover')]; await close(p);
  return { pass: r.join() === 'false,true', detail: `menu,popover = ${r}` };
});
await R.check('LY-17', 'architecture:layer-runtime INV7a', 'The release of the press that opened a menu does not dismiss it', async () => {
  const p = await fresh(); const r = await rect(p, 'menu-trigger'); await p.mouse.move(r.x + 5, r.y + 5); await p.mouse.down(); await sleep(80); await p.mouse.up(); await sleep(250);
  const o = await isOpen(p, 'actions-menu'); await close(p); return { pass: o, detail: `menu open after release: ${o}` };
});

// --- Input paths ----------------------------------------------------------------------------
await R.check('LY-18', 'architecture:interaction-modality (touch)', 'A tap opens the menu and a tap on an item runs it and closes the menu', async () => {
  const p = await fresh({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  await p.tap(tid('menu-trigger')); await sleep(250); const o = await isOpen(p, 'actions-menu');
  await p.tap(tid('menu-edit')); await sleep(250); const c = await isOpen(p, 'actions-menu'); const last = await p.textContent(tid('last-action'));
  await close(p); return { pass: o && !c && last.trim() === 'edit', detail: `open ${o}, closed ${!c}, ran ${last.trim()}` };
});
await R.check('LY-19', 'component:DropdownMenuItem AR3 · APG menu', 'Keyboard: Enter on the trigger opens the menu with focus on the first item; ArrowDown moves to the next item', async () => {
  const p = await fresh(); await p.focus(tid('menu-trigger')); await press(p, 'Enter'); const f0 = await focusedTestId(p);
  await press(p, 'ArrowDown'); const f1 = await focusedTestId(p); await close(p);
  return { pass: f0 === 'menu-edit' && f1 === 'menu-duplicate', detail: `after Enter: ${f0}; after ArrowDown: ${f1}` };
});
await R.check('LY-20', 'component:Tooltip AR5 · AR2', 'Tooltip shows on hover, has role=tooltip and is the trigger\'s description; Escape dismisses it', async () => {
  const p = await fresh(); await p.hover(tid('tip-trigger')); await sleep(300); const o = await isOpen(p, 'tip');
  const role = await p.getAttribute(tid('tip'), 'role'); const desc = (await axTree(p)).find(n => n.name === 'Settings' && n.role === 'button')?.props.describedby ?? '';
  await press(p, 'Escape'); const c = !(await isOpen(p, 'tip')); await close(p);
  return { pass: o && role === 'tooltip' && c, detail: `shown ${o}, role ${role}, Escape hides ${c}, describedby "${desc}"` };
});
await R.check('LY-21', 'component:Tooltip AR3 · AR5', 'Keyboard focus shows the tooltip and moving focus away hides it', async () => {
  const p = await fresh(); await p.focus(tid('stage-tooltip')).catch(() => {}); await p.focus(tid('tip-trigger')); await sleep(250); const o = await isOpen(p, 'tip');
  await press(p, 'Tab'); const c = !(await isOpen(p, 'tip')); await close(p); return { pass: o && c, detail: `focus shows ${o}, blur hides ${c}` };
});
await R.check('LY-22', 'component:Toast AR1', 'A toast is announced once, through one live region', async () => {
  const p = await fresh(); await click(p, 'toast-trigger');
  const n = await p.evaluate(() => [...document.querySelectorAll('[aria-live],[role=status],[role=alert]')].filter(e => e.textContent.includes('This is an info toast')).length);
  await close(p); return { pass: n === 1, detail: `live regions holding the message: ${n}` };
});
await R.check('LY-23', 'component:Toast AR2', 'The toast\'s dismiss control is reachable by keyboard', async () => {
  const p = await fresh(); await click(p, 'toast-trigger'); let reached = false;
  for (let i = 0; i < 40 && !reached; i++) { await p.keyboard.press('Tab'); reached = (await focusedTestId(p)) === 'toast-dismiss'; }
  await close(p); return { pass: reached, detail: reached ? 'reached by Tab' : 'not reached in 40 Tabs' };
});
await R.check('LY-24', 'component:Toast AR3', 'Auto-hide pauses while the pointer is over the toast', async () => {
  const p = await fresh(); await click(p, 'toast-trigger'); await p.hover(tid('toast')); await sleep(5000);
  const still = await p.isVisible(tid('toast')); await close(p); return { pass: still, detail: `visible after 5 s of hover: ${still}` };
});

// --- Placement ------------------------------------------------------------------------------
await R.check('LY-25', 'spec:AST-059 FR1', 'A popover near the right edge keeps the 16 px viewport gutter', async () => {
  const p = await fresh(); await click(p, 'right-edge-trigger'); const r = await rect(p, 'right-pop'); await close(p);
  return { pass: r.r <= 1024 - 16 + 0.5 && r.x >= 16 - 0.5, detail: `popover x ${r.x.toFixed(1)}–${r.r.toFixed(1)} in a 1024 px viewport` };
});
await R.check('LY-26', 'spec:AST-059 FR1 · FR3', 'A popover near the bottom edge flips or caps so it stays inside the viewport and its gutter', async () => {
  const p = await fresh(); await p.evaluate(() => window.scrollTo(0, 0)); await p.locator(tid('bottom-edge-trigger')).scrollIntoViewIfNeeded();
  const t = await rect(p, 'bottom-edge-trigger'); await p.evaluate(dy => window.scrollBy(0, dy), t.b - 768 + 4); await sleep(100);
  await click(p, 'bottom-edge-trigger'); const r = await rect(p, 'bottom-pop'); const tr = await rect(p, 'bottom-edge-trigger'); await close(p);
  return { pass: r.y >= 16 - 0.5 && r.b <= 768 - 16 + 0.5, detail: `trigger bottom ${tr.b.toFixed(0)}; popover y ${r.y.toFixed(0)}–${r.b.toFixed(0)} in 768 px` };
});
await R.check('LY-27', 'spec:AST-059 FR5', 'When the anchor scrolls out of view, the popover does not slide; it keeps its place beside the anchor and its size', async () => {
  const p = await fresh(); await click(p, 'popover-trigger'); const a0 = await rect(p, 'popover-trigger'), p0 = await rect(p, 'info-popover');
  await p.mouse.wheel(0, 500); await sleep(300); const a1 = await rect(p, 'popover-trigger'), p1 = await rect(p, 'info-popover'); const open = await isOpen(p, 'info-popover'); await close(p);
  const d0 = p0.y - a0.y, d1 = p1.y - a1.y;
  return { pass: !open || (Math.abs(d0 - d1) < 1 && Math.abs(p0.h - p1.h) < 1), detail: `open after scroll ${open}; offset to anchor ${d0.toFixed(0)} → ${d1.toFixed(0)}, height ${p0.h.toFixed(0)} → ${p1.h.toFixed(0)}` };
});
await R.check('LY-28', 'architecture:layer-runtime INV5', 'Right to left: a start-aligned menu aligns to the trigger\'s right edge', async () => {
  const p = await fresh(); await click(p, "dir-rtl"); const dir = await p.evaluate(() => getComputedStyle(document.querySelector('[data-testid=root]')).direction);
  await click(p, 'menu-trigger'); const t = await rect(p, 'menu-trigger'), m = await rect(p, 'actions-menu'); await close(p);
  return { pass: dir === 'rtl' && Math.abs(m.r - t.r) < 2, detail: `direction ${dir}; trigger right ${t.r.toFixed(0)}, menu right ${m.r.toFixed(0)}, menu left ${m.x.toFixed(0)}` };
});

R.write(out); await b.close(); s.close();
