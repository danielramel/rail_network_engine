import type { Renderer } from '../../../core/graphics/renderer';
import { SimEventType, type SimEvent } from '../../../core/models/event';
import type { Position } from '../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../core/models/railway/railway_system';
import type { AppContext } from '../../../shared/models/app_context';
import { CameraController } from '../../../shared/controllers/camera_controller';
import { ConstructionCommonView } from './ui/construction_common_view';
import { ConstructionState, ConstructionTool } from './models/construction_state';
import type { ConstructionToolController } from './models/construction_tool_controller';
import type { ConstructionToolView } from './models/construction_tool_view';
import { TrackController } from './ui/tools/track/track_controller';
import { TrackView } from './ui/tools/track/track_view';
import { TunnelController } from './ui/tools/tunnel/tunnel_controller';
import { TunnelView } from './ui/tools/tunnel/tunnel_view';
import { SignalController } from './ui/tools/signal/signal_controller';
import { SignalView } from './ui/tools/signal/signal_view';
import { StationController } from './ui/tools/station/station_controller';
import { StationView } from './ui/tools/station/station_view';
import { PlatformController } from './ui/tools/platform/platform_controller';
import { PlatformView } from './ui/tools/platform/platform_view';
import { BulldozeController } from './ui/tools/bulldoze/bulldoze_controller';
import { BulldozeView } from './ui/tools/bulldoze/bulldoze_view';

export class ConstructionMode {
  readonly state = new ConstructionState();
  private readonly _camera_controller: CameraController;
  private readonly _common_view: ConstructionCommonView;
  private readonly _controllers = new Map<
    ConstructionTool,
    ConstructionToolController
  >();
  private readonly _views = new Map<ConstructionTool, ConstructionToolView>();

  constructor(
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
  ) {
    this._camera_controller = new CameraController(context.camera);
    this._common_view = new ConstructionCommonView(
      railway,
      this.state,
      context.camera,
      renderer,
    );
    this._controllers.set(
      ConstructionTool.RAIL,
      new TrackController(railway, this.state, context),
    );
    this._controllers.set(
      ConstructionTool.TUNNEL,
      new TunnelController(railway, this.state, context),
    );
    this._controllers.set(
      ConstructionTool.SIGNAL,
      new SignalController(railway, this.state, context),
    );
    this._controllers.set(
      ConstructionTool.STATION,
      new StationController(railway, this.state, context),
    );
    this._controllers.set(
      ConstructionTool.PLATFORM,
      new PlatformController(railway, this.state, context),
    );
    this._controllers.set(
      ConstructionTool.BULLDOZE,
      new BulldozeController(railway, this.state, context),
    );

    this._views.set(
      ConstructionTool.RAIL,
      new TrackView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      ConstructionTool.TUNNEL,
      new TunnelView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      ConstructionTool.SIGNAL,
      new SignalView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      ConstructionTool.STATION,
      new StationView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      ConstructionTool.PLATFORM,
      new PlatformView(railway, this.state, context.camera, renderer),
    );
    this._views.set(
      ConstructionTool.BULLDOZE,
      new BulldozeView(railway, this.state, context.camera, renderer),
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
    // Construction mode has no time-based simulation state.
  }
}
