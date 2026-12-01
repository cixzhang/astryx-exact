#!/usr/bin/env python3
"""cb.py <dir>...: compile each dir's app.contract with Exact's compiler; print OK or the refusals."""
import json
import os
import subprocess
import sys

EXACT = os.path.join(os.environ.get("EXACT", "../exact"), "scripts/exact.mjs")
for d in sys.argv[1:]:
    r = subprocess.run(["bun", EXACT, "contract", "build", "app.contract", "--json", "--errors-only"],
                       cwd=d, capture_output=True, text=True)
    try:
        j = json.loads(r.stdout or "null")
    except json.JSONDecodeError:
        print(f"== {d}: exit {r.returncode} (no JSON) {r.stdout[:300]} {r.stderr[-600:]}")
        continue
    if not j:
        print(f"== {d}: OK (exit {r.returncode})")
    else:
        print(f"== {d}: exit {r.returncode}")
        for x in j[:6]:
            print(f"   {x.get('id')} L{x.get('line')}: {x.get('message','')[:260]}")
