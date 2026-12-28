# Migration agent rules

- The Python app in `src/` and the maps in `maps/` are the **reference implementation**. Do not edit, move, or delete them.
- The web app lives in `web/` (Vite + TypeScript strict + Svelte 5 + Canvas 2D + Vitest). There is no backend.
- Workflow per session: read `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`, and the one phase file you are told to execute. Read only the files listed in that phase file; never scan the whole repo.
- Port 1:1 first: mirror the `src/` directory tree under `web/src/`, keep snake_case file names, class names, method names, and JSON shapes. Refactor only after tests pass.
- `MIGRATION/fixtures/*.json` are the behavioral spec. Never hand-edit them; regenerate only with `.venv/bin/python MIGRATION/scripts/dump_fixtures.py`.
- Run the phase's acceptance commands before marking it done. Update `MIGRATION/STATUS.md` (checkbox, brief note, blockers) and commit.
- **Git staging:** this working tree already has unrelated dirty files (CRLF changes and docs). Never run `git add -A` or `git add .`; stage only files you created or changed in the current phase.
- If an acceptance gate fails, a fixture mismatches, or a reference bug blocks you: stop, record it under Blockers in `MIGRATION/STATUS.md`, and report. Do not patch the Python reference.
- Stack invariants: no `networkx`, no `PyQt6`, no `tkinter`, no `pygame` imports in `web/`; no WebGL/Pixi. Keep fixed simulation timestep `Config.FPS = 20` and Python numeric/JSON semantics (see `MIGRATION/README.md`).
- Preserve old-map compatibility: files saved by `web/` must load in the Python reference and vice versa.
