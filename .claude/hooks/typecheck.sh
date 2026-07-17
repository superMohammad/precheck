#!/usr/bin/env bash
# PostToolUse hook: run tsc --noEmit after TypeScript edits and feed errors back to Claude.
# No-ops until the app is scaffolded (nearest tsconfig.json + installed typescript).
set -u

input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')
[ -n "$file" ] || exit 0

case "$file" in
  *.ts | *.tsx) ;;
  *) exit 0 ;;
esac

# Find the nearest tsconfig.json above the file
dir=$(dirname "$file")
root=""
while [ "$dir" != "/" ]; do
  if [ -f "$dir/tsconfig.json" ]; then
    root="$dir"
    break
  fi
  dir=$(dirname "$dir")
done
[ -n "$root" ] || exit 0

cd "$root" || exit 0
out=$(npx --no-install tsc --noEmit 2>&1)
status=$?
# A missing tsc binary also exits non-zero; only report genuine type errors
if [ $status -ne 0 ] && printf '%s' "$out" | grep -qE 'error TS[0-9]+'; then
  printf 'tsc --noEmit found type errors:\n%s\n' "$out" >&2
  exit 2
fi
exit 0
