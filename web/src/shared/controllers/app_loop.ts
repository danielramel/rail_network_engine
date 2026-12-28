import { Config } from '../../core/config/config';

/**
 * Fixed-timestep accumulator. Simulation ticks always run at Config.FPS
 * (20 FPS = 50 ms) regardless of the display refresh rate. Large frame
 * deltas (for example after a hidden tab) are clamped to max_steps to avoid
 * a spiral of death.
 */
export class FixedStepLoop {
  readonly fps: number;
  readonly step_ms: number;
  readonly max_steps: number;

  private _accumulator_ms = 0;
  private _last_timestamp_ms: number | null = null;

  constructor(fps = Config.FPS, max_steps = 5) {
    if (fps <= 0) {
      throw new RangeError('fps must be positive');
    }
    if (max_steps < 1) {
      throw new RangeError('max_steps must be at least 1');
    }
    this.fps = fps;
    this.step_ms = 1000 / fps;
    this.max_steps = max_steps;
  }

  get accumulator_ms(): number {
    return this._accumulator_ms;
  }

  reset(): void {
    this._accumulator_ms = 0;
    this._last_timestamp_ms = null;
  }

  advance(delta_ms: number): number {
    if (!Number.isFinite(delta_ms) || delta_ms <= 0) {
      return 0;
    }

    const clamped = Math.min(delta_ms, this.step_ms * this.max_steps);
    this._accumulator_ms += clamped;

    let steps = Math.floor((this._accumulator_ms + 1e-9) / this.step_ms);
    if (steps > this.max_steps) {
      steps = this.max_steps;
    }
    this._accumulator_ms -= steps * this.step_ms;
    if (this._accumulator_ms < 0) {
      this._accumulator_ms = 0;
    }
    return steps;
  }

  frame(timestamp_ms: number): number {
    if (this._last_timestamp_ms === null) {
      this._last_timestamp_ms = timestamp_ms;
      return 0;
    }
    const delta = timestamp_ms - this._last_timestamp_ms;
    this._last_timestamp_ms = timestamp_ms;
    return this.advance(delta);
  }
}
