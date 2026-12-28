import { Color, type Rgb } from '../../../core/config/color';

const GRADIENT: ReadonlyArray<readonly [number, Rgb]> = [
  [10, Color.BLUE],
  [80, Color.CYAN],
  [120, Color.ORANGE],
  [150, Color.YELLOW],
  [200, Color.PINK],
];

export function color_from_speed(speed: number): Rgb {
  const clamped = Math.max(0, Math.min(speed, 200));

  for (let i = 0; i < GRADIENT.length - 1; i++) {
    const [s0, c0] = GRADIENT[i];
    const [s1, c1] = GRADIENT[i + 1];
    if (s0 <= clamped && clamped <= s1) {
      const ratio = (clamped - s0) / (s1 - s0);
      const r = Math.trunc(c0[0] + (c1[0] - c0[0]) * ratio);
      const g = Math.trunc(c0[1] + (c1[1] - c0[1]) * ratio);
      const b = Math.trunc(c0[2] + (c1[2] - c0[2]) * ratio);
      return [r, g, b];
    }
  }

  return GRADIENT[GRADIENT.length - 1][1];
}
