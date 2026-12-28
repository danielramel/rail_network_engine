import { Time } from '../time';
import type { PoseData } from '../geometry/pose';
import {
  GraphAdapter,
  type GraphNodeLinkData,
} from './graph_adapter';
import { GraphService } from './graph_service';
import { PathFinder } from './path_finder';
import { SignallingService } from './signalling_service';
import {
  StationRepository,
  type StationRepositoryData,
} from '../repositories/station_repository';
import {
  TimetableRepository,
} from '../repositories/timetable_repository';
import {
  TrainRepository,
  type TrainRepositoryData,
} from '../repositories/train_repository';
import { SignalRepository } from '../repositories/signal_repository';
import type { TimetableData } from '../timetable';

export interface RailwaySystemData {
  graph: GraphNodeLinkData;
  station_repository: StationRepositoryData;
  signal_repository: PoseData[];
  timetable_repository: TimetableData[];
  train_repository: TrainRepositoryData;
}

export class RailwaySystem {
  private _is_saved = true;
  private _modified_subscribers: Array<() => void> = [];
  time = new Time();
  private _graph_adapter: GraphAdapter;
  private _graph_service: GraphService;
  private _signal_repository: SignalRepository;
  private _station_repository: StationRepository;
  private _timetable_repository: TimetableRepository;
  private _train_repository: TrainRepository;
  private _pathfinder: PathFinder;
  private _signalling_service: SignallingService;

  declare routes: {
    return_start_time(timetable_code: string, start_time: number): void;
  };

  constructor() {
    this._graph_adapter = new GraphAdapter(() => this.mark_modified());
    this._graph_service = new GraphService(this);
    this._signal_repository = new SignalRepository(this);
    this._station_repository = new StationRepository(this);
    this._timetable_repository = new TimetableRepository(this);
    this._train_repository = new TrainRepository(this);
    this._pathfinder = new PathFinder(this);
    this._signalling_service = new SignallingService(this);
  }

  mark_modified(): void {
    this._is_saved = false;
    for (const callback of this._modified_subscribers) {
      callback();
    }
  }

  subscribe_to_modifications(callback: () => void): void {
    this._modified_subscribers.push(callback);
  }

  get is_saved(): boolean {
    return this._is_saved;
  }

  mark_as_saved(): void {
    this._is_saved = true;
  }

  get graph(): GraphAdapter {
    return this._graph_adapter;
  }

  get graph_service(): GraphService {
    return this._graph_service;
  }

  get signals(): SignalRepository {
    return this._signal_repository;
  }

  get timetables(): TimetableRepository {
    return this._timetable_repository;
  }

  get stations(): StationRepository {
    return this._station_repository;
  }

  get trains(): TrainRepository {
    return this._train_repository;
  }

  get pathfinder(): PathFinder {
    return this._pathfinder;
  }

  get signalling(): SignallingService {
    return this._signalling_service;
  }

  tick(): void {
    for (const train of this._train_repository.all()) {
      train.tick();
    }
  }

  to_dict(): RailwaySystemData {
    return {
      graph: this._graph_adapter.to_dict(),
      station_repository: this._station_repository.to_dict(),
      signal_repository: this._signal_repository.to_dict(),
      timetable_repository: this._timetable_repository.to_dict(),
      train_repository: this._train_repository.to_dict(),
    };
  }

  replace_from_dict(data: RailwaySystemData): void {
    const copied = JSON.parse(
      JSON.stringify(data),
    ) as RailwaySystemData;
    try {
      this._graph_adapter = GraphAdapter.from_dict(
        copied.graph,
        () => this.mark_modified(),
      );
      const station_data = copied.station_repository;
      if (
        station_data.stations !== null &&
        typeof station_data.stations === 'object' &&
        !Array.isArray(station_data.stations)
      ) {
        // Python iterates dict keys and passes each string key to
        // Station.from_dict, which fails with a TypeError.
        for (const _key of Object.keys(station_data.stations)) {
          throw new TypeError(
            "string indices must be integers, not 'str'",
          );
        }
      }
      this._station_repository = StationRepository.from_dict(
        this,
        copied.station_repository,
      );
      this._signal_repository = SignalRepository.from_dict(
        this,
        copied.signal_repository,
      );
      this._timetable_repository = TimetableRepository.from_dict(
        this,
        copied.timetable_repository,
      );
      this._train_repository = TrainRepository.from_dict(
        this,
        copied.train_repository,
      );
    } catch (error) {
      // All repositories reset if any one fails
      this._graph_adapter = new GraphAdapter(() => this.mark_modified());
      this._station_repository = new StationRepository(this);
      this._signal_repository = new SignalRepository(this);
      this._timetable_repository = new TimetableRepository(this);
      this._train_repository = new TrainRepository(this);
      throw error;
    }

    this.mark_as_saved();
  }
}
