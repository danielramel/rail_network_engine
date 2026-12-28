# Phase 05 — States, event abstraction, targets, controllers

## Goal
Port UI-independent state and interaction logic using a browser-friendly event abstraction; no rendering/components yet.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/shared/models/app_state.py`
- `src/modules/setup/setup_state.py`
- `src/modules/setup/construction/models/construction_state.py`
- `src/modules/setup/train_placement/models/train_placement_state.py`
- `src/modules/simulation/models/simulation_state.py`
- `src/core/models/event.py`
- `src/core/config/keyboard_shortcuts.py`
- `src/shared/controllers/camera_controller.py`
- targets: `src/modules/simulation/ui/simulation_target.py` and
  `src/modules/setup/construction/ui/tools/*/*_target.py`
- controllers: `src/modules/setup/construction/models/construction_tool_controller.py`,
  `src/modules/setup/construction/ui/tools/*/*_controller.py`,
  `src/modules/setup/train_placement/models/train_placement_tool_controller.py`,
  `src/modules/setup/train_placement/ui/tools/*/*_controller.py`,
  `src/modules/simulation/ui/simulation_controller.py`
- `MIGRATION/fixtures/interaction.json` (targets section)

## Write
- `web/src/shared/models/app_state.ts`
- `web/src/modules/setup/setup_state.ts`
- `web/src/modules/setup/construction/models/construction_state.ts`
- `web/src/modules/setup/train_placement/models/train_placement_state.ts`
- `web/src/modules/simulation/models/simulation_state.ts`
- `web/src/core/models/event.ts`, `web/src/core/input.ts` (event enum/kind constants + modifiers/pointer state)
- mirrored target and controller modules under `web/src/modules/...` and `web/src/shared/controllers/camera_controller.ts`
- `web/tests/{states,targets,controllers}.test.ts`
- `MIGRATION/STATUS.md` update

## Constraints
- Replace `pygame` event constants with a platform-agnostic `SimEvent` type (`type` union/string,
  `button`, `screen_pos`, `world_pos`, `shift`, `ctrl`, `is_left_click`, `is_right_click`,
  `is_far_click`) produced by input layer; logic must not read global keyboard state.
- Controllers receive a small `AppContext` with camera, alert sink (`show_alert`), and railway/state
  instead of pygame `GraphicsContext`; keep exact click branches/messages and model mutations.
- Preserve defensive copies/state semantics: e.g. ConstructionState starts with its own preview,
  TrainPlacementState preview per instance, SimulationState time/control/train selection behavior.
- `KeyboardShortcuts` in TS should be key-independent mappings/actions (browser key strings eventually
  map `1..5,0,c,t,space`); no pygame keycodes.
- Keep exact target resolution logic; verify against `interaction.json` targets on synthetic line.

## Acceptance
```bash
cd web && npm test -- tests/states.test.ts tests/targets.test.ts tests/controllers.test.ts && npm run check && npm run build
```
Simulation/track/signal target fixtures match; controller tests cover track path creation,
bulldoze removal, signal add/toggle/connect, train add/remove, simulation signal click flow.
Update `STATUS.md`, stage only phase files, commit.
