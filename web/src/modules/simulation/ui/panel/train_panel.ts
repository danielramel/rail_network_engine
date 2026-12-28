import { Color, type Rgb } from '../../../../core/config/color';
import type { FormattedStop } from '../../../../core/models/schedule';
import type { TimetableRepository } from '../../../../core/models/repositories/timetable_repository';
import type { Timetable } from '../../../../core/models/timetable';
import type { Train } from '../../../../core/models/train';
import type { SimulationState } from '../../models/simulation_state';
import { ScheduleSelector } from '../schedule_selector';

export interface TrainPanelSnapshot {
  train_id: number;
  index: number;
  selected: boolean;
  live: boolean;
  speed_text: string;
  schedule_code: string;
  schedule_color: string;
  schedule_color_rgb: Rgb;
  border_color: Rgb;
  has_schedule: boolean;
  can_shutdown: boolean;
  is_late: boolean;
  remaining_stops: FormattedStop[];
}

/**
 * Pure TS model for a simulation train panel. Mirrors the display data and
 * schedule-selection actions from train_panel.py.
 */
export class TrainPanel {
  readonly train: Train;
  readonly index: number;
  private readonly _state: SimulationState;
  private readonly _timetable_repository: TimetableRepository;

  selected = false;
  schedule_selector: ScheduleSelector | null = null;

  constructor(
    train: Train,
    index: number,
    timetable_repository: TimetableRepository,
    simulation_state: SimulationState,
  ) {
    this.train = train;
    this.index = index;
    this._timetable_repository = timetable_repository;
    this._state = simulation_state;
  }

  get train_id(): number {
    return this.train.id as number;
  }

  select(): void {
    this.selected = true;
  }

  deselect(): void {
    this.selected = false;
  }

  get border_color(): Rgb {
    if (this.train.schedule !== null) {
      return Color.get(this.train.schedule.color);
    }
    return this.train.live ? Color.GREY : Color.DARKGREY;
  }

  get schedule_code(): string {
    return this.train.schedule !== null
      ? this.train.schedule.timetable_code
      : 'No schedule';
  }

  get schedule_color_name(): string {
    return this.train.schedule !== null ? this.train.schedule.color : 'WHITE';
  }

  get schedule_color(): Rgb {
    return Color.get(this.schedule_color_name);
  }

  get speed_text(): string {
    return `${Math.trunc(this.train.speed)} km/h`;
  }

  get remaining_stops(): FormattedStop[] {
    if (this.train.schedule === null) {
      return [];
    }
    return this.train.schedule.get_remaining_stops();
  }

  get is_late(): boolean {
    return this.train.is_late();
  }

  get can_shutdown(): boolean {
    return this.train.live && this.train.speed === 0.0;
  }

  select_train(): void {
    this._state.select_train(this.train_id);
  }

  close(): void {
    this._state.deselect_train(this.train_id);
  }

  open_schedule_selector(): ScheduleSelector {
    if (this.schedule_selector === null) {
      this.schedule_selector = new ScheduleSelector(
        this._timetable_repository.all(),
      );
    }
    return this.schedule_selector;
  }

  close_schedule_selector(): void {
    this.schedule_selector = null;
  }

  on_schedule_chosen(timetable: Timetable, start_time: number): void {
    this.schedule_selector = null;
    this.train.set_schedule(timetable.create_schedule(start_time));
  }

  snapshot(): TrainPanelSnapshot {
    return {
      train_id: this.train_id,
      index: this.index,
      selected: this.selected,
      live: this.train.live,
      speed_text: this.speed_text,
      schedule_code: this.schedule_code,
      schedule_color: this.schedule_color_name,
      schedule_color_rgb: this.schedule_color,
      border_color: this.border_color,
      has_schedule: this.train.schedule !== null,
      can_shutdown: this.can_shutdown,
      is_late: this.is_late,
      remaining_stops: this.remaining_stops,
    };
  }
}
