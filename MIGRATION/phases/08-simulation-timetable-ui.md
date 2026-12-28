# Phase 08 — Simulation UI & timetable dialogs

## Goal
Complete simulation mode (start time, time controls, displays, train panel, schedule selector, controls) and replace PyQt6 timetable windows/editors with Svelte dialogs.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/modules/simulation/simulation_mode.py`, `modules/simulation/ui/simulation_controller.py`,
  `modules/simulation/ui/simulation_view.py`
- `src/modules/simulation/ui/time_control_buttons.py`, `time_display.py`, `end_simulation_button.py`
- `src/modules/simulation/ui/panel/{train_panel,train_panel_manager,schedule_selector}.py`
- `src/shared/ui/components/zoom_button.py`
- `src/modules/timetable/{timetable_window,timetable_editor_dialog}.py`
- `src/modules/timetable/stylesheets/*.py`
- `src/core/models/{timetable,schedule}.py`, `src/shared/ui/services/color_from_speed.py`
- `MIGRATION/fixtures/operations.json` (timetable/train sections), `interaction.json`

## Write
- simulation canvas view module under `web/src/modules/simulation/ui/simulation_view.ts` (port render order/colors/previews)
- Svelte components for simulation mode overlays: start-time prompt/re-prompt on invalid `HH:MM`,
  time control buttons + keyboard shortcuts, time display, zoom button, end simulation button,
  train panel/manager with schedule selection, selected-train highlighting, previews
- timetable window/manager and timetable editor modal components (table with expandable stops,
  add/edit/delete, validation: non-empty/unique code, station rows, travel/stop times, color select,
  first/last/frequency start-time generation) replacing PyQt6 `QTableWidget/QDialog/QTimeEdit`
- schedule selector modal replacing PyQt `ScheduleSelector` (timetable list with color swatch,
  start times list, confirm/cancel, emits chosen timetable/start time)
- wire timetable button from setup to timetable manager; preserve add/edit/delete repository updates
  and refresh; wire simulation start/end transitions and train state save/load
- `web/tests/{timetable_ui,simulation_logic}.test.ts` covering validation/get_data/set_data mapping
  and schedule selector/simulation tick behavior
- `MIGRATION/STATUS.md` update

## Constraints
- No PyQt/Qt terminology in runtime code; pure TS logic separated from Svelte components.
- Simulation tick: when paused do nothing; else `simulationState.tick(); for (let i=0; i<mode.value; i++) railway.tick();`
  preserving Python values (PAUSE=0, PLAY=1, FAST=5, SUPER=30).
- Port simulation view drawing order from `simulation_view.py`: grid, edges by action/lock/platform,
  junctions, blocked nodes, signals (selected/hover/next/auto colors + shift modifier), stations,
  trains colors/lighten, target node/preview dotted line.
- Start time invalid flow re-prompts with alert; cancel exits simulation back to setup.
- Ensure timetable/schedule edits persist into `railway.timetables` repository and simulate start
  times refresh like Python.

## Acceptance
```bash
cd web && npm test -- tests/timetable_ui.test.ts tests/simulation_logic.test.ts && npm test && npm run check && npm run build
```
Manual smoke: start simulation, enter time, pause/play/fast-forward, select train & schedule,
signals click/connect/auto-connect, end simulation returns to setup; timetable add/edit/delete/
expand works; saved JSON still loads in Python reference. Update `STATUS.md`, stage only phase files, commit.
