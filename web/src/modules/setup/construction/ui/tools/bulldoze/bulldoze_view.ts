import { Color } from '../../../../../../core/config/color';
import type { Edge } from '../../../../../../core/models/geometry/edge';
import type { Node } from '../../../../../../core/models/geometry/node';
import type { Position } from '../../../../../../core/models/geometry/position';
import { ValueSet, edgeKey } from '../../../../../../lib/values';
import { ConstructionToolView } from '../../../models/construction_tool_view';
import { EdgeAction } from '../../../../../../shared/ui/enums/edge_action';
import { draw_node } from '../../../../../../shared/ui/utils/nodes';
import { draw_station } from '../../../../../../shared/ui/utils/station';
import {
  BulldozeTargetType,
  find_bulldoze_target,
} from './bulldoze_target';

export class BulldozeView extends ConstructionToolView {
  render(world_pos: Position | null): void {
    this._state.preview.clear();

    if (world_pos === null) {
      return;
    }

    const target = find_bulldoze_target(this._railway, world_pos);
    if (target.kind === BulldozeTargetType.SIGNAL) {
      this._state.preview.nodes.add(target.node as Node);
    } else if (target.kind === BulldozeTargetType.STATION) {
      const station = this._railway.stations.get_by_node(target.node as Node);
      if (station !== null) {
        draw_station(this._renderer, station, this._camera, Color.RED);
      }
    } else if (target.kind === BulldozeTargetType.NONE) {
      draw_node(this._renderer, world_pos, this._camera, Color.RED);
    } else if (target.kind === BulldozeTargetType.PLATFORM) {
      if (target.edges !== null) {
        this._state.preview.edges = new ValueSet<Edge>(edgeKey, target.edges);
      }
      this._state.preview.edge_action = EdgeAction.SPEED;
    } else if (target.kind === BulldozeTargetType.SECTION) {
      if (target.edges !== null) {
        this._state.preview.edges = new ValueSet<Edge>(edgeKey, target.edges);
      }
      if (target.nodes !== null) {
        for (const node of target.nodes) {
          this._state.preview.nodes.add(node);
        }
      }
      this._state.preview.edge_action = EdgeAction.BULLDOZE;
    }
  }
}
