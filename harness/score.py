#!/usr/bin/env python3
"""Score each family and build the GitHub Pages site from the harness results.

Inputs: results/<family>/checks-web.json, results/<family>/visual/visual.json,
harness/families/<family>/meta.json, the Astryx ledger (component-scores.json),
results/surfaces/<host>/summary.tsv when present, results/nov9-recompile.txt.
Output: a static site in <out>.
"""
import html, json, os, shutil, statistics, sys

R, H, LEDGER, OUT = sys.argv[1:5]
FAMILIES = [
    ("overlays", "Overlays and layers", "supported"),
    ("forms", "Forms and validation", "supported"),
    ("lightbox", "Lightbox and gestures", "supported"),
    ("motion", "Motion", "supported"),
    ("table", "Table", "workaround"),
    ("reorder", "List reorder / drag and drop", "workaround"),
    ("bottomsheet", "BottomSheet", "workaround"),
    ("charts", "Charts and data viz", "workaround"),
    ("theming", "Theming and tokens", "workaround"),
    ("rtl", "RTL and i18n", "workaround"),
    ("a11y", "Accessibility semantics", "workaround"),
    ("templates", "Templates and composition", "workaround"),
    ("richtext", "RichText and editors", "blocked"),
]
THEMES = ["neutral", "stone", "matcha", "y2k", "gothic", "chocolate", "butter"]
YARDSTICK = {
    "overlays": ["Dialog", "DropdownMenu", "Popover", "Tooltip"], "forms": ["Field", "TextInput", "CheckboxInput"],
    "lightbox": ["Lightbox"], "table": ["Table"], "reorder": ["List"], "bottomsheet": ["BottomSheet"],
    "charts": ["Chart", "ChartTooltip"], "a11y": ["MultiSelector", "Selector"], "richtext": ["RichTextEditor", "RichTextEditorToolbar"],
    "motion": [], "theming": [], "rtl": [], "templates": [],
}
WEIGHTS = {"a11y": 16, "theming": 14, "api": 14, "behavior": 12, "design_objective": 6, "design_rendered": 4,
           "testing": 8, "code_health": 8, "docs": 8, "i18n_rtl": 5, "responsive": 5}
TITLES = {"a11y": "§1 Accessibility & operable paths", "theming": "§2 Theming & token integrity", "api": "§3 Public API contract",
          "behavior": "§4 Behavior & states", "design_objective": "§5a Design — objective", "design_rendered": "§5b Design — rendered",
          "testing": "§6 Testing", "code_health": "§7 Code health (React & DOM)", "docs": "§8 Docs & Storybook",
          "i18n_rtl": "§9 i18n & RTL", "responsive": "§10 Responsive & touch"}
A11Y_WORDS = ("focus", "keyboard", "screen", "aria", "announce", "named", "accessib", "escape", "tab ", "assistive", "semantics", "role", "label", "live region", "description", "described")
I18N_WORDS = ("right to left", "rtl", "language", "number", "date", "direction", "logical")
TOUCH_WORDS = ("tap", "touch", "finger", "phone width", "coarse")
API_WORDS = ("prop", "slot", "default", "forward", "declares")
THEME_WORDS = ("theme", "token", "typography", "icon set", "palette")


def load(p, default=None):
    try:
        return json.load(open(p))
    except Exception:
        return default


def section_of(row):
    t = (row["title"] + " " + row["rule"]).lower()
    if row["rule"].startswith(("architecture:theme", "architecture:component-theming-surface", "architecture:icon-resolution")) or "theme motion" in row["rule"]:
        return "theming"
    if any(w in t for w in API_WORDS) and ("public-component-api" in row["rule"] or "size-cascade" in row["rule"] or "slots" in row["rule"]):
        return "api"
    if any(w in t for w in I18N_WORDS) and ("bidirectional" in row["rule"] or "internationalization" in row["rule"] or "layer-runtime INV5" in row["rule"] or "layout-primitives FR2" in row["rule"]):
        return "i18n_rtl"
    if any(w in t for w in TOUCH_WORDS):
        return "responsive"
    if any(w in t for w in A11Y_WORDS):
        return "a11y"
    return "behavior"


