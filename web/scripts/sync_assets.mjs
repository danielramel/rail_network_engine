import { cp, mkdir, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(scriptDir, '..');
const repoRoot = resolve(webDir, '..');
const mapsDir = join(repoRoot, 'maps');
const iconsDir = join(repoRoot, 'src', 'assets', 'icons');
const publicDir = join(webDir, 'public');
const publicMapsDir = join(publicDir, 'maps');
const publicIconsDir = join(publicDir, 'icons');

async function requireDirectory(path, label) {
  try {
    const info = await stat(path);
    if (!info.isDirectory()) {
      throw new Error('not a directory');
    }
  } catch {
    throw new Error(`sync_assets: required ${label} directory is missing: ${path}`);
  }
}

// Mirrors Python str.title(): uppercase a cased character only when the previous
// character is uncased, otherwise lowercase it (e.g. "Duna-alagút" -> "Duna-Alagút",
// "30a" -> "30A").
function toTitle(filename) {
  const base = filename.replace(/\.json$/i, '').replace(/_/g, ' ');
  let result = '';
  let previousCased = false;
  for (const char of base) {
    const cased = /\p{Cased}/u.test(char);
    if (cased) {
      result += previousCased ? char.toLowerCase() : char.toUpperCase();
    } else {
      result += char;
    }
    previousCased = cased;
  }
  return result;
}

async function main() {
  await requireDirectory(mapsDir, 'maps');
  await requireDirectory(iconsDir, 'icons');

  await mkdir(publicDir, { recursive: true });
  await rm(publicMapsDir, { recursive: true, force: true });
  await rm(publicIconsDir, { recursive: true, force: true });
  await mkdir(publicMapsDir, { recursive: true });

  const entries = await readdir(mapsDir, { withFileTypes: true });
  const mapFiles = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json') && !entry.name.startsWith('.'))
    .map((entry) => entry.name)
    .sort();

  for (const filename of mapFiles) {
    await cp(join(mapsDir, filename), join(publicMapsDir, filename));
  }

  await cp(iconsDir, publicIconsDir, { recursive: true });

  const manifest = mapFiles.map((name) => ({
    name,
    title: toTitle(name),
    url: '/maps/' + encodeURIComponent(name),
  }));

  await writeFile(join(publicMapsDir, 'index.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`sync_assets: copied ${mapFiles.length} maps and icons into public/`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
