import { SimEventType, type SimEvent } from '../../../../core/models/event';
import type { Position } from '../../../../core/models/geometry/position';
import { RailwaySystem } from '../../../../core/models/railway/railway_system';
import type { AppContext } from '../../../../shared/models/app_context';
import { ConstructionState } from './construction_state';

export abstract class ConstructionToolController {
  protected readonly _railway: RailwaySystem;
  protected readonly _state: ConstructionState;
  protected readonly _context: AppContext;

  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    context: AppContext,
  ) {
    this._railway = railway;
    this._state = state;
    this._context = context;
  }

  abstract _on_click(event: SimEvent): void | boolean;

  handle_event(event: SimEvent): boolean {
    if (
      event.type === SimEventType.MOUSEBUTTONUP &&
      (event.is_left_click || event.is_right_click)
    ) {
      this._on_click(event);
      return true;
    }
    return false;
  }

  render(_screen_pos: Position | null): void {
    // Rendering is provided by the view layer in a later phase.
  }
}
