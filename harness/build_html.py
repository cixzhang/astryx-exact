#!/usr/bin/env python3
"""Render the Pages site from data.json (score.py) and the result images.

Usage: build_html.py <results dir> <site dir>   (data.json must already be in <site dir>)
"""
import html, json, os, shutil, sys

R, OUT = sys.argv[1:3]
D = json.load(open(f"{OUT}/data.json"))
F = D["families"]; SURF = D.get("surfaces", {})
THEMES = ["neutral", "stone", "matcha", "y2k", "gothic", "chocolate", "butter"]
EXACT_SHA = "a1dd8ef562d4733accd522a4c43d5990093620a7"; NOV9_SHA = "94b8671f70fe2e25b307a40e7fce66dc27c9f802"
ASTRYX_SHA = "d40cac5fb527469bb048a7a8092a0e7d36df7ac4"
REPO = "https://github.com/cixzhang/astryx-exact"
e = html.escape

CSS = """
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#141414);--card:light-dark(#f5f5f5,#1f1f1f);--muted:light-dark(#ececec,#2a2a2a);
--fg:light-dark(#111111,#ededed);--fg2:light-dark(#474747,#b5b5b5);--line:light-dark(#dcdcdc,#333333);--accent:light-dark(#1b1b1b,#f1f1f1);
--link:light-dark(#0b57d0,#8ab4f8);--ok:light-dark(#1d7a32,#5fd38a);--warn:light-dark(#8a5a00,#f0b45a);--bad:light-dark(#b3261e,#ff8a80);--na:light-dark(#5f6368,#9aa0a6)}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
a{color:var(--link)}main{max-width:1080px;margin:0 auto;padding:24px 16px 64px}
nav.top{display:flex;gap:14px;flex-wrap:wrap;padding:10px 16px;border-bottom:1px solid var(--line);font-size:14px;max-width:1080px;margin:0 auto}
nav.top strong{margin-right:auto}h1{font-size:26px;line-height:1.25;margin:8px 0 6px}h2{font-size:19px;margin:32px 0 10px}h3{font-size:16px;margin:20px 0 8px}
.lead{font-size:17px;color:var(--fg2);margin:0 0 16px}.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:12px 0}
.muted{color:var(--fg2);font-size:13px}code{font:13px ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{text-align:left;vertical-align:top;padding:7px 8px;border-bottom:1px solid var(--line)}
th{color:var(--fg2);font-weight:600}.pill{display:inline-block;border:1px solid currentColor;border-radius:999px;padding:0 8px;font-size:12px;font-weight:600;white-space:nowrap}
.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}.na{color:var(--na)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:12px}
figure{margin:0}figure img{max-width:100%;border:1px solid var(--line);border-radius:6px;background:repeating-conic-gradient(var(--muted) 0 25%,transparent 0 50%) 0 0/12px 12px}
figcaption{font-size:12px;color:var(--fg2)}.trio{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-items:start}
.cell{font-variant-numeric:tabular-nums}details{margin:8px 0}summary{cursor:pointer}
@media (max-width:640px){.trio{grid-template-columns:1fr}}
"""


def page(title, body, depth=0):
    up = "../" * depth
    return f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)} · Astryx × Exact</title><style>{CSS}</style></head><body>
