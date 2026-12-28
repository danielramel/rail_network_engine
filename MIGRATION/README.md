# Browser migration plan

Migrate only `src/` and `maps/` from the Python/Pygame/PyQt6 desktop simulator to a
static browser app. Everything else in the repository is documentation/out of scope.

## Target stack (fixed)

- **Vite + TypeScript (strict) + Svelte 5** in `web/`
- **HTML5 Canvas 2D** for the world view (immediate-mode drawing; no WebGL/Pixi)
- **Vitest** for tests; static build deployable on any static host
- No backend, no `networkx`, no `PyQt6`, no `tkinter`, no `pygame`

Why: `src/core/models` is ~2.1k lines of clean Python logic; ~4k lines of Pygame/PyQt
UI are mostly immediate-mode drawing and simple forms. Canvas 2D maps almost 1:1 from
`pygame.draw.*`; Svelte replaces Pygame panels and PyQt6 dialogs with DOM/CSS.
Maps are small (max ~940 nodes / ~970 edges), so Canvas 2D at 20 FPS is plenty.

## Target layout

Mirror `src/` under `web/src/` using the same snake_case filenames for mechanical porting:

```text
web/
  package.json, vite.config.ts, tsconfig.json, index.html
  scripts/sync_assets.mjs       # copies ../maps/*.json and ../src/assets/icons/** into public/
  public/                       # generated copies (gitignored) + maps/index.json manifest
  src/
    core/config/                # config.ts, color.ts
    core/graphics/              # camera.ts, renderer.ts (Canvas wrapper), icon_loader.ts
    core/models/                # geometry/, railway/, repositories/, *.ts
    shared/                     # models/, controllers/, ui/utils/ (drawing helpers), ui/enums/, ui/services/
    modules/setup/              # construction/, train_placement/, setup UI
    modules/simulation/         # simulation state, controller, view, panels
    modules/timetable/          # timetable dialogs (replaces PyQt6)
    App.svelte, main.ts, app.css
  tests/                        # Vitest port parity tests against MIGRATION/fixtures
```

The old home page and setup panels become DOM/Svelte overlays over a single fixed logical
canvas (1600x900, CSS-scaled and DPR-aware). The canvas renders only the world; HTML/CSS
handles buttons, panels, inputs, tables, and dialogs. Keep `Camera.screen_to_world` /
`world_to_screen` math unchanged and convert world -> screen coordinates before drawing
(do not use `ctx.scale`, so line widths match Pygame).

## Data and files

- `maps/*.json` format is the networkx node-link document stored by `GraphAdapter.to_dict()`
  plus `station_repository`, `signal_repository`, `timetable_repository`, `train_repository`.
  Keep this exact shape. Replace `networkx` with a small `Map`-based undirected graph keyed by
  canonical node keys `x,y,level` and canonical unordered edge keys.
- **Known legacy file:** `maps/Krakow.json` uses an older `schedule_repository` format and
  fails to load in the Python reference. It is recorded as `load_ok: false` in
  `MIGRATION/fixtures/maps.json`; do not fix/port that legacy format.
- Browser cannot scan folders: copy maps and icons via `scripts/sync_assets.mjs` into
  `web/public/` and generate `web/public/maps/index.json` with `{name, title, url}` entries
  (URL-encode names with spaces/accents, e.g. `142 felújított.json`). Run sync before
  dev/build/test via npm `pre*` scripts; keep generated copies out of git (root `.gitignore`
  already ignores `maps/`; add `web/public/icons/` to `web/.gitignore`).
- File open/save: `<input type="file">` / File System Access API when available, plus blob
  download. JSON schema must stay loadable by the Python app and vice versa.

## Runtime model

- Fixed simulation step: `DT = 1 / Config.FPS` with `Config.FPS = 20`. Use `requestAnimationFrame`
  with a fixed-step accumulator (or 50 ms interval); clamp/avoid spiral of death when hidden.
  Preserve simulation speed loop: `for i in 0..mode.value: railway.tick()` per simulation tick.
- Keep Python semantics:
  - `Node`/`Edge`/`Position`/`Direction` are value objects; `Edge` equality is undirected
    (`{a,b}`) and hashing is endpoint-order independent. Use canonical string keys, never
    object identity.
  - Python `round()` is half-to-even (`round(2.5) === 2`, `round(-0.5) === 0`); implement a
    `pyRound` helper. `//` is floor division. Keep `None` -> JSON `null` explicitly.
  - Preserve `to_dict`/`from_dict` field names and list ordering where semantic (timetable
    stops, train path, config).
- Input abstraction: `web/src/core/models/event.ts` exposes the same fields as Python `Event`
  (`screen_pos`, `world_pos`, `is_left_click`, `is_right_click`, `is_far_click`, raw type,
  button, shift/ctrl flags). Derive mouse/modifiers from browser events; do not read globals
  inside logic. Track pointer position for hover; prevent context menu and wheel scroll on canvas.
- UI alerts/inputs: DOM components replacing `AlertComponent`/`InputComponent`; timetable
  window/editor and schedule selector become Svelte dialogs (reuse validation/get_data/set_data logic).

## Golden fixtures (behavioral spec)

Generated from the untouched Python reference by `MIGRATION/scripts/dump_fixtures.py` into
`MIGRATION/fixtures/`:

| Fixture | Covers |
|---|---|
| `geometry.json` | Position/Node/Direction/Edge/Pose vectors, Python rounding cases |
| `config.json` | Config constants, Color values, color_from_speed, enums, TimeControlMode |
| `operations.json` | GraphService, PathFinder (grid/tunnel/blocked), signalling connect/auto/drop/initial path, timetables/schedules, Time, train tick snapshots, synthetic save/load document |
| `maps.json` | Per-map load summary from every map file, save/reload roundtrip, legacy Krakow failure |
| `interaction.json` | Camera transforms/zoom/drag, simulation/track/signal target resolution |

Regenerate with `.venv/bin/python MIGRATION/scripts/dump_fixtures.py` (currently verified
deterministic across runs). See `MIGRATION/fixtures/README.md` for normalization details.

## Workflow / status protocol

1. `MIGRATION/STATUS.md` stores phase checkboxes (`- [ ] 01-scaffold.md`) and short notes.
2. Execute one phase at a time. Each phase file lists exact files to read, files to write,
   constraints, and acceptance commands.
3. After acceptance passes: update STATUS.md, stage **only** that phase's files, commit
   (`phase NN: <name>`). Leave unrelated pre-existing dirty files (CRLF changes/docs) alone.
4. Run the whole queue with a fresh agent process per phase:

```bash
bash MIGRATION/run_phases.sh
```

or give one session `MIGRATION/orchestrator-prompt.md` and have it spawn fresh subagents
per phase. Fresh context per phase is what keeps token usage low.
