import type { Edge } from '../../../../../../core/models/geometry/edge';
import type { SimEvent } from '../../../../../../core/models/event';
import type { Node } from '../../../../../../core/models/geometry/node';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  BulldozeTargetType,
  find_bulldoze_target,
} from './bulldoze_target';

export class BulldozeController extends ConstructionToolController {
  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): boolean {
    if (event.is_right_click) {
      this._state.switch_tool(null);
      return true;
    }

    const target = find_bulldoze_target(
      this._railway,
      event.world_pos as Position,
    );
    if (target.kind === BulldozeTargetType.SIGNAL) {
      this._railway.signals.remove(target.node as Node);
      return true;
    }
    if (target.kind === BulldozeTargetType.STATION) {
      this._railway.stations.remove_station_at(target.node as Node);
      return true;
    }
    if (target.kind === BulldozeTargetType.PLATFORM) {
      this._railway.stations.remove_platform_at(
        target.edge as Edge,
      );
      return true;
    }
    if (target.kind === BulldozeTargetType.SECTION) {
      this._railway.graph_service.remove_section(
        Array.from(target.edges as Set<Edge>),
      );
      return true;
    }
    return false;
  }
}
