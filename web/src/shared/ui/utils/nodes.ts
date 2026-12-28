import { Color, type Rgb } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import type { Node } from '../../../core/models/geometry/node';
import type { Position } from '../../../core/models/geometry/position';

export function draw_node(
  renderer: Renderer,
  pos: Node | Position,
  camera: Camera,
  color: Rgb,
): void {
  const screen = camera.world_to_screen(pos);
  const outer_radius = Math.max(2, Math.trunc(6 * camera.scale));
  const inner_radius = Math.max(1, Math.trunc(3 * camera.scale));
  renderer.draw_circle(screen.x, screen.y, outer_radius, color);
  renderer.draw_circle(screen.x, screen.y, inner_radius, Color.BLACK);
}

export function draw_junction_node(
  renderer: Renderer,
  node: Node,
  camera: Camera,
  color: Rgb = Color.WHITE,
): void {
  const screen = camera.world_to_screen(node);
  const outer_radius = Math.trunc(2 * camera.scale);
  const inner_radius = Math.trunc(1 * camera.scale);
  renderer.draw_circle(screen.x, screen.y, outer_radius, color);
  renderer.draw_circle(screen.x, screen.y, inner_radius, Color.BLACK);
}
