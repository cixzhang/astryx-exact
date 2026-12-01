#!/bin/bash
# native.sh <host> <out dir>: build each family app for one Exact host and capture
# what it shows (screenshot) and what assistive technology gets (tree --ax).
# Hosts: linux (headless), macos, ios (simulator), android (emulator on ANDROID_SERIAL). Run from the repository root's parent
# with EXACT pointing at an expo/exact checkout.
set -u
# macOS has no GNU timeout: run without a limit there.
command -v timeout > /dev/null || timeout() { shift; "$@"; }
HOST="$1"; OUT="$2"; mkdir -p "$OUT"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export EXACT="${EXACT:-$ROOT/../exact}" EXACT_FEEDBACK=0
# bash 3.2 (macOS) has no associative arrays: the drive for each family.
ops_for() {
  case "$1" in
    overlays) echo 'tap open-dialog|clock settle' ;;  forms) echo 'tap submit|clock settle' ;;
    bottomsheet) echo 'tap open-sheet|clock settle' ;;  lightbox) echo 'tap thumb-0|clock settle' ;;
    motion) echo 'tap toggle|clock settle' ;;  charts) echo 'tap bar-3|clock settle' ;;
    rtl) echo 'tap lang-ar|clock settle' ;;  a11y) echo 'type field b|clock settle' ;;
    *) echo 'clock settle' ;;
  esac
}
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
    android) (cd "$d" && timeout 2400 bun exact.mjs android) > "$log" 2>&1 ;;
  esac
  build=$?
  IFS='|' read -ra ops <<< "$(ops_for "$f")"
  args=(); for o in "${ops[@]}"; do [ -n "$o" ] && args+=("$o"); done
  shot="screenshot $OUT/$f.png"
  (cd "$d" && timeout 600 bun exact.mjs agent "$HOST" "${args[@]}" "$shot" "tree --ax") > "$OUT/$f-drive.txt" 2>&1
  drive=$?
  printf '%s\t%s\t%s\t%s\n' "$f" "$build" "$drive" "$( [ -f "$OUT/$f.png" ] && echo shot || echo none )" >> "$summary"
  echo "$f build=$build drive=$drive"
done
