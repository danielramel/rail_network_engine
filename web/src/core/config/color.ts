export type Rgb = readonly [number, number, number];

export class Color {
  static readonly WHITE: Rgb = [255, 255, 255];
  static readonly GREY: Rgb = [180, 180, 180];
  static readonly GREEN: Rgb = [0, 200, 0];
  static readonly BLACK: Rgb = [0, 0, 0];
  static readonly RED: Rgb = [200, 0, 0];
  static readonly YELLOW: Rgb = [200, 200, 0];
  static readonly PURPLE: Rgb = [128, 0, 128];
  static readonly CYAN: Rgb = [0, 200, 200];
  static readonly MAGENTA: Rgb = [200, 0, 200];
  static readonly ORANGE: Rgb = [255, 165, 0];
  static readonly BROWN: Rgb = [165, 42, 42];
  static readonly LIGHTBLUE: Rgb = [173, 216, 230];
  static readonly BLUE: Rgb = [0, 0, 255];
  static readonly LIME: Rgb = [0, 255, 0];
  static readonly DARKGREY: Rgb = [100, 100, 100];
  static readonly LIGHTGREY: Rgb = [200, 200, 200];
  static readonly PINK: Rgb = [255, 192, 203];

  static get(color_name: string): Rgb {
    const key = color_name.toUpperCase();
    return COLOR_TABLE[key] ?? Color.WHITE;
  }

  static all(): string[] {
    return Object.keys(COLOR_TABLE).sort();
  }
}

const COLOR_TABLE: Record<string, Rgb> = {
  WHITE: Color.WHITE,
  GREY: Color.GREY,
  GREEN: Color.GREEN,
  BLACK: Color.BLACK,
  RED: Color.RED,
  YELLOW: Color.YELLOW,
  PURPLE: Color.PURPLE,
  CYAN: Color.CYAN,
  MAGENTA: Color.MAGENTA,
  ORANGE: Color.ORANGE,
  BROWN: Color.BROWN,
  LIGHTBLUE: Color.LIGHTBLUE,
  BLUE: Color.BLUE,
  LIME: Color.LIME,
  DARKGREY: Color.DARKGREY,
  LIGHTGREY: Color.LIGHTGREY,
  PINK: Color.PINK,
};
