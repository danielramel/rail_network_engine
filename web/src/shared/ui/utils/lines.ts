import type { Rgb } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import type { Node } from '../../../core/models/geometry/node';
import type { Position } from '../../../core/models/geometry/position';

export function draw_dotted_line(
  renderer: Renderer,
  world_a: Position | Node,
  world_b: Position | Node,
  camera: Camera,
  color: Rgb,
): void {
  const a = camera.world_to_screen(world_a);
  const b = camera.world_to_screen(world_b);
  if (a.equals(b)) {
    return;
  }
  const x1 = a.x;
  const y1 = a.y;
  const x2 = b.x;
  const y2 = b.y;
  const dx = x2 - x1;
  const dy = y2 - y1;

  const distance = a.distance_to(b);
  const num_dots = Math.max(1, Math.floor(distance / 10));
  const dot_spacing = distance / num_dots;
  for (let i = 0; i < num_dots; i += 1) {
    const dot_x = x1 + (dx * (i * dot_spacing)) / distance;
    const dot_y = y1 + (dy * (i * dot_spacing)) / distance;
    renderer.draw_circle(Math.trunc(dot_x), Math.trunc(dot_y), 1, color);
  }
}

export function draw_dashed_line(
  renderer: Renderer,
  world_a: Position,
  world_b: Position,
  camera: Camera,
  color: Rgb,
  num_dashes = 10,
): void {
  const a = camera.world_to_screen(world_a);
  const b = camera.world_to_screen(world_b);
  const a_x = a.x;
  const a_y = a.y;
  const b_x = b.x;
  const b_y = b.y;
  const dx = b_x - a_x;
  const dy = b_y - a_y;

  const distance = a.distance_to(b);
  const dash_length = Math.floor(distance / (num_dashes * 2));

  for (let i = 0; i < num_dashes; i += 1) {
    if (distance === 0) {
      throw new RangeError('float division by zero');
    }
    const dash_start_x = a_x + (dx * ((i * 2 + 0.5) * dash_length)) / distance;
    const dash_start_y = a_y + (dy * ((i * 2 + 0.5) * dash_length)) / distance;
    const dash_end_x = a_x + (dx * ((i * 2 + 1.5) * dash_length)) / distance;
    const dash_end_y = a_y + (dy * ((i * 2 + 1.5) * dash_length)) / distance;
    const int_scale = Math.trunc(camera.scale);
    if (int_scale === 0) {
      throw new RangeError('integer division or modulo by zero');
    }
    const width = Math.max(1, Math.floor(2 / int_scale));
    renderer.draw_aaline(
      Math.trunc(dash_start_x),
      Math.trunc(dash_start_y),
      Math.trunc(dash_end_x),
      Math.trunc(dash_end_y),
      color,
      width,
    );
  }
}
