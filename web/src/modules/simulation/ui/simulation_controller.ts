import type { Renderer } from '../../../core/graphics/renderer';
import { SimEventType, type SimEvent } from '../../../core/models/event';
import type { Node } from '../../../core/models/geometry/node';
import type { Position } from '../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../core/models/railway/railway_system';
import type { Signal } from '../../../core/models/signal';
import type { AppContext } from '../../../shared/models/app_context';
import { SimulationState } from '../models/simulation_state';
import { SimulationView } from './simulation_view';
import {
  SimulationTargetType,
  find_simulation_target,
} from './simulation_target';

export class SimulationController {
  static readonly handled_events = [SimEventType.MOUSEBUTTONUP];

  readonly view: SimulationView | null;
  private readonly _state: SimulationState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;

  constructor(
    railway: RailwaySystem,
    simulation_state: SimulationState,
    context: AppContext,
    renderer?: Renderer,
  ) {
    this._state = simulation_state;
    this._railway = railway;
    this._context = context;
    this.view =
      renderer === undefined
        ? null
        : new SimulationView(
            railway,
            simulation_state,
            renderer,
            context.camera,
          );
  }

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

  _on_click(click: SimEvent): void {
    if (
      click.is_right_click &&
      this._state.selected_signal !== null
    ) {
      this._state.selected_signal = null;
      return;
    }

    const target = find_simulation_target(
      this._railway,
      click.world_pos,
    );

    if (
      target.kind === SimulationTargetType.NODE &&
      this._state.selected_signal !== null
    ) {
      const is_blocked = Boolean(
        this._railway.graph.get_node_attr(
          target.node as Node,
          'blocked',
        ),
      );
      if (is_blocked) {
        this._railway.graph.unblock_node(target.node as Node);
      } else {
        this._railway.graph.block_node(target.node as Node);
      }
    } else if (target.kind === SimulationTargetType.TRAIN) {
      this._state.select_train(target.train_id as number);
    } else if (target.kind === SimulationTargetType.SIGNAL) {
      if (click.is_right_click) {
        this._railway.signalling.drop_signal(
          target.signal as Signal,
        );
        return;
      }

      if (this._state.selected_signal === null) {
        this._state.selected_signal = target.signal;
        return;
      }

      const shift_pressed = click.shift;
      if (
        this._state.selected_signal.next_signal !== null &&
        !shift_pressed
      ) {
        this._context.show_alert(
          'Selected signal is already connected to another signal.',
        );
        this._state.selected_signal = null;
        return;
      }

      if (shift_pressed) {
        const message =
          this._railway.signalling.auto_connect_signals(
            this._state.selected_signal,
            target.signal as Signal,
          );
        if (message === null) {
          this._state.selected_signal = null;
          this._railway.graph.remove_blocked_nodes();
        } else {
          this._context.show_alert(message);
        }
      } else {
        const successful =
          this._railway.signalling.connect_signals(
            this._state.selected_signal,
            target.signal as Signal,
          );
        if (successful) {
          this._state.selected_signal = null;
          this._railway.graph.remove_blocked_nodes();
        } else {
          this._context.show_alert(
            'Failed to connect signals: Path is blocked or invalid.',
          );
        }
      }
    }
  }

  render(world_pos: Position | null, shift_pressed = false): void {
    this.view?.render(world_pos, shift_pressed);
  }

  tick(): void {
    if (this._state.time_control.paused) {
      return;
    }
    this._state.tick();
    const mode = this._state.time_control.mode as number;
    for (let index = 0; index < mode; index += 1) {
      this._railway.tick();
    }
  }
}
