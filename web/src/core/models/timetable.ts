import type { Station } from './station';
import { Schedule } from './schedule';

export interface TimetableStop {
  station: Station;
  travel_time: number | null;
  stop_time: number | null;
}

export interface TimetableStopData {
  id: number;
  travel_time: number | null;
  stop_time: number | null;
}

export interface TimetableData {
  code: string;
  color: string;
  first_train: number;
  last_train: number;
  frequency: number;
  stops: TimetableStopData[];
}

export interface TimetableRailway {
  stations: {
    get(station_id: number): Station;
  };
}

export class Timetable {
  code: string;
  color: string;
  first_train: number;
  last_train: number;
  frequency: number;
  start_times: number[];
  stops: TimetableStop[];

  constructor(
    code: string,
    color: string,
    first_train: number,
    last_train: number,
    frequency: number,
    start_times: number[] = [],
    stops: TimetableStop[] = [],
  ) {
    this.code = code;
    this.color = color;
    this.first_train = first_train;
    this.last_train = last_train;
    this.frequency = frequency;
    this.start_times = start_times;
    this.stops = stops;
  }

  calculate_start_times(): void {
    this.start_times.length = 0;
    let current_time = this.first_train;
    while (current_time <= this.last_train) {
      this.start_times.push(current_time);
      current_time += this.frequency;
    }
  }

  remove_station_from_stops(station_id: number): void {
    for (const stop of this.stops.slice()) {
      if (stop.station.id === station_id) {
        this.stops.splice(this.stops.indexOf(stop), 1);
      }
    }
  }

  create_schedule(start_time: number): Schedule {
    const index = this.start_times.indexOf(start_time);
    if (index === -1) {
      throw new Error(`value not in list: ${start_time}`);
    }
    this.start_times.splice(index, 1);
    return new Schedule(this, start_time);
  }

  to_dict(): TimetableData {
    return {
      code: this.code,
      color: this.color,
      first_train: this.first_train,
      last_train: this.last_train,
      frequency: this.frequency,
      stops: this.stops.map((entry) => ({
        id: entry.station.id,
        travel_time: entry.travel_time,
        stop_time: entry.stop_time,
      })),
    };
  }

  get_full_travel_time(): number {
    const middle = this.stops
      .slice(1, -1)
      .reduce((sum, stop) => sum + (stop.travel_time as number) + (stop.stop_time as number), 0);
    const last = this.stops[this.stops.length - 1];
    return middle + (last.travel_time as number);
  }

  static from_dict(data: TimetableData, railway: TimetableRailway): Timetable {
    const stops: TimetableStop[] = [];
    for (const stop of data.stops) {
      stops.push({
        station: railway.stations.get(stop.id),
        travel_time: stop.travel_time,
        stop_time: stop.stop_time,
      });
    }

    return new Timetable(
      data.code,
      data.color,
      data.first_train,
      data.last_train,
      data.frequency,
      [],
      stops,
    );
  }
}
