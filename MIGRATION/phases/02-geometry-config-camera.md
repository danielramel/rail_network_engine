# Phase 02 — Geometry, config, colors, camera

## Goal
Port value objects, constants/colors, speed color mapping, enums, and Camera math with exact Python parity.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/core/config/config.py`, `src/core/config/color.py`
- `src/core/models/geometry/{position,node,edge,direction,pose}.py`
- `src/core/models/rail.py`
- `src/core/graphics/camera.py`
- `src/shared/ui/enums/edge_action.py`
- `src/shared/ui/services/color_from_speed.py`
- `MIGRATION/fixtures/geometry.json`, `MIGRATION/fixtures/config.json`
- `MIGRATION/fixtures/interaction.json` (camera section only)

## Write
- `web/src/core/config/config.ts`, `color.ts`
- `web/src/shared/ui/enums/edge_action.ts`, `web/src/shared/ui/services/color_from_speed.ts`
- `web/src/lib/values.ts` (Python-compatible `pyRound`, stable keys/helpers if useful)
- `web/src/core/models/geometry/{position,node,edge,direction,pose}.ts`
- `web/src/core/models/rail.ts`
- `web/src/core/graphics/camera.ts`
- `web/tests/{geometry,config,camera}.test.ts`
- `MIGRATION/STATUS.md` update

## Constraints
- Keep exported class/function/field names and `to_dict`/`from_dict` JSON shapes identical.
- `Node` key = `${x},${y},${level}`; `Edge` equality/hash is undirected (canonical sorted endpoint key);
  implement helpers `edgeKey`, `nodeKey` and keep `Edge.exists`/equality semantics via canonical keys.
- Python `round()` is half-to-even: implement and use `pyRound` for snapping; test all fixture inputs.
- `Position`, `Node`, `Edge`, `Direction` are immutable value objects; add `equals`/comparison helpers as needed.
- Camera math stays identical to Python (screen<->world, zoom rounding to 0.05, drag, reset).
- TypeScript strict, no `any` in public APIs.

## Acceptance
```bash
cd web && npm test -- tests/geometry.test.ts tests/config.test.ts tests/camera.test.ts && npm run check && npm run build
```
All fixture values match (floats within 1e-9). Update `STATUS.md`, stage only phase files, commit.
