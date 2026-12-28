import { Camera } from '../../core/graphics/camera';
import {
  MOUSEBUTTONDOWN,
  MOUSEBUTTONUP,
  MOUSEMOTION,
  MOUSEWHEEL,
  type SimEvent,
} from '../../core/input';
import type { Position } from '../../core/models/geometry/position';

export class CameraController {
  private readonly _camera: Camera;
  private _is_dragging = false;

  constructor(camera: Camera) {
    this._camera = camera;
  }

  handle_event(event: SimEvent): boolean {
    if (
      event.type === MOUSEBUTTONDOWN &&
      (event.button === 1 || event.button === 3)
    ) {
      this._is_dragging = true;
      this._camera.start_drag(event.screen_pos as Position);
    } else if (event.type === MOUSEMOTION) {
      if (this._is_dragging) {
        this._camera.update_drag(event.screen_pos as Position);
      }
    } else if (event.type === MOUSEWHEEL) {
      this._camera.zoom(event.screen_pos as Position, event.y);
    } else if (
      event.type === MOUSEBUTTONUP &&
      (event.button === 1 || event.button === 3)
    ) {
      const was_dragging = this._is_dragging;
      this._is_dragging = false;
      const epsilon_drag = this._camera.stop_drag(
        event.screen_pos as Position,
      );

      if (!was_dragging || epsilon_drag) {
        return false;
      }
    }

    return true;
  }

  render(_screen_pos: Position | null): void {
    // Camera controller draws no UI itself.
  }

  contains(_screen_pos: Position): boolean {
    return false;
  }
}