def severity(row, section):
    """A failing check's severity, by the rubric's rule: score the failure, not its likelihood."""
    if section == "a11y":
        return "BLOCK"
    t = row["title"].lower()
    if section == "behavior" and any(w in t for w in ("dismiss", "closes", "close", "page body", "drop", "lost")):
        return "BLOCK"
    if row["id"] in BLOCKING:
        return "BLOCK"
    return "FIX"


def ceiling(blocks, fixes):
    if blocks >= 4: return 1
    if blocks == 3: return 2
    if blocks == 2: return 2.5
    if blocks == 1: return 3
    if fixes >= 6: return 3
    if fixes >= 3: return 4
    return 5


def grade(score, blocks):
    g = "A" if score >= 90 else "B" if score >= 80 else "C" if score >= 70 else "D" if score >= 60 else "F"
    return "C" if blocks and g in "AB" else g


ledger = {c["component"]: c for c in load(LEDGER, {"components": []})["components"]}
templates_rows = (load(f"{R}/templates/checks-web.json") or {}).get("rows", [])
rtl_rows = (load(f"{R}/rtl/checks-web.json") or {}).get("rows", [])
families = []
for fam, title, nov9 in FAMILIES:
    meta = load(f"{H}/families/{fam}/meta.json", {})
    BLOCKING = set(meta.get("blocking", []))
    rows = (load(f"{R}/{fam}/checks-web.json") or {}).get("rows", [])
    excluded = set(meta.get("unconfirmed", {})) | set(meta.get("informational", {}))
    counted = [r for r in rows if r["id"] not in excluded]
    work = meta.get("workarounds", {})
    for r in rows:
        r["status"] = ("unconfirmed" if r["id"] in meta.get("unconfirmed", {}) else "info" if r["id"] in meta.get("informational", {})
                       else ("pass-workaround" if r["pass"] and r["id"] in work else "pass" if r["pass"] else "fail"))
        r["note"] = meta.get("unconfirmed", {}).get(r["id"]) or meta.get("informational", {}).get(r["id"]) or work.get(r["id"]) or meta.get("notes", {}).get(r["id"], "")
    visual = load(f"{R}/{fam}/visual/visual.json", []) or []
    shares = [v["share"] for v in visual if v.get("share") is not None]
    med = statistics.median(shares) if shares else None
    per_theme = {}
    for t in THEMES:
        s = [v["share"] for v in visual if v.get("theme") == t and v.get("share") is not None]
        per_theme[t] = statistics.median(s) if s else None
    passed = sum(1 for r in counted if r["pass"])
    plain = sum(1 for r in counted if r["pass"] and r["id"] not in work)
    fails = [r for r in counted if not r["pass"]]
    blocked = any(r["id"] in BLOCKING and not r["pass"] for r in rows)
    visual_ok = med is not None and med <= 0.10
    # Today's bar: behaviour per spec rule, visuals and themes.
    if blocked:
        label = "blocked"
    elif not fails and visual_ok and plain == len(counted):
        label = "supported"
    else:
        label = "workaround"
    # The Nov 9 bar: the family's core behaviour runs (most rules pass, nothing blocking).
    nov9_bar = "blocked" if blocked else ("supported" if counted and passed / len(counted) >= 0.85 else "workaround")
    # --- audit ---
    secs = {k: {"rows": [], "blocks": 0, "fixes": 0} for k in WEIGHTS}
    for r in counted:
        k = section_of(r); secs[k]["rows"].append(r)
        if not r["pass"]:
            secs[k]["blocks" if severity(r, k) == "BLOCK" else "fixes"] += 1
    if not secs["api"]["rows"]:
        for r in templates_rows:
            if r["id"] in ("TE-07",): continue
            secs["api"]["rows"].append(dict(r, inherited="templates"))
            if not r["pass"]: secs["api"]["fixes"] += 1
    if not secs["i18n_rtl"]["rows"]:
        for r in rtl_rows:
            secs["i18n_rtl"]["rows"].append(dict(r, inherited="rtl"))
            if not r["pass"]: secs["i18n_rtl"]["fixes"] += 1
    scores = {}
    for k, s in secs.items():
        if k in ("testing", "code_health", "docs"):
            scores[k] = None; continue
        if k == "theming":
            # Token values are exact in all 14 theme × scheme pairs (theming TH-02); component style maps,
            # icon sets, per-theme roles and inherited theme type are not (TH-06..09): four distinct FIXes.
            s["fixes"] += 4
            read = 4.0 if fam != "theming" else 5 * (sum(1 for r in s["rows"] if r["pass"]) / max(1, len(s["rows"])))
            scores[k] = min(read, ceiling(s["blocks"], s["fixes"])); continue
        if k == "design_objective":
            # Objective geometry: the part's rendered box matches Astryx's within 2 px in both axes.
            tm = [abs(v["aw"] - v["bw"]) <= 2 and abs(v["ah"] - v["bh"]) <= 2 for v in visual if v.get("aw")]
            scores[k] = None if not tm else round(2 * 5 * sum(tm) / len(tm)) / 2; continue
        if k == "design_rendered":
            if med is None: scores[k] = None
            else: scores[k] = 5 if med <= .05 else 4 if med <= .10 else 3 if med <= .20 else 2 if med <= .35 else 1 if med <= .5 else 0.5
            continue
        if not s["rows"]:
            scores[k] = None; continue
        read = round(2 * 5 * sum(1 for r in s["rows"] if r["pass"]) / len(s["rows"])) / 2
        scores[k] = min(read, ceiling(s["blocks"], s["fixes"]))
    live = {k: w for k, w in WEIGHTS.items() if scores.get(k) is not None}
    total_w = sum(live.values())
    score = round(sum(scores[k] / 5 * w for k, w in live.items()) * 100 / total_w, 1) if total_w else None
    nblocks = sum(s["blocks"] for s in secs.values())
    proj = None
    if nblocks:
        lifted = dict(scores)
        for k, s in secs.items():
            if lifted.get(k) is None or k in ("theming", "design_objective", "design_rendered"): continue
            if s["blocks"]:
                rd = round(2 * 5 * (sum(1 for r in s["rows"] if r["pass"]) + s["blocks"]) / len(s["rows"])) / 2
                lifted[k] = min(rd, ceiling(0, s["fixes"]))
        proj = round(sum(lifted[k] / 5 * w for k, w in live.items()) * 100 / total_w, 1)
    astryx = [{"component": c, "score": ledger[c].get("score"), "grade": ledger[c].get("grade"), "audited": ledger[c].get("lastAudited"),
               "rubric": ledger[c].get("rubricVersion")} if c in ledger else {"component": c, "score": None} for c in YARDSTICK[fam]]
    families.append(dict(id=fam, title=title, nov9=nov9, label=label, nov9_bar=nov9_bar, meta=meta, rows=rows,
                         counted=len(counted), passed=passed, plain=plain, workarounds=sum(1 for r in counted if r["pass"] and r["id"] in work),
                         excluded=len(excluded), visual=visual, median=med, per_theme=per_theme,
                         audit=dict(sections={k: dict(score=scores[k], blocks=secs[k]["blocks"], fixes=secs[k]["fixes"], n=len(secs[k]["rows"])) for k in WEIGHTS},
                                    score=score, grade=grade(score, nblocks) if score is not None else None, blocks=nblocks, projected=proj),
                         astryx=astryx))

surfaces = {}
for host in ("linux", "android", "macos", "ios"):
    p = f"{R}/surfaces/{host}/summary.tsv"
    if os.path.exists(p):
        for line in open(p):
            f, b, d, shot = line.rstrip("\n").split("\t")
            surfaces.setdefault(f, {})[host] = dict(build=int(b), drive=int(d), shot=shot == "shot")

os.makedirs(OUT, exist_ok=True)
json.dump(dict(families=[{k: v for k, v in f.items() if k != "meta"} for f in families], surfaces=surfaces), open(f"{OUT}/data.json", "w"), indent=1)
print(json.dumps([(f["id"], f["label"], f"{f['passed']}/{f['counted']}", f["workarounds"], None if f["median"] is None else round(100 * f["median"], 1), f["audit"]["score"], f["audit"]["grade"], f["audit"]["blocks"], f["audit"]["projected"]) for f in families], indent=0))
