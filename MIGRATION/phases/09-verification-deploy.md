# Phase 09 — Verification, cleanup & deploy docs

## Goal
Prove parity, remove leftovers, document how to run/deploy the static web app.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`, `MIGRATION/fixtures/README.md`
- `web/package.json`, `web/src` structure (file list only)
- existing `web/tests` list (do not re-read all source)

## Write
- `web/README.md` (install, dev, test, build, deploy to static hosting, notes on maps manifest/sync-assets, known Krakow legacy file)
- `web/tests/parity.test.ts` or consolidate missing fixture coverage checks (all fixtures consumed)
- `MIGRATION/STATUS.md` final notes / checklist
- optional cleanup of unused placeholders/assets in `web/`

## Checks
```bash
cd web && npm test && npm run check && npm run build
```
- No `pygame`, `PyQt6`, `tkinter`, `networkx` imports/usages in `web/src` or `web/scripts`
  (`rg -n "pygame|PyQt6|tkinter|networkx" web/src web/scripts` should have no code matches;
  docs excluded if mentioned only in README).
- Build output is static (`web/dist`); map files are not bundled eagerly — manifest + fetch picks
  only selected map; icons load from `/icons/...`.
- Verify reference `src/` and `maps/` were not modified by migration work: check `git diff` only
  contains pre-existing dirty files, never stage/modify them. Do not add `maps/Krakow.json` support.
- Cross-check: load a map in web, save JSON, load that saved JSON with Python reference
  (`RailwaySystem.replace_from_dict`) — if Python reference available, add a small script/test note
  or manual verification; otherwise document manual check.
- Manual smoke checklist: home list & scroll, open/new map, construction tools, train placement,
  save/open/unsaved confirm, simulation start/time/controls/train panel/signals, timetable CRUD,
  zoom/pan, responsive CSS scale, browser refresh/deploy build works from static server.
- Stage only `web/`, `MIGRATION/`, and new docs files; commit. Report remaining limitations.

## Acceptance
All commands pass, `web/README.md` exists, no forbidden imports, final `STATUS.md` updated, commit created.
