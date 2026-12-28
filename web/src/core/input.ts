import type { Camera } from './graphics/camera';
import { Event, SimEventType, type RawInputEvent, type SimEvent } from './models/event';
import { Position } from './models/geometry/position';

export { SimEventType };
export type { RawInputEvent, SimEvent };

export const MOUSEBUTTONDOWN = SimEventType.MOUSEBUTTONDOWN;
export const MOUSEBUTTONUP = SimEventType.MOUSEBUTTONUP;
export const MOUSEMOTION = SimEventType.MOUSEMOTION;
export const MOUSEWHEEL = SimEventType.MOUSEWHEEL;
export const KEYDOWN = SimEventType.KEYDOWN;
export const KEYUP = SimEventType.KEYUP;

export const MOUSE_LEFT = 1;
export const MOUSE_MIDDLE = 2;
export const MOUSE_RIGHT = 3;

export interface InputModifiers {
  shift: boolean;
  ctrl: boolean;
}

/**
 * Platform-independent input layer state. It tracks pointer position,
 * modifiers and the last mouse-down position, and produces SimEvent values
 * without reading any global keyboard state.
 */
export class InputState {
  camera: Camera | null;
  screen_pos: Position | null = null;
  world_pos: Position | null = null;
  shift = false;
  ctrl = false;
  last_mouse_button_down_pos: Position | null = null;

  constructor(camera: Camera | null = null) {
    this.camera = camera;
  }

  set_camera(camera: Camera | null): void {
    this.camera = camera;
  }

  set_modifiers(shift: boolean, ctrl: boolean): void {
    this.shift = shift;
    this.ctrl = ctrl;
  }

  update_pointer(screen_pos: Position | null): void {
    this.screen_pos = screen_pos;
    this.world_pos =
      screen_pos !== null && this.camera !== null
        ? this.camera.screen_to_world(screen_pos)
        : null;
  }

  make_event(raw: RawInputEvent): Event {
    return new Event(
      raw,
      this.screen_pos,
      this.world_pos,
      this.last_mouse_button_down_pos,
    );
  }

  mouse_down(
    button: number,
    screen_pos: Position,
    shift = this.shift,
    ctrl = this.ctrl,
  ): Event {
    this.set_modifiers(shift, ctrl);
    this.update_pointer(screen_pos);
    this.last_mouse_button_down_pos = screen_pos;
    return this.make_event({
      type: SimEventType.MOUSEBUTTONDOWN,
      button,
      shift,
      ctrl,
    });
  }

  mouse_move(
    screen_pos: Position,
    shift = this.shift,
    ctrl = this.ctrl,
  ): Event {
    this.set_modifiers(shift, ctrl);
    this.update_pointer(screen_pos);
    return this.make_event({
      type: SimEventType.MOUSEMOTION,
      shift,
      ctrl,
    });
  }

  mouse_up(
    button: number,
    screen_pos: Position,
    shift = this.shift,
    ctrl = this.ctrl,
  ): Event {
    this.set_modifiers(shift, ctrl);
    this.update_pointer(screen_pos);
    const event = this.make_event({
      type: SimEventType.MOUSEBUTTONUP,
      button,
      shift,
      ctrl,
    });
    this.last_mouse_button_down_pos = null;
    return event;
  }

  mouse_wheel(
    screen_pos: Position,
    y: number,
    shift = this.shift,
    ctrl = this.ctrl,
  ): Event {
    this.set_modifiers(shift, ctrl);
    this.update_pointer(screen_pos);
    return this.make_event({
      type: SimEventType.MOUSEWHEEL,
      y,
      shift,
      ctrl,
    });
  }

  key_event(
    type: SimEventType.KEYDOWN | SimEventType.KEYUP,
    key: string,
    shift: boolean,
    ctrl: boolean,
  ): Event {
    this.set_modifiers(shift, ctrl);
    return this.make_event({ type, key, shift, ctrl });
  }
}
