import { Direction } from '../../../../../../core/models/geometry/direction';
import { Pose } from '../../../../../../core/models/geometry/pose';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';

export enum SignalTargetType {
  INVALID = 1,
  TOGGLE = 2,
  ADD = 3,
}

export class SignalTarget {
  kind: SignalTargetType;
  pose: Pose;
  message: string | null;

  constructor(
    kind: SignalTargetType,
    pose: Pose,
    message: string | null = null,
  ) {
    this.kind = kind;
    this.pose = pose;
    this.message = message;
  }
}

export function find_signal_target(
  railway: RailwaySystem,
  pos: Position,
): SignalTarget {
  const snapped = pos.snap_to_grid();
  const invalid_pose = new Pose(snapped, new Direction(1, 0));
  if (!railway.graph.has_node(snapped)) {
    return new SignalTarget(
      SignalTargetType.INVALID,
      invalid_pose,
      'No track at this position!',
    );
  }

  if (railway.graph_service.is_junction(snapped)) {
    return new SignalTarget(
      SignalTargetType.INVALID,
      invalid_pose,
      'Cannot place signal at junctions!',
    );
  }

  if (railway.graph_service.is_curve(snapped)) {
    return new SignalTarget(
      SignalTargetType.INVALID,
      invalid_pose,
      'Cannot place signal on curves!',
    );
  }

  if (railway.graph_service.is_tunnel_entry(snapped)) {
    return new SignalTarget(
      SignalTargetType.INVALID,
      invalid_pose,
      'Cannot place signal at tunnel entrances!',
    );
  }

  if (railway.stations.is_node_platform(snapped)) {
    return new SignalTarget(
      SignalTargetType.INVALID,
      invalid_pose,
      'Cannot place signal on platforms!',
    );
  }

  if (railway.signals.has(snapped)) {
    const signal = railway.signals.get(snapped);
    const toggle_direction = (signal as NonNullable<typeof signal>).direction.opposite();

    if (railway.graph.degree_at(snapped) < 2) {
      return new SignalTarget(
        SignalTargetType.INVALID,
        new Pose(snapped, toggle_direction),
        'Cannot toggle signals at dead ends!',
      );
    }

    return new SignalTarget(
      SignalTargetType.TOGGLE,
      new Pose(snapped, toggle_direction),
    );
  }

  // no signal at node -> preview toward first neighbor
  const neighbors = railway.graph
    .neighbors(snapped)
    .slice()
    .sort((first, second) => second.compareTo(first));

  let direction = snapped.direction_to(neighbors[0]);

  if (railway.graph.degree_at(snapped) === 1) {
    direction = direction.opposite();
  }

  return new SignalTarget(
    SignalTargetType.ADD,
    new Pose(snapped, direction),
  );
}
