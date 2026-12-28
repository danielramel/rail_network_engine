import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { TimeControlMode } from '../src/modules/simulation/models/simulation_state';

const fixturesDir = fileURLToPath(
  new URL('../../MIGRATION/fixtures/', import.meta.url),
);
const webDir = fileURLToPath(new URL('../', import.meta.url));

const expectedFixtureSections: Record<string, string[]> = {
  'geometry.json': [
    'direction',
    'edge',
    'node',
    'pose',
    'position',
    'python_math',
    'snap_to_grid',
  ],
  'config.json': [
    '_note',
    'color_from_speed',
    'colors',
    'config',
    'edge_action_order',
    'rail_reverse',
    'time_control_modes',
  ],
  'operations.json': [
    'graph_service',
    'pathfinder',
    'pathfinder_blocked',
    'signalling',
    'synthetic_save',
    'time',
    'timetable',
    'train_simulation',
  ],
  'interaction.json': [
    'camera',
    'signal_target',
    'simulation_target',
    'track_target',
  ],
  'maps.json': ['maps'],
};

function readFixture<T>(name: string): T {
  return JSON.parse(
    readFileSync(join(fixturesDir, name), 'utf8'),
  ) as T;
}

function listFilesRecursive(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      files.push(...listFilesRecursive(path));
    } else {
      files.push(path);
    }
  }
  return files;
}

describe('golden fixture parity', () => {
  it('contains exactly the documented fixture documents', () => {
    const files = readdirSync(fixturesDir)
      .filter((name) => name.endsWith('.json'))
      .sort();
    expect(files).toEqual(Object.keys(expectedFixtureSections).sort());

    const readme = readFileSync(join(fixturesDir, 'README.md'), 'utf8');
    for (const name of files) {
      expect(readme, `${name} documented in fixtures README`).toContain(name);
    }
  });

  it('keeps every expected fixture section populated', () => {
    for (const [file, sections] of Object.entries(expectedFixtureSections)) {
      const fixture = readFixture<Record<string, unknown>>(file);
      expect(Object.keys(fixture).sort(), `${file} top-level keys`).toEqual(
        [...sections].sort(),
      );
      for (const section of sections) {
        const value = fixture[section];
        expect(value, `${file}:${section}`).not.toBeNull();
        expect(value, `${file}:${section}`).not.toBeUndefined();
        if (Array.isArray(value)) {
          expect(value.length, `${file}:${section} entries`).toBeGreaterThan(0);
        } else if (typeof value === 'string') {
          expect(value.length, `${file}:${section} text`).toBeGreaterThan(0);
        } else if (typeof value === 'object') {
          expect(
            Object.keys(value as Record<string, unknown>).length,
            `${file}:${section} keys`,
          ).toBeGreaterThan(0);
        }
      }
    }
  });

  it('matches TimeControlMode values against config fixture', () => {
    const fixture = readFixture<{
      time_control_modes: Record<string, number>;
    }>('config.json');
    expect({
      PAUSE: TimeControlMode.PAUSE,
      PLAY: TimeControlMode.PLAY,
      FAST_FORWARD: TimeControlMode.FAST_FORWARD,
      SUPER_FAST_FORWARD: TimeControlMode.SUPER_FAST_FORWARD,
    }).toEqual(fixture.time_control_modes);
  });

  it('records the legacy Krakow map as an expected load failure', () => {
    const fixture = readFixture<{
      maps: Record<
        string,
        {
          load_ok: boolean;
          error?: { ok?: boolean; error_type?: string; error?: string };
        }
      >;
    }>('maps.json');
    expect(Object.keys(fixture.maps)).toHaveLength(11);
    const krakow = fixture.maps['Krakow.json'];
    expect(krakow).toBeDefined();
    expect(krakow.load_ok).toBe(false);
    expect(krakow.error?.ok).toBe(false);
    expect(krakow.error?.error_type).toBeTruthy();
    expect(krakow.error?.error).toBeTruthy();
    for (const [name, entry] of Object.entries(fixture.maps)) {
      if (name !== 'Krakow.json') {
        expect(entry.load_ok, `${name} load_ok`).toBe(true);
      }
    }
  });

  it('has no forbidden desktop/graph library references in sources', () => {
    const forbidden = /pygame|PyQt6|tkinter|networkx|webgl|pixi/i;
    const files = [
      ...listFilesRecursive(join(webDir, 'src')),
      ...listFilesRecursive(join(webDir, 'scripts')),
    ];
    const matches: string[] = [];
    for (const file of files) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        if (forbidden.test(line)) {
          matches.push(`${relative(webDir, file)}:${index + 1}: ${line.trim()}`);
        }
      });
    }
    expect(matches).toEqual([]);
  });
});
