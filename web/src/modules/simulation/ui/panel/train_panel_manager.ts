import type { RailwaySystem } from '../../../../core/models/railway/railway_system';
import type { TimetableRepository } from '../../../../core/models/repositories/timetable_repository';
import type { SimulationState } from '../../models/simulation_state';
import { TrainPanel } from './train_panel';

function default_now(): number {
  return Date.now() / 1000;
}

/**
 * Pure TS model for TrainPanelManager: tracks up to four train panels and
 * evicts the least recently selected panel when a fifth train is selected.
 */
export class TrainPanelManager {
  readonly panels = new Map<number, TrainPanel>();
  private readonly _panel_selected_at = new Map<number, number>();
  private readonly _railway: RailwaySystem;
  private readonly _state: SimulationState;
  private readonly _timetable_repository: TimetableRepository;
  private readonly _now: () => number;

  constructor(
    railway: RailwaySystem,
    simulation_state: SimulationState,
    timetable_repository: TimetableRepository,
    now: () => number = default_now,
  ) {
    this._railway = railway;
    this._state = simulation_state;
    this._timetable_repository = timetable_repository;
    this._now = now;
    this._state.subscribe_to_train_selected((train_id) =>
      this.on_train_selected(train_id),
    );
    this._state.subscribe_to_train_deselected((train_id) =>
      this.on_train_deselected(train_id),
    );
  }

  on_train_selected(train_id: number): void {
    if (!this.panels.has(train_id)) {
      const train = this._railway.trains.get(train_id);
      const existing_indices = new Set(
        Array.from(this.panels.values(), (panel) => panel.index),
      );
      let new_index = this.panels.size;
      for (let i = 0; i < 4; i += 1) {
        if (!existing_indices.has(i)) {
          new_index = i;
          break;
        }
      }

      if (this.panels.size >= 4) {
        let oldest_train_id: number | null = null;
        let oldest_time = Number.POSITIVE_INFINITY;
        for (const [panel_train_id, timestamp] of this._panel_selected_at) {
          if (timestamp < oldest_time) {
            oldest_time = timestamp;
            oldest_train_id = panel_train_id;
          }
        }
        if (oldest_train_id !== null) {
          const oldest_panel = this.panels.get(oldest_train_id);
          if (oldest_panel !== undefined) {
            new_index = oldest_panel.index;
          }
          this._state.deselect_train(oldest_train_id);
        }
      }

      this.panels.set(
        train_id,
        new TrainPanel(
          train,
          new_index,
          this._timetable_repository,
          this._state,
        ),
      );
    }

    this._panel_selected_at.set(train_id, this._now());

    for (const panel of this.panels.values()) {
      panel.deselect();
    }
    this.panels.get(train_id)?.select();
  }

  on_train_deselected(train_id: number): void {
    if (!this.panels.has(train_id)) {
      throw new Error(`train panel not found: ${train_id}`);
    }
    this.panels.delete(train_id);
    this._panel_selected_at.delete(train_id);
  }

  get elements(): TrainPanel[] {
    return Array.from(this.panels.values());
  }

  get_panel(train_id: number): TrainPanel | null {
    return this.panels.get(train_id) ?? null;
  }

  active_selector_panel(): TrainPanel | null {
    for (const panel of this.panels.values()) {
      if (panel.schedule_selector !== null) {
        return panel;
      }
    }
    return null;
  }
}
