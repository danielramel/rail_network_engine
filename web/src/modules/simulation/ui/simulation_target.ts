import type { Edge } from '../../../core/models/geometry/edge';
import type { Node } from '../../../core/models/geometry/node';
import { Position } from '../../../core/models/geometry/position';
import { Signal } from '../../../core/models/signal';
import type { RailwaySystem } from '../../../core/models/railway/railway_system';

export enum SimulationTargetType {
  NODE = 1,
  TRAIN = 2,
  SIGNAL = 3,
  OUT_OF_BOUNDS = 4,
  NONE = 5,
}

export class SimulationTarget {
  kind: SimulationTargetType;
  train_id: number | null;
  signal: Signal | null;
  node: Node | null;

  constructor(
    kind: SimulationTargetType,
    train_id: number | null = null,
    signal: Signal | null = null,
    node: Node | null = null,
  ) {
    this.kind = kind;
    this.train_id = train_id;
    this.signal = signal;
    this.node = node;
  }
}

export function find_simulation_target(
  railway: RailwaySystem,
  world_pos: Position | null,
): SimulationTarget {
  if (world_pos === null) {
    return new SimulationTarget(SimulationTargetType.OUT_OF_BOUNDS);
  }
  const closest_edge = railway.graph_service.get_closest_edge(world_pos);
  const train_id = railway.trains.get_train_on_edge(
    closest_edge as Edge,
  );
  if (train_id) {
    return new SimulationTarget(
      SimulationTargetType.TRAIN,
      train_id,
    );
  }

  const snapped = world_pos.snap_to_grid();
  if (railway.signals.has(snapped)) {
    return new SimulationTarget(
      SimulationTargetType.SIGNAL,
      null,
      railway.signals.get(snapped),
    );
  }

  if (railway.graph.has_node(snapped)) {
    return new SimulationTarget(
      SimulationTargetType.NODE,
      null,
      null,
      snapped,
    );
  }

  return new SimulationTarget(
    SimulationTargetType.NONE,
    null,
    null,
    snapped,
  );
}
