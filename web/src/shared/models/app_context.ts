import type { Camera } from '../../core/graphics/camera';
import type { RailwaySystem } from '../../core/models/railway/railway_system';

export type InputRequestCallback = (value: string | null) => void;

/**
 * Small UI-independent context passed to controllers in place of the desktop
 * GraphicsContext. The alert sink is a plain callback; input request is
 * optional because not every controller needs text input.
 */
export interface AppContext {
  readonly camera: Camera;
  readonly railway?: RailwaySystem;
  show_alert(message: string): void;
  request_input?(message: string, callback: InputRequestCallback): void;
}
