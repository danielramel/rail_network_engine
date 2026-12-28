# Phase 01 — Scaffold & assets

## Goal
Create the `web/` Vite + Svelte 5 + TypeScript strict + Vitest project, sync script for maps/icons, map manifest, and a minimal app shell with a fixed logical canvas.

## Read only
- `AGENTS.md`, `MIGRATION/README.md`, `MIGRATION/STATUS.md`
- `src/core/config/paths.py` (icon paths)
- `src/core/config/config.py` (constants)
- file names only: `maps/*.json`, `src/assets/icons/**` (do not read map contents)

## Write
- `web/package.json`, `web/package-lock.json` (from install), `web/vite.config.ts`, `web/tsconfig.json`, `web/index.html`, `web/.gitignore`
- `web/scripts/sync_assets.mjs`
- `web/src/main.ts`, `web/src/App.svelte`, `web/src/app.css`, `web/src/vite-env.d.ts`
- `web/tests/scaffold.test.ts` (or `.mjs` vitest test) validating manifest/assets
- `MIGRATION/STATUS.md` update

## Requirements
- Dependencies: `svelte`, `@sveltejs/vite-plugin-svelte`, `vite`, `typescript`, `svelte-check`, `vitest`.
- Scripts: `dev`, `build`, `preview`, `test`, `sync-assets`, `check`.
- `predev`, `prebuild`, `pretest` run `node scripts/sync_assets.mjs`.
- Sync script:
  - copies every `../maps/*.json` (excluding dotfiles) to `web/public/maps/`;
  - copies `../src/assets/icons/**` recursively to `web/public/icons/` preserving subfolders;
  - writes `web/public/maps/index.json`: sorted array of `{ "name": <original filename>, "title": <filename without .json, "_"->" ", title-cased>, "url": "/maps/" + encodeURIComponent(filename) }`.
  - fails with a clear error if `../maps` or `../src/assets/icons` is missing.
- `.gitignore` in `web/`: ignore `node_modules/`, `dist/`, `public/maps/`, `public/icons/` (generated copies; root `maps/` is already gitignored). Commit `src/`, config files, scripts, tests.
- App shell: mount a Canvas with fixed logical resolution `1600x900`, CSS-scaled to fit viewport, DPR-aware; minimal "Rail Simulator" shell placeholder; strict TS config; no Pygame/PyQt/tkinter/networkx/WebGL.
- Keep all source paths ready for mirrored `web/src/core/...`, `shared/...`, `modules/...` layout.

## Acceptance
```bash
cd web && npm install && npm run sync-assets && npm test && npm run check && npm run build
```
Manifest has 11 map entries including `142 felújított.json` with an encoded URL, and every
`url` maps to an existing file under `web/public/`. Update `STATUS.md`, stage only `web/`
and `MIGRATION/STATUS.md`, commit.
