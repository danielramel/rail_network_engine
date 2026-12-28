# Project agent rules

- The Python app in `src/` and the maps in `maps/` are the **reference implementation**. Do not edit, move, or delete them.
- The web app lives in `web/` (Vite + TypeScript strict + Svelte 5 + Canvas 2D + Vitest). There is no backend. It is self-contained: maps/icons are in `web/assets/`, and test fixtures are in `web/fixtures/`.
- The browser migration is complete; the old `MIGRATION/` phase files have been removed.
- Port 1:1 first: mirror the `src/` directory tree under `web/src/`, keep snake_case file names, class names, method names, and JSON shapes. Refactor only after tests pass.
- `web/fixtures/*.json` are the behavioral spec. Never hand-edit them; regenerate from the Python reference only with `.venv/bin/python web/scripts/dump_fixtures.py`.
- Run `cd web && npm test && npm run check && npm run build` before marking work done.
- **Git staging:** this working tree already has unrelated dirty files (CRLF changes and docs). Never run `git add -A` or `git add .`; stage only files you created or changed.
- If a fixture mismatches or a reference bug blocks you: stop and report. Do not patch the Python reference.
- Stack invariants: no `networkx`, no `PyQt6`, no `tkinter`, no `pygame` imports in `web/`; no WebGL/Pixi. Keep fixed simulation timestep `Config.FPS = 20` and Python numeric/JSON semantics.
- Preserve old-map compatibility: files saved by `web/` must load in the Python reference and vice versa.
