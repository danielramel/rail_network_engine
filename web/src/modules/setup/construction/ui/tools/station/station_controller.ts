import type { SimEvent } from '../../../../../../core/models/event';
import type { Node } from '../../../../../../core/models/geometry/node';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  StationTargetType,
  find_station_target,
} from './station_target';

export class StationController extends ConstructionToolController {
  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): void {
    if (event.is_right_click) {
      if (this._state.moving_station !== null) {
        this._state.moving_station = null;
      } else {
        this._state.switch_tool(null);
      }
      return;
    }

    const target = find_station_target(
      this._railway,
      event.world_pos as Position,
      this._state.moving_station,
    );

    if (target.kind === StationTargetType.HOVERED) {
      this._state.moving_station = this._railway.stations.get_by_node(
        target.node as Node,
      );
      return;
    }

    if (target.kind === StationTargetType.BLOCKED) {
      const message = this._state.moving_station
        ? 'Cannot move station here!'
        : 'Cannot build station here!';
      this._context.show_alert(message);
      return;
    }

    if (this._state.moving_station) {
      this._railway.stations.move(
        this._state.moving_station.id,
        target.node as Node,
      );
      this._state.moving_station = null;
      return;
    }

    const target_node = target.node as Node;
    if (this._context.request_input) {
      this._context.request_input('Enter station name:', (name) =>
        this._on_station_name_entered(name, target_node),
      );
    }
  }

  _on_station_name_entered(
    name: string | null,
    pos: Node,
  ): void {
    if (name === null || name.trim() === '') {
      return;
    }
    const success = this._railway.stations.add(pos, name);
    if (success === null) {
      this._context.show_alert('Station name already exists!');
    }
  }
}
