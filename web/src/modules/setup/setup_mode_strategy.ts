import type { Renderer } from '../../core/graphics/renderer';
import type { SimEvent } from '../../core/models/event';
import type { Position } from '../../core/models/geometry/position';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import type { AppContext } from '../../shared/models/app_context';
import { ConstructionMode } from './construction/construction_mode';
import { TrainPlacementMode } from './train_placement/train_placement_mode';
import { SetupState, SetupView } from './setup_state';

export type SetupSubMode = ConstructionMode | TrainPlacementMode;

export class SetupModeStrategy {
  private readonly _state: SetupState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;
  private readonly _renderer: Renderer;
  private _current_mode: SetupSubMode;

  constructor(
    setup_state: SetupState,
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
  ) {
    this._state = setup_state;
    this._railway = railway;
    this._context = context;
    this._renderer = renderer;
    setup_state.subscribe((view) => this.switch_to(view));
    this._current_mode = this._create_mode(setup_state.current_view);
  }

  get current_mode(): SetupSubMode {
    return this._current_mode;
  }

  private _create_mode(view: SetupView): SetupSubMode {
    if (view === SetupView.TRAIN_PLACEMENT) {
      return new TrainPlacementMode(
        this._railway,
        this._context,
        this._renderer,
      );
    }
    return new ConstructionMode(this._railway, this._context, this._renderer);
  }

  switch_to(new_mode: SetupView): void {
    this._current_mode = this._create_mode(new_mode);
  }

  reset_current(): void {
    this._current_mode = this._create_mode(this._state.current_view);
  }

  dispatch_event(event: SimEvent): boolean {
    return this._current_mode.dispatch_event(event);
  }

  render(world_pos: Position | null): void {
    this._current_mode.render(world_pos);
  }

  tick(): void {
    this._current_mode.tick();
  }
}
