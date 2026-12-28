# Phase 06 — Canvas renderer & drawing utilities

## Goal
Build a thin Canvas 2D renderer abstraction and port all world-drawing helpers 1:1 from Pygame.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/core/graphics/graphics_context.py`, `src/core/graphics/icon_loader.py`
- `src/shared/ui/utils/{grid,tracks,nodes,lines,signal,station,train}.py`
- `src/core/config/color.py`, `src/core/config/config.py`, `src/core/config/paths.py`
- `MIGRATION/fixtures/config.json`, `MIGRATION/fixtures/geometry.json` if needed

## Write
- `web/src/core/graphics/renderer.ts` (Canvas 2D wrapper/primitives)
- `web/src/core/graphics/icon_loader.ts`
- `web/src/shared/ui/utils/{grid,tracks,nodes,lines,signal,station,train}.ts`
- `web/tests/draw_utils.test.ts` (mock/recording 2D context assertions)
- optional `web/src/lib/color.ts` for `rgb(tuple)`/adjust helpers
- `MIGRATION/STATUS.md` update

## Requirements
- `Renderer` wraps `CanvasRenderingContext2D` with primitives matching pygame usage: fill/clear,
  antialiased line/polyline/rect/circle/polygon with width/color, text (font family/size/weight,
  align/center helpers), image (cached/smooth scaling), clip (`save`/`clip`/`restore`),
  alpha overlay; draw in logical 1600x900 coordinates; DPR handled at canvas init, not per draw.
- Always convert world->screen with `Camera` methods first (do not use `ctx.scale` for world zoom),
  so pixel widths/zoom match Pygame (`draw_track`, platform offset, tunnel dots, dotted lines, grid).
- Port logic for edge actions/colors/speed gradient, junction/node markers, signal arrows/colors,
  station rectangles, train cars/colors (including locomotive difference & lighten flag).
- No icon/image decoding in tests; use injectable renderer/fake context. Check `npm run check`/build.
- Use `Image` assets from `/icons/...` URLs produced by sync script; cache loaded images.

## Acceptance
```bash
cd web && npm test -- tests/draw_utils.test.ts && npm run check && npm run build
```
Tests cover draw_track for SPEED/NO_SPEED/PLATFORM/BULLDOZE/LOCKED/PREVIEW actions, platform
offset lines, dotted long sections, tunnel dots; draw_grid, draw_station, draw_signal, draw_train
produce expected primitive counts/colors without errors. Update `STATUS.md`, stage only phase files, commit.
