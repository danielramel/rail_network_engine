import type { Camera } from '../../core/graphics/camera';
import type { Renderer } from '../../core/graphics/renderer';
import { SimEventType, type SimEvent } from '../../core/models/event';
import type { Position } from '../../core/models/geometry/position';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import type { TimeControlAction } from '../../core/config/keyboard_shortcuts';
import type { AppContext } from '../../shared/models/app_context';
import type { AppState } from '../../shared/models/app_state';
import { CameraController } from '../../shared/controllers/camera_controller';
import {
  SimulationState,
  type TimeControlMode,
} from './models/simulation_state';
import { SimulationController } from './ui/simulation_controller';
import { TimeControlButtons } from './ui/time_control_buttons';
import { TrainPanelManager } from './ui/panel/train_panel_manager';
import type { TrainPanelSnapshot } from './ui/panel/train_panel';
import type { ScheduleSelectorSnapshot } from './ui/schedule_selector';

export const START_TIME_PROMPT = 'Enter simulation start time (HH:MM):';

export interface ScheduleSelectorModalSnapshot {
  train_id: number;
  selector: ScheduleSelectorSnapshot;
}

export interface SimulationUiSnapshot {
  hms: [string, string, string];
  time_text: string;
  mode: TimeControlMode;
  panels: TrainPanelSnapshot[];
  schedule_selector: ScheduleSelectorModalSnapshot | null;
}

function format_time_part(part: string): string {
  if (part === '--') {
    return part;
  }
  const parsed = Number.parseInt(part, 10);
  return Number.isNaN(parsed) ? part : String(parsed).padStart(2, '0');
}

/**
 * Pure TS simulation mode port. Requesting the start time happens on entry;
 * invalid values alert and re-prompt, cancel exits back to setup. Valid input
 * creates the simulation state and initialises signalling/train state in the
 * same order as simulation_mode.py.
 */
export class SimulationMode {
  private readonly _app_state: AppState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;
  private readonly _renderer: Renderer;
  private readonly _camera_controller: CameraController;

  state: SimulationState | null = null;
  private _simulation_controller: SimulationController | null = null;
  private _time_control_buttons: TimeControlButtons | null = null;
  private _panel_manager: TrainPanelManager | null = null;

  constructor(
    app_state: AppState,
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
  ) {
    this._app_state = app_state;
    this._railway = railway;
    this._context = context;
    this._renderer = renderer;
    this._camera_controller = new CameraController(context.camera);
    this._request_start_time();
  }

  get camera(): Camera {
    return this._context.camera;
  }

  get panel_manager(): TrainPanelManager | null {
    return this._panel_manager;
  }

  get ready(): boolean {
    return this.state !== null;
  }

  private _request_start_time(): void {
    if (this._context.request_input !== undefined) {
      this._context.request_input(START_TIME_PROMPT, (value) => {
        this._on_time_set(value);
      });
    }
  }

  private _on_time_set(time_str: string | null): void {
    if (time_str === null) {
      this._app_state.end_simulation();
      return;
    }

    const time_set = this._railway.time.set_time_from_string(time_str);
    if (!time_set) {
      this._context.show_alert('Invalid time format. Use HH:MM.');
      this._request_start_time();
      return;
    }

    this.state = new SimulationState(this._railway.time);
    this._time_control_buttons = new TimeControlButtons(
      this.state.time_control,
    );
    this._panel_manager = new TrainPanelManager(
      this._railway,
      this.state,
      this._railway.timetables,
    );
    this._simulation_controller = new SimulationController(
      this._railway,
      this.state,
      this._context,
      this._renderer,
    );

    this._railway.trains.save_state();
    this._railway.signalling.unlock_all_paths();
    this._railway.signalling.lock_paths_under_trains();

    this._railway.timetables.calculate_start_times();
    this._railway.signalling.reset();
    this._railway.signals.reset_all();
  }

  dispatch_event(event: SimEvent): boolean {
    if (
      this.state === null ||
      this._simulation_controller === null ||
      this._time_control_buttons === null
    ) {
      return false;
    }

    if (event.type === SimEventType.KEYDOWN) {
      if (
        event.key !== null &&
        !event.shift &&
        !event.ctrl &&
        this._time_control_buttons.handle_key(event.key)
      ) {
        return true;
      }
      return false;
    }
    if (event.type === SimEventType.KEYUP) {
      return false;
    }

    if (this._camera_controller.handle_event(event)) {
      return true;
    }
    return this._simulation_controller.handle_event(event);
  }

