import { Config } from '../../../../../../core/config/config';
import { Edge } from '../../../../../../core/models/geometry/edge';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import { Station } from '../../../../../../core/models/station';

export enum PlatformTargetType {
  STATION_FOUND = 1,
  WAITING_FOR_STATION = 2,
  NONE = 3,
  INVALID = 4,
  PREVIEW = 5,
}

export class PlatformTarget {
  kind: PlatformTargetType;
  edges: Set<Edge> | null;
  message: string | null;
  station: Station | null;

  constructor(
    kind: PlatformTargetType,
    edges: Set<Edge> | null = null,
    message: string | null = null,
    station: Station | null = null,
  ) {
    this.kind = kind;
    this.edges = edges;
    this.message = message;
    this.station = station;
  }
}

export function find_platform_target(
  railway: RailwaySystem,
  world_pos: Position,
  platform_edge_count: number,
  waiting_for_station: boolean,
): PlatformTarget {
  if (waiting_for_station) {
    for (const station of railway.stations.all()) {
      if (world_pos.is_within_station_rect(station.node)) {
        return new PlatformTarget(
          PlatformTargetType.STATION_FOUND,
          null,
          null,
          station,
        );
      }
    }
    return new PlatformTarget(PlatformTargetType.WAITING_FOR_STATION);
  }

  const closest_edge = railway.graph_service.get_closest_edge(world_pos);
  if (closest_edge === null) {
    return new PlatformTarget(PlatformTargetType.NONE);
  }

  if (railway.stations.is_edge_platform(closest_edge)) {
    const platform = railway.stations.get_platform_from_edge(closest_edge);
    return new PlatformTarget(
      PlatformTargetType.INVALID,
      platform,
      'Edge is already part of a platform!',
    );
  }

  if (
    railway.graph.get_edge_length(closest_edge) !==
    Config.SHORT_SECTION_LENGTH
  ) {
    return new PlatformTarget(
      PlatformTargetType.INVALID,
      new Set([closest_edge]),
      `Only ${Config.SHORT_SECTION_LENGTH}m sections are allowed for platforms!`,
    );
  }

  const [is_valid, edges] = railway.graph_service.calculate_platform_preview(
    closest_edge,
    platform_edge_count,
  );

  if (closest_edge.level !== 0) {
    return new PlatformTarget(
      PlatformTargetType.INVALID,
      edges,
      'Platforms cannot be built inside tunnels!',
    );
  }

  if (is_valid === false) {
    return new PlatformTarget(
      PlatformTargetType.INVALID,
      edges,
      `Section does not fit ${platform_edge_count * Config.SHORT_SECTION_LENGTH}m long platform!`,
    );
  }

  return new PlatformTarget(PlatformTargetType.PREVIEW, edges);
}
