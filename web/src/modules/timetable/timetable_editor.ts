import { Color } from '../../core/config/color';
import type { RailwaySystem } from '../../core/models/railway/railway_system';
import type { Timetable, TimetableStopData } from '../../core/models/timetable';

export const TIMETABLE_FREQUENCIES: readonly number[] = [
  5, 10, 15, 20, 30, 60, 90, 120,
];

export interface TimetableEditorData {
  code: string;
  color: string;
  first_train_time: string;
  last_train_time: string;
  frequency: number;
  stops: TimetableStopData[];
}

export interface TimetableEditorMessage {
  title: string;
  message: string;
}

export interface EditorStationRow {
  station_id: number | null;
  travel_time: number;
  stop_time: number;
}

export interface EditorRowSnapshot {
  row_number: number;
  indicator: string;
  selected: boolean;
  station_id: number | null;
  show_travel: boolean;
  show_stop: boolean;
  travel_time: number | null;
  stop_time: number | null;
  arrival: string;
  departure: string;
}

export interface StationOption {
  id: number;
  name: string;
}

export interface TimetableEditorSnapshot {
  title: string;
  code: string;
  color: string;
  colors: string[];
  first_train_time: string;
  last_train_time: string;
  frequency: number;
  frequencies: number[];
  stations: StationOption[];
  rows: EditorRowSnapshot[];
}

function pyFloorMod(value: number, divisor: number): number {
  const remainder = value % divisor;
  if (remainder === 0) {
    return 0;
  }
  return remainder < 0 ? remainder + divisor : remainder;
}

