import type { SimEvent } from '../../../../../../core/models/event';
import type { RailwaySystem } from '../../../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../../../shared/models/app_context';
import { TrainPlacementState } from '../../../models/train_placement_state';
import { TrainPlacementToolController } from '../../../models/train_placement_tool_controller';

export class TrainAdderController extends TrainPlacementToolController {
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

    if (this._state.preview.invalid_train_placement_edges.size > 0) {
      this._context.show_alert(
        'Cannot place train here! The path is already occupied or invalid.',
      );
      return;
    }
    if (this._state.preview.train_to_preview === null) {
      this._context.show_alert(
        'Click on a section of track to place a train.',
      );
      return;
    }
    this._railway.trains.add_to_repository(
      this._state.preview.train_to_preview,
    );
  }
}
