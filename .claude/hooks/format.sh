#!/usr/bin/env bash
# PostToolUse hook: format the edited file with Prettier.
# No-ops until the app is scaffolded (nearest package.json + installed prettier).
set -u

input=$(cat)
file=$(printf '%s' "$input" | jq -r '.tool_input.file_path // empty')
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
  *.ts | *.tsx | *.js | *.jsx | *.css) ;;
  *) exit 0 ;;
esac

# Find the nearest package.json above the file (the app may live in a subdirectory)
dir=$(dirname "$file")
root=""
while [ "$dir" != "/" ]; do
  if [ -f "$dir/package.json" ]; then
    root="$dir"
    break
  fi
  dir=$(dirname "$dir")
done
[ -n "$root" ] || exit 0

cd "$root" || exit 0
npx --no-install prettier --write "$file" >/dev/null 2>&1
exit 0
