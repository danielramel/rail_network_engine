import { Node } from '../../../../../../core/models/geometry/node';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import { Station } from '../../../../../../core/models/station';

export enum StationTargetType {
  VALID = 1,
  HOVERED = 2,
  BLOCKED = 3,
}

export class StationTarget {
  kind: StationTargetType;
  node: Node | null;

  constructor(kind: StationTargetType, node: Node | null = null) {
    this.kind = kind;
    this.node = node;
  }
}

export function find_station_target(
  railway: RailwaySystem,
  world_pos: Position,
  moving_station: Station | null,
): StationTarget {
  const snapped = world_pos.snap_to_grid();

  if (!moving_station) {
    for (const station of railway.stations.all()) {
      if (world_pos.is_within_station_rect(station.node)) {
        return new StationTarget(
          StationTargetType.HOVERED,
          station.node,
        );
      }
    }
  }

  const moving_node = moving_station ? moving_station.node : null;
  const overlaps_moving = railway.stations
    .all()
    .some(
      (station) =>
        (moving_node === null || !station.node.equals(moving_node)) &&
        snapped.station_rects_overlap(station.node),
    );

  if (
    railway.graph_service.is_station_blocked_by_node(snapped) ||
    overlaps_moving
  ) {
    return new StationTarget(StationTargetType.BLOCKED, snapped);
  }

  return new StationTarget(StationTargetType.VALID, snapped);
}
