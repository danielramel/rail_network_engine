export enum AppPhase {
  SETUP = 1,
  SIMULATION = 2,
}

export type PhaseSubscriber = (phase: AppPhase) => void;

export class AppState {
  private _phase: AppPhase = AppPhase.SETUP;
  exit: (filepath: string) => void;
  filepath: string | null;
  private _switch_phase_callback: PhaseSubscriber | null = null;

  constructor(on_exit: (filepath: string) => void, filepath: string | null) {
    this.exit = on_exit;
    this.filepath = filepath;
  }

  subscribe(callback: PhaseSubscriber): void {
    this._switch_phase_callback = callback;
  }

  get phase(): AppPhase {
    return this._phase;
  }

  start_simulation(): void {
    this._phase = AppPhase.SIMULATION;
    if (this._switch_phase_callback !== null) {
      this._switch_phase_callback(this._phase);
    }
  }

  end_simulation(): void {
    this._phase = AppPhase.SETUP;
    if (this._switch_phase_callback !== null) {
      this._switch_phase_callback(this._phase);
    }
  }
}
