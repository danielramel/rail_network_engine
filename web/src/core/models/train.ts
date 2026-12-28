import { Config } from '../config/config';
import { Edge, type EdgeData } from './geometry/edge';
import { Pose } from './geometry/pose';
import type { Rail } from './rail';
import type { Signal } from './signal';
import type { Schedule } from './schedule';
import { TrainConfig, type TrainConfigData } from './train_config';
import type { RailwaySystem } from './railway/railway_system';

export const DT = 1 / Config.FPS;

export interface TrainData {
  id: number | null;
  path: EdgeData[];
  config: TrainConfigData;
  _path_distance: number;
}

export class Train {
  id: number | null = null;
  path: Rail[] = [];
  _railway: RailwaySystem;
  config: TrainConfig;
  speed = 0.0;
  schedule: Schedule | null = null;
  live = false;
  _path_distance = 0.0;
  _occupied_edge_count_cache: number | null = null;
  _release_unsubscribe: (() => void) | null = null;
  _speed_profile: number[] = [];
  _routed_to_station_ahead = false;
  _stop_time_counter = 0.0;

  constructor(edges: Edge[], railway: RailwaySystem, config: TrainConfig) {
    this._railway = railway;
    this.config = config.copy();
    this._speed_profile = [];
    this.path = edges.map((edge) => this._railway.graph.get_rail(edge));
    this._path_distance =
      this.get_distance_until_next_edge() - Config.TRAIN_SAFETY_BUFFER;

    if (this._path_distance < 0.0) {
      this._path_distance += this.path[0].length;
    }
  }

  tick(): void {
    if (!this.live) {
      return;
    }

    const distance_until_next_edge = this.get_distance_until_next_edge();
    const speed_due_to_braking = this.get_max_speed(
      distance_until_next_edge,
      this._speed_profile[this._speed_profile.length - 1],
    );
    const speed_with_acc = this.speed + (this.config.acceleration as number) * DT;
    const speed_due_to_tracks = Math.min(
      ...this.path
        .slice(0, this._occupied_edge_count)
        .map((rail) => rail.speed),
    );
    this.speed = Math.min(speed_due_to_braking, speed_with_acc, speed_due_to_tracks);

    if (this.speed === 0.0) {
      if (this._routed_to_station_ahead) {
        // train is stopped at station
        this._stop_time_counter += DT;
        const dep_time = (this.schedule as Schedule).get_departure_time();
        if (dep_time === null) {
          this.shutdown();
          this.schedule = null;
        }
        if (
          dep_time !== null &&
          dep_time <= this._railway.time.in_minutes() &&
          this._stop_time_counter >= Config.MIN_TRAIN_STOP_TIME
        ) {
          if (this.path.length === this._occupied_edge_count) {
            // no more path ahead, stay stopped
            return;
          }
          this._routed_to_station_ahead = false;
          (this.schedule as Schedule).depart_station();
          this.compute_speed_profile();
          this._stop_time_counter = 0.0;
        }
      }
      return;
    }

    const travel_distance =
      (this.speed * DT -
        (this.config.deceleration as number) * DT * DT / 2) /
      3.6;
    if (distance_until_next_edge < travel_distance) {
      this._speed_profile.pop();
      this._railway.signalling.reached(
        this.path[this._occupied_edge_count].edge,
      );
    }

    this._occupied_edge_count_cache = null;
    this._path_distance += travel_distance;

    const first_edge_length = this.path[0].length;
    if (this._path_distance >= first_edge_length) {
      this._path_distance -= first_edge_length;
      const passed_rail = this.path.shift() as Rail;
      this._railway.signalling.passed(passed_rail.edge);
    }
  }

  start(): void {
    this.live = true;
    this.set_initial_path();
    this.compute_speed_profile();
  }

  set_initial_path(): void {
    const [path, signal] = this._railway.signalling.set_initial_path(
      this.get_locomotive_pose(),
    );
    this.path = this.path.concat(
      path.map((edge) => this._railway.graph.get_rail(edge)),
    );
    if (signal === null) {
      return;
    }
    this.extend_path(signal);
  }

  signal_released(signal: Signal): void {
    if (this._release_unsubscribe !== null) {
      this._release_unsubscribe();
    }
    this.extend_path(signal);
    this.compute_speed_profile();
  }

  extend_path(signal: Signal): void {
    let current = signal;
    while (current.next_signal !== null) {
      this.path = this.path.concat(
        current.path.map((edge) => this._railway.graph.get_rail(edge)),
      );
      current.subscribe_drop(() => this.signal_dropped());
      current = current.next_signal;
    }
    this._release_unsubscribe = current.subscribe_release((next) =>
      this.signal_released(next),
    );
  }

