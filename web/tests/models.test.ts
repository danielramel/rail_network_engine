import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Time } from '../src/core/models/time';
import { Node } from '../src/core/models/geometry/node';
import { Edge } from '../src/core/models/geometry/edge';
import { Direction } from '../src/core/models/geometry/direction';
import { Pose } from '../src/core/models/geometry/pose';
import { Station } from '../src/core/models/station';
import { Signal } from '../src/core/models/signal';
import { Schedule } from '../src/core/models/schedule';
import { Timetable, type TimetableData } from '../src/core/models/timetable';
import { TrainConfig } from '../src/core/models/train_config';
import { GraphAdapter } from '../src/core/models/railway/graph_adapter';
import { StationRepository } from '../src/core/models/repositories/station_repository';
import { SignalRepository } from '../src/core/models/repositories/signal_repository';
import { TimetableRepository } from '../src/core/models/repositories/timetable_repository';

interface OperationsFixture {
  time: {
    after_add_86399_5: { current_time: number; hms: [string, string, string] };
    hms_3661_9: [string, string, string];
    hms_after_set: [string, string, string];
    in_minutes_after_set: number;
    initial_hms: [string, string, string];
    set_04_49: { ok: boolean; value: boolean };
    set_invalid: { ok: boolean; value: boolean };
  };
  timetable: {
    get_full_travel_time: number;
    schedule_after_depart: {
      arrival_time: number;
      departure_time: number;
      index: number;
      next_station: string;
      remaining_stops: Array<Record<string, string>>;
    };
    schedule_initial: {
      arrival_time_initial: null;
      color: string;
      departure_time_initial: number;
      index: number;
      next_station: string;
      remaining_stops: Array<Record<string, string>>;
      stops: Array<{
        arrival_time: number | null;
        departure_time: number | null;
        station: string;
      }>;
      timetable_code: string;
    };
    start_times_after_create: number[];
    start_times_before: number[];
    to_dict: TimetableData;
  };
}

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/operations.json', import.meta.url)),
    'utf8',
  ),
) as OperationsFixture;

function buildFixtureStations(): { alpha: Station; beta: Station; gamma: Station } {
  return {
    alpha: new Station('Alpha', new Node(0, 0), 1),
    beta: new Station('Beta', new Node(10, 0), 2),
    gamma: new Station('Gamma', new Node(20, 0), 3),
  };
}

function buildFixtureTimetable(): Timetable {
  const { alpha, beta, gamma } = buildFixtureStations();
  return new Timetable('T1', 'GREEN', 420, 540, 60, [], [
    { station: alpha, travel_time: null, stop_time: null },
    { station: beta, travel_time: 5, stop_time: 2 },
    { station: gamma, travel_time: 4, stop_time: null },
  ]);
}

describe('Time', () => {
  it('matches HMS, parse and minute fixture vectors', () => {
    const time = new Time();
    expect(time.get_hms()).toEqual(fixture.time.initial_hms);

    expect(time.set_time_from_string('04:49')).toBe(fixture.time.set_04_49.value);
    expect(time.get_hms()).toEqual(fixture.time.hms_after_set);
    expect(time.in_minutes()).toBe(fixture.time.in_minutes_after_set);

    expect(time.set_time_from_string('not-a-time')).toBe(fixture.time.set_invalid.value);
    expect(time.get_hms()).toEqual(fixture.time.hms_after_set);

    time.current_time = 3661.9;
    expect(time.get_hms()).toEqual(fixture.time.hms_3661_9);

    time.current_time = 86399;
    time.add(0.5);
    expect(time.current_time).toBe(fixture.time.after_add_86399_5.current_time);
    expect(time.get_hms()).toEqual(fixture.time.after_add_86399_5.hms);
  });

  it('wraps around 24 hours using Python modulo semantics', () => {
    const time = new Time();
    time.set_time_from_string('23:59');
    time.add(120);
    expect(time.get_hms()).toEqual(['0', '1', '0']);
    expect(time.current_time).toBe(60);

    time.current_time = 0;
    time.add(-1);
    expect(time.current_time).toBe(86399);
    expect(time.get_hms()).toEqual(['23', '59', '59']);
  });

  it('rejects malformed strings without changing current_time', () => {
    const time = new Time();
    time.set_time_from_string('05:15');
    expect(time.set_time_from_string('1:2:3')).toBe(false);
    expect(time.set_time_from_string('1.5:20')).toBe(false);
    expect(time.get_hms()).toEqual(['5', '15', '0']);
  });
});

