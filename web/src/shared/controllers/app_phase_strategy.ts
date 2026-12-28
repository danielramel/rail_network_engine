import { Color } from '../../core/config/color';
import type { Camera } from '../../core/graphics/camera';
import type { Renderer } from '../../core/graphics/renderer';
import type { SimEvent } from '../../core/models/event';
import type { Position } from '../../core/models/geometry/position';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import { SetupMode } from '../../modules/setup/setup_mode';
import type { SetupFileIO } from '../ui/services/app_io';
import { draw_grid } from '../ui/utils/grid';
import { draw_junction_node } from '../ui/utils/nodes';
import { draw_signal } from '../ui/utils/signal';
import { draw_station } from '../ui/utils/station';
import { draw_track } from '../ui/utils/tracks';
import { draw_train } from '../ui/utils/train';
import { EdgeAction } from '../ui/enums/edge_action';
import { CameraController } from './camera_controller';
import type { AppContext } from '../models/app_context';
import { AppPhase, type AppState } from '../models/app_state';

export interface AppMode {
  dispatch_event(event: SimEvent): boolean;
  render(world_pos: Position | null): void;
  tick(): void;
}

/**
 * Phase 07 placeholder for the simulation view (full UI arrives in phase 08).
 * It still renders the world so switching phases is visible and pan/zoom works.
 */
export class SimulationPlaceholderMode implements AppMode {
  private readonly _railway: RailwaySystem;
  private readonly _camera: Camera;
  private readonly _renderer: Renderer;
  private readonly _camera_controller: CameraController;

  constructor(
    railway: RailwaySystem,
    camera: Camera,
    renderer: Renderer,
  ) {
    this._railway = railway;
    this._camera = camera;
    this._renderer = renderer;
    this._camera_controller = new CameraController(camera);
  }

  dispatch_event(event: SimEvent): boolean {
    return this._camera_controller.handle_event(event);
  }

  render(_world_pos: Position | null): void {
    const renderer = this._renderer;
    const camera = this._camera;
    draw_grid(renderer, camera);

    for (const [edge, data] of this._railway.graph.all_edges_with_data()) {
      const speed = data.speed as number;
      const length = data.length as number;
      const locked = this._railway.graph.get_edge_attr(edge, 'locked') === true;
      let edge_action: EdgeAction;
      if (locked) {
        edge_action = EdgeAction.LOCKED;
      } else if (this._railway.stations.is_edge_platform(edge)) {
        edge_action = EdgeAction.PLATFORM;
      } else {
        edge_action = EdgeAction.SPEED;
      }
      draw_track(renderer, edge, camera, edge_action, length, speed);
    }

    for (const node of this._railway.graph_service.junctions) {
      draw_junction_node(renderer, node, camera);
    }

    for (const signal of this._railway.signals.all()) {
      draw_signal(renderer, signal.pose, camera, Color.WHITE);
    }

    for (const station of this._railway.stations.all()) {
      draw_station(renderer, station, camera);
    }

    for (const train of this._railway.trains.all()) {
      draw_train(renderer, train, camera, Color.DARKGREY);
    }
  }

  tick(): void {
    // Simulation ticking/UI is implemented in phase 08.
  }
}

export class AppPhaseStrategy {
  private readonly _state: AppState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;
  private readonly _renderer: Renderer;
  private readonly _io: SetupFileIO;
  private readonly _on_saved?: () => void;
  private _setup_mode: SetupMode;
  private _simulation_mode: SimulationPlaceholderMode;
  private _current_mode: SetupMode | SimulationPlaceholderMode;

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
    this._simulation_mode = new SimulationPlaceholderMode(
      railway,
      context.camera,
      renderer,
    );
    this._current_mode = this._setup_mode;
    app_state.subscribe((phase) => this.switch_to(phase));
  }

  get setup_mode(): SetupMode | null {
    return this._current_mode === this._setup_mode ? this._setup_mode : null;
  }

  switch_to(phase: AppPhase): void {
    if (phase === AppPhase.SETUP) {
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

    this._railway.timetables.calculate_start_times();
    this._railway.signalling.reset();
    this._railway.signals.reset_all();
    this._railway.trains.save_state();
    this._railway.signalling.unlock_all_paths();
    this._railway.signalling.lock_paths_under_trains();
    this._simulation_mode = new SimulationPlaceholderMode(
      this._railway,
      this._context.camera,
      this._renderer,
    );
    this._current_mode = this._simulation_mode;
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
