import { Color, type Rgb } from '../../../core/config/color';
import type { Timetable } from '../../../core/models/timetable';

export interface ScheduleSelectorEntry {
  index: number;
  timetable: Timetable;
  label: string;
  color: string;
  color_rgb: Rgb;
}

export interface ScheduleSelectorEntrySnapshot {
  index: number;
  code: string;
  label: string;
  color: string;
  color_rgb: Rgb;
  selected: boolean;
}

export interface ScheduleStartTimeSnapshot {
  minutes: number;
  label: string;
  selected: boolean;
}

export interface ScheduleSelectorSnapshot {
  entries: ScheduleSelectorEntrySnapshot[];
  selected_index: number | null;
  start_times: ScheduleStartTimeSnapshot[];
  no_start_times: boolean;
  can_confirm: boolean;
}

export interface ScheduleSelection {
  timetable: Timetable;
  start_time: number;
}

export interface ScheduleSelectorMessage {
  title: string;
  message: string;
}

export type ScheduleConfirmResult =
  | { selection: ScheduleSelection; error: null }
  | { selection: null; error: ScheduleSelectorMessage };

function pyFloorMod(value: number, divisor: number): number {
  const remainder = value % divisor;
  if (remainder === 0) {
    return 0;
  }
  return remainder < 0 ? remainder + divisor : remainder;
}

/**
 * Pure TS model replacing the PyQt ScheduleSelector dialog. It tracks the
 * selected timetable and start time and emits the chosen pair on confirm.
 */
export class ScheduleSelector {
  private readonly _timetables: Timetable[];
  selected_timetable: Timetable | null = null;
  selected_start_time: number | null = null;

  constructor(timetables: Timetable[]) {
    this._timetables = timetables;
  }

  get timetables(): Timetable[] {
    return this._timetables;
  }

  static format_time(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const mins = pyFloorMod(minutes, 60);
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  }

  static format_label(timetable: Timetable): string {
    if (timetable.stops.length === 0) {
      return `${timetable.code} — (no stations)`;
    }
    const first_station = timetable.stops[0].station.name;
    const last_station =
      timetable.stops[timetable.stops.length - 1].station.name;
    return `${timetable.code} — ${first_station} → ${last_station}`;
  }

  get entries(): ScheduleSelectorEntry[] {
    return this._timetables.map((timetable, index) => ({
      index,
      timetable,
      label: ScheduleSelector.format_label(timetable),
      color: timetable.color,
      color_rgb: Color.get(timetable.color),
    }));
  }

  get selected_index(): number | null {
    if (this.selected_timetable === null) {
      return null;
    }
    const index = this._timetables.indexOf(this.selected_timetable);
    return index === -1 ? null : index;
  }

  get start_times(): number[] {
    return this.selected_timetable?.start_times ?? [];
  }

  select_timetable(index: number): void {
    const timetable = this._timetables[index];
    if (timetable === undefined) {
      this.selected_timetable = null;
      this.selected_start_time = null;
      return;
    }
    this.selected_timetable = timetable;
    this.selected_start_time = null;
  }

  select_start_time(minutes: number | null): void {
    this.selected_start_time = minutes;
  }

  get can_confirm(): boolean {
    return (
      this.selected_timetable !== null &&
      this.selected_timetable.start_times.length > 0
    );
  }

  confirm(): ScheduleConfirmResult {
    if (
      this.selected_timetable === null ||
      this.selected_start_time === null
    ) {
      return {
        selection: null,
        error: {
          title: 'Incomplete selection',
          message: 'Select both timetable and start time.',
        },
      };
    }
    return {
      selection: {
        timetable: this.selected_timetable,
        start_time: this.selected_start_time,
      },
      error: null,
    };
  }

  snapshot(): ScheduleSelectorSnapshot {
    const selected_index = this.selected_index;
    const selected = this.selected_timetable;
    const start_times =
      selected === null
        ? []
        : selected.start_times.map((minutes) => ({
            minutes,
            label: ScheduleSelector.format_time(minutes),
            selected: minutes === this.selected_start_time,
          }));
    return {
      entries: this.entries.map((entry) => ({
        index: entry.index,
        code: entry.timetable.code,
        label: entry.label,
        color: entry.color,
        color_rgb: entry.color_rgb,
        selected: entry.index === selected_index,
      })),
      selected_index,
      start_times,
      no_start_times: selected !== null && start_times.length === 0,
      can_confirm: this.can_confirm,
    };
  }
}
