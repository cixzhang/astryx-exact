#!/usr/bin/env python3
"""Build one app.forma holding all seven published Astryx themes as an app axis.

Each theme is resolved by Exact's own scripts/astryx-tokens.mjs and mapped by Exact's own
Astryx importer (`contract forma import astryx`). This script only folds the seven mapped
results into one design: neutral is the base value, every other theme a `when theme=<name>:`
line. Tokens a theme does not map are reported, not invented.

Usage: make_forma.py <tokens dir> <import json dir> <out app.forma> <out report.json>
"""
import json
import sys

THEMES = ["neutral", "stone", "matcha", "y2k", "gothic", "chocolate", "butter"]


def main(tokens_dir, imports_dir, out, report_out):
    per = {}
    unmapped = {}
    offers = {}
    counted = {}
    for t in THEMES:
        d = json.load(open(f"{imports_dir}/{t}.json"))
        counted[t] = d["counted"]
        unmapped[t] = [u["name"] + ": " + u["why"] for u in d["unmapped"]]
        for o in d["offers"]:
            for op in o["ops"]:
                offers[op["name"]] = op["value"]
        per[t] = {o["name"]: (o.get("kind"), o["value"]) for o in d["ops"] if o["op"] == "add-token"}
    names = []
    for t in THEMES:
        for n in per[t]:
            if n not in names:
                names.append(n)
    lines = [
        "// Generated: the seven published Astryx themes (@astryxdesign/theme-*@0.7.17),",
        "// each resolved and mapped by Exact's own Astryx importer, folded onto one axis.",
        "forma astryx",
        "",
        "axes",
        "  theme = " + " | ".join(THEMES),
        "",
        "theme",
    ]
    missing = {}
    for n in names:
        base = per["neutral"].get(n)
        if base is None:
            # A token only some themes define: base it on the first theme that has it.
            first = next(t for t in THEMES if n in per[t])
            base = per[first][n]
            missing.setdefault(n, []).append("neutral")
        kind, value = base
        head = f"  {n}: {kind} = {value}" if kind else f"  {n} = {value}"
        lines.append(head)
        for t in THEMES[1:]:
            v = per[t].get(n)
            if v is None:
                missing.setdefault(n, []).append(t)
                continue
            if v[1] != value and kind in ("duration", "easing"):
                # Exact writes motion values into transitions at build: one value per token.
                missing.setdefault("motion-differs:" + n, []).append(f"{t}={v[1]}")
                continue
            if v[1] != value:
                lines.append(f"    when theme={t}: {v[1]}")
    # Role overrides (-exact-background, AccentColor) cannot vary by an app axis in Exact,
    # so the seven themes cannot each set them; rows name the astryx.* tokens instead.
    missing["role-overrides-dropped"] = sorted(offers)
    open(out, "w").write("\n".join(lines) + "\n")
    json.dump({"counted": counted, "unmapped": unmapped, "missing_per_theme": missing}, open(report_out, "w"), indent=1)
    print(f"{len(names)} tokens, {sum(len(v) for v in unmapped.values())} unmapped rows over {len(THEMES)} themes")


if __name__ == "__main__":
    main(*sys.argv[1:])
