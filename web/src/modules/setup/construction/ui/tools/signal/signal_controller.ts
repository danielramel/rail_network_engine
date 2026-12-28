import type { SimEvent } from '../../../../../../core/models/event';
import type { Position } from '../../../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { ConstructionState } from '../../../models/construction_state';
import { ConstructionToolController } from '../../../models/construction_tool_controller';
import {
  SignalTargetType,
  find_signal_target,
} from './signal_target';

export class SignalController extends ConstructionToolController {
  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): void {
    if (event.is_right_click) {
      this._state.switch_tool(null);
      return;
    }

    const target = find_signal_target(
      this._railway,
      event.world_pos as Position,
    );

    if (target.kind === SignalTargetType.INVALID) {
      this._context.show_alert(target.message as string);
      return;
    }

    this._railway.signals.set(target.pose);
  }
}
