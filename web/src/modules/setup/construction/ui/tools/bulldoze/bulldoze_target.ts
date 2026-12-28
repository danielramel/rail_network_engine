import { Edge } from '../../../../../../core/models/geometry/edge';
import { Node } from '../../../../../../core/models/geometry/node';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';

export class BulldozeTargetType {
  static readonly SIGNAL = 0;
  static readonly STATION = 1;
  static readonly PLATFORM = 2;
  static readonly SECTION = 3;
  static readonly NONE = 4;
}

export type BulldozeTargetKind = number;

export class BulldozeTarget {
  kind: BulldozeTargetKind;
  node: Node | Position | null;
  edge: Edge | null;
  edges: Set<Edge> | null;
  nodes: Set<Node> | null;

  constructor(
    kind: BulldozeTargetKind,
    node: Node | Position | null = null,
    edge: Edge | null = null,
    edges: Set<Edge> | null = null,
    nodes: Set<Node> | null = null,
  ) {
    this.kind = kind;
    this.node = node;
    this.edge = edge;
    this.edges = edges;
    this.nodes = nodes;
  }
}

export function find_bulldoze_target(
  railway: RailwaySystem,
  world_pos: Position,
): BulldozeTarget {
  const snapped = world_pos.snap_to_grid();
  if (railway.signals.has(snapped)) {
    return new BulldozeTarget(BulldozeTargetType.SIGNAL, snapped);
  }

  for (const station of railway.stations.all()) {
    if (world_pos.is_within_station_rect(station.node)) {
      return new BulldozeTarget(BulldozeTargetType.STATION, station.node);
    }
  }

  const closest_edge = railway.graph_service.get_closest_edge(world_pos);
  if (closest_edge === null) {
    return new BulldozeTarget(BulldozeTargetType.NONE, world_pos);
  }

  if (railway.stations.is_edge_platform(closest_edge)) {
    const edges = railway.stations.get_platform_from_edge(closest_edge);
    return new BulldozeTarget(
      BulldozeTargetType.PLATFORM,
      null,
      closest_edge,
      edges,
      null,
    );
  }

  const [nodes, edges] = railway.graph_service.get_section(closest_edge);
  return new BulldozeTarget(
    BulldozeTargetType.SECTION,
    null,
    closest_edge,
    edges,
    nodes,
  );
}