function format_hhmm(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = pyFloorMod(minutes, 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function format_qtime(total_minutes: number): string {
  // QTime.addSecs wraps at 24 hours.
  const minutes_in_day = pyFloorMod(Math.trunc(total_minutes), 24 * 60);
  const hours = Math.floor(minutes_in_day / 60);
  const mins = pyFloorMod(minutes_in_day, 60);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

function parse_hhmm(hhmm: string): number {
  const [hours_text = '0', minutes_text = '0'] = hhmm.split(':');
  const hours = Number.parseInt(hours_text, 10);
  const minutes = Number.parseInt(minutes_text, 10);
  const safe_hours = Number.isNaN(hours) ? 0 : hours;
  const safe_minutes = Number.isNaN(minutes) ? 0 : minutes;
  return safe_hours * 60 + safe_minutes;
}

/**
 * Pure TS logic for the timetable editor. Mirrors the validation, row editing
 * and get_data/set_data conversion of the Python timetable editor without any
 * widget-framework dependency.
 */
export class TimetableEditor {
  private readonly _railway: RailwaySystem;
  private readonly _editing_timetable: Timetable | null;

  code = '';
  color: string;
  first_train_time = '06:00';
  last_train_time = '06:00';
  frequency: number;
  selected_row: number | null = null;
  rows: EditorStationRow[] = [];

  constructor(railway: RailwaySystem, timetable: Timetable | null = null) {
    this._railway = railway;
    this._editing_timetable = timetable;
    const colors = Color.all();
    this.color = colors.length > 0 ? colors[0] : 'BLACK';
    this.frequency = TIMETABLE_FREQUENCIES[0];

    this.add_empty_station_row(0);
    this.add_empty_station_row(1);

    if (timetable !== null) {
      this.set_data(timetable);
    }
  }

  get editing_timetable(): Timetable | null {
    return this._editing_timetable;
  }

  get title(): string {
    return this._editing_timetable !== null ? 'Edit timetable' : 'Add timetable';
  }

  station_options(): StationOption[] {
    return this._railway.stations.all().map((station) => ({
      id: station.id,
      name: station.name,
    }));
  }

  private _default_station_id(): number | null {
    const stations = this._railway.stations.all();
    return stations.length > 0 ? stations[0].id : null;
  }

  add_empty_station_row(row: number): void {
    if (row === this.rows.length && row > 1) {
      this.rows[row - 1].stop_time = 1;
    }
    this.rows.splice(row, 0, {
      station_id: this._default_station_id(),
      travel_time: 5,
      stop_time: 1,
    });
  }

  add_row_clicked(): void {
    const row =
      this.selected_row === null
        ? this.rows.length - 1
        : this.selected_row;
    this.add_empty_station_row(row + 1);
  }

  on_cell_clicked(row: number, column: number): void {
    if (column !== 0) {
      return;
    }
    if (this.selected_row === row) {
      this.selected_row = null;
      return;
    }
    this.selected_row = row;
  }

  remove_selected_row(): TimetableEditorMessage | null {
    if (this.selected_row === null) {
      return {
        title: 'No selection',
        message: 'Please select a station row to remove.',
      };
    }
    if (this.rows.length <= 2) {
      return {
        title: 'Cannot remove',
        message: 'At least two station rows are required.',
      };
    }
    this.rows.splice(this.selected_row, 1);
    this.selected_row = null;
    return null;
  }

  validate_code(
    editing_timetable: Timetable | null,
  ): TimetableEditorMessage | null {
    const trimmed = this.code.trim();
    if (trimmed.length === 0) {
      return {
        title: 'Invalid input',
        message: 'timetable code cannot be empty.',
      };
    }

    const check_unique =
      editing_timetable === null || trimmed !== editing_timetable.code;
    if (check_unique) {
      for (const existing of this._railway.timetables.all()) {
        if (existing.code === trimmed) {
          return {
            title: 'Invalid input',
            message: 'timetable code must be unique.',
          };
        }
      }
    }
    return null;
  }

  set_data(timetable: Timetable): void {
    this.code = timetable.code;
    if (Color.all().includes(timetable.color)) {
      this.color = timetable.color;
    }

    this.first_train_time = format_hhmm(timetable.first_train);
    this.last_train_time = format_hhmm(timetable.last_train);

    if (TIMETABLE_FREQUENCIES.includes(timetable.frequency)) {
      this.frequency = timetable.frequency;
    }

    this.rows = [];
    this.selected_row = null;

    for (let index = 0; index < timetable.stops.length; index += 1) {
      this.add_empty_station_row(index);
    }
    for (let index = 0; index < timetable.stops.length; index += 1) {
      const stop = timetable.stops[index];
      const row = this.rows[index];
      const options = this.station_options();
      if (options.some((option) => option.id === stop.station.id)) {
        row.station_id = stop.station.id;
      }
      if (index > 0 && stop.travel_time !== null) {
        row.travel_time = stop.travel_time;
      }
      if (index < timetable.stops.length - 1 && stop.stop_time !== null) {
        row.stop_time = stop.stop_time;
      }
    }
  }

  get_data(): TimetableEditorData {
    const stops: TimetableStopData[] = [];
    if (this.rows.length > 1) {
      const first = this.rows[0];
      stops.push({
        id: first.station_id as number,
        travel_time: null,
        stop_time: null,
      });
      for (let row_index = 1; row_index < this.rows.length - 1; row_index += 1) {
        const row = this.rows[row_index];
        stops.push({
          id: row.station_id as number,
          travel_time: row.travel_time || 0,
          stop_time: row.stop_time || 0,
        });
      }
      const last = this.rows[this.rows.length - 1];
      stops.push({
        id: last.station_id as number,
        travel_time: last.travel_time,
        stop_time: null,
      });
    }

    return {
      code: this.code.trim(),
      color: this.color,
      first_train_time: this.first_train_time,
      last_train_time: this.last_train_time,
      frequency: this.frequency,
      stops,
    };
  }

  get_rows_snapshot(): EditorRowSnapshot[] {
    const row_count = this.rows.length;
    let departure_minutes = parse_hhmm(this.first_train_time);
    const departure_text = format_qtime(departure_minutes);
    const result: EditorRowSnapshot[] = [];

    for (let row_index = 0; row_index < row_count; row_index += 1) {
      const row = this.rows[row_index];
      let arrival_text = '';
      let row_departure_text = '';
      let travel_time: number | null = null;
      let stop_time: number | null = null;

      if (row_index === 0) {
        row_departure_text = departure_text;
      } else {
        const travel = Math.trunc(row.travel_time);
        const arrival_minutes = departure_minutes + travel;
        arrival_text = format_qtime(arrival_minutes);
        travel_time = travel;
        if (row_index === row_count - 1) {
          row_departure_text = '';
        } else {
          const stop = Math.trunc(row.stop_time);
          stop_time = stop;
          departure_minutes = arrival_minutes + stop;
          row_departure_text = format_qtime(departure_minutes);
        }
      }

      result.push({
        row_number: row_index + 1,
        indicator:
          this.selected_row === row_index ? '▶' : String(row_index + 1),
        selected: this.selected_row === row_index,
        station_id: row.station_id,
        show_travel: row_index > 0,
        show_stop: row_index > 0 && row_index < row_count - 1,
        travel_time,
        stop_time,
        arrival: arrival_text,
        departure: row_departure_text,
      });
    }

    return result;
  }

  snapshot(): TimetableEditorSnapshot {
    return {
      title: this.title,
      code: this.code,
      color: this.color,
      colors: Color.all(),
      first_train_time: this.first_train_time,
      last_train_time: this.last_train_time,
      frequency: this.frequency,
      frequencies: [...TIMETABLE_FREQUENCIES],
      stations: this.station_options(),
      rows: this.get_rows_snapshot(),
    };
  }
}
