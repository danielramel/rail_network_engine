import type { Station } from './station';
import type { Timetable } from './timetable';

export interface ScheduleStop {
  station: Station;
  arrival_time: number | null;
  departure_time: number | null;
}

export interface FormattedStop {
  station: string;
  type: 'stop';
  arrival: string;
  departure: string;
}

function pyFloorMod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

export class Schedule {
  color: string;
  timetable_code: string;
  stops: ScheduleStop[];
  index = 0;

  constructor(timetable: Timetable, start_time: number) {
    this.timetable_code = timetable.code;
    this.color = timetable.color;
    let current_time = start_time;
    this.stops = [
      {
        station: timetable.stops[0].station,
        arrival_time: null,
        departure_time: start_time,
      },
    ];

    for (const stop of timetable.stops.slice(1, -1)) {
      const travel_time = stop.travel_time as number;
      const stop_time = stop.stop_time as number;
      const arrival_time = current_time + travel_time;
      const departure_time = arrival_time + stop_time;
      this.stops.push({
        station: stop.station,
        arrival_time,
        departure_time,
      });
      current_time = departure_time;
    }

    const lastStop = timetable.stops[timetable.stops.length - 1];
    this.stops.push({
      station: lastStop.station,
      arrival_time: current_time + (lastStop.travel_time as number),
      departure_time: null,
    });

    this.timetable_code = timetable.code;
  }

  get_arrival_time(): number | null {
    if (this.index === 0) {
      return null;
    }
    return this.stops[this.index].arrival_time;
  }

  get_departure_time(): number | null {
    if (this.index >= this.stops.length) {
      return null;
    }
    return this.stops[this.index].departure_time;
  }

  depart_station(): void {
    this.index += 1;
  }

  get_next_station(): Station {
    return this.stops[this.index].station;
  }

  get_remaining_stops(): FormattedStop[] {
    const format_time = (minutes: number): string => {
      const hours = Math.floor(minutes / 60);
      const mins = pyFloorMod(minutes, 60);
      return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
    };

    const format_stop = (stop: ScheduleStop): FormattedStop => ({
      station: stop.station.name,
      type: 'stop',
      arrival:
        stop.arrival_time !== null ? format_time(stop.arrival_time) : 'DEP',
      departure:
        stop.departure_time !== null ? format_time(stop.departure_time) : 'ARR',
    });

    return this.stops.slice(this.index).map(format_stop);
  }
}
