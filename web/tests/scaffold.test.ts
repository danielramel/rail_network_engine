import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const manifestPath = `${publicDir}maps/index.json`;

interface ManifestEntry {
  name: string;
  title: string;
  url: string;
}

function readManifest(): ManifestEntry[] {
  return JSON.parse(readFileSync(manifestPath, 'utf8')) as ManifestEntry[];
}

describe('synced assets', () => {
  it('copies the map manifest with all 11 maps', () => {
    const manifest = readManifest();
    expect(manifest).toHaveLength(11);
  });

  it('encodes the accented map name and URL', () => {
    const manifest = readManifest();
    const entry = manifest.find((item) => item.name === '142 felújított.json');
    expect(entry).toBeDefined();
    expect(entry?.title).toBe('142 Felújított');
    expect(entry?.url).toBe('/maps/142%20fel%C3%BAj%C3%ADtott.json');
  });

  it('title-cases names with Python str.title() semantics', () => {
    const manifest = readManifest();
    const titles = Object.fromEntries(manifest.map((item) => [item.name, item.title]));
    expect(titles['Duna-alagút.json']).toBe('Duna-Alagút');
    expect(titles['30a.json']).toBe('30A');
    expect(titles['Budapest-Esztergom.json']).toBe('Budapest-Esztergom');
    expect(titles['kelenfold 2.json']).toBe('Kelenfold 2');
  });

  it('is sorted by name and maps every url to an existing file', () => {
    const manifest = readManifest();
    const names = manifest.map((item) => item.name);
    expect(names).toEqual([...names].sort());

    for (const entry of manifest) {
      expect(entry.url.startsWith('/maps/')).toBe(true);
      const filename = decodeURIComponent(entry.url.slice('/maps/'.length));
      expect(existsSync(`${publicDir}maps/${filename}`)).toBe(true);
    }
  });

  it('copies icons preserving subfolders', () => {
    expect(existsSync(`${publicDir}icons/construction/rail.png`)).toBe(true);
    expect(existsSync(`${publicDir}icons/simulation/play.png`)).toBe(true);
    expect(existsSync(`${publicDir}icons/train_placement/place_train.png`)).toBe(true);
    expect(existsSync(`${publicDir}icons/construction.png`)).toBe(true);
  });
});
