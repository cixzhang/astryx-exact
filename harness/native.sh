#!/bin/bash
# native.sh <host> <out dir>: build each family app for one Exact host and capture
# what it shows (screenshot) and what assistive technology gets (tree --ax).
# Hosts: linux (headless), macos, ios (simulator). Run from the repository root's parent
# with EXACT pointing at an expo/exact checkout.
set -u
HOST="$1"; OUT="$2"; mkdir -p "$OUT"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export EXACT="${EXACT:-$ROOT/../exact}" EXACT_FEEDBACK=0
declare -A OPS=(
  [overlays]='tap open-dialog|clock settle'
  [forms]='tap submit|clock settle'
  [reorder]='clock settle'
  [bottomsheet]='tap open-sheet|clock settle'
  [table]='clock settle'
  [lightbox]='tap thumb-0|clock settle'
  [motion]='tap toggle|clock settle'
  [charts]='tap bar-3|clock settle'
  [theming]='clock settle'
  [rtl]='tap lang-ar|clock settle'
  [a11y]='type field b|clock settle'
  [richtext]='clock settle'
)
summary="$OUT/summary.tsv"; : > "$summary"
for f in overlays forms reorder bottomsheet table lightbox motion charts theming rtl a11y richtext; do
  d="$ROOT/harness/families/$f"
  # Exact's app scaffold (exact.mjs) is generated, not committed: make it in a scratch app and copy it in.
  if [ ! -f "$d/exact.mjs" ]; then
    tmp=$(mktemp -d); bun "$EXACT/scripts/exact.mjs" new "$tmp/app" --name Ax > /dev/null 2>&1; cp "$tmp/app/exact.mjs" "$d/"; rm -rf "$tmp"
  fi
  log="$OUT/$f-build.log"
  case "$HOST" in
    linux) (cd "$d" && timeout 1800 bun exact.mjs linux) > "$log" 2>&1 ;;
    macos) (cd "$d" && timeout 1800 bun exact.mjs mac) > "$log" 2>&1 ;;
    ios)   (cd "$d" && timeout 2400 bun exact.mjs ios) > "$log" 2>&1 ;;
  esac
  build=$?
  IFS='|' read -ra ops <<< "${OPS[$f]}"
  args=(); for o in "${ops[@]}"; do [ -n "$o" ] && args+=("$o"); done
  (cd "$d" && timeout 600 bun exact.mjs agent "$HOST" "${args[@]}" "screenshot $OUT/$f.png" "tree --ax") > "$OUT/$f-drive.txt" 2>&1
  drive=$?
  printf '%s\t%s\t%s\t%s\n' "$f" "$build" "$drive" "$( [ -f "$OUT/$f.png" ] && echo shot || echo none )" >> "$summary"
  echo "$f build=$build drive=$drive"
done