describe('Timetable and Schedule', () => {
  it('serializes, computes start times and travel time', () => {
    const timetable = buildFixtureTimetable();
    expect(timetable.to_dict()).toEqual(fixture.timetable.to_dict);
    expect(timetable.get_full_travel_time()).toBe(fixture.timetable.get_full_travel_time);

    expect(timetable.start_times).toEqual([]);
    timetable.calculate_start_times();
    expect(timetable.start_times).toEqual(fixture.timetable.start_times_before);
  });

  it('creates schedules matching initial and departed fixture states', () => {
    const timetable = buildFixtureTimetable();
    timetable.calculate_start_times();
    const schedule = timetable.create_schedule(420);
    expect(schedule).toBeInstanceOf(Schedule);
    expect(timetable.start_times).toEqual(fixture.timetable.start_times_after_create);

    const initial = fixture.timetable.schedule_initial;
    expect(schedule.timetable_code).toBe(initial.timetable_code);
    expect(schedule.color).toBe(initial.color);
    expect(schedule.index).toBe(initial.index);
    expect(schedule.get_arrival_time()).toBe(initial.arrival_time_initial);
    expect(schedule.get_departure_time()).toBe(initial.departure_time_initial);
    expect(schedule.get_next_station().name).toBe(initial.next_station);
    expect(
      schedule.stops.map((stop) => ({
        station: stop.station.name,
        arrival_time: stop.arrival_time,
        departure_time: stop.departure_time,
      })),
    ).toEqual(initial.stops);
    expect(schedule.get_remaining_stops()).toEqual(initial.remaining_stops);

    schedule.depart_station();
    const after = fixture.timetable.schedule_after_depart;
    expect(schedule.index).toBe(after.index);
    expect(schedule.get_arrival_time()).toBe(after.arrival_time);
    expect(schedule.get_departure_time()).toBe(after.departure_time);
    expect(schedule.get_next_station().name).toBe(after.next_station);
    expect(schedule.get_remaining_stops()).toEqual(after.remaining_stops);
  });

  it('deserializes, removes stations and removes consumed start times', () => {
    const { alpha, beta, gamma } = buildFixtureStations();
    const stations = new Map<number, Station>([
      [1, alpha],
      [2, beta],
      [3, gamma],
    ]);
    const railway = { stations: { get: (id: number) => stations.get(id) as Station } };
    const timetable = Timetable.from_dict(fixture.timetable.to_dict, railway);
    expect(timetable.to_dict()).toEqual(fixture.timetable.to_dict);
    expect(timetable.stops.map((stop) => stop.station.name)).toEqual(['Alpha', 'Beta', 'Gamma']);
    expect(timetable.start_times).toEqual([]);

    timetable.remove_station_from_stops(2);
    expect(timetable.to_dict().stops.map((stop) => stop.id)).toEqual([1, 3]);

    timetable.calculate_start_times();
    expect(() => timetable.create_schedule(999)).toThrow();
  });
});

describe('TrainConfig', () => {
  it('matches defaults, length, copy and dict roundtrip', () => {
    const config = new TrainConfig();
    expect(config.to_dict()).toEqual({
      car_count: 6,
      acceleration_in_m_s2: 1.2,
      deceleration_in_m_s2: 1.4,
      max_speed: 160,
      acceleration: null,
      deceleration: null,
    });
    expect(config.total_length).toBe(175);
    expect(TrainConfig.from_dict(config.to_dict()).to_dict()).toEqual(config.to_dict());

    const copy = config.copy();
    expect(copy.car_count).toBe(6);
    expect(copy.acceleration).toBeCloseTo(4.32, 10);
    expect(copy.deceleration).toBeCloseTo(5.04, 10);
    expect(copy.total_length).toBe(175);

    const loaded = TrainConfig.from_dict({
      car_count: 4,
      acceleration_in_m_s2: 1.0,
      deceleration_in_m_s2: 1.5,
      max_speed: 120,
      acceleration: 3.6,
      deceleration: 5.4,
    });
    expect(loaded.total_length).toBe(115);
    expect(loaded.to_dict().acceleration).toBe(3.6);
  });
});

describe('Station', () => {
  it('serializes platforms with normalized edge equality', () => {
    const station = new Station('Alpha', new Node(0, 0), 1);
    const e1 = new Edge(new Node(0, 0), new Node(1, 0));
    const e2 = new Edge(new Node(1, 0), new Node(2, 0));
    station.platforms.add(new Set([e1, e2]));
    station.platforms.add(new Set([e2.reversed(), e1.reversed()]));
    expect(station.platforms.size).toBe(1);

    const data = station.to_dict();
    expect(data).toEqual({
      id: 1,
      name: 'Alpha',
      node: { x: 0, y: 0, level: 0 },
      platforms: [[e1.to_dict(), e2.to_dict()]],
    });
    expect(Station.from_dict(data).to_dict()).toEqual(data);
    expect(station.platforms.has([e2, e1])).toBe(true);
  });
});