  signal_dropped(): void {
    if (this._release_unsubscribe !== null) {
      this._release_unsubscribe();
    }
    this._railway.signalling.release_path(
      this.path.slice(this._occupied_edge_count).map((rail) => rail.edge),
    );
    this.path = this.path.slice(0, this._occupied_edge_count);
    this._routed_to_station_ahead = false;
    this.set_initial_path();
    this.compute_speed_profile();
  }

  reverse(): void {
    this._path_distance = this.get_distance_until_next_edge();
    this.path = this.path
      .slice()
      .reverse()
      .map((rail) => rail.reversed());
  }

  shutdown(): void {
    this.live = false;
    this._railway.signalling.release_path(
      this.path.slice(this._occupied_edge_count).map((rail) => rail.edge),
    );
    this.path = this.path.slice(0, this._occupied_edge_count);
    this._routed_to_station_ahead = false;
    if (this._release_unsubscribe !== null) {
      this._release_unsubscribe();
    }
  }

  compute_speed_profile(): void {
    if (this._routed_to_station_ahead) {
      return;
    }
    this._speed_profile = [];
    let speed = 0.0;
    const start_index = this._occupied_edge_count - 1;
    for (const rail of this.path.slice(start_index).reverse()) {
      if (
        !this._routed_to_station_ahead &&
        this._railway.stations.is_edge_platform(rail.edge)
      ) {
        const station_id = this._railway.stations.get_edge_station(rail.edge);
        if (
          this.schedule !== null &&
          station_id === this.schedule.get_next_station().id
        ) {
          this._routed_to_station_ahead = true;
          speed = 0.0;
        }
      }
      // add the speed at the end of this rail
      this._speed_profile.push(speed);
      speed = Math.min(rail.speed, this.get_max_speed(rail.length, speed));
    }
  }

  get_max_speed(distance: number, speed: number): number {
    if (distance <= 0.1) {
      return speed;
    }
    const deceleration = this.config.deceleration as number;
    return (
      ((speed / 3.6) ** 2 + 2 * distance * (deceleration / 3.6)) ** 0.5 *
      3.6
    );
  }

  get_locomotive_pose(): Pose {
    return Pose.from_edge(
      this.path[this._occupied_edge_count - 1].edge,
    );
  }

  set_schedule(schedule: Schedule): void {
    if (this.schedule !== null) {
      this._railway.routes.return_start_time(
        this.schedule.timetable_code,
        schedule.stops[0].departure_time as number,
      );
    }
    this.schedule = schedule;
  }

  remove_schedule(): void {
    if (this.schedule !== null) {
      this._railway.timetables.return_start_time(
        this.schedule.timetable_code,
        this.schedule.stops[0].departure_time as number,
      );
    }
    this.schedule = null;
  }

  get _occupied_edge_count(): number {
    if (this._occupied_edge_count_cache !== null) {
      return this._occupied_edge_count_cache;
    }

    let remaining = this.config.total_length + this._path_distance;
    let count = 0;
    while (remaining > 0) {
      remaining -= this.path[count].length;
      count += 1;
    }

    this._occupied_edge_count_cache = count;
    return count;
  }

  get_occupied_rails(): Rail[] {
    return this.path.slice(0, this._occupied_edge_count);
  }

  occupies_edge(edge: Edge): boolean {
    return this.path
      .slice(0, this._occupied_edge_count)
      .some((rail) => rail.edge.equals(edge));
  }

  get_distance_until_next_edge(): number {
    let remaining = this.config.total_length + this._path_distance;
    let i = 0;
    while (remaining - this.path[i].length > 0) {
      remaining -= this.path[i].length;
      i += 1;
    }
    return this.path[i].length - remaining;
  }

  is_late(): boolean {
    if (this.schedule === null) {
      return false;
    }
    if (
      this._stop_time_counter > 0.0 ||
      this.schedule.index === 0
    ) {
      return (
        (this.schedule.get_departure_time() as number) <=
        this._railway.time.in_minutes()
      );
    }
    const arrival_time = this.schedule.get_arrival_time() as number;
    return arrival_time <= this._railway.time.in_minutes();
  }

  to_dict(): TrainData {
    return {
      id: this.id,
      path: this.path.map((rail) => rail.edge.to_dict()),
      config: this.config.to_dict(),
      _path_distance: this._path_distance,
    };
  }

  static from_dict(data: TrainData, railway: RailwaySystem): Train {
    const edges = data.path.map((edge_data) => Edge.from_dict(edge_data));
    const config = TrainConfig.from_dict(data.config);
    const train = new Train(edges, railway, config);
    train.id = data.id;
    train._path_distance = data._path_distance;
    return train;
  }
}
