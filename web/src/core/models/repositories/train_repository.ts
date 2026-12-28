import { Edge } from '../geometry/edge';
import { Train, type TrainData } from '../train';
import { TrainConfig } from '../train_config';
import type { RailwaySystem } from '../railway/railway_system';

export interface TrainRepositoryData {
  trains: TrainData[];
  next_id: number;
}

interface SavedTrainState {
  edges: Edge[];
  config: TrainConfig;
}

function compareEdges(first: Edge, second: Edge): number {
  const a_result = first.a.compareTo(second.a);
  if (a_result !== 0) {
    return a_result;
  }
  return first.b.compareTo(second.b);
}

export class TrainRepository {
  private _trains = new Map<number, Train>();
  private readonly _railway: RailwaySystem;
  private _next_id = 0;
  private _saved_states: Map<number, SavedTrainState> | null = null;

  constructor(railway: RailwaySystem) {
    this._railway = railway;
  }

  _generate_id(): number {
    this._next_id += 1;
    return this._next_id;
  }

  remove(train_id: number): void {
    this._trains.delete(train_id);
    this._railway.mark_modified();
  }

  get_train_on_edge(edge: Edge): number | null {
    for (const [train_id, train] of this._trains) {
      if (train.occupies_edge(edge)) {
        return train_id;
      }
    }
    return null;
  }

  all(): Train[] {
    return Array.from(this._trains.values());
  }

  get(train_id: number): Train {
    const train = this._trains.get(train_id);
    if (train === undefined) {
      throw new Error(`train not found: ${train_id}`);
    }
    return train;
  }

  add_to_repository(train: Train): number {
    const id = this._generate_id();
    train.id = id;
    this._trains.set(id, train);
    this._railway.mark_modified();
    return id;
  }

  create_train(edges: Iterable<Edge>, config: TrainConfig): Train {
    const sorted_edges = Array.from(edges)
      .sort(compareEdges)
      .map((edge) => edge.sorted());
    return new Train(sorted_edges, this._railway, config);
  }

  to_dict(): TrainRepositoryData {
    return {
      trains: Array.from(this._trains.values(), (train) => train.to_dict()),
      next_id: this._next_id,
    };
  }

  static from_dict(
    railway: RailwaySystem,
    data: TrainRepositoryData,
  ): TrainRepository {
    const instance = new TrainRepository(railway);
    for (const train_data of data.trains) {
      const train = Train.from_dict(train_data, railway);
      instance._trains.set(train.id as number, train);
    }

    instance._next_id = data.next_id;
    return instance;
  }

  save_state(): void {
    /** Save the current state of all trains to memory. */
    this._saved_states = new Map();
    for (const [train_id, train] of this._trains) {
      this._saved_states.set(train_id, {
        edges: train.path.map((rail) => rail.edge),
        config: train.config.copy(),
      });
    }
  }

  load_state(): void {
    /** Load the previously saved state of all trains from memory. */
    if (this._saved_states === null) {
      return;
    }
    this._trains.clear();
    for (const [train_id, state] of this._saved_states) {
      const train = new Train(state.edges, this._railway, state.config);
      train.id = train_id;
      this._trains.set(train_id, train);
    }
  }
}
