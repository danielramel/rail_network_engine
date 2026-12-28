import { Direction } from '../../../../../../core/models/geometry/direction';
import { Node } from '../../../../../../core/models/geometry/node';
import { Pose } from '../../../../../../core/models/geometry/pose';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';

export enum TrackTargetType {
  ANCHOR = 1,
  ANCHOR_SAME = 2,
  NO_PATH = 3,
  PATH = 4,
  BLOCKED = 5,
}

export class TrackTarget {
  kind: TrackTargetType;
  node: Node;
  found_path: Node[] | null;
  anchor: Pose | null;

  constructor(
    kind: TrackTargetType,
    node: Node,
    found_path: Node[] | null = null,
    anchor: Pose | null = null,
  ) {
    this.kind = kind;
    this.node = node;
    this.found_path = found_path;
    this.anchor = anchor;
  }
}

export function find_track_target(
  railway: RailwaySystem,
  world_pos: Position,
  construction_anchor: Pose | null,
): TrackTarget {
  const snapped = world_pos.snap_to_grid();

  if (railway.pathfinder.is_node_blocked(snapped)) {
    return new TrackTarget(TrackTargetType.BLOCKED, snapped);
  }

  if (construction_anchor === null) {
    if (railway.signals.has(snapped)) {
      const signal = railway.signals.get(snapped);
      return new TrackTarget(
        TrackTargetType.ANCHOR,
        snapped,
        null,
        (signal as NonNullable<typeof signal>).pose,
      );
    }
    return new TrackTarget(
      TrackTargetType.ANCHOR,
      snapped,
      null,
      new Pose(snapped, new Direction(0, 0)),
    );
  }

  if (
    snapped.x === construction_anchor.node.x &&
    snapped.y === construction_anchor.node.y
  ) {
    return new TrackTarget(TrackTargetType.ANCHOR_SAME, snapped);
  }

  const found_path = railway.pathfinder.find_grid_path(
    construction_anchor,
    snapped,
  );
  if (found_path === null) {
    return new TrackTarget(TrackTargetType.NO_PATH, snapped);
  }

  return new TrackTarget(
    TrackTargetType.PATH,
    snapped,
    found_path,
  );
}
