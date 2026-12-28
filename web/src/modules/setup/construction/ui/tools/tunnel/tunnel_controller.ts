import type { SimEvent } from '../../../../../../core/models/event';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  TunnelTargetType,
  find_tunnel_target,
} from './tunnel_target';

export class TunnelController extends ConstructionToolController {
  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): void {
    if (event.is_right_click) {
      if (this._state.construction_anchor !== null) {
        this._state.construction_anchor = null;
      } else {
        this._state.switch_tool(null);
      }
      return;
    }

    const target = find_tunnel_target(
      this._railway,
      event.world_pos as Position,
      this._state.construction_anchor,
    );

    if (target.kind === TunnelTargetType.BLOCKED) {
      this._context.show_alert(target.message as string);
    } else if (target.kind === TunnelTargetType.ANCHOR_SAME) {
      this._state.construction_anchor = null;
    } else if (target.kind === TunnelTargetType.NO_PATH) {
      this._context.show_alert('No path found!');
    } else if (target.kind === TunnelTargetType.ANCHOR) {
      this._state.construction_anchor = target.anchor;
    } else if (target.kind === TunnelTargetType.PATH) {
      const found_path = target.found_path as NonNullable<
        typeof target.found_path
      >;
      this._railway.graph_service.add_tunnel_section(
        found_path,
        this._state.track_speed,
        this._state.track_length,
      );
      this._state.construction_anchor = null;
    }
  }
}