  render(world_pos: Position | null, shift_pressed = false): void {
    this._simulation_controller?.render(world_pos, shift_pressed);
  }

  tick(): void {
    if (this._simulation_controller === null) {
      return;
    }
    this._simulation_controller.tick();
  }

  set_time_control_mode(action: TimeControlAction): void {
    this._time_control_buttons?.set_time_control_mode(action);
  }

  select_train(train_id: number): void {
    this.state?.select_train(train_id);
  }

  close_panel(train_id: number): void {
    if (this.state === null) {
      return;
    }
    if (this.state.selected_trains.has(train_id)) {
      this.state.deselect_train(train_id);
    }
  }

  start_train(train_id: number): void {
    if (this.state === null) {
      return;
    }
    this.state.select_train(train_id);
    const train = this._railway.trains.get(train_id);
    if (!train.live) {
      train.start();
    }
  }

  shutdown_train(train_id: number): void {
    if (this.state === null) {
      return;
    }
    this.state.select_train(train_id);
    const train = this._railway.trains.get(train_id);
    if (train.live && train.speed === 0.0) {
      train.shutdown();
    }
  }

  reverse_train(train_id: number): void {
    if (this.state === null) {
      return;
    }
    this.state.select_train(train_id);
    const train = this._railway.trains.get(train_id);
    if (!train.live) {
      train.reverse();
    }
  }

  open_schedule_selector(train_id: number): void {
    if (this.state === null || this._panel_manager === null) {
      return;
    }
    this.state.select_train(train_id);
    const panel = this._panel_manager.get_panel(train_id);
    if (panel === null) {
      return;
    }
    for (const other of this._panel_manager.elements) {
      if (other.train_id !== train_id) {
        other.close_schedule_selector();
      }
    }
    panel.open_schedule_selector();
  }

  select_schedule_timetable(train_id: number, index: number): void {
    const panel = this._panel_manager?.get_panel(train_id) ?? null;
    panel?.schedule_selector?.select_timetable(index);
  }

  select_schedule_start_time(
    train_id: number,
    minutes: number | null,
  ): void {
    const panel = this._panel_manager?.get_panel(train_id) ?? null;
    panel?.schedule_selector?.select_start_time(minutes);
  }

  confirm_schedule(train_id: number): boolean {
    const panel = this._panel_manager?.get_panel(train_id) ?? null;
    if (panel === null || panel.schedule_selector === null) {
      return false;
    }
    const result = panel.schedule_selector.confirm();
    if (result.error !== null) {
      this._context.show_alert(result.error.message);
      return false;
    }
    panel.on_schedule_chosen(
      result.selection.timetable,
      result.selection.start_time,
    );
    return true;
  }

  cancel_schedule_selector(train_id: number): void {
    const panel = this._panel_manager?.get_panel(train_id) ?? null;
    panel?.close_schedule_selector();
  }

  remove_schedule(train_id: number): void {
    if (this.state === null) {
      return;
    }
    this.state.select_train(train_id);
    const train = this._railway.trains.get(train_id);
    if (train.schedule !== null) {
      train.remove_schedule();
    }
  }

  get_ui_snapshot(): SimulationUiSnapshot | null {
    if (
      this.state === null ||
      this._panel_manager === null ||
      this._time_control_buttons === null
    ) {
      return null;
    }
    const hms = this.state.time.get_hms();
    const formatted: [string, string, string] = [
      format_time_part(hms[0]),
      format_time_part(hms[1]),
      format_time_part(hms[2]),
    ];
    const selector_panel = this._panel_manager.active_selector_panel();
    return {
      hms: formatted,
      time_text: `${formatted[0]}:${formatted[1]}:${formatted[2]}`,
      mode: this.state.time_control.mode,
      panels: this._panel_manager.elements.map((panel) => panel.snapshot()),
      schedule_selector:
        selector_panel === null || selector_panel.schedule_selector === null
          ? null
          : {
              train_id: selector_panel.train_id,
              selector: selector_panel.schedule_selector.snapshot(),
            },
    };
  }
}
