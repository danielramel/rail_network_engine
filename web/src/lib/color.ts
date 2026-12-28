import type { Rgb } from '../core/config/color';

export function rgb(color: Rgb): string {
  return `rgb(${color[0]}, ${color[1]}, ${color[2]})`;
}

export function rgba(color: Rgb, alpha: number): string {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${alpha})`;
}

export function lighten(color: Rgb, factor = 0.8): Rgb {
  const [r, g, b] = color;
  return [
    Math.trunc(r + (255 - r) * factor),
    Math.trunc(g + (255 - g) * factor),
    Math.trunc(b + (255 - b) * factor),
  ];
}
