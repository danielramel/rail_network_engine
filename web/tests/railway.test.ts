import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { Config } from '../src/core/config/config';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Station } from '../src/core/models/station';
import { Timetable } from '../src/core/models/timetable';
import { Train } from '../src/core/models/train';
import { TrainConfig } from '../src/core/models/train_config';
import { RailwaySystem, type RailwaySystemData } from '../src/core/models/railway/railway_system';

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/operations.json', import.meta.url)),
    'utf8',
  ),
) as any;

type JsonObject = Record<string, any>;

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

function makeLine(count: number, speed = 100) {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, Config.SHORT_SECTION_LENGTH);
  return { railway, nodes };
}

function buildSyntheticRailway(): RailwaySystem {
  const { railway } = makeLine(6, 90);
  const central = railway.stations.add(new Node(2, 0), 'Central') as Station;
  railway.stations.add_platform(central.id, [
    new Edge(new Node(1, 0), new Node(2, 0)),
    new Edge(new Node(2, 0), new Node(3, 0)),
  ]);
  railway.signals.set(new Pose(new Node(1, 0), new Direction(1, 0)));
  railway.signals.set(new Pose(new Node(4, 0), new Direction(1, 0)));
  const east = railway.stations.add(new Node(5, 0), 'East') as Station;
  const timetable = new Timetable('S1', 'BLUE', 480, 600, 30, [], [
    { station: central, travel_time: null, stop_time: null },
    { station: east, travel_time: 3, stop_time: null },
  ]);
  railway.timetables.add(timetable);
  const train = new Train(
    [new Edge(new Node(3, 0), new Node(4, 0)), new Edge(new Node(4, 0), new Node(5, 0))],
    railway,
    new TrainConfig(1),
  );
  railway.trains.add_to_repository(train);
  return railway;
}

describe('RailwaySystem', () => {
  it('matches the synthetic save/load fixture and canonical hash', () => {
    const expected = fixture.synthetic_save;
    const railway = buildSyntheticRailway();
    const rawSaved = railway.to_dict();
    expect(Object.keys(rawSaved).sort()).toEqual(expected.raw_keys);

    const normalized = normalizeSaved(rawSaved);
    expect(normalized).toEqual(expected.document);
    expect(sha256Json(normalized)).toBe(expected.normalized_sha256);

    const rawSnapshot = JSON.stringify(rawSaved);
    const loading = new RailwaySystem();
    loading.replace_from_dict(rawSaved);
    expect(JSON.stringify(rawSaved)).toBe(rawSnapshot);
    expect(loading.is_saved).toBe(true);
    expect(normalizeSaved(loading.to_dict())).toEqual(normalized);
    expect(expected.reloaded_matches).toBe(true);
    expect(loading.to_dict().train_repository.trains[0]._path_distance).toBe(25);
  });

  it('deep-copies loaded data and resets all repositories on failure', () => {
    const expected = fixture.synthetic_save;
    const populated = new RailwaySystem();
    populated.replace_from_dict(expected.document);
    expect(populated.graph.nodes.length).toBeGreaterThan(0);

    const input = JSON.parse(JSON.stringify(expected.document)) as JsonObject;
    const copy = new RailwaySystem();
    copy.replace_from_dict(input as unknown as RailwaySystemData);
    input.graph.nodes.length = 0;
    input.station_repository.stations.length = 0;
    expect(copy.graph.nodes.length).toBeGreaterThan(0);
    expect(copy.stations.all().length).toBe(2);

    expect(() => populated.replace_from_dict({} as any)).toThrow();
    expect(populated.graph.nodes).toHaveLength(0);
    expect(populated.graph.edges).toHaveLength(0);
    expect(populated.stations.all()).toHaveLength(0);
    expect(populated.signals.all()).toHaveLength(0);
    expect(populated.timetables.all()).toHaveLength(0);
    expect(populated.trains.all()).toHaveLength(0);
  });

  it('ticks all trains in the repository', () => {
    const { railway, nodes } = makeLine(6, 100);
    const train = new Train(
      [
        new Edge(nodes[0], nodes[1]),
        new Edge(nodes[1], nodes[2]),
      ],
      railway,
      new TrainConfig(1),
    );
    railway.trains.add_to_repository(train);
    train.start();
    railway.tick();
    expect(train.speed).toBeGreaterThan(0);
    expect(train.live).toBe(true);
  });
});
