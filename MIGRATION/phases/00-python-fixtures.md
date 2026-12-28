# Phase 00 — Python reference fixtures (DONE)

## Goal
Freeze Python reference behavior into deterministic JSON fixtures before porting.

## Read
- `MIGRATION/scripts/dump_fixtures.py`
- `MIGRATION/fixtures/README.md`

## Status
Completed: five fixtures exist in `MIGRATION/fixtures/` (`config.json`, `geometry.json`,
`interaction.json`, `maps.json`, `operations.json`) and rerunning the generator produces
byte-identical files.

## Acceptance / regeneration
```bash
.venv/bin/python MIGRATION/scripts/dump_fixtures.py
```
Fixtures must not be edited by hand. If a later phase finds a fixture bug, stop and record
it in `MIGRATION/STATUS.md`; do not patch the Python reference.
