# Rail Simulator Web

Static browser port of the Python/Pygame desktop simulator. It uses Vite,
TypeScript (strict), Svelte 5 and HTML5 Canvas 2D, with no backend and no
runtime graph or desktop UI dependencies.

## Requirements

- Node.js 20+ and npm

Everything needed to install, develop, test and build the app lives inside
`web/` (maps and icons in `web/assets/`, test fixtures in `web/fixtures/`); no
files from the parent Python repository are required.

All commands below are run from `web/`.

## Install

```bash
cd web
npm ci
```

## Development

```bash
npm run dev
```

`predev` runs `node scripts/sync_assets.mjs` first. The script copies
`assets/maps/*.json` and `assets/icons/**` into `web/public/` and generates
`web/public/maps/index.json`, the manifest consumed by the home screen
(`{ name, title, url }`, sorted by name with URL-encoded map filenames).
Generated copies (`public/maps/`, `public/icons/`) and `dist/` are gitignored;
the files in `web/assets/` remain the source of truth for this standalone app.

Run `npm run sync-assets` explicitly whenever maps or icons change while a dev
server is already running.

## Test and type-check

```bash
npm test
npm run check
npm run build
```

- `pretest` also syncs assets. Vitest runs against the golden fixtures in
  `web/fixtures/` (all five fixture documents are consumed, including
  `web/tests/parity.test.ts` for cross-fixture and stack-invariant checks).
  These files are a self-contained snapshot of the Python-generated fixtures.
- `npm run check` runs `svelte-check` with the strict TypeScript config.
- `npm run build` emits the static site into `web/dist/`.

## Build and static deployment

```bash
npm run build
npm run preview   # optional local check of the production bundle
```

Deploy by uploading the **contents of `web/dist/`** to any static host
(GitHub Pages, Netlify, Cloudflare Pages, S3/CloudFront, nginx, etc.). No
server-side code or rewrites are required for the single-page app. The build is
static: map files are not bundled into the JS chunk; `dist/maps/index.json` is
fetched first and only the selected map is fetched from `/maps/<name>`, while
icons are loaded from `/icons/...`.

Production builds use the Vite `base` `/rail_network_engine/` so the app works
as a GitHub Pages project site at
`https://danielramel.github.io/rail_network_engine/`. Asset and manifest URLs
are resolved against `import.meta.env.BASE_URL` at runtime, so they follow the
configured base. Dev and test runs keep the root base (`/`). If the repository
is renamed, a custom domain is used, or the site is hosted at the root, update
`base` in `web/vite.config.ts`.

Opening a map from the home screen updates the browser URL to its slug (for
example `/142`, or `/rail_network_engine/142` in production), and visiting that
URL directly opens the map. Unknown map slugs return to the home screen with a
notice. `web/public/404.html` provides the GitHub Pages fallback for these
direct URLs; keep its `base` in sync with `vite.config.ts` if the deploy path
changes. Other static hosts need an SPA fallback (rewrite unknown paths to
`index.html`), which most hosts support.

The GitHub Actions workflow `.github/workflows/deploy.yml` tests, type-checks
and builds `web/` on every push to `main`, then publishes `web/dist/` to GitHub
Pages. In the repository settings, set **Pages → Build and deployment → Source**
to **GitHub Actions**.

## Known legacy map

`assets/maps/Krakow.json` uses the old `schedule_repository` format and fails
to load in the Python reference (expected `TypeError`: `string indices must be
integers, not 'str'`). This behavior is recorded as `load_ok: false` in
`web/fixtures/maps.json`; the web app intentionally does not add support for
that legacy format. Selecting it shows the load-error notice.

## Python reference cross-check

The round-trip tests in `web/tests/maps.test.ts` verify that every valid map in
`web/assets/maps/` loads in the web port and saves to the canonical document
shape expected by the reference. In the original repository, the web save path
was also cross-checked manually against the Python reference: all 10 loadable maps were loaded in the web app,
serialized with `serialize_railway()`, and each resulting JSON document was
loaded with `RailwaySystem.replace_from_dict()` in the reference (which mutates
its input dict, so pass a deep copy). After `normalize_saved()` from
`web/scripts/dump_fixtures.py`, every Python reload was semantically
equal to loading the original map directly. Note that JSON integer `25` and
Python float `25.0` compare equal in Python and only differ in textual
representation for `_path_distance`.

## Manual browser smoke checklist

The automated checks cover fixtures, type-checking and the production build.
Before a release, verify these interactive flows in a browser:

- [ ] Home screen lists all maps; the list scrolls and titles/accents render correctly.
- [ ] Open an existing map from the list and open a map JSON via the file picker.
- [ ] Create a new empty map and confirm the canvas and overlays appear.
- [ ] Construction tools: track, tunnel, signal, station, platform and bulldoze (including panels/values).
- [ ] Train placement: add/remove train and edit train parameters.
- [ ] Save, open and unsaved-changes confirmation (save / don't save / cancel).
- [ ] Start simulation: time prompt, pause/play/fast/super-fast controls, time display and end confirmation.
- [ ] Train panels: select, startup, reverse, shutdown, remove schedule and schedule selector.
- [ ] Signals: click/auto/next-signal behavior and lock/blocked indication.
- [ ] Timetable window/editor: create, edit, validate, delete and add/edit/delete schedules.
- [ ] Zoom buttons, mouse wheel zoom, drag pan, and responsive CSS scaling of the 1600x900 canvas.
- [ ] Refresh the page and run the built `web/dist` from a static file server.

## Known limitations

- Map icons and maps are served from public asset paths resolved against the
  Vite base (`/maps`, `/icons` by default in dev; `/rail_network_engine/maps`,
  `/rail_network_engine/icons` in production builds).
- `maps/Krakow.json` remains unsupported legacy data.
- Timetable editing is implemented with DOM/Svelte dialogs; screenshot/pixel
  comparison against the desktop UI is not part of the automated suite.
