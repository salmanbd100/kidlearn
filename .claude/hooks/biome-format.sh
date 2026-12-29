#!/usr/bin/env bash
# PostToolUse: format the edited file and sort its imports with the repo's own Biome. Never blocks.
# Lint fixes stay off: they rewrite code between two related edits (an as yet unreassigned `let`
# becomes `const`). `pnpm lint` still reports them.
set -uo pipefail

file=$(jq -r '.tool_input.file_path // empty')
[[ -f "$file" ]] || exit 0

# From the file, not $CLAUDE_PROJECT_DIR, so an edit in a worktree uses that worktree's config.
root=$(git -C "$(dirname "$file")" rev-parse --show-toplevel 2>/dev/null) || exit 0
biome="$root/node_modules/.bin/biome"
[[ -x "$biome" && -f "$root/biome.json" ]] || exit 0

cd "$root" && "$biome" check --write --linter-enabled=false \
  --files-ignore-unknown=true --no-errors-on-unmatched "$file" >/dev/null 2>&1
exit 0
