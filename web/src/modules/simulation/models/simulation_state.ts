import { Config } from '../../../core/config/config';
import { Edge } from '../../../core/models/geometry/edge';
import { Signal } from '../../../core/models/signal';
import { Time } from '../../../core/models/time';

export enum TimeControlMode {
  PAUSE = 0,
  PLAY = 1,
  FAST_FORWARD = 5,
  SUPER_FAST_FORWARD = 30,
}

export type TrainSelectedSubscriber = (train_id: number) => void;

export class TimeControlState {
  mode: TimeControlMode = TimeControlMode.PAUSE;
  time: Time = new Time();

  reset(): void {
    this.mode = TimeControlMode.PAUSE;
    this.time = new Time();
    this.time.current_time = 0;
  }

  get paused(): boolean {
    return this.mode === TimeControlMode.PAUSE;
  }

  switch_mode(mode: TimeControlMode): void {
    this.mode = mode;
  }

  toggle_pause(): void {
    this.mode = this.paused ? TimeControlMode.PLAY : TimeControlMode.PAUSE;
  }
}

export class SimulationPreview {
  path: Edge[] = [];
  signal: Signal | null = null;
  automatic_signal = false;
  train_id: number | null = null;

  clear(): void {
    this.path = [];
    this.signal = null;
    this.train_id = null;
    this.automatic_signal = false;
  }
}

export class SimulationState {
  time: Time;
  selected_signal: Signal | null = null;
  time_control: TimeControlState = new TimeControlState();
  preview: SimulationPreview = new SimulationPreview();
  selected_trains: Set<number> = new Set<number>();
  _selected_train: number | null = null;
  _train_selected_callback: TrainSelectedSubscriber | null = null;
  _train_deselected_callback: TrainSelectedSubscriber | null = null;

  constructor(time: Time) {
    this.time = time;
  }

  tick(): void {
    this.time.add(
      (1 * (this.time_control.mode as number)) / Config.FPS,
    );
  }

  select_train(train_id: number): void {
    if (!this.selected_trains.has(train_id)) {
      this.selected_trains.add(train_id);
    }
    this._selected_train = train_id;
    if (this._train_selected_callback !== null) {
      this._train_selected_callback(train_id);
    }
  }

  deselect_train(train_id: number): void {
    if (this._selected_train === train_id) {
      this._selected_train = null;
    }
    if (!this.selected_trains.has(train_id)) {
      const error = new Error(String(train_id));
      error.name = 'KeyError';
      throw error;
    }
    this.selected_trains.delete(train_id);
    if (this._train_deselected_callback !== null) {
      this._train_deselected_callback(train_id);
    }
  }

  subscribe_to_train_selected(callback: TrainSelectedSubscriber): void {
    this._train_selected_callback = callback;
  }

  subscribe_to_train_deselected(callback: TrainSelectedSubscriber): void {
    this._train_deselected_callback = callback;
  }
}
