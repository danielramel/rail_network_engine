# Phase 07 — App shell, home page, setup UI (construction & train placement)

## Goal
Deliver a working browser app: home screen, map loading/saving, setup canvas views and DOM controls for construction and train placement, using the fixed-timestep loop.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/menu_manager.py`, `src/home_page_screen.py`
- `src/shared/controllers/{app_controller,app_phase_strategy}.py`
- `src/shared/ui/components/{alert_component,input_component,zoom_button}.py`
- `src/shared/ui/utils/file_dialog.py`
- `src/modules/setup/setup_mode.py`, `setup_mode_strategy.py`
- `src/modules/setup/construction/construction_mode.py`
- `src/modules/setup/construction/ui/{construction_common_view,construction_buttons,construction_panel_strategy,construction_tool_strategy}.py`
- construction tool views/panels under `src/modules/setup/construction/ui/tools/*/{*_view,*_panel}.py`
- `src/modules/setup/train_placement/train_placement_mode.py`
- `src/modules/setup/train_placement/ui/{train_placement_common_view,train_placement_buttons,train_placement_panel_strategy,train_placement_tool_strategy}.py`
- train placement tool views/panels under `src/modules/setup/train_placement/ui/tools/*/{*_view,*_panel}.py`
- `src/modules/setup/ui/*.py`, `src/core/config/keyboard_shortcuts.py`, `src/core/config/paths.py`
- `MIGRATION/fixtures/config.json`, `MIGRATION/fixtures/maps.json` (names only)

## Write
- Svelte shell in `web/src/App.svelte`, `main.ts`, app.css; home screen component(s)
- app controller / loop module (fixed 20 FPS accumulator; fixed logical canvas 1600x900)
- canvas input plumbing (pointer down/up/move, wheel, keyboard, modifier flags; prevent default context menu)
- service for map manifest fetch, file open (`<input type=file>`), save (blob download / File System Access),
  unsaved-changes confirm, alert/input modals (DOM replacing AlertComponent/InputComponent)
- setup canvas views using Phase 06 draw utils: construction common view, tool preview views,
  train placement common view, train preview
- setup DOM/Svelte overlays: top buttons (timetable placeholder for Phase 08, save/saved/unsaved,
  open, exit, start simulation), setup mode selector, construction tool buttons/icons & panels
  (track/tunnel/signal/station/platform/bulldoze controls matching defaults/validation), train
  placement buttons/icons & panels (add/remove train, config inputs), zoom button
- `web/tests/app_io.test.ts` (open/save JSON, manifest fetch/load, fixed-step accumulator)
- `MIGRATION/STATUS.md` update

## Requirements
- Preserve exact defaults/constraints from panels/state (track speed 120, length SHORT/LONG,
  train config fields, platform edge count, etc.) and alert messages where practical.
- Home page: map cards from `public/maps/index.json` with titles/scroll; create new opens empty
  railway; open existing file picker; map loading errors return to home with alert.
- Save format identical to Python `to_dict`; `mark_as_saved` handling; open resets cleanly.
- Setup mode loads `railway.trains.load_state()` as Python does; switching simulation phase handles
  `timetables.calculate_start_times`, reset/lock paths/signals, unlock/lock under trains (Phase 08 UI).
- Keep components/accessibility simple; DOM for all buttons/panels/dialogs. Canvas only world + world previews.
- Start simulation button can switch phase and show placeholder until Phase 08; timetable button
  opens placeholder dialog until Phase 08.

## Acceptance
```bash
cd web && npm test -- tests/app_io.test.ts && npm test && npm run check && npm run build
```
Manual dev-server smoke: home lists 11 maps, create/open a map renders railway, pan/zoom works,
construction tools add/remove track/signal/station/platform/tunnel, train placement adds/removes
train, save downloads JSON, reopen loads it, alerts/input/time dialog flow work. Update `STATUS.md`,
stage only phase files, commit.
