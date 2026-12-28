import { Config } from '../../../../core/config/config';
import { Edge } from '../../../../core/models/geometry/edge';
import { Node } from '../../../../core/models/geometry/node';
import { Pose } from '../../../../core/models/geometry/pose';
import { Station } from '../../../../core/models/station';
import { ValueSet, edgeKey, nodeKey } from '../../../../lib/values';
import { EdgeAction } from '../../../../shared/ui/enums/edge_action';

export enum ConstructionTool {
  RAIL = 1,
  TUNNEL = 2,
  SIGNAL = 3,
  STATION = 4,
  PLATFORM = 5,
  BULLDOZE = 6,
}

export class ConstructionPreview {
  edges: Set<Edge> = new ValueSet<Edge>(edgeKey);
  nodes: Set<Node> = new ValueSet<Node>(nodeKey);
  edge_action: EdgeAction | null = null;

  clear(): void {
    this.edges = new ValueSet<Edge>(edgeKey);
    this.nodes = new ValueSet<Node>(nodeKey);
    this.edge_action = null;
  }
}

export class ConstructionState {
  tool: ConstructionTool | null = ConstructionTool.RAIL;
  construction_anchor: Pose | null = null;
  track_speed = 120;
  track_length = Config.SHORT_SECTION_LENGTH;
  moving_station: Station | null = null;
  preview: ConstructionPreview = new ConstructionPreview();
  platform_waiting_for_station = false;
  platform_edge_count = 7;

  switch_tool(new_mode: ConstructionTool | null): void {
    if (new_mode === this.tool) {
      return;
    }

    this.tool = new_mode;
    this.construction_anchor = null;
    this.moving_station = null;
    this.preview.clear();
    this.platform_waiting_for_station = false;
  }

  is_edge_in_preview(edge: Edge): boolean {
    for (const preview_edge of this.preview.edges) {
      if (preview_edge.equals(edge)) {
        return true;
      }
    }
    return false;
  }

  is_bulldoze_preview_node(node: Node): boolean {
    if (this.tool !== ConstructionTool.BULLDOZE) {
      return false;
    }
    for (const preview_node of this.preview.nodes) {
      if (preview_node.equals(node)) {
        return true;
      }
    }
    return false;
  }

  is_station_being_moved(station: Station): boolean {
    return this.moving_station === station;
  }

  reset(): void {
    this.tool = ConstructionTool.RAIL;
    this.construction_anchor = null;
    this.track_speed = 120;
    this.moving_station = null;
    this.preview.clear();
    this.platform_waiting_for_station = false;
  }
}
