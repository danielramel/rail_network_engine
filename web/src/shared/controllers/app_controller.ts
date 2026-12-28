import { Config } from '../../core/config/config';
import { Color } from '../../core/config/color';
import { Camera } from '../../core/graphics/camera';
import type { Renderer } from '../../core/graphics/renderer';
import { InputState } from '../../core/input';
import type { SimEvent } from '../../core/models/event';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import type { TimeControlAction } from '../../core/config/keyboard_shortcuts';
import { ConstructionMode } from '../../modules/setup/construction/construction_mode';
import {
  ConstructionTool,
  type ConstructionState,
} from '../../modules/setup/construction/models/construction_state';
import type { SetupMode } from '../../modules/setup/setup_mode';
import { SetupView } from '../../modules/setup/setup_state';
import { TrainPlacementMode } from '../../modules/setup/train_placement/train_placement_mode';
import type { TrainPlacementState } from '../../modules/setup/train_placement/models/train_placement_state';
import {
  TrainPlacementTool,
} from '../../modules/setup/train_placement/models/train_placement_state';
import type { SimulationMode } from '../../modules/simulation/simulation_mode';
import type { SimulationUiSnapshot } from '../../modules/simulation/simulation_mode';
import type { TimetableManager } from '../../modules/timetable/timetable_manager';
import type { TimetableUiSnapshot } from '../../modules/timetable/timetable_manager';
import type { TimetableEditor } from '../../modules/timetable/timetable_editor';
import { AppPhase, AppState } from '../models/app_state';
import type { AppContext } from '../models/app_context';
import {
  BrowserSetupFileIO,
  load_railway_from_text,
  type SetupFileIO,
} from '../ui/services/app_io';
import type { ModalService } from '../ui/services/modal_service';
import { AppPhaseStrategy } from './app_phase_strategy';

export type TrainParamKey = 'car_count' | 'accel' | 'max_speed' | 'decel';

export interface ConstructionUiState {
  tool: ConstructionTool | null;
  track_speed: number;
  track_length: number;
  platform_edge_count: number;
}

export interface TrainPlacementUiState {
  tool: TrainPlacementTool | null;
  car_count: number;
  acceleration_in_m_s2: number;
  deceleration_in_m_s2: number;
  max_speed: number;
  total_length: number;
}

export interface AppUiSnapshot {
  phase: AppPhase;
  setup_view: SetupView;
  construction: ConstructionUiState | null;
  train_placement: TrainPlacementUiState | null;
  simulation: SimulationUiSnapshot | null;
  timetable: TimetableUiSnapshot | null;
  zoom_percent: number;
  zoom_visible: boolean;
  is_saved: boolean;
  save_flash: boolean;
}

export interface AppControllerOptions {
  railway: RailwaySystem;
  filepath: string | null;
  renderer: Renderer;
  modal: ModalService;
  io?: SetupFileIO;
  on_exit: () => void;
  now?: () => number;
}

function default_now(): number {
  if (
    typeof performance !== 'undefined' &&
    typeof performance.now === 'function'
  ) {
    return performance.now();
  }
  return Date.now();
}

