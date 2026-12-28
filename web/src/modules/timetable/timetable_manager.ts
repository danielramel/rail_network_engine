import { Color, type Rgb } from '../../core/config/color';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import { Timetable } from '../../core/models/timetable';
import {
  TimetableEditor,
  type TimetableEditorData,
  type TimetableEditorMessage,
  type TimetableEditorSnapshot,
} from './timetable_editor';

export interface TimetableStopRowDisplay {
  station: string;
  arrival: string;
  departure: string;
  travel: string;
  stop: string;
}

export interface TimetableRowDisplay {
  index: number;
  code: string;
  color: string;
  color_rgb: Rgb;
  summary: string;
  first: string;
  last: string;
  frequency: string;
  expanded: boolean;
  stop_rows: TimetableStopRowDisplay[];
}

export interface TimetableUiSnapshot {
  window_open: boolean;
  rows: TimetableRowDisplay[];
  editor: TimetableEditorSnapshot | null;
  editing_index: number | null;
}

export interface ComputedTimetableTimes {
  arrivals: Array<number | null>;
  departures: Array<number | null>;
}

function pyFloorMod(value: number, divisor: number): number {
  const remainder = value % divisor;
  if (remainder === 0) {
    return 0;
  }
  return remainder < 0 ? remainder + divisor : remainder;
}

export function format_time(minutes: number | null): string {
  if (minutes === null) {
    return '';
  }
  const hours = Math.floor(minutes / 60);
  const mins = pyFloorMod(minutes, 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function hhmm_to_minutes(hhmm: string): number {
  const [hours, minutes] = hhmm.split(':');
  return Number.parseInt(hours, 10) * 60 + Number.parseInt(minutes, 10);
}

export function format_timetable(timetable: Timetable): string {
  const stops = timetable.stops;
  if (stops.length === 0) {
    return 'No stations';
  }
  const names = stops.slice(0, 3).map((stop) => stop.station.name);
  if (stops.length > 3) {
    return (
      names.join(' → ') +
      ' → ...' +
      ' → ' +
      stops[stops.length - 1].station.name +
      ` (${timetable.get_full_travel_time()} min)`
    );
  }
  return names.join(' → ') + ` (${timetable.get_full_travel_time()} min)`;
}

export function compute_times(timetable: Timetable): ComputedTimetableTimes {
  const arrivals: Array<number | null> = [];
  const departures: Array<number | null> = [];
  let current_dep = timetable.first_train;
  for (let index = 0; index < timetable.stops.length; index += 1) {
    const stop = timetable.stops[index];
    if (index === 0) {
      arrivals.push(null);
      departures.push(current_dep);
      continue;
    }
    const travel =
      stop.travel_time !== null ? Math.trunc(stop.travel_time) : 0;
    const arr = current_dep + travel;
    arrivals.push(arr);
    const stop_time =
      stop.stop_time !== null ? Math.trunc(stop.stop_time) : 0;
    if (index === timetable.stops.length - 1) {
      departures.push(null);
    } else {
      current_dep = arr + stop_time;
      departures.push(current_dep);
    }
  }
  return { arrivals, departures };
}

export function build_timetable_from_dialog(
  railway: RailwaySystem,
  data: TimetableEditorData,
): Timetable {
  const first_dep = hhmm_to_minutes(data.first_train_time);
  const last_dep = hhmm_to_minutes(data.last_train_time);

  const computed_stops = data.stops.map((stop) => {
    const station = railway.stations.get(stop.id);
    return {
      station,
      travel_time: stop.travel_time ?? null,
      stop_time: stop.stop_time ?? null,
    };
  });

  return new Timetable(
    data.code,
    data.color ?? 'RED',
    first_dep,
    last_dep,
    data.frequency,
    [],
    computed_stops,
  );
}

/**
 * Pure TS logic for the timetable window/manager: expanding rows, editing
 * timetables through the editor model, and persisting changes into
 * railway.timetables.
 */
export class TimetableManager {
  readonly railway: RailwaySystem;
  expanded_rows = new Set<number>();
  window_open = false;
  editor: TimetableEditor | null = null;
  editing_index: number | null = null;

  constructor(railway: RailwaySystem) {
    this.railway = railway;
  }

  open_window(): void {
    this.window_open = true;
  }

  close_window(): void {
    this.window_open = false;
    this.close_editor();
  }

  toggle_row(index: number): void {
    if (this.expanded_rows.has(index)) {
      this.expanded_rows.delete(index);
    } else {
      this.expanded_rows.add(index);
    }
  }

  open_add_editor(): void {
    this.editor = new TimetableEditor(this.railway);
    this.editing_index = null;
  }

  open_edit_editor(index: number): void {
    const timetable = this.railway.timetables.get(index);
    this.editor = new TimetableEditor(this.railway, timetable);
    this.editing_index = index;
  }

  close_editor(): void {
    this.editor = null;
    this.editing_index = null;
  }

  validate_editor(): TimetableEditorMessage | null {
    if (this.editor === null) {
      return null;
    }
    const editing_timetable =
      this.editing_index !== null
        ? this.railway.timetables.get(this.editing_index)
        : null;
    return this.editor.validate_code(editing_timetable);
  }

  commit_editor(): Timetable | null {
    if (this.editor === null) {
      return null;
    }
    const data = this.editor.get_data();
    const updated = build_timetable_from_dialog(this.railway, data);
    if (this.editing_index !== null) {
      const existing = this.railway.timetables.get(this.editing_index);
      this.railway.timetables.remove(existing);
      this.railway.timetables.add(updated);
      if (this.expanded_rows.has(this.editing_index)) {
        this.expanded_rows.delete(this.editing_index);
      }
    } else {
      this.railway.timetables.add(updated);
    }
    this.editor = null;
    this.editing_index = null;
    return updated;
  }

  delete_timetable(index: number): void {
    const timetable = this.railway.timetables.get(index);
    this.railway.timetables.remove(timetable);
    this.expanded_rows.delete(index);
  }

  get_window_rows(): TimetableRowDisplay[] {
    return this.railway.timetables.all().map((timetable, index) => {
      const expanded = this.expanded_rows.has(index);
      const stop_rows: TimetableStopRowDisplay[] = [];
      if (expanded) {
        const { arrivals, departures } = compute_times(timetable);
        for (let i = 0; i < timetable.stops.length; i += 1) {
          const stop = timetable.stops[i];
          stop_rows.push({
            station: stop.station.name,
            arrival: format_time(arrivals[i] ?? null),
            departure: format_time(departures[i] ?? null),
            travel:
              stop.travel_time === null ? '' : `${stop.travel_time} min`,
            stop: stop.stop_time === null ? '' : `${stop.stop_time} min`,
          });
        }
      }
      return {
        index,
        code: timetable.code,
        color: timetable.color,
        color_rgb: Color.get(timetable.color),
        summary: format_timetable(timetable),
        first: format_time(timetable.first_train),
        last: format_time(timetable.last_train),
        frequency: `${timetable.frequency} min`,
        expanded,
        stop_rows,
      };
    });
  }

  snapshot(): TimetableUiSnapshot {
    return {
      window_open: this.window_open,
      rows: this.get_window_rows(),
      editor: this.editor === null ? null : this.editor.snapshot(),
      editing_index: this.editing_index,
    };
  }
}
