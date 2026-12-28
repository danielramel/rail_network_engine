import type { SimEvent } from '../../../../../../core/models/event';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { EdgeAction } from '../../../../../../shared/ui/enums/edge_action';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  PlatformTargetType,
  find_platform_target,
} from './platform_target';

export class PlatformController extends ConstructionToolController {
  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): void {
    if (event.is_right_click) {
      if (this._state.platform_waiting_for_station) {
        this._state.platform_waiting_for_station = false;
      } else {
        this._state.switch_tool(null);
      }
      return;
    }

    if (this._railway.stations.all().length === 0) {
      this._context.show_alert('Please build a station first.');
      return;
    }

    const target = find_platform_target(
      this._railway,
      event.world_pos as Position,
      this._state.platform_edge_count,
      this._state.platform_waiting_for_station,
    );

    if (target.kind === PlatformTargetType.STATION_FOUND) {
      this._railway.stations.add_platform(
        (target.station as NonNullable<typeof target.station>).id,
        this._state.preview.edges,
      );
      this._state.platform_waiting_for_station = false;
      return;
    }

    if (target.kind === PlatformTargetType.WAITING_FOR_STATION) {
      this._state.platform_waiting_for_station = false;
      return;
    }

    if (target.kind === PlatformTargetType.NONE) {
      return;
    }

    if (target.kind === PlatformTargetType.INVALID) {
      this._context.show_alert(target.message as string);
      return;
    }

    this._state.platform_waiting_for_station = true;
    this._state.preview.edge_action = EdgeAction.PLATFORM_SELECTED;
  }
}
