import type { Renderer } from '../../../core/graphics/renderer';
import { SimEventType, type SimEvent } from '../../../core/models/event';
import type { Position } from '../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../core/models/railway/railway_system';
import type { AppContext } from '../../../shared/models/app_context';
import { CameraController } from '../../../shared/controllers/camera_controller';
import { TrainPlacementCommonView } from './ui/train_placement_common_view';
import {
  TrainPlacementState,
  TrainPlacementTool,
} from './models/train_placement_state';
import type { TrainPlacementToolController } from './models/train_placement_tool_controller';
import type { TrainPlacementToolView } from './models/train_placement_tool_view';
import { TrainAdderController } from './ui/tools/train_adder/train_adder_controller';
import { TrainAdderView } from './ui/tools/train_adder/train_adder_view';
import { TrainRemovalController } from './ui/tools/train_removal/train_removal_controller';
import { TrainRemovalView } from './ui/tools/train_removal/train_removal_view';

export class TrainPlacementMode {
  readonly state: TrainPlacementState;
  private readonly _camera_controller: CameraController;
  private readonly _common_view: TrainPlacementCommonView;
  private readonly _controllers = new Map<
    TrainPlacementTool,
    TrainPlacementToolController
  >();
  private readonly _views = new Map<
    TrainPlacementTool,
    TrainPlacementToolView
  >();

  constructor(
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
  ) {
    this.state = new TrainPlacementState(railway.time);
    this._camera_controller = new CameraController(context.camera);
    this._common_view = new TrainPlacementCommonView(
      railway,
      this.state,
      context.camera,
      renderer,
    );
    this._controllers.set(
      TrainPlacementTool.PLACE_TRAIN,
      new TrainAdderController(railway, this.state, context),
    );
    this._controllers.set(
      TrainPlacementTool.REMOVE_TRAIN,
      new TrainRemovalController(railway, this.state, context),
    );
    this._views.set(
      TrainPlacementTool.PLACE_TRAIN,
      new TrainAdderView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      TrainPlacementTool.REMOVE_TRAIN,
      new TrainRemovalView(railway, this.state, context.camera, renderer),
    );
  }

  dispatch_event(event: SimEvent): boolean {
    if (
      event.type === SimEventType.KEYDOWN ||
      event.type === SimEventType.KEYUP
    ) {
      return false;
    }
    if (this._camera_controller.handle_event(event)) {
      return true;
    }
    if (this.state.tool !== null) {
      const controller = this._controllers.get(this.state.tool);
      if (controller && controller.handle_event(event)) {
        return true;
      }
    }
    return false;
  }

  render(world_pos: Position | null): void {
    this._common_view.render(world_pos);
    if (this.state.tool !== null) {
      this._views.get(this.state.tool)?.render(world_pos);
    }
  }

  tick(): void {
    // Train placement mode has no time-based simulation state.
  }
}