<nav class="top" aria-label="Site"><strong>Astryx × Exact</strong><a href="{up}index.html">Report</a><a href="{up}coverage.html">Coverage</a>
<a href="{up}audit.html">Audit scores</a><a href="{up}method.html">Method</a><a href="{REPO}">Repository</a></nav>
<main>{body}</main></body></html>"""


def pill(label):
    cls = {"supported": "ok", "workaround": "warn", "blocked": "bad"}.get(label, "na")
    return f'<span class="pill {cls}">{e(label)}</span>'


def pct(x):
    return "—" if x is None else f"{100 * x:.0f}%"


def count(label, key):
    return sum(1 for f in F if f[key] == label)


def astryx_scores(f):
    out = []
    for a in f["astryx"]:
        out.append(f'{e(a["component"])} {a["score"]} ({a["grade"]})' if a.get("score") is not None else f'{e(a["component"])}: not yet audited')
    return "; ".join(out) or "no single component (system-level family)"


def status_cell(r):
    m = {"pass": ("ok", "pass"), "pass-workaround": ("warn", "pass, with a workaround"), "fail": ("bad", "fail"),
         "unconfirmed": ("na", "unconfirmed (not counted)"), "info": ("na", "informational (not counted)")}[r["status"]]
    return f'<span class="pill {m[0]}">{m[1]}</span>'


# ---------------------------------------------------------------- images
for f in F:
    src = f"{R}/{f['id']}/visual"; dst = f"{OUT}/img/{f['id']}"
    if os.path.isdir(src):
        os.makedirs(dst, exist_ok=True)
        for n in os.listdir(src):
            if n.endswith(".png"): shutil.copy(f"{src}/{n}", f"{dst}/{n}")
CLIPS = {"motion": [("motion-open.apng", "Panel entrance, 450 ms"), ("motion-close.apng", "Panel exit, 450 ms")],
         "overlays": [("dialog-open.apng", "Dialog entrance, 400 ms")], "bottomsheet": [("sheet-open.apng", "Sheet presentation at phone width, 600 ms")]}
if os.path.isdir(f"{R}/clips"):
    os.makedirs(f"{OUT}/img/clips", exist_ok=True)
    for n in os.listdir(f"{R}/clips"):
        if n.endswith(".apng"): shutil.copy(f"{R}/clips/{n}", f"{OUT}/img/clips/{n}")
for host in ("linux", "android", "macos", "ios"):
    src = f"{R}/surfaces/{host}"
    if os.path.isdir(src):
        os.makedirs(f"{OUT}/img/surfaces/{host}", exist_ok=True)
        for n in os.listdir(src):
            if n.endswith(".png"): shutil.copy(f"{src}/{n}", f"{OUT}/img/surfaces/{host}/{n}")

# ---------------------------------------------------------------- report
total_checks = sum(f["counted"] for f in F); total_pass = sum(f["passed"] for f in F); total_work = sum(f["workarounds"] for f in F)
rows = "".join(f"""<tr><td><a href="families/{f['id']}.html">{e(f['title'])}</a></td><td>{pill(f['nov9'])}</td><td>{pill(f['nov9_bar'])}</td><td>{pill(f['label'])}</td>
<td class="cell">{f['passed']}/{f['counted']}{f' <span class="muted">({f["workarounds"]} by workaround)</span>' if f['workarounds'] else ''}</td>
<td class="cell">{pct(f['median'])}</td><td class="cell">{f['audit']['score']} ({f['audit']['grade']})</td></tr>""" for f in F)
body = f"""
<h1>Can Exact express Astryx? A coverage report</h1>
<p class="lead">We rebuilt 13 families of <a href="https://github.com/meta/astryx">Astryx</a> components in <a href="https://github.com/expo/exact">Exact</a>'s Contract language and tested each one against Astryx's current specs, its seven published themes, and its own Storybook pixels. This is feedback for the Exact team: what works, what needs a workaround, and what is blocked.</p>
<div class="card"><strong>In short</strong><ul>
<li><strong>Behavior mostly holds.</strong> {total_pass} of {total_checks} spec-rule checks pass on Exact's web host ({total_work} of those only with an author-written workaround). Layers, sheets, tables, the combobox and Markdown round-tripping are strong.</li>
<li><strong>Counts vs the first run (Nov 2026):</strong> by the first run's bar, {count('supported','nov9_bar')} supported · {count('workaround','nov9_bar')} workaround · {count('blocked','nov9_bar')} blocked (Nov 9: 4 · 8 · 1). By today's stricter bar, where "supported" also needs Astryx's visuals and themes to match, {count('supported','label')} · {count('workaround','label')} · {count('blocked','label')}.</li>
<li><strong>Still weak:</strong> component APIs (no prop defaults, one slot, no context through slots), theme parts beyond tokens (component styles, icons, per-theme motion), logical CSS properties, and a few ARIA attributes. Rich text with custom nodes stays blocked.</li></ul></div>
<h2>Results by family</h2>
<div class="tw"><table><tr><th>Family</th><th>Nov 9</th><th>Today, Nov 9 bar</th><th>Today, strict bar</th><th>Spec checks passed</th><th>Pixels differing vs Astryx (median)</th><th>Audit score (Exact version)</th></tr>{rows}</table></div>
<p class="muted">"Nov 9 bar": the family's core behavior runs (at least 85% of spec checks pass, nothing blocking). "Strict bar": every counted check passes without a workaround and the median pixel difference against Astryx's Storybook render is at most 10%. Pixel differences are high everywhere partly for one shared reason, fonts (see <a href="method.html#fonts">Method</a>). Audit scores use Astryx's own rubric, adapted: see <a href="audit.html">Audit scores</a>.</p>
<h2 id="changed">What changed since the first run (Nov 2026)</h2>
<p>The first run used Exact at <a href="https://github.com/expo/exact/tree/{NOV9_SHA}"><code>94b8671</code></a>; this one uses <a href="https://github.com/expo/exact/tree/{EXACT_SHA}"><code>a1dd8ef</code></a> (Dec 1, 2026). Its results and method are in <a href="{REPO}/issues/1">issue #1</a>.</p>
<ul>
<li><strong>Better:</strong> <code>aria-activedescendant</code> is now carried, so the single-select combobox (Typeahead) works to Astryx's spec. <code>formatNumber</code> and <code>formatDate</code> now follow the shown language (they were en-US only). Themes moved from Tamber to <strong>Forma</strong>, and Exact now ships its <strong>own Astryx theme importer</strong>: all seven published Astryx themes import, and their token values reach components exactly. A Contract test language (<code>*.test.contract</code>) and helpful diagnostics (for example, "give the dragged node touch-action=none") made the port faster.</li>
<li><strong>Unchanged:</strong> no prop defaults, one unnamed slot, no context through slots; <code>aria-rowcount</code>, <code>aria-autocomplete</code>, <code>aria-multiselectable</code> refused; logical CSS properties refused; SVG marks take press only; horizontal reorder refused; no general rich-text editor.</li>
<li><strong>New findings</strong> (from the stricter, spec-based checks): a backdrop press closes a menu and its dialog together; focus falls to the page body when a dialog's opener is gone; theme motion and platform roles cannot vary per theme; theme typography must be repeated on every text node; a theme's component styles and icons are not imported. Gestures (pinch, swipe) did not report through Exact's driver in our runs, where they did on Nov 9; we list them as unconfirmed rather than failed.</li>
<li><strong>Snippets:</strong> the first run's 31 Contract snippets were recompiled as they were. 17 of the 19 that compiled then still compile; the theme snippet fails because Tamber was replaced by Forma, and the RTL snippet now needs its strings files, which were not kept with it. The 12 that were refused are still refused, for the same reasons (<a href="{REPO}/blob/main/results/nov9-recompile.txt">log</a>).</li>
</ul>
<h2>What is still weak, as feedback for Exact</h2>
<ol>
<li><strong>Component APIs for a design system.</strong> Prop defaults, more than one named slot, and a way for a group to pass size or variant to its slotted children would let Astryx's API be expressed directly. Today every caller passes every prop, and ButtonGroup-style cascades are impossible.</li>
<li><strong>Theme parts beyond tokens.</strong> The importer maps 279–280 tokens per theme exactly, but not component style maps, icon sets, per-theme motion, or per-theme role colours; and a theme's type must be written on each text node.</li>
<li><strong>Layer details.</strong> One outside press should close only the topmost layer; focus should not fall to the page body; a hover tooltip should take Escape; anchored layers should keep a viewport gutter.</li>
<li><strong>A few ARIA attributes and logical properties</strong> (<code>aria-rowcount/rowindex</code>, <code>aria-autocomplete</code>, <code>aria-multiselectable</code>, mixed checkboxes, <code>padding-inline-start</code> and kin) would close several Table, combobox and RTL gaps at once.</li>
<li><strong>Rich text.</strong> Markdown editing round-trips byte for byte (a real strength), but custom nodes, embeds and editable tables have no route.</li>
</ol>
<h2>Surfaces</h2>
<p>All counted results are from Exact's web host in Chromium. Linux (headless) and Android (emulator) are built and driven by this repository's GitHub Actions workflow. <strong>macOS and iOS did not run:</strong> Exact needs Swift 6.4 and the iOS 27.1 SDK, newer than any hosted Mac offers today (Xcode 26.6). See <a href="coverage.html#surfaces">Coverage → surfaces</a>.</p>
<p class="muted">Sources: <a href="https://github.com/expo/exact/tree/{EXACT_SHA}">expo/exact a1dd8ef</a> (MIT), <a href="https://github.com/meta/astryx/tree/{ASTRYX_SHA}">meta/astryx d40cac5</a> (MIT), the Astryx <a href="https://github.com/meta/astryx/wiki/Component-Audit-Rubric">Component Audit Rubric</a>. Everything here is reproducible from those public sources; see <a href="method.html">Method</a>.</p>
"""
open(f"{OUT}/index.html", "w").write(page("Report", body))

# ---------------------------------------------------------------- coverage
def theme_cell(f, t):
    v = f["per_theme"].get(t)
    if v is None: return '<td class="na">—</td>'
    cls = "ok" if v <= .10 else "warn" if v <= .35 else "bad"
    return f'<td class="cell {cls}">{100 * v:.0f}%</td>'
trow = "".join(f"<tr><td><a href='families/{f['id']}.html'>{e(f['title'])}</a></td>" + "".join(theme_cell(f, t) for t in THEMES) + "</tr>" for f in F)
def surf_cell(f, host):
    s = SURF.get(f["id"], {}).get(host)
    if not s: return f'<td class="na"><a href="{REPO}/actions/runs/46721317293">running in Actions</a></td>'
    if s["build"] != 0: return '<td class="bad">build failed</td>'
    return f'<td class="{"ok" if s["drive"] == 0 and s["shot"] else "warn"}">{"built, driven" if s["drive"] == 0 else "built; drive failed"}{" · <a href=img/surfaces/" + host + "/" + f["id"] + ".png>shot</a>" if s["shot"] else ""}</td>'
APPLE = "<td class='na'>not run: toolchain</td>"
srow = "".join(f"<tr><td>{e(f['title'])}</td><td class='ok'>run</td>{surf_cell(f, 'linux')}{surf_cell(f, 'android')}{APPLE}{APPLE}<td class='na'>not run</td></tr>" for f in F)
body = f"""<h1>Coverage</h1><p class="lead">Each family's label, its theme matrix and the surfaces it ran on.</p>
<h2>Labels</h2><ul><li>{pill('supported')} every counted spec check passes without a workaround, and the median pixel difference against Astryx's own Storybook render is at most 10%.</li>
<li>{pill('workaround')} a Contract route exists, but at least one rule fails or needs author-written code that Astryx gives for free, or the visuals differ.</li>
<li>{pill('blocked')} a core capability of the family has no route in Contract itself.</li></ul>
<h2 id="themes">Family × theme</h2><p>Median share of pixels that differ from Astryx's render of the same story and state (light and dark, same size, scale 1), per published theme, <code>@astryxdesign/theme-*</code> 0.7.17 on the Exact side. Theme token values themselves match exactly in all 14 theme × scheme pairs (<a href="families/theming.html">Theming</a>, TH-02); the differences come from layout, fonts and parts a theme styles beyond tokens.</p>
<div class="tw"><table><tr><th>Family</th>{''.join(f'<th>{t}</th>' for t in THEMES)}</tr>{trow}</table></div>
<p class="muted">Green ≤ 10%, amber ≤ 35%, red above. A dash means the family has no single Storybook story to compare (motion, RTL, templates).</p>
<h2 id="surfaces">Family × surface</h2><p>The web host ran every counted check. Native hosts are built and driven by the <a href="{REPO}/actions">native surfaces workflow</a> (Exact pinned to <code>a1dd8ef</code>); it captures a screenshot and the accessibility tree per family after one interaction. Windows was not run.</p>
<div class="tw"><table><tr><th>Family</th><th>Web (Chromium)</th><th>Linux (headless)</th><th>Android (emulator)</th><th>macOS</th><th>iOS Simulator</th><th>Windows</th></tr>{srow}</table></div>
<p class="muted"><strong>Why macOS and iOS did not run:</strong> Exact's Apple hosts need Swift 6.4 and the iOS 27.1 / macOS 26 SDKs. The newest Xcode on GitHub's hosted Macs is 26.6 (Swift 6.3.3, iOS 26.5 SDK), and Exact's own <code>setup --check</code> refuses it (the workflow's <code>apple-toolchain</code> job records this). They will run once a hosted Mac image ships the needed Xcode; the workflow already builds and drives them when the toolchain is present.</p>
"""
open(f"{OUT}/coverage.html", "w").write(page("Coverage", body))

# ---------------------------------------------------------------- family pages
def clips_html(fid):
    cs = [c for c in CLIPS.get(fid, []) if os.path.exists(f"{OUT}/img/clips/{c[0]}")]
    if not cs: return ""
    figs = "".join(f"<figure><img loading='lazy' src='../img/clips/{n}' alt='{e(cap)}, recorded by Exact\'s driver' style='max-width:320px'><figcaption>{e(cap)} (animated PNG, Exact's own driver on its virtual clock)</figcaption></figure>" for n, cap in cs)
    return f"<h2>Clips</h2><div class='grid'>{figs}</div>"

os.makedirs(f"{OUT}/families", exist_ok=True)
for f in F:
    meta = json.load(open(f"{R}/../harness/families/{f['id']}/meta.json")) if os.path.exists(f"{R}/../harness/families/{f['id']}/meta.json") else {}
    crow = "".join(f"<tr><td style='white-space:nowrap'><code>{e(r['id'])}</code></td><td>{e(r['rule'])}</td><td>{e(r['title'])}</td><td>{status_cell(r)}</td><td class='muted'>{e(r['detail'])}{('<br><strong>Note:</strong> ' + e(r['note'])) if r.get('note') else ''}</td></tr>" for r in f["rows"])
    parts = sorted({v["part"] for v in f["visual"]})
    gal = ""
    for part in parts:
        story = next((v["story"] for v in f["visual"] if v["part"] == part), "")
        gal += f"<h3>{e(part)} <span class='muted'>vs Storybook <code>{e(story)}</code></span></h3>"
        for t in THEMES:
            for sch in ("light", "dark"):
                v = next((x for x in f["visual"] if x["part"] == part and x["theme"] == t and x["scheme"] == sch), None)
                if not v: continue
                k = f"{part}__{t}__{sch}"
                imgs = "".join(f"<figure><img loading='lazy' src='../img/{f['id']}/{k}__{w}.png' alt='{e(w)} render of {e(part)}, {t} {sch}'><figcaption>{lab}</figcaption></figure>" for w, lab in (("exact", "Exact"), ("astryx", "Astryx"), ("diff", "difference (red)")))
                body_ = f"<div class='trio'>{imgs}</div>"
                summ = f"{t} · {sch}: {pct(v.get('share'))} of pixels differ (Exact {v.get('aw')}×{v.get('ah')}, Astryx {v.get('bw')}×{v.get('bh')})"
                gal += f"<details{' open' if t == 'neutral' else ''}><summary>{e(summ)}</summary>{body_}</details>"
    secs = "".join(f"<tr><td>{e(k)}</td><td class='cell'>{'—' if s['score'] is None else s['score']}</td><td class='cell'>{s['blocks']}</td><td class='cell'>{s['fixes']}</td></tr>" for k, s in f["audit"]["sections"].items())
    ref = ", ".join(meta.get("compile_refusals", []))
    body = f"""<p class="muted"><a href="../coverage.html">Coverage</a> › {e(f['title'])}</p><h1>{e(f['title'])}</h1>
