Read AGENTS.md, MIGRATION/README.md, and MIGRATION/STATUS.md.
Execute the first unchecked phase in MIGRATION/phases/ (in order) using a fresh subagent.
Give each subagent only:
- AGENTS.md
- MIGRATION/README.md
- MIGRATION/STATUS.md
- that single phase file
- commands/fixtures referenced by that phase file

Require the phase acceptance commands to pass, review the diff, ensure only phase files
are staged (never `git add -A`), commit, and update MIGRATION/STATUS.md. Then continue
with the next unchecked phase. Stop immediately and report if an acceptance gate fails
or if a reference bug is found.
