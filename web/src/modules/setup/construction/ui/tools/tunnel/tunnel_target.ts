import { Node } from '../../../../../../core/models/geometry/node';
import { Pose } from '../../../../../../core/models/geometry/pose';
import { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';

export enum TunnelTargetType {
  ANCHOR = 1,
  ANCHOR_SAME = 2,
  NO_PATH = 3,
  PATH = 4,
  BLOCKED = 5,
}

export class TunnelTarget {
  kind: TunnelTargetType;
  node: Node;
  found_path: Node[] | null;
  message: string | null;
  anchor: Pose | null;

  constructor(
    kind: TunnelTargetType,
    node: Node,
    found_path: Node[] | null = null,
    message: string | null = null,
    anchor: Pose | null = null,
  ) {
    this.kind = kind;
    this.node = node;
    this.found_path = found_path;
    this.message = message;
    this.anchor = anchor;
  }
}

export function find_tunnel_target(
  railway: RailwaySystem,
  world_pos: Position,
  construction_anchor: Pose | null,
): TunnelTarget {
  const snapped = world_pos.snap_to_grid();

  if (railway.stations.is_within_any(snapped)) {
    return new TunnelTarget(
      TunnelTargetType.BLOCKED,
      snapped,
      null,
      'Cannot build tunnel through station!',
    );
  }

  if (!railway.graph.has_node(snapped)) {
    return new TunnelTarget(
      TunnelTargetType.BLOCKED,
      snapped,
      null,
      'Tunnel has to start/end on existing section endpoint!',
    );
  }

  if (railway.graph_service.is_tunnel_entry(snapped)) {
    return new TunnelTarget(
      TunnelTargetType.BLOCKED,
      snapped,
      null,
      'Cannot build tunnel on tunnel entry/exit!',
    );
  }

  if (railway.graph.degree_at(snapped) !== 1) {
    return new TunnelTarget(
      TunnelTargetType.BLOCKED,
      snapped,
      null,
      'Tunnel has to connect to section endpoint!',
    );
  }

  if (
    construction_anchor !== null &&
    snapped.x === construction_anchor.node.x &&
    snapped.y === construction_anchor.node.y &&
    snapped.level === construction_anchor.node.level
  ) {
    return new TunnelTarget(TunnelTargetType.ANCHOR_SAME, snapped);
  }

  if (railway.signals.has(snapped)) {
    return new TunnelTarget(
      TunnelTargetType.BLOCKED,
      snapped,
      null,
      'Please remove the signal first!',
    );
  }

  const neighbor = railway.graph.neighbors(snapped)[0];

  if (construction_anchor === null) {
    return new TunnelTarget(
      TunnelTargetType.ANCHOR,
      snapped,
      null,
      null,
      Pose.from_nodes(neighbor, snapped),
    );
  }

  const found_path = railway.pathfinder.find_tunnel_path(
    construction_anchor,
    Pose.from_nodes(snapped, neighbor).get_previous_in_direction(),
  );
  if (found_path === null) {
    return new TunnelTarget(TunnelTargetType.NO_PATH, snapped);
  }

  return new TunnelTarget(
    TunnelTargetType.PATH,
    snapped,
    found_path,
  );
}
