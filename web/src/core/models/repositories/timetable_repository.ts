import { Station } from '../station';
import { Timetable, type TimetableData } from '../timetable';

export interface TimetableRepositoryRailway {
  stations: {
    get(station_id: number): Station;
  };
  mark_modified(): void;
}

export class TimetableRepository {
  private _timetables: Timetable[] = [];
  private readonly _railway: TimetableRepositoryRailway;

  constructor(railway: TimetableRepositoryRailway) {
    this._railway = railway;
  }

  add(timetable: Timetable): void {
    this._timetables.push(timetable);
    this._railway.mark_modified();
  }

  remove(timetable: Timetable): void {
    const index = this._timetables.indexOf(timetable);
    if (index === -1) {
      throw new Error('timetable not found');
    }
    this._timetables.splice(index, 1);
    this._railway.mark_modified();
  }

  all(): Timetable[] {
    return this._timetables;
  }

  get(index: number): Timetable {
    const resolved_index = index < 0 ? this._timetables.length + index : index;
    const timetable = this._timetables[resolved_index];
    if (timetable === undefined) {
      throw new RangeError(`timetable index out of range: ${index}`);
    }
    return timetable;
  }

  remove_station_from_all(station_id: number): void {
    for (const timetable of this._timetables) {
      timetable.remove_station_from_stops(station_id);
    }
  }

  calculate_start_times(): void {
    for (const timetable of this._timetables) {
      timetable.calculate_start_times();
    }
  }

  return_start_time(timetable_code: string, start_time: number): void {
    for (const timetable of this._timetables) {
      if (timetable.code === timetable_code) {
        timetable.start_times.push(start_time);
        timetable.start_times.sort((a, b) => a - b);
        return;
      }
    }
  }

  to_dict(): TimetableData[] {
    return this._timetables.map((timetable) => timetable.to_dict());
  }

  static from_dict(
    railway: TimetableRepositoryRailway,
    data: TimetableData[],
  ): TimetableRepository {
    const repo = new TimetableRepository(railway);
    for (const timetable_data of data) {
      const timetable = Timetable.from_dict(timetable_data, railway);
      repo._timetables.push(timetable);
    }
    return repo;
  }
}
