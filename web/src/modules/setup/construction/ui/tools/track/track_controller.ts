import type { SimEvent } from '../../../../../../core/models/event';
import { Pose } from '../../../../../../core/models/geometry/pose';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  TrackTargetType,
  find_track_target,
} from './track_target';

export class TrackController extends ConstructionToolController {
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

    const target = find_track_target(
      this._railway,
      event.world_pos as Position,
      this._state.construction_anchor,
    );

    if (target.kind === TrackTargetType.BLOCKED) {
      this._context.show_alert('Position blocked!');
    } else if (target.kind === TrackTargetType.NO_PATH) {
      this._context.show_alert('No path found!');
    } else if (target.kind === TrackTargetType.ANCHOR_SAME) {
      this._state.construction_anchor = null;
    } else if (target.kind === TrackTargetType.ANCHOR) {
      this._state.construction_anchor = target.anchor;
    } else if (target.kind === TrackTargetType.PATH) {
      const found_path = target.found_path as NonNullable<
        typeof target.found_path
      >;
      this._railway.graph_service.add_section(
        found_path,
        this._state.track_speed,
        this._state.track_length,
      );
      this._state.construction_anchor = new Pose(
        target.node,
        found_path[found_path.length - 2].direction_to(target.node),
      );
    }
  }
}
