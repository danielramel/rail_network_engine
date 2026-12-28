import { Color } from '../../../../../../core/config/color';
import type { Edge } from '../../../../../../core/models/geometry/edge';
import type { Position } from '../../../../../../core/models/geometry/position';
import { ValueSet, edgeKey } from '../../../../../../lib/values';
import { ConstructionToolView } from '../../../models/construction_tool_view';
import { EdgeAction } from '../../../../../../shared/ui/enums/edge_action';
import { draw_dotted_line } from '../../../../../../shared/ui/utils/lines';
import { draw_node } from '../../../../../../shared/ui/utils/nodes';
import { draw_station } from '../../../../../../shared/ui/utils/station';
import { find_platform_target, PlatformTargetType } from './platform_target';

export class PlatformView extends ConstructionToolView {
  render(world_pos: Position | null): void {
    if (world_pos === null) {
      return;
    }

    const target = find_platform_target(
      this._railway,
      world_pos,
      this._state.platform_edge_count,
      this._state.platform_waiting_for_station,
    );

    if (target.kind === PlatformTargetType.WAITING_FOR_STATION) {
      if (this._state.preview.edges.size > 0) {
        const middle_point = this._railway.stations.get_middle_of_platform(
          this._state.preview.edges,
        );
        if (middle_point !== null) {
          draw_dotted_line(
            this._renderer,
            world_pos,
            middle_point,
            this._camera,
            Color.LIGHTBLUE,
          );
        }
      }
      return;
    }

    if (target.kind === PlatformTargetType.STATION_FOUND) {
      if (target.station !== null) {
        draw_station(
          this._renderer,
          target.station,
          this._camera,
          Color.LIGHTBLUE,
        );
        if (this._state.preview.edges.size > 0) {
          const middle_point = this._railway.stations.get_middle_of_platform(
            this._state.preview.edges,
          );
          if (middle_point !== null) {
            draw_dotted_line(
              this._renderer,
              target.station.node,
              middle_point,
              this._camera,
              Color.LIGHTBLUE,
            );
          }
        }
      }
      return;
    }

    this._state.preview.clear();
    if (target.kind === PlatformTargetType.NONE) {
      draw_node(this._renderer, world_pos, this._camera, Color.PURPLE);
      return;
    }

    if (target.edges !== null) {
      this._state.preview.edges = new ValueSet<Edge>(edgeKey, target.edges);
    }
    if (target.kind === PlatformTargetType.INVALID) {
      this._state.preview.edge_action = EdgeAction.INVALID_PLATFORM;
    } else {
      this._state.preview.edge_action = EdgeAction.PLATFORM;
    }
  }
}
