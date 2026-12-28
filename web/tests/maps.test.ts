import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RailwaySystem } from '../src/core/models/railway/railway_system';

const mapsFixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/maps.json', import.meta.url)),
    'utf8',
  ),
) as { maps: Record<string, any> };

const repositoryRoot = fileURLToPath(new URL('../..', import.meta.url));

type JsonObject = Record<string, any>;

function expectClose(actual: unknown, expected: unknown, path = ''): void {
  if (typeof expected === 'number' && typeof actual === 'number') {
    expect(Math.abs(actual - expected), path).toBeLessThanOrEqual(1e-9);
    return;
  }
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), path).toBe(true);
    const actualArray = actual as unknown[];
    expect(actualArray.length, `${path}.length`).toBe(expected.length);
    expected.forEach((value, index) => {
      expectClose(actualArray[index], value, `${path}[${index}]`);
    });
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    expect(actual !== null && typeof actual === 'object', path).toBe(true);
    const actualObject = actual as Record<string, unknown>;
    const expectedObject = expected as Record<string, unknown>;
    expect(Object.keys(actualObject).sort(), `${path}.keys`).toEqual(
      Object.keys(expectedObject).sort(),
    );
    for (const key of Object.keys(expectedObject)) {
      expectClose(actualObject[key], expectedObject[key], `${path}.${key}`);
    }
    return;
  }
  expect(actual, path).toEqual(expected);
}

function compareTuples(first: readonly number[], second: readonly number[]): number {
  for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
    const a = first[index] ?? 0;
    const b = second[index] ?? 0;
    if (a !== b) {
      return a < b ? -1 : 1;
    }
  }
  return 0;
}

function nodeTuple(node: JsonObject): [number, number, number] {
  return [node.x, node.y, node.level ?? 0];
}

function normalizeEdge(edge: JsonObject): JsonObject {
  const a = { ...edge.a };
  const b = { ...edge.b };
  if (compareTuples(nodeTuple(a), nodeTuple(b)) > 0) {
    return { ...edge, a: b, b: a };
  }
  return { ...edge };
}

function normalizePlatform(platform: JsonObject[]): JsonObject[] {
  return platform
    .map((edge) => normalizeEdge(edge))
    .sort((first, second) =>
      compareTuples(
        [...nodeTuple(first.a), ...nodeTuple(first.b)],
        [...nodeTuple(second.a), ...nodeTuple(second.b)],
      ),
    );
}

function pythonDefaultJson(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((entry) => pythonDefaultJson(entry)).join(', ')}]`;
  }
  const object = value as JsonObject;
  return `{${Object.keys(object)
    .sort()
    .map((key) => `${JSON.stringify(key)}: ${pythonDefaultJson(object[key])}`)
    .join(', ')}}`;
}

function normalizeSaved(data: JsonObject): JsonObject {
  const out = JSON.parse(JSON.stringify(data)) as JsonObject;
  const graph = out.graph;
  graph.nodes.sort((first: JsonObject, second: JsonObject) =>
    compareTuples(nodeTuple(first.id), nodeTuple(second.id)),
  );
  for (const edge of graph.edges) {
    if (compareTuples(nodeTuple(edge.source), nodeTuple(edge.target)) > 0) {
      const source = edge.source;
      edge.source = edge.target;
      edge.target = source;
    }
  }
  graph.edges.sort((first: JsonObject, second: JsonObject) =>
    compareTuples(
      [...nodeTuple(first.source), ...nodeTuple(first.target)],
      [...nodeTuple(second.source), ...nodeTuple(second.target)],
    ),
  );

  const stations = out.station_repository.stations;
  stations.sort((first: JsonObject, second: JsonObject) => first.id - second.id);
  for (const station of stations) {
    station.platforms = station.platforms
      .map((platform: JsonObject[]) => normalizePlatform(platform))
      .sort((first: JsonObject[], second: JsonObject[]) => {
        const firstKey = pythonDefaultJson(first);
        const secondKey = pythonDefaultJson(second);
        return firstKey < secondKey ? -1 : firstKey > secondKey ? 1 : 0;
      });
  }

  out.signal_repository.sort((first: JsonObject, second: JsonObject) =>
    compareTuples(
      [...nodeTuple(first.node), first.direction.x, first.direction.y],
      [...nodeTuple(second.node), second.direction.x, second.direction.y],
    ),
  );
  out.train_repository.trains.sort(
    (first: JsonObject, second: JsonObject) => first.id - second.id,
  );
  return out;
}

function canonicalStringify(value: unknown, key = ''): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') {
    if (key === '_path_distance' && Number.isInteger(value)) {
      return `${value}.0`;
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((entry) => canonicalStringify(entry)).join(',')}]`;
  }
  const object = value as JsonObject;
  return `{${Object.keys(object)
    .sort()
    .map((entryKey) => `${JSON.stringify(entryKey)}:${canonicalStringify(object[entryKey], entryKey)}`)
    .join(',')}}`;
}

