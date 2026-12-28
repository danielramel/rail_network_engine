import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Color } from '../src/core/config/color';
import { Node } from '../src/core/models/geometry/node';
import { RailwaySystem } from '../src/core/models/railway/railway_system';
import { Station } from '../src/core/models/station';
import { Timetable } from '../src/core/models/timetable';
import {
  TimetableEditor,
  TIMETABLE_FREQUENCIES,
} from '../src/modules/timetable/timetable_editor';
import {
  build_timetable_from_dialog,
  compute_times,
  format_timetable,
  format_time,
  hhmm_to_minutes,
  TimetableManager,
} from '../src/modules/timetable/timetable_manager';

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../MIGRATION/fixtures/operations.json', import.meta.url),
    ),
    'utf8',
  ),
) as {
  timetable: {
    to_dict: {
      code: string;
      color: string;
      first_train: number;
      last_train: number;
      frequency: number;
      stops: Array<{
        id: number;
        travel_time: number | null;
        stop_time: number | null;
      }>;
    };
    start_times_before: number[];
  };
};

function make_railway(): {
  railway: RailwaySystem;
  alpha: Station;
  beta: Station;
  gamma: Station;
} {
  const railway = new RailwaySystem();
  const alpha = railway.stations.add(new Node(0, 0), 'Alpha') as Station;
  const beta = railway.stations.add(new Node(1, 0), 'Beta') as Station;
  const gamma = railway.stations.add(new Node(2, 0), 'Gamma') as Station;
  return { railway, alpha, beta, gamma };
}

function make_fixture_timetable(
  alpha: Station,
  beta: Station,
  gamma: Station,
): Timetable {
  const data = fixture.timetable.to_dict;
  return new Timetable(
    data.code,
    data.color,
    data.first_train,
    data.last_train,
    data.frequency,
    [],
    [
      { station: alpha, travel_time: null, stop_time: null },
      { station: beta, travel_time: 5, stop_time: 2 },
      { station: gamma, travel_time: 4, stop_time: null },
    ],
  );
}

