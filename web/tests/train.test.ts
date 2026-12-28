import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Config } from '../src/core/config/config';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Train } from '../src/core/models/train';
import { TrainConfig } from '../src/core/models/train_config';
import { RailwaySystem } from '../src/core/models/railway/railway_system';

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/operations.json', import.meta.url)),
    'utf8',
  ),
) as any;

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

function makeLine(count: number, speed = 100) {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, Config.SHORT_SECTION_LENGTH);
  return { railway, nodes };
}

function snapshot(train: Train) {
  return {
    id: train.id,
    live: train.live,
    speed: train.speed,
    path_distance: train._path_distance,
    path: train.path.map((rail) => rail.edge.to_dict()),
    occupied_rails: train.get_occupied_rails().map((rail) => rail.edge.to_dict()),
    distance_until_next_edge: train.get_distance_until_next_edge(),
    routed_to_station: train._routed_to_station_ahead,
    stop_time_counter: train._stop_time_counter,
    is_late: train.is_late(),
  };
}

describe('Train', () => {
  it('matches synthetic movement snapshots over 40 ticks', () => {
    const expected = fixture.train_simulation;
    const { railway, nodes } = makeLine(10, 100);
    const edges = Array.from(
      { length: 9 },
      (_, index) => new Edge(nodes[index], nodes[index + 1]),
    );
    const config = new TrainConfig(2);
    expectClose(
      {
        car_count: config.car_count,
        total_length: config.total_length,
        copy_acceleration: config.copy().acceleration,
        copy_deceleration: config.copy().deceleration,
        to_dict: config.to_dict(),
      },
      expected.config,
      'config',
    );

    const train = new Train(edges.slice(0, 8), railway, config);
    const trainId = railway.trains.add_to_repository(train);
    expect(trainId).toBe(expected.train_id);
    train.start();

    expectClose(snapshot(train), expected.initial, 'initial');
    const snapshots = new Map<number, any>(
      expected.snapshots.map((snapshotValue: any) => [snapshotValue.tick, snapshotValue]),
    );
    for (let tick = 1; tick <= 40; tick += 1) {
      train.tick();
      const expectedSnapshot = snapshots.get(tick);
      if (expectedSnapshot !== undefined) {
        const actual = { tick, ...snapshot(train) };
        expectClose(actual, expectedSnapshot, `tick_${tick}`);
      }
    }
  });

  it('creates trains from raw-sorted edges and keeps instance state isolated', () => {
    const firstLine = makeLine(6);
    const firstConfig = new TrainConfig(1);
    const train = firstLine.railway.trains.create_train(
      [
        new Edge(firstLine.nodes[5], firstLine.nodes[4]),
        new Edge(firstLine.nodes[0], firstLine.nodes[1]),
        new Edge(firstLine.nodes[1], firstLine.nodes[2]),
      ],
      firstConfig,
    );
    expect(train.path.map((rail) => rail.edge.to_dict())).toEqual([
      new Edge(firstLine.nodes[0], firstLine.nodes[1]).to_dict(),
      new Edge(firstLine.nodes[1], firstLine.nodes[2]).to_dict(),
      new Edge(firstLine.nodes[4], firstLine.nodes[5]).to_dict(),
    ]);
    expect(train.speed).toBe(0);
    expect(train.live).toBe(false);
    expect(train._speed_profile).toEqual([]);

    const secondLine = makeLine(6);
    const secondTrain = new Train(
      [new Edge(secondLine.nodes[0], secondLine.nodes[1])],
      secondLine.railway,
      new TrainConfig(1),
    );
    expect(secondTrain.speed).toBe(0);
    expect(secondTrain.live).toBe(false);
    expect(secondTrain._speed_profile).toEqual([]);
    expect(secondTrain.path).toHaveLength(1);
  });

  it('saves and loads train repository state per instance', () => {
    const { railway, nodes } = makeLine(4);
    const train = railway.trains.create_train(
      [
        new Edge(nodes[0], nodes[1]),
        new Edge(nodes[1], nodes[2]),
      ],
      new TrainConfig(1),
    );
    const trainId = railway.trains.add_to_repository(train);
    railway.trains.save_state();

    const otherRailway = new RailwaySystem();
    otherRailway.trains.load_state();
    expect(otherRailway.trains.all()).toHaveLength(0);

    railway.trains.remove(trainId);
    expect(railway.trains.all()).toHaveLength(0);
    railway.trains.load_state();
    expect(railway.trains.all()).toHaveLength(1);
    const restored = railway.trains.all()[0];
    expect(restored.id).toBe(trainId);
    expect(restored.path.map((rail) => rail.edge.to_dict())).toEqual(
      train.path.map((rail) => rail.edge.to_dict()),
    );
    expect(restored.config.car_count).toBe(1);
    expect(
      railway.trains.create_train(
        [new Edge(nodes[2], nodes[3])],
        new TrainConfig(1),
      ).path.map((rail) => rail.edge.to_dict()),
    ).toEqual([new Edge(nodes[2], nodes[3]).to_dict()]);
  });
});
