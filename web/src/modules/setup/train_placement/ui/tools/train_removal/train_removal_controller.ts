import type { SimEvent } from '../../../../../../core/models/event';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { TrainPlacementState } from '../../../models/train_placement_state';
import { TrainPlacementToolController } from '../../../models/train_placement_tool_controller';

export class TrainRemovalController extends TrainPlacementToolController {
  constructor(
    railway: RailwaySystem,
    state: TrainPlacementState,
    context: AppContext,
  ) {
    super(railway, state, context);
  }

  override _on_click(event: SimEvent): void {
    if (event.is_right_click) {
      this._state.switch_tool(null);
      return;
    }

    if (this._state.preview.train_id_to_remove !== null) {
      this._railway.trains.remove(
        this._state.preview.train_id_to_remove,
      );
      return;
    }

    this._context.show_alert('No train found here!');
  }
}
