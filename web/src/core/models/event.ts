import { Position } from './geometry/position';

export enum SimEventType {
  MOUSEBUTTONDOWN = 'MOUSEBUTTONDOWN',
  MOUSEBUTTONUP = 'MOUSEBUTTONUP',
  MOUSEMOTION = 'MOUSEMOTION',
  MOUSEWHEEL = 'MOUSEWHEEL',
  KEYDOWN = 'KEYDOWN',
  KEYUP = 'KEYUP',
}

export interface RawInputEvent {
  type: SimEventType | string;
  button?: number | null;
  shift?: boolean;
  ctrl?: boolean;
  y?: number;
  key?: string;
  [key: string]: unknown;
}

export interface SimEvent {
  readonly raw: RawInputEvent;
  readonly type: SimEventType | string;
  readonly button: number | null;
  readonly screen_pos: Position | null;
  readonly world_pos: Position | null;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly is_left_click: boolean;
  readonly is_right_click: boolean;
  readonly is_far_click: boolean;
  readonly y: number;
  readonly key: string | null;
}

export class Event implements SimEvent {
  readonly raw: RawInputEvent;
  readonly screen_pos: Position | null;
  readonly world_pos: Position | null;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly is_far_click: boolean;

  constructor(
    raw: RawInputEvent,
    screen_pos: Position | null,
    world_pos: Position | null,
    last_mouse_button_down_pos: Position | null,
  ) {
    this.raw = raw;
    this.screen_pos = screen_pos;
    this.world_pos = world_pos;
    this.shift = raw.shift === true;
    this.ctrl = raw.ctrl === true;
    this.is_far_click =
      raw.type === SimEventType.MOUSEBUTTONUP &&
      last_mouse_button_down_pos !== null &&
      screen_pos !== null &&
      last_mouse_button_down_pos.distance_to(screen_pos) > 8;
  }

  get type(): SimEventType | string {
    return this.raw.type;
  }

  get button(): number | null {
    return this.raw.button ?? null;
  }

  get y(): number {
    return typeof this.raw.y === 'number' ? this.raw.y : 0;
  }

  get key(): string | null {
    return typeof this.raw.key === 'string' ? this.raw.key : null;
  }

  get is_left_click(): boolean {
    return (
      this.raw.type === SimEventType.MOUSEBUTTONUP &&
      this.button === 1
    );
  }

  get is_right_click(): boolean {
    return (
      this.raw.type === SimEventType.MOUSEBUTTONUP &&
      this.button === 3
    );
  }
}