describe('TimetableEditor validation and mapping', () => {
  it('maps set_data into rows/times and get_data back to the Python shape', () => {
    const { railway, alpha, beta, gamma } = make_railway();
    const timetable = make_fixture_timetable(alpha, beta, gamma);
    const editor = new TimetableEditor(railway, timetable);

    expect(editor.title).toBe('Edit timetable');
    expect(editor.code).toBe('T1');
    expect(editor.color).toBe('GREEN');
    expect(editor.first_train_time).toBe('07:00');
    expect(editor.last_train_time).toBe('09:00');
    expect(editor.frequency).toBe(60);
    expect(editor.rows).toHaveLength(3);

    const snapshot = editor.snapshot();
    expect(snapshot.rows).toEqual([
      {
        row_number: 1,
        indicator: '1',
        selected: false,
        station_id: alpha.id,
        show_travel: false,
        show_stop: false,
        travel_time: null,
        stop_time: null,
        arrival: '',
        departure: '07:00',
      },
      {
        row_number: 2,
        indicator: '2',
        selected: false,
        station_id: beta.id,
        show_travel: true,
        show_stop: true,
        travel_time: 5,
        stop_time: 2,
        arrival: '07:05',
        departure: '07:07',
      },
      {
        row_number: 3,
        indicator: '3',
        selected: false,
        station_id: gamma.id,
        show_travel: true,
        show_stop: false,
        travel_time: 4,
        stop_time: null,
        arrival: '07:11',
        departure: '',
      },
    ]);

    const data = editor.get_data();
    expect(data).toEqual({
      code: 'T1',
      color: 'GREEN',
      first_train_time: '07:00',
      last_train_time: '09:00',
      frequency: 60,
      stops: fixture.timetable.to_dict.stops,
    });

    const rebuilt = build_timetable_from_dialog(railway, data);
    expect(rebuilt.to_dict()).toEqual(fixture.timetable.to_dict);
    expect(format_time(rebuilt.first_train)).toBe('07:00');
    expect(format_time(null)).toBe('');
    expect(hhmm_to_minutes('07:00')).toBe(420);

    const times = compute_times(rebuilt);
    expect(times.arrivals).toEqual([null, 425, 431]);
    expect(times.departures).toEqual([420, 427, null]);
    expect(format_timetable(rebuilt)).toBe('Alpha → Beta → Gamma (11 min)');
  });

  it('uses Python defaults for a new editor and validates empty/unique codes', () => {
    const { railway } = make_railway();
    const editor = new TimetableEditor(railway);

    expect(editor.title).toBe('Add timetable');
    expect(editor.code).toBe('');
    expect(editor.color).toBe(Color.all()[0]);
    expect(editor.first_train_time).toBe('06:00');
    expect(editor.last_train_time).toBe('06:00');
    expect(editor.frequency).toBe(TIMETABLE_FREQUENCIES[0]);
    expect(editor.rows).toHaveLength(2);
    expect(editor.rows[0].station_id).toBe(1);
    expect(editor.rows[1].travel_time).toBe(5);
    expect(editor.rows[1].stop_time).toBe(1);

    expect(editor.validate_code(null)).toEqual({
      title: 'Invalid input',
      message: 'timetable code cannot be empty.',
    });

    const existing = new Timetable('T1', 'GREEN', 420, 540, 60);
    railway.timetables.add(existing);
    editor.code = '  T1  ';
    expect(editor.validate_code(null)).toEqual({
      title: 'Invalid input',
      message: 'timetable code must be unique.',
    });

    // Editing the same timetable with an unchanged code skips the uniqueness check.
    expect(editor.validate_code(existing)).toBeNull();

    editor.code = 'T2';
    railway.timetables.add(new Timetable('T2', 'BLUE', 420, 540, 60));
    expect(editor.validate_code(null)).toEqual({
      title: 'Invalid input',
      message: 'timetable code must be unique.',
    });

    editor.code = 'T3';
    expect(editor.validate_code(null)).toBeNull();
  });

  it('adds rows below selection and enforces two-row minimum on removal', () => {
    const { railway } = make_railway();
    const editor = new TimetableEditor(railway);

    editor.on_cell_clicked(1, 1);
    expect(editor.selected_row).toBeNull();
    editor.on_cell_clicked(1, 0);
    expect(editor.selected_row).toBe(1);
    expect(editor.get_rows_snapshot()[1].indicator).toBe('▶');

    editor.add_row_clicked();
    expect(editor.rows).toHaveLength(3);
    expect(editor.get_rows_snapshot()[2].show_travel).toBe(true);
    expect(editor.get_rows_snapshot()[2].show_stop).toBe(false);

    expect(editor.remove_selected_row()).toBeNull();
    expect(editor.rows).toHaveLength(2);
    expect(editor.selected_row).toBeNull();
    expect(editor.get_rows_snapshot().map((row) => row.indicator)).toEqual([
      '1',
      '2',
    ]);

    expect(editor.remove_selected_row()).toEqual({
      title: 'No selection',
      message: 'Please select a station row to remove.',
    });
    editor.on_cell_clicked(0, 0);
    expect(editor.remove_selected_row()).toEqual({
      title: 'Cannot remove',
      message: 'At least two station rows are required.',
    });
  });
});

