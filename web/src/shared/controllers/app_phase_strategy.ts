import type { Renderer } from '../../core/graphics/renderer';
import type { SimEvent } from '../../core/models/event';
import type { Position } from '../../core/models/geometry/position';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import { SimulationMode } from '../../modules/simulation/simulation_mode';
import { SetupMode } from '../../modules/setup/setup_mode';
import type { SetupFileIO } from '../ui/services/app_io';
import type { AppContext } from '../models/app_context';
import { AppPhase, type AppState } from '../models/app_state';

export interface AppMode {
  dispatch_event(event: SimEvent): boolean;
  render(world_pos: Position | null, shift_pressed?: boolean): void;
  tick(): void;
}

export class AppPhaseStrategy {
  private readonly _state: AppState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;
  private readonly _renderer: Renderer;
  private readonly _io: SetupFileIO;
  private readonly _on_saved?: () => void;
  private _setup_mode: SetupMode;
  private _simulation_mode: SimulationMode | null = null;
  private _current_mode: AppMode;

  constructor(
    app_state: AppState,
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
    io: SetupFileIO,
    on_saved?: () => void,
  ) {
    this._state = app_state;
    this._railway = railway;
    this._context = context;
    this._renderer = renderer;
    this._io = io;
    this._on_saved = on_saved;
    this._setup_mode = new SetupMode(
      app_state,
      railway,
      context,
      renderer,
      io,
      on_saved,
    );
    this._current_mode = this._setup_mode;
    app_state.subscribe((phase) => this.switch_to(phase));
  }

  get setup_mode(): SetupMode | null {
    return this._current_mode === this._setup_mode ? this._setup_mode : null;
  }

  get simulation_mode(): SimulationMode | null {
    return this._current_mode === this._simulation_mode
      ? this._simulation_mode
      : null;
  }

  switch_to(phase: AppPhase): void {
    if (phase === AppPhase.SETUP) {
      this._simulation_mode = null;
      this._setup_mode = new SetupMode(
        this._state,
        this._railway,
        this._context,
        this._renderer,
        this._io,
        this._on_saved,
      );
      this._current_mode = this._setup_mode;
      return;
    }

    const simulation = new SimulationMode(
      this._state,
      this._railway,
      this._context,
      this._renderer,
    );
    this._simulation_mode = simulation;
    if (this._state.phase === AppPhase.SIMULATION) {
      this._current_mode = simulation;
    }
  }

  dispatch_event(event: SimEvent): boolean {
    return this._current_mode.dispatch_event(event);
  }

  render(world_pos: Position | null, shift_pressed = false): void {
    this._current_mode.render(world_pos, shift_pressed);
  }

  tick(): void {
    this._current_mode.tick();
  }
}
