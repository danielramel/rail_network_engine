import type { Camera } from '../../../../core/graphics/camera';
import type { Renderer } from '../../../../core/graphics/renderer';
import type { Position } from '../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../core/models/railway/railway_system';
import type { TrainPlacementState } from './train_placement_state';

export abstract class TrainPlacementToolView {
  protected readonly _railway: RailwaySystem;
  protected readonly _state: TrainPlacementState;
  protected readonly _camera: Camera;
  protected readonly _renderer: Renderer;

  constructor(
    railway: RailwaySystem,
    state: TrainPlacementState,
    camera: Camera,
    renderer: Renderer,
  ) {
    this._railway = railway;
    this._state = state;
    this._camera = camera;
    this._renderer = renderer;
  }

  abstract render(world_pos: Position | null): void;
}
