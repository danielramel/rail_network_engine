import type { Renderer } from '../../core/graphics/renderer';
import { SimEventType, type SimEvent } from '../../core/models/event';
import type { Position } from '../../core/models/geometry/position';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import { KeyboardShortcuts } from '../../core/config/keyboard_shortcuts';
import type { AppState } from '../../shared/models/app_state';
import type { AppContext } from '../../shared/models/app_context';
import {
  load_railway_from_text,
  serialize_railway,
  type SetupFileIO,
} from '../../shared/ui/services/app_io';
import { ConstructionMode } from './construction/construction_mode';
import { TrainPlacementMode } from './train_placement/train_placement_mode';
import { SetupState, SetupView } from './setup_state';
import { SetupModeStrategy } from './setup_mode_strategy';
import { TimetableManager } from '../timetable/timetable_manager';

function error_message(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

function default_save_name(filepath: string | null): string {
  if (filepath === null) {
    return 'railway.json';
  }
  const part = filepath.split('/').pop() ?? '';
  if (part === '') {
    return 'railway.json';
  }
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

export class SetupMode {
  readonly setup_state: SetupState;
  readonly strategy: SetupModeStrategy;
  readonly timetable_manager: TimetableManager;
  private readonly _app_state: AppState;
  private readonly _railway: RailwaySystem;
  private readonly _context: AppContext;
  private readonly _io: SetupFileIO;
  private readonly _on_saved?: () => void;

  constructor(
    app_state: AppState,
    railway: RailwaySystem,
    context: AppContext,
    renderer: Renderer,
    io: SetupFileIO,
    on_saved?: () => void,
  ) {
    this._app_state = app_state;
    this._railway = railway;
    this._context = context;
    this._io = io;
    this._on_saved = on_saved;
    this.setup_state = new SetupState(app_state);
    this.strategy = new SetupModeStrategy(
      this.setup_state,
      railway,
      context,
      renderer,
    );
    this.timetable_manager = new TimetableManager(railway);

    this._railway.trains.load_state();
  }

  get app_state(): AppState {
    return this._app_state;
  }

  get railway(): RailwaySystem {
    return this._railway;
  }

  get_current_mode(): ConstructionMode | TrainPlacementMode {
    return this.strategy.current_mode;
  }

  dispatch_event(event: SimEvent): boolean {
    if (event.type === SimEventType.KEYDOWN && event.key !== null) {
      const normalized = KeyboardShortcuts.normalize_key(event.key);
      if (event.ctrl && normalized === 's') {
        void this.save(false);
        return true;
      }
      if (event.ctrl && normalized === 'o') {
        void this.on_open();
        return true;
      }
      if (!event.ctrl) {
        if (normalized === 'r') {
          this.open_timetable();
          return true;
        }
        const view = KeyboardShortcuts.get_setup_view(normalized);
        if (view !== null) {
          this.setup_state.switch_to(view);
          return true;
        }
        const mode = this.strategy.current_mode;
        if (this.setup_state.current_view === SetupView.CONSTRUCTION) {
          const tool = KeyboardShortcuts.get_construction_tool(normalized);
          if (tool !== null && mode instanceof ConstructionMode) {
            mode.state.switch_tool(tool);
            return true;
          }
        } else {
          const tool = KeyboardShortcuts.get_train_placement_tool(normalized);
          if (tool !== null && mode instanceof TrainPlacementMode) {
            mode.state.switch_tool(tool);
            return true;
          }
        }
      }
      return false;
    }
    if (
      event.type === SimEventType.KEYDOWN ||
      event.type === SimEventType.KEYUP
    ) {
      return false;
    }
    return this.strategy.dispatch_event(event);
  }

  render(world_pos: Position | null): void {
    this.strategy.render(world_pos);
  }

  tick(): void {
    this.strategy.tick();
  }

  open_timetable(): void {
    this.timetable_manager.open_window();
  }

  async save(dialog = false): Promise<boolean> {
    const data = serialize_railway(this._railway);
    const current_filepath = this._app_state.filepath;

    if (!dialog && current_filepath !== null) {
      try {
        const written = await this._io.write_existing_file(
          current_filepath,
          data,
        );
        if (written) {
          this._railway.mark_as_saved();
          this._on_saved?.();
          return true;
        }
      } catch (error) {
        this._context.show_alert(
          `Failed to save file: ${current_filepath}\nIssue with saving: ${error_message(error)}`,
        );
        return false;
      }
    }

    let filepath: string | null = null;
    try {
      filepath = await this._io.save_json_file(
        'Save simulation as...',
        data,
        default_save_name(current_filepath),
      );
      if (!filepath) {
        return false;
      }
      this._app_state.filepath = filepath;
      this._railway.mark_as_saved();
      this._on_saved?.();
      return true;
    } catch (error) {
      this._context.show_alert(
        `Failed to save file: ${filepath ?? ''}\nIssue with saving: ${error_message(error)}`,
      );
      return false;
    }
  }

  async confirm_unsaved_changes(): Promise<boolean> {
    if (this._railway.is_saved) {
      return true;
    }

    const result = await this._io.confirm_unsaved_changes(
      'Unsaved Changes',
      'You have unsaved changes. Save before proceeding?',
    );
    if (result === true) {
      return this.save(false);
    }
    if (result === false) {
      return true;
    }
    return false;
  }

  async on_exit(): Promise<void> {
    const can_continue = await this.confirm_unsaved_changes();
    if (can_continue) {
      this._app_state.exit(this._app_state.filepath ?? '');
    }
  }

  async on_open(): Promise<void> {
    const can_continue = await this.confirm_unsaved_changes();
    if (!can_continue) {
      return;
    }

    let filepath: string | null = null;
    try {
      const opened = await this._io.open_json_file(
        'Open simulation from...',
      );
      if (!opened) {
        return;
      }
      filepath = opened.path;
      load_railway_from_text(this._railway, opened.text);
      this._app_state.filepath = filepath;
      this.strategy.reset_current();
    } catch (error) {
      this._context.show_alert(
        `Failed to load file: ${filepath ?? ''}\nIssue with loading: ${error_message(error)}`,
      );
      this._app_state.filepath = null;
    }
  }
}
