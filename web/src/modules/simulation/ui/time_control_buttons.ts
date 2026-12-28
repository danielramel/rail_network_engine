import { Config } from '../../../core/config/config';
import {
  KeyboardShortcuts,
  type TimeControlAction,
} from '../../../core/config/keyboard_shortcuts';
import {
  TimeControlMode,
  type TimeControlState,
} from '../models/simulation_state';

export const TIME_CONTROL_MODES: readonly TimeControlMode[] = [
  TimeControlMode.PAUSE,
  TimeControlMode.PLAY,
  TimeControlMode.FAST_FORWARD,
  TimeControlMode.SUPER_FAST_FORWARD,
];

export interface TimeControlButtonLayout {
  mode: TimeControlMode;
  x: number;
  y: number;
  width: number;
  height: number;
  icon: string;
}

export function time_control_mode_name(mode: TimeControlMode): string {
  switch (mode) {
    case TimeControlMode.PAUSE:
      return 'PAUSE';
    case TimeControlMode.PLAY:
      return 'PLAY';
    case TimeControlMode.FAST_FORWARD:
      return 'FAST_FORWARD';
    case TimeControlMode.SUPER_FAST_FORWARD:
      return 'SUPER_FAST_FORWARD';
  }
}

function collide_rect(
  rect: TimeControlButtonLayout,
  x: number,
  y: number,
): boolean {
  return (
    rect.x <= x &&
    x < rect.x + rect.width &&
    rect.y <= y &&
    y < rect.y + rect.height
  );
}

/**
 * Pure TS model for the simulation time control buttons and shortcuts.
 * Layout mirrors the desktop button grid in time_control_buttons.py.
 */
export class TimeControlButtons {
  readonly time_control_state: TimeControlState;
  readonly buttons: TimeControlButtonLayout[];

  constructor(time_control_state: TimeControlState) {
    this.time_control_state = time_control_state;
    const button_margin = Math.floor(Config.BUTTON_SIZE / 5);
    this.buttons = TIME_CONTROL_MODES.map((mode, index) => {
      const offset = (Config.BUTTON_SIZE + button_margin) * index;
      return {
        mode,
        x: button_margin + offset,
        y: button_margin,
        width: Config.BUTTON_SIZE,
        height: Config.BUTTON_SIZE,
        icon: time_control_mode_name(mode),
      };
    });
  }

  set_time_control_mode(mode: TimeControlAction): void {
    if (mode === 'toggle_pause') {
      this.time_control_state.toggle_pause();
    } else {
      this.time_control_state.switch_mode(mode);
    }
  }

  handle_key(key: string): boolean {
    const action = KeyboardShortcuts.get_time_control_action(key);
    if (action === null) {
      return false;
    }
    this.set_time_control_mode(action);
    return true;
  }

  button_at(x: number, y: number): TimeControlMode | null {
    for (const button of this.buttons) {
      if (collide_rect(button, x, y)) {
        return button.mode;
      }
    }
    return null;
  }

  handle_click(x: number, y: number, is_left_click = true): boolean {
    const mode = this.button_at(x, y);
    if (mode === null) {
      return false;
    }
    if (is_left_click) {
      this.time_control_state.mode = mode;
    }
    return true;
  }

  contains(x: number, y: number): boolean {
    return this.button_at(x, y) !== null;
  }
}