function sha256Json(value: unknown): string {
  return createHash('sha256').update(canonicalStringify(value), 'utf8').digest('hex');
}

function summarizeRailway(railway: RailwaySystem) {
  const graph = railway.graph;
  const edges = graph.all_edges_with_data();
  const middle = railway.graph_service.get_graph_middle();
  const trains = railway.trains.all();
  return {
    nodes: graph.nodes.length,
    edges: graph.edges.length,
    stations: railway.stations.all().length,
    station_names: railway.stations.all().map((station) => station.name),
    signals: railway.signals.all().length,
    timetables: railway.timetables.all().length,
    timetable_codes: railway.timetables.all().map((timetable) => timetable.code),
    trains: trains.length,
    train_ids: trains
      .map((train) => train.id ?? 0)
      .sort((first, second) => first - second),
    junctions_count: railway.graph_service.junctions.length,
    graph_middle: { x: middle.x, y: middle.y },
    edge_speed_sum: edges.reduce(
      (sum, [, data]) => sum + (data.speed as number),
      0,
    ),
    edge_length_sum: edges.reduce(
      (sum, [, data]) => sum + (data.length as number),
      0,
    ),
    is_saved: railway.is_saved,
  };
}

describe('map files', () => {
  for (const [name, expected] of Object.entries(mapsFixture.maps)) {
    it(`${name} matches fixture load/roundtrip behavior`, () => {
      const raw = JSON.parse(
        readFileSync(resolve(repositoryRoot, 'maps', name), 'utf8'),
      ) as JsonObject;
      expect(Object.keys(raw).sort()).toEqual(expected.source_keys);
      expect({
        nodes: raw.graph?.nodes?.length ?? 0,
        edges: raw.graph?.edges?.length ?? 0,
        signals: raw.signal_repository?.length ?? 0,
        timetables: raw.timetable_repository?.length ?? 0,
        trains: raw.train_repository?.trains?.length ?? 0,
      }).toEqual(expected.source_counts);

      const railway = new RailwaySystem();
      if (!expected.load_ok) {
        let caught: unknown;
        try {
          railway.replace_from_dict(raw as any);
        } catch (error) {
          caught = error;
        }
        expect(caught).toBeInstanceOf(Error);
        expect((caught as Error).name).toBe(expected.error.error_type);
        expect((caught as Error).message).toBe(expected.error.error);
        expect(railway.graph.nodes).toHaveLength(0);
        expect(railway.stations.all()).toHaveLength(0);
        expect(railway.signals.all()).toHaveLength(0);
        expect(railway.timetables.all()).toHaveLength(0);
        expect(railway.trains.all()).toHaveLength(0);
        return;
      }

      const rawSnapshot = JSON.stringify(raw);
      expect(() => railway.replace_from_dict(raw as any)).not.toThrow();
      expect(JSON.stringify(raw)).toBe(rawSnapshot);
      expect(railway.is_saved).toBe(true);
      expectClose(summarizeRailway(railway), expected.summary, `${name}.summary`);

      const saved = railway.to_dict() as unknown as JsonObject;
      expect(Object.keys(saved)).toHaveLength(expected.save_key_count);
      const normalized = normalizeSaved(saved);
      expect(sha256Json(normalized)).toBe(expected.saved_sha256);

      const reloaded = new RailwaySystem();
      expect(() => reloaded.replace_from_dict(saved as any)).not.toThrow();
      expect(reloaded.is_saved).toBe(true);
      expectClose(summarizeRailway(reloaded), expected.summary, `${name}.reloaded`);
      expect(normalizeSaved(reloaded.to_dict() as unknown as JsonObject)).toEqual(
        normalized,
      );
    });
  }
});
