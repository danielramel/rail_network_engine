#!/usr/bin/env bash
# Run each unfinished migration phase in a fresh OpenCode session.
# Usage: bash MIGRATION/run_phases.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

for phase in MIGRATION/phases/*.md; do
  name="$(basename "$phase")"
  if grep -qE "^- \[x\] ${name}$" MIGRATION/STATUS.md; then
    echo "Skipping completed phase: $name"
    continue
  fi

  echo "=== Running phase: $name ==="
  opencode run --auto --title "migration ${name%.md}" \
    "Read AGENTS.md, MIGRATION/README.md, MIGRATION/STATUS.md, and ${phase}.
Execute ONLY this phase. Read only the files listed in the phase file.
Follow all constraints in AGENTS.md. Run the acceptance commands.
Update MIGRATION/STATUS.md, stage only this phase's files, and commit with message 'phase ${name%.md}: <short description>'.
If any acceptance check fails or a reference bug blocks you, record it in STATUS.md under Blockers and exit non-zero without committing."

  if ! grep -qE "^- \[x\] ${name}$" MIGRATION/STATUS.md; then
    echo "Phase ${name} did not complete (checkbox still unchecked). Stopping."
    exit 1
  fi
done

echo "All migration phases completed."