<p class="lead">{e(meta.get('title', ''))}</p>
<div class="card"><strong>Result:</strong> {pill(f['label'])} today (Nov 9: {pill(f['nov9'])}). {f['passed']} of {f['counted']} counted spec checks pass{f', {f["workarounds"]} of them only with a workaround' if f['workarounds'] else ''}{f'; {f["excluded"]} not counted (unconfirmed or informational)' if f['excluded'] else ''}. Median pixel difference vs Astryx: {pct(f['median'])}. Audit score of the Exact version: <strong>{f['audit']['score']} ({f['audit']['grade']})</strong>{f', {f["audit"]["blocks"]} blocking' if f['audit']['blocks'] else ''}; Astryx today: {astryx_scores(f)}.
{('<br><strong>Refused at compile time:</strong> ' + e(ref)) if ref else ''}</div>
{('<p><strong>From the clips:</strong> ' + e(meta.get('notes', {}).get('clip', '')) + '</p>') if meta.get('notes', {}).get('clip') else ''}
<h2>Spec checks (web host, Chromium)</h2><p class="muted">Each row is one rule from Astryx's current (<code>authority: current</code>) records under <code>docs/</code>, run as a test. Source: <a href="{REPO}/tree/main/harness/families/{f['id']}">harness/families/{f['id']}</a>.</p>
<div class="tw"><table><tr><th>ID</th><th>Astryx rule</th><th>Check</th><th>Result</th><th>Evidence</th></tr>{crow}</table></div>
<h2>Visuals: Exact beside Astryx, per theme</h2>{gal or '<p class="muted">No single Storybook story to compare for this family.</p>'}
{clips_html(f['id'])}
<h2>Audit sections</h2><div class="tw"><table><tr><th>Section</th><th>Score (0–5)</th><th>Blocking</th><th>Should-fix</th></tr>{secs}</table></div>
<p class="muted">How sections are scored: <a href="../audit.html">Audit scores</a>.</p>"""
    open(f"{OUT}/families/{f['id']}.html", "w").write(page(f["title"], body, 1))

# ---------------------------------------------------------------- audit
arow = "".join(f"<tr><td><a href='families/{f['id']}.html'>{e(f['title'])}</a></td><td class='cell'><strong>{f['audit']['score']} ({f['audit']['grade']})</strong></td><td class='cell'>{f['audit']['blocks']}</td><td class='cell'>{'—' if f['audit']['projected'] is None else f['audit']['projected']}</td><td>{astryx_scores(f)}</td></tr>" for f in F)
body = f"""<h1>Audit scores</h1><p class="lead">The Exact version of each family, graded with Astryx's own <a href="https://github.com/meta/astryx/wiki/Component-Audit-Rubric">Component Audit Rubric</a> (version 1.16.6) on the same 0–100 scale, next to the component's current score in Astryx's public ledger (<a href="https://github.com/meta/astryx/wiki">wiki</a> <code>component-scores.json</code>, updated Nov 30, 2026).</p>
<div class="tw"><table><tr><th>Family</th><th>Exact version</th><th>Blocking</th><th>If the blocking findings were fixed</th><th>Astryx today (ledger score, grade)</th></tr>{arow}</table></div>
<h2>How the rubric was applied</h2><ul>
<li><strong>Sections and weights are the rubric's</strong>: accessibility 16, theming 14, API 14, behavior 12, design objective 6, design rendered 4, testing 8, code health 8, docs 8, i18n/RTL 5, responsive/touch 5.</li>
<li><strong>Section score</strong> = 5 × the share of that section's spec checks that pass, rounded to a half point, then capped by the rubric's ceilings (1 blocking finding → 3, 2 → 2.5, 3 → 2, 4+ → 1; 3–5 should-fix → 4, 6+ → 3). A failed accessibility check is blocking; a failed behavior check that loses the person's path (a dismissal, lost focus) is blocking; other failures are should-fix.</li>
<li><strong>Theming</strong>: token values are exact in all 14 theme × scheme pairs, but four theme parts do not reach components (component style maps, icon sets, per-theme roles, inherited theme type), so every family carries four should-fix findings: 4 of 5.</li>
<li><strong>API</strong>: families without their own API checks inherit the composition checks (prop defaults, slots, context through slots, attribute forwarding), because every Astryx component API depends on them. <strong>i18n/RTL</strong> likewise inherits the RTL family's checks.</li>
<li><strong>Design</strong>: §5a (objective) is the share of theme × scheme renders whose box matches Astryx's within 2 px; §5b (rendered) maps the median pixel difference to 5 (≤5%), 4 (≤10%), 3 (≤20%), 2 (≤35%), 1 (≤50%), 0.5 (more).</li>
<li><strong>Not applicable</strong>, weight redistributed as the rubric directs: §6 testing, §7 code health (React and DOM) and §8 docs/Storybook grade a shipped component's source, tests and documentation; the Exact versions are probes, not packages.</li>
<li>Any open blocking finding caps the grade at C. The Astryx scores are the ledger's own, from audits run at the rubric versions shown in the ledger.</li></ul>
<p class="muted">These grades measure distance from Astryx's bar for an Exact port written by one careful author in a day; they are not a grade of Exact as a framework.</p>"""
open(f"{OUT}/audit.html", "w").write(page("Audit scores", body))

