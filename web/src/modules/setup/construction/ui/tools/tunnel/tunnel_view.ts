import { Color } from '../../../../../../core/config/color';
import { Edge } from '../../../../../../core/models/geometry/edge';
import type { Position } from '../../../../../../core/models/geometry/position';
import { ConstructionToolView } from '../../../models/construction_tool_view';
import { EdgeAction } from '../../../../../../shared/ui/enums/edge_action';
import { color_from_speed } from '../../../../../../shared/ui/services/color_from_speed';
import { draw_node } from '../../../../../../shared/ui/utils/nodes';
import { draw_track } from '../../../../../../shared/ui/utils/tracks';
import { find_tunnel_target, TunnelTargetType } from './tunnel_target';

export class TunnelView extends ConstructionToolView {
  render(world_pos: Position | null): void {
    const color = color_from_speed(this._state.track_speed);
    if (world_pos === null) {
      if (this._state.construction_anchor !== null) {
        draw_node(
          this._renderer,
          this._state.construction_anchor.node,
          this._camera,
          color,
        );
      }
      return;
    }

    const target = find_tunnel_target(
      this._railway,
      world_pos,
      this._state.construction_anchor,
    );

    if (
      target.kind === TunnelTargetType.ANCHOR ||
      target.kind === TunnelTargetType.ANCHOR_SAME
    ) {
      draw_node(this._renderer, target.node, this._camera, color);
      return;
    }

    if (target.kind === TunnelTargetType.BLOCKED) {
      draw_node(this._renderer, target.node, this._camera, Color.RED);
      if (this._state.construction_anchor !== null) {
        draw_node(
          this._renderer,
          this._state.construction_anchor.node,
          this._camera,
          color,
        );
      }
      return;
    }

    if (target.kind === TunnelTargetType.NO_PATH) {
      draw_node(this._renderer, target.node, this._camera, Color.RED);
      if (this._state.construction_anchor !== null) {
        draw_node(
          this._renderer,
          this._state.construction_anchor.node,
          this._camera,
          Color.RED,
        );
      }
      return;
    }

    const found_path = target.found_path;
    const anchor = this._state.construction_anchor;
    if (found_path === null || anchor === null) {
      return;
    }
    for (let index = 0; index < found_path.length - 1; index += 1) {
      draw_track(
        this._renderer,
        new Edge(found_path[index], found_path[index + 1]),
        this._camera,
        EdgeAction.SPEED,
        this._state.track_length,
        this._state.track_speed,
      );
    }
    draw_node(this._renderer, target.node, this._camera, color);
    draw_node(this._renderer, anchor.node, this._camera, color);
  }
}