describe('TimetableManager repository updates and display', () => {
  it('adds, expands, edits and deletes through railway.timetables', () => {
    const { railway } = make_railway();
    const manager = new TimetableManager(railway);
    expect(manager.snapshot().window_open).toBe(false);
    manager.open_window();
    expect(manager.snapshot().window_open).toBe(true);

    manager.open_add_editor();
    expect(manager.snapshot().editor?.title).toBe('Add timetable');
    const editor = manager.editor as TimetableEditor;
    editor.code = 'T1';
    editor.color = 'GREEN';
    editor.first_train_time = '07:00';
    editor.last_train_time = '09:00';
    editor.frequency = 60;
    editor.rows[0].station_id = 1;
    editor.rows[1].station_id = 2;
    editor.rows[1].travel_time = 5;

    expect(manager.validate_editor()).toBeNull();
    const added = manager.commit_editor() as Timetable;
    expect(added.to_dict()).toEqual({
      code: 'T1',
      color: 'GREEN',
      first_train: 420,
      last_train: 540,
      frequency: 60,
      stops: [
        { id: 1, travel_time: null, stop_time: null },
        { id: 2, travel_time: 5, stop_time: null },
      ],
    });
    expect(railway.timetables.all()).toHaveLength(1);
    expect(railway.is_saved).toBe(false);
    expect(manager.editor).toBeNull();

    expect(added.start_times).toEqual([]);
    railway.timetables.calculate_start_times();
    expect(added.start_times).toEqual(fixture.timetable.start_times_before);

    manager.toggle_row(0);
    let rows = manager.snapshot().rows;
    expect(rows[0].expanded).toBe(true);
    expect(rows[0].summary).toBe('Alpha → Beta (5 min)');
    expect(rows[0].stop_rows).toEqual([
      {
        station: 'Alpha',
        arrival: '',
        departure: '07:00',
        travel: '',
        stop: '',
      },
      {
        station: 'Beta',
        arrival: '07:05',
        departure: '',
        travel: '5 min',
        stop: '',
      },
    ]);

    manager.open_edit_editor(0);
    expect(manager.snapshot().editor?.title).toBe('Edit timetable');
    (manager.editor as TimetableEditor).code = 'T1x';
    expect(manager.validate_editor()).toBeNull();
    const updated = manager.commit_editor() as Timetable;
    expect(updated.code).toBe('T1x');
    expect(updated.start_times).toEqual([]);
    expect(manager.expanded_rows.has(0)).toBe(false);

    manager.open_add_editor();
    const second_editor = manager.editor as TimetableEditor;
    second_editor.code = 'T2';
    second_editor.first_train_time = '08:00';
    second_editor.last_train_time = '08:00';
    second_editor.rows[0].station_id = 1;
    second_editor.rows[1].station_id = 2;
    second_editor.rows[1].travel_time = 5;
    manager.commit_editor();
    expect(railway.timetables.all().map((t) => t.code)).toEqual(['T1x', 'T2']);

    // Python removes and appends edited timetables, moving them to the end.
    manager.open_edit_editor(0);
    (manager.editor as TimetableEditor).code = 'T1y';
    manager.commit_editor();
    expect(railway.timetables.all().map((t) => t.code)).toEqual([
      'T2',
      'T1y',
    ]);

    manager.toggle_row(0);
    expect(manager.expanded_rows.has(0)).toBe(true);
    manager.delete_timetable(0);
    expect(railway.timetables.all().map((t) => t.code)).toEqual(['T1y']);
    expect(manager.expanded_rows.has(0)).toBe(false);
  });

  it('formats long summaries and computes times with missing values as zero', () => {
    const { railway, alpha, beta, gamma } = make_railway();
    const delta = railway.stations.add(new Node(3, 0), 'Delta') as Station;
    const timetable = new Timetable('T4', 'RED', 420, 480, 30, [], [
      { station: alpha, travel_time: null, stop_time: null },
      { station: beta, travel_time: 5, stop_time: 1 },
      { station: gamma, travel_time: null, stop_time: null },
      { station: delta, travel_time: 4, stop_time: null },
    ]);
    expect(format_timetable(timetable)).toBe(
      'Alpha → Beta → Gamma → ... → Delta (10 min)',
    );
    expect(compute_times(timetable)).toEqual({
      arrivals: [null, 425, 426, 430],
      departures: [420, 426, 426, null],
    });
    const empty = new Timetable('T5', 'RED', 420, 480, 30);
    expect(format_timetable(empty)).toBe('No stations');
    expect(compute_times(empty)).toEqual({ arrivals: [], departures: [] });
  });
});