describe('Signal', () => {
  it('serializes pose data and legacy from_dict shape', () => {
    const pose = new Pose(new Node(1, 2), new Direction(1, 0));
    const signal = new Signal(pose);
    expect(signal.to_dict()).toEqual({ pose: pose.to_dict() });
    expect(signal.direction.equals(pose.direction)).toBe(true);
    expect(signal.node.equals(pose.node)).toBe(true);

    const loaded = Signal.from_dict({ pose: { pose: pose.to_dict() } });
    expect(loaded.pose.equals(pose)).toBe(true);
  });

  it('handles subscribers, connect, passed, drop, reached and reset', () => {
    const signal = new Signal(new Pose(new Node(1, 2), new Direction(1, 0)));
    const next = new Signal(new Pose(new Node(2, 2), new Direction(1, 0)));
    const edge = new Edge(new Node(1, 2), new Node(2, 2));

    const release_calls: Signal[] = [];
    const unsubscribe_release = signal.subscribe_release((item) => release_calls.push(item));
    signal.connect([edge], next);
    expect(release_calls).toEqual([signal]);
    expect(signal.next_signal).toBe(next);
    expect(signal.path).toEqual([edge]);

    unsubscribe_release();
    signal.connect([], next);
    expect(release_calls).toHaveLength(1);

    let passed_count = 0;
    const unsubscribe_passed = signal.passed_subscribe(() => {
      passed_count += 1;
    });
    signal.passed();
    expect(passed_count).toBe(1);
    unsubscribe_passed();
    signal.passed();
    expect(passed_count).toBe(1);

    let drop_count = 0;
    signal.subscribe_drop(() => {
      drop_count += 1;
    });
    signal.connect([edge], next);
    signal.drop();
    expect(drop_count).toBe(1);
    expect(signal.next_signal).toBeNull();
    expect(signal.path).toEqual([]);
    signal.drop();
    expect(drop_count).toBe(1);

    signal.connect([edge], next);
    const unsubscribe_reached = signal.subscribe_release(() => undefined);
    signal.reached();
    expect(signal.next_signal).toBeNull();
    expect(signal.path).toEqual([]);
    expect(signal._release_subscriber).toBeNull();
    expect(unsubscribe_reached).toBeTypeOf('function');

    signal.connect([edge], next);
    signal.subscribe_drop(() => undefined);
    signal.passed_subscribe(() => undefined);
    signal.reset();
    expect(signal.next_signal).toBeNull();
    expect(signal.path).toEqual([]);
    expect(signal._release_subscriber).toBeNull();
    expect(signal._passed_subscriber).toBeNull();
    expect(signal._drop_subscriber).toBeNull();
  });
});

class FakeRailway {
  graph: GraphAdapter;
  stations: StationRepository;
  timetables: TimetableRepository;
  signal_repository: SignalRepository;
  mark_count = 0;

  constructor() {
    this.graph = new GraphAdapter(() => this.mark_modified());
    this.stations = new StationRepository(this);
    this.timetables = new TimetableRepository(this);
    this.signal_repository = new SignalRepository(this);
  }

  mark_modified(): void {
    this.mark_count += 1;
  }
}