function error_message(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export class AppController {
  readonly railway: RailwaySystem;
  readonly renderer: Renderer;
  readonly modal: ModalService;
  readonly app_state: AppState;
  readonly camera: Camera;
  readonly input: InputState;
  readonly context: AppContext;
  private readonly _phase_strategy: AppPhaseStrategy;
  private readonly _on_exit: () => void;
  private readonly _now: () => number;
  private _save_timestamp = Number.NEGATIVE_INFINITY;

  constructor(options: AppControllerOptions) {
    this.railway = options.railway;
    this.renderer = options.renderer;
    this.modal = options.modal;
    this._on_exit = options.on_exit;
    this._now = options.now ?? default_now;

    const middle_position = this.railway.graph_service.get_graph_middle();
    this.camera = new Camera(
      middle_position,
      this.renderer.width,
      this.renderer.height,
    );
    this.input = new InputState(this.camera);

    this.app_state = new AppState((_filepath) => this._on_exit(), options.filepath);
    this.context = {
      camera: this.camera,
      railway: this.railway,
      show_alert: (message: string) => this.modal.show_alert(message),
      request_input: (message, callback) =>
        this.modal.request_input(message, callback),
    };

    const io = options.io ?? new BrowserSetupFileIO(this.modal);
    this._phase_strategy = new AppPhaseStrategy(
      this.app_state,
      this.railway,
      this.context,
      this.renderer,
      io,
      () => {
        this._save_timestamp = this._now();
      },
    );
  }

  dispatch_event(event: SimEvent): boolean {
    try {
      return this._phase_strategy.dispatch_event(event);
    } catch (error) {
      console.error('Event handling error:', error);
      this.modal.show_alert(
        `An unexpected error occurred during event handling:\n${error_message(error)}`,
      );
      return true;
    }
  }

  render(): void {
    try {
      this.renderer.fill(Color.BLACK);
      this.input.update_pointer(this.input.screen_pos);
      this._phase_strategy.render(
        this.input.world_pos,
        this.input.shift,
      );
    } catch (error) {
      console.error('Render error:', error);
    }
  }

  tick(): void {
    this._phase_strategy.tick();
  }

  load_file_text(text: string): boolean {
    try {
      load_railway_from_text(this.railway, text);
      return true;
    } catch {
      return false;
    }
  }

  private _setup_mode(): SetupMode | null {
    return this._phase_strategy.setup_mode;
  }

  get_construction_state(): ConstructionState | null {
    const setup = this._setup_mode();
    if (setup === null) {
      return null;
    }
    const mode = setup.strategy.current_mode;
    return mode instanceof ConstructionMode ? mode.state : null;
  }

  get_train_placement_state(): TrainPlacementState | null {
    const setup = this._setup_mode();
    if (setup === null) {
      return null;
    }
    const mode = setup.strategy.current_mode;
    return mode instanceof TrainPlacementMode ? mode.state : null;
  }

  set_setup_view(view: SetupView): void {
    const setup = this._setup_mode();
    if (setup !== null) {
      setup.setup_state.switch_to(view);
    }
  }

  switch_construction_tool(tool: ConstructionTool | null): void {
    this.get_construction_state()?.switch_tool(tool);
  }

  switch_train_placement_tool(tool: TrainPlacementTool | null): void {
    this.get_train_placement_state()?.switch_tool(tool);
  }

  adjust_track_speed(delta: number): void {
    const state = this.get_construction_state();
    if (state === null) {
      return;
    }
    state.track_speed += delta;
    state.track_speed = Math.max(
      Config.MIN_TRACK_SPEED,
      Math.min(Config.MAX_TRACK_SPEED, state.track_speed),
    );
  }

  set_track_length(length: number): void {
    const state = this.get_construction_state();
    if (state !== null) {
      state.track_length = length;
    }
  }

  adjust_platform_length(direction: number): void {
    const state = this.get_construction_state();
    if (state === null) {
      return;
    }
    const min_val = 2;
    const max_val = Config.MAX_PLATFORM_EDGE_COUNT;
    const new_val = Math.max(
      min_val,
      Math.min(max_val, state.platform_edge_count + direction),
    );
    state.platform_edge_count = new_val;
  }

  adjust_train_param(param: TrainParamKey, direction: number): void {
    const state = this.get_train_placement_state();
    if (state === null) {
      return;
    }
    const config = state.train_config;
    if (param === 'car_count') {
      const new_val = config.car_count + direction;
      config.car_count = Math.max(
        1,
        Math.min(Config.MAX_TRAIN_CAR_COUNT, new_val),
      );
    } else if (param === 'accel') {
      const min_val = 0.1;
      const max_val = 2.0;
      const increment = 0.1;
      const new_val =
        config.acceleration_in_m_s2 + direction * increment;
      config.acceleration_in_m_s2 = Math.max(
        min_val,
        Math.min(max_val, new_val),
      );
    } else if (param === 'max_speed') {
      const new_val = config.max_speed + direction * 10;
      config.max_speed = Math.max(50, Math.min(300, new_val));
    } else if (param === 'decel') {
      const min_val = 0.5;
      const max_val = 3.0;
      const increment = 0.1;
      const new_val =
        config.deceleration_in_m_s2 + direction * increment;
      config.deceleration_in_m_s2 = Math.max(
        min_val,
        Math.min(max_val, new_val),
      );
    }
  }

  reset_camera(): void {
    this.camera.reset();
  }

  async save(dialog = false): Promise<boolean> {
    const setup = this._setup_mode();
    if (setup === null) {
      return false;
    }
    const saved = await setup.save(dialog);
    if (saved) {
      this._save_timestamp = this._now();
    }
    return saved;
  }

  async open(): Promise<void> {
    const setup = this._setup_mode();
    if (setup !== null) {
      await setup.on_open();
    }
  }

  async exit(): Promise<void> {
    const setup = this._setup_mode();
    if (setup !== null) {
      await setup.on_exit();
    }
  }

  open_timetable(): void {
    const setup = this._setup_mode();
    if (setup !== null) {
      setup.open_timetable();
    }
  }

  private _timetable_manager(): TimetableManager | null {
    return this._setup_mode()?.timetable_manager ?? null;
  }

  private _timetable_editor(): TimetableEditor | null {
    return this._timetable_manager()?.editor ?? null;
  }

  close_timetable(): void {
    this._timetable_manager()?.close_window();
  }

  toggle_timetable_row(index: number): void {
    this._timetable_manager()?.toggle_row(index);
  }

  open_add_timetable(): void {
    this._timetable_manager()?.open_add_editor();
  }

  open_edit_timetable(index: number): void {
    this._timetable_manager()?.open_edit_editor(index);
  }

  close_timetable_editor(): void {
    this._timetable_manager()?.close_editor();
  }

  set_timetable_editor_code(value: string): void {
    const editor = this._timetable_editor();
    if (editor !== null) {
      editor.code = value;
    }
  }

  set_timetable_editor_color(value: string): void {
    const editor = this._timetable_editor();
    if (editor !== null) {
      editor.color = value;
    }
  }

  set_timetable_editor_first_train_time(value: string): void {
    const editor = this._timetable_editor();
    if (editor !== null) {
      editor.first_train_time = value;
    }
  }

  set_timetable_editor_last_train_time(value: string): void {
    const editor = this._timetable_editor();
    if (editor !== null) {
      editor.last_train_time = value;
    }
  }

  set_timetable_editor_frequency(value: number): void {
    const editor = this._timetable_editor();
    if (editor !== null) {
      editor.frequency = value;
    }
  }

  select_timetable_editor_row(index: number): void {
    const editor = this._timetable_editor();
    editor?.on_cell_clicked(index, 0);
  }

  add_timetable_editor_row(): void {
    this._timetable_editor()?.add_row_clicked();
  }

  remove_timetable_editor_row(): void {
    const message = this._timetable_editor()?.remove_selected_row() ?? null;
    if (message !== null) {
      this.modal.show_alert(message.message);
    }
  }

  set_timetable_editor_station(index: number, station_id: number | null): void {
    const editor = this._timetable_editor();
    if (editor !== null && editor.rows[index] !== undefined) {
      editor.rows[index].station_id = station_id;
    }
  }

  set_timetable_editor_travel_time(index: number, value: number): void {
    const editor = this._timetable_editor();
    if (editor !== null && editor.rows[index] !== undefined) {
      editor.rows[index].travel_time = value;
    }
  }

  set_timetable_editor_stop_time(index: number, value: number): void {
    const editor = this._timetable_editor();
    if (editor !== null && editor.rows[index] !== undefined) {
      editor.rows[index].stop_time = value;
    }
  }

  submit_timetable_editor(): boolean {
    const manager = this._timetable_manager();
    if (manager === null) {
      return false;
    }
    const error = manager.validate_editor();
    if (error !== null) {
      this.modal.show_alert(error.message);
      return false;
    }
    manager.commit_editor();
    return true;
  }

  async delete_timetable(index: number): Promise<void> {
    const manager = this._timetable_manager();
    if (manager === null) {
      return;
    }
    const timetable = this.railway.timetables.get(index);
    const confirmed = await this.modal.confirm_action(
      'Delete timetable',
      `Are you sure you want to delete timetable '${timetable.code}'?`,
    );
    if (confirmed) {
      this._timetable_manager()?.delete_timetable(index);
    }
  }

  private _simulation(): SimulationMode | null {
    return this._phase_strategy.simulation_mode;
  }

  set_time_control_mode(action: TimeControlAction): void {
    this._simulation()?.set_time_control_mode(action);
  }

  async request_end_simulation(): Promise<void> {
    const confirmed = await this.modal.confirm_action(
      'End Simulation',
      'Are you sure you want to end the simulation?\n\nAll progress will be lost.',
    );
    if (confirmed) {
      this.app_state.end_simulation();
    }
  }

  simulation_select_train(train_id: number): void {
    this._simulation()?.select_train(train_id);
  }

  simulation_close_panel(train_id: number): void {
    this._simulation()?.close_panel(train_id);
  }

  simulation_start_train(train_id: number): void {
    this._simulation()?.start_train(train_id);
  }

  simulation_shutdown_train(train_id: number): void {
    this._simulation()?.shutdown_train(train_id);
  }

  simulation_reverse_train(train_id: number): void {
    this._simulation()?.reverse_train(train_id);
  }

  simulation_remove_schedule(train_id: number): void {
    this._simulation()?.remove_schedule(train_id);
  }

  simulation_open_schedule_selector(train_id: number): void {
    this._simulation()?.open_schedule_selector(train_id);
  }

  simulation_select_schedule_timetable(
    train_id: number,
    index: number,
  ): void {
    this._simulation()?.select_schedule_timetable(train_id, index);
  }

  simulation_select_schedule_start_time(
    train_id: number,
    minutes: number | null,
  ): void {
    this._simulation()?.select_schedule_start_time(train_id, minutes);
  }

  simulation_confirm_schedule(train_id: number): void {
    this._simulation()?.confirm_schedule(train_id);
  }

  simulation_cancel_schedule_selector(train_id: number): void {
    this._simulation()?.cancel_schedule_selector(train_id);
  }

  start_simulation(): void {
    this.app_state.start_simulation();
  }

  end_simulation(): void {
    this.app_state.end_simulation();
  }

  get_ui_snapshot(): AppUiSnapshot {
    const setup = this._setup_mode();
    const setup_view =
      setup === null ? SetupView.CONSTRUCTION : setup.setup_state.current_view;

    let construction: ConstructionUiState | null = null;
    let train_placement: TrainPlacementUiState | null = null;
    if (setup !== null) {
      const mode = setup.strategy.current_mode;
      if (mode instanceof ConstructionMode) {
        construction = {
          tool: mode.state.tool,
          track_speed: mode.state.track_speed,
          track_length: mode.state.track_length,
          platform_edge_count: mode.state.platform_edge_count,
        };
      } else if (mode instanceof TrainPlacementMode) {
        const config = mode.state.train_config;
        train_placement = {
          tool: mode.state.tool,
          car_count: config.car_count,
          acceleration_in_m_s2: config.acceleration_in_m_s2,
          deceleration_in_m_s2: config.deceleration_in_m_s2,
          max_speed: config.max_speed,
          total_length: config.total_length,
        };
      }
    }

    const now = this._now();
    const timetable_manager = setup?.timetable_manager ?? null;
    return {
      phase: this.app_state.phase,
      setup_view,
      construction,
      train_placement,
      simulation: this._phase_strategy.simulation_mode?.get_ui_snapshot() ?? null,
      timetable:
        timetable_manager === null ? null : timetable_manager.snapshot(),
      zoom_percent: Math.trunc(this.camera.scale * 100),
      zoom_visible: !this.camera.is_reset(),
      is_saved: this.railway.is_saved,
      save_flash: now - this._save_timestamp < 3000,
    };
  }
}