# ---------------------------------------------------------------- method
body = f"""<h1>Method</h1>
<h2>Sources and versions</h2><ul>
<li>Exact: <a href="https://github.com/expo/exact/tree/{EXACT_SHA}">expo/exact <code>a1dd8ef</code></a> (Dec 1, 2026), MIT. Rust 1.99.1, the pinned web nightly, Bun 1.4.2. Feedback reporting was off (<code>EXACT_FEEDBACK=0</code>): nothing was sent to Expo.</li>
<li>Astryx: <a href="https://github.com/meta/astryx/tree/{ASTRYX_SHA}">meta/astryx <code>d40cac5</code></a>, MIT. Storybook built from that commit (core 0.7.18 source) is the visual reference. Specs are the records marked <code>authority: current</code> under <code>docs/specs</code>, <code>docs/families</code>, <code>docs/architecture</code> and <code>docs/design</code>; draft records are shown for information only.</li>
<li>Themes: the seven published themes, <code>@astryxdesign/theme-neutral, -stone, -matcha, -y2k, -gothic, -chocolate, -butter</code> at 0.7.17, resolved by Exact's own <code>scripts/astryx-tokens.mjs</code> and mapped by its <code>contract forma import astryx</code>, then folded onto one app axis so every family can switch between them.</li></ul>
<h2>Per family</h2><ol>
<li><strong>Build</strong> the family's Astryx components in Contract, mirroring the Storybook story's content and Astryx's computed styles, with the theme's tokens.</li>
<li><strong>Behavior</strong>: one Playwright check per spec rule against Exact's web build in Chromium (headless, 1024×768 or 390×844). Gestures that a real-time browser drag did not trigger were also run through Exact's own driver (<code>bun exact.mjs agent web</code>) and are marked as such; results that may be harness gaps are listed as unconfirmed and not counted.</li>
<li><strong>Visuals</strong>: the same part, state and story rendered by Exact and by Astryx's Storybook at the same size and scale, in all 7 themes × light/dark, cropped to the part, with a pixel-difference overlay (a pixel differs when a channel moves by more than 24 of 255).</li>
<li><strong>Theming</strong>: token values compared exactly; theme parts beyond tokens checked by inspection.</li>
<li><strong>Audit</strong>: Astryx's rubric, adapted as described in <a href="audit.html">Audit scores</a>.</li></ol>
<h2 id="fonts">Why pixel differences are high everywhere</h2><p>Astryx's font stack starts <code>Figtree, -apple-system, …, Arial, sans-serif</code>. Exact rewrites <code>-apple-system</code> to <code>system-ui</code>, which on the Linux test machine resolves to a different typeface than the <code>Arial</code> fallback Astryx's page reaches. Every text run is therefore wider in the Exact render, and boxes that hug text shift. On macOS and iOS both stacks resolve to the system font. Apart from fonts, Exact draws some platform defaults Astryx overrides (for example a menu's minimum width), which shows in the overlays.</p>
<h2>Limits</h2><ul><li>One author, one day, one browser engine for the counted checks; native hosts through CI.</li>
<li>Gestures through Exact's driver did not report pinch or swipe in our runs; listed as unconfirmed.</li>
<li>Screen-reader behavior was checked through Chromium's accessibility tree, not with VoiceOver or TalkBack.</li></ul>
<h2>Reproduce</h2><p>Clone this repository beside <code>expo/exact</code> and <code>meta/astryx</code>, then follow <a href="{REPO}/blob/main/harness/README.md">harness/README.md</a>.</p>"""
open(f"{OUT}/method.html", "w").write(page("Method", body))
open(f"{OUT}/.nojekyll", "w").write("")
print("site written")