describe('repositories', () => {
  it('manages stations, platforms and serialization', () => {
    const railway = new FakeRailway();
    const n0 = new Node(0, 0);
    const n1 = new Node(1, 0);
    const n2 = new Node(2, 0);
    railway.graph.add_node(n0);
    railway.graph.add_node(n1);
    railway.graph.add_node(n2);
    const e1 = new Edge(n0, n1);
    const e2 = new Edge(n1, n2);
    railway.graph.add_edge(n0, n1, 80, 50);
    railway.graph.add_edge(n1, n2, 80, 50);

    const station = railway.stations.add(n0, 'Alpha');
    expect(station).not.toBeNull();
    expect(station?.id).toBe(1);
    expect(railway.stations.add(n1, 'Alpha')).toBeNull();
    expect(railway.stations.get_by_node(n0)?.id).toBe(1);
    expect(railway.stations.get_by_name('Alpha')?.id).toBe(1);
    expect(railway.stations.all()).toHaveLength(1);
    expect(railway.stations.is_within_any(new Node(0, 0))).toBe(true);
    expect(railway.stations.is_within_any(new Node(50, 50))).toBe(false);
    expect(railway.stations.get(1)).toBe(station);
    expect(() => railway.stations.get(99)).toThrow();

    const marks_before = railway.mark_count;
    railway.stations.add_platform(1, new Set([e1, e2]));
    expect(railway.mark_count).toBeGreaterThan(marks_before);
    expect(railway.stations.is_edge_platform(e1)).toBe(true);
    expect(railway.stations.get_edge_station(e1)).toBe(1);
    expect(railway.stations.is_node_platform(n1)).toBe(true);
    expect(railway.stations.is_node_platform(n0)).toBe(false);
    expect(railway.stations.get_platform_at(n1)).toBe(1);
    expect(railway.stations.get_platform_from_edge(e1)).not.toBeNull();
    expect(station?.platforms.size).toBe(1);
    expect(railway.stations.get_middle_of_platform(station?.platforms.values().next().value as Set<Edge>)).toEqual(
      e2.midpoint(),
    );
    expect(railway.stations.platforms_middle_points(station as Station)).toEqual([e2.midpoint()]);

    const serialized = railway.stations.to_dict();
    expect(serialized.next_id).toBe(2);
    expect(serialized.stations).toHaveLength(1);
    expect(serialized.stations[0].id).toBe(1);

    const other = new FakeRailway();
    const loaded = StationRepository.from_dict(other, serialized);
    expect(loaded.to_dict()).toEqual(serialized);

    railway.stations.remove_platform_at(e1);
    expect(railway.stations.is_edge_platform(e1)).toBe(false);
    expect(railway.stations.is_node_platform(n1)).toBe(false);
    expect(station?.platforms.size).toBe(0);

    const timetable = buildFixtureTimetable();
    railway.timetables.all().push(timetable);
    railway.stations.remove_station_at(n0);
    expect(railway.stations.all()).toHaveLength(0);
    expect(timetable.to_dict().stops.map((stop) => stop.id)).toEqual([2, 3]);
  });

  it('manages signals and pose serialization', () => {
    const railway = new FakeRailway();
    const node = new Node(1, 2);
    railway.graph.add_node(node);
    const pose = new Pose(node, new Direction(1, 0));
    const repo = railway.signal_repository;

    expect(repo.has(node)).toBe(false);
    expect(repo.get(node)).toBeNull();
    repo.set(pose);
    expect(repo.has(node)).toBe(true);
    expect(repo.has_with_pose(pose)).toBe(true);
    expect(repo.has_with_pose(new Pose(node, new Direction(-1, 0)))).toBe(false);
    expect(repo.get(node)?.pose.equals(pose)).toBe(true);
    expect(repo.all()).toHaveLength(1);
    expect(repo.to_dict()).toEqual([pose.to_dict()]);

    const signal = repo.get(node) as Signal;
    const next = new Signal(new Pose(new Node(2, 2), new Direction(1, 0)));
    const edge = new Edge(node, new Node(2, 2));
    signal.connect([edge], next);
    repo.reset_all();
    expect(signal.next_signal).toBeNull();
    expect(signal.path).toEqual([]);

    const other = new FakeRailway();
    other.graph.add_node(node);
    const loaded = SignalRepository.from_dict(other, repo.to_dict());
    expect(loaded.to_dict()).toEqual([pose.to_dict()]);

    repo.remove(node);
    expect(repo.has(node)).toBe(false);
  });

  it('manages timetables and loading without modification notifications', () => {
    const railway = new FakeRailway();
    const { alpha, beta, gamma } = buildFixtureStations();
    railway.stations.add(new Node(0, 0), 'Alpha');
    railway.stations.add(new Node(10, 0), 'Beta');
    railway.stations.add(new Node(20, 0), 'Gamma');
    const timetable = Timetable.from_dict(fixture.timetable.to_dict, railway);
    const repo = railway.timetables;

    const before_add = railway.mark_count;
    repo.add(timetable);
    expect(railway.mark_count).toBe(before_add + 1);
    expect(repo.all()).toEqual([timetable]);
    expect(repo.get(0)).toBe(timetable);
    expect(repo.get(-1)).toBe(timetable);
    expect(() => repo.get(5)).toThrow();

    repo.calculate_start_times();
    expect(timetable.start_times).toEqual(fixture.timetable.start_times_before);
    repo.return_start_time('T1', 450);
    expect(timetable.start_times).toEqual([420, 450, 480, 540]);

    const data = repo.to_dict();
    expect(data).toEqual([fixture.timetable.to_dict]);

    const other = new FakeRailway();
    other.stations.add(new Node(0, 0), 'Alpha');
    other.stations.add(new Node(10, 0), 'Beta');
    other.stations.add(new Node(20, 0), 'Gamma');
    const before_load = other.mark_count;
    const loaded = TimetableRepository.from_dict(other, data);
    expect(other.mark_count).toBe(before_load);
    expect(loaded.to_dict()).toEqual(data);
    expect(loaded.all()[0].stops.map((stop) => stop.station.name)).toEqual([
      alpha.name,
      beta.name,
      gamma.name,
    ]);

    repo.remove_station_from_all(2);
    expect(timetable.to_dict().stops.map((stop) => stop.id)).toEqual([1, 3]);

    const before_remove = railway.mark_count;
    repo.remove(timetable);
    expect(railway.mark_count).toBe(before_remove + 1);
    expect(repo.all()).toHaveLength(0);
    expect(() => repo.remove(timetable)).toThrow();
  });
});
