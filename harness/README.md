# Harness

Everything the report measured, runnable from public sources.

## Layout

- `families/<family>/` — one Exact app per Astryx family: `app.contract` (the components),
  `app.forma` (the seven Astryx themes), `checks.mjs` (one check per Astryx spec rule),
  `visual-spec.mjs` (which Storybook story and part to compare), `meta.json` (workarounds and notes).
- `lib.mjs`, `visual.mjs` — the Playwright harness and the side-by-side visual runner.
- `make_forma.py` — folds the seven themes, each mapped by Exact's own Astryx importer, onto one app axis.
- `score.py`, `build_html.py` — scoring with Astryx's audit rubric, and the site.
- `native.sh` — builds and drives each family on Exact's native hosts (used by `.github/workflows/native.yml`).
- `nov9-snippets/` — the first run's Contract snippets, recompiled as they were; `refusals/` — small compile probes.

## Run it

```sh
git clone https://github.com/expo/exact.git && git -C exact checkout a1dd8ef562d4733accd522a4c43d5990093620a7
git clone https://github.com/meta/astryx.git && git -C astryx checkout d40cac5fb527469bb048a7a8092a0e7d36df7ac4
git clone https://github.com/cixzhang/astryx-exact.git
export EXACT=$PWD/exact ASTRYX=$PWD/astryx EXACT_FEEDBACK=0
(cd exact && bun install --frozen-lockfile && bun scripts/exact.mjs setup --platform web)
(cd astryx && pnpm install && pnpm build && pnpm storybook:build)
cd astryx-exact
# One family: build the web app, run its spec checks, then the visual comparison.
(cd harness/families/overlays && bun "$EXACT/scripts/exact.mjs" new --help >/dev/null; bun exact.mjs web-build --out dist)
node harness/families/overlays/checks.mjs harness/families/overlays/dist results/overlays
node harness/visual.mjs harness/families/overlays harness/families/overlays/dist results/overlays/visual
```

Each family directory needs Exact's app scaffold (`exact.mjs`, made by `bun "$EXACT/scripts/exact.mjs" new`);
copy it in before building. `CHROME` may point at any recent Chromium.
