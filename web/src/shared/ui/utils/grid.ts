import type { Rgb } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import { Position } from '../../../core/models/geometry/position';

export function draw_grid(renderer: Renderer, camera: Camera): void {
  const [w, h] = renderer.get_size();

  // Calculate world bounds visible on screen
  const world_top_left = camera.screen_to_world(new Position(0, 0));
  const world_bottom_right = camera.screen_to_world(new Position(w, h));
  const world_left = world_top_left.x;
  const world_top = world_top_left.y;
  const world_right = world_bottom_right.x;
  const world_bottom = world_bottom_right.y;

  // Calculate grid line positions
  const start_x = Math.floor(world_left);
  const start_y = Math.floor(world_top);

  const vertical_color: Rgb = [40, 40, 40];
  const horizontal_color: Rgb = [60, 60, 60];

  // Draw vertical grid lines
  let x = start_x;
  while (x <= world_right + 1) {
    const screen_x = camera.world_to_screen(new Position(x, 0)).x;
    if (0 <= screen_x && screen_x <= w) {
      renderer.draw_aaline(screen_x, 0, screen_x, h, vertical_color);
    }
    x += 1;
  }

  // Draw horizontal grid lines
  let y = start_y;
  while (y <= world_bottom + 1) {
    const screen_y = camera.world_to_screen(new Position(0, y)).y;
    if (0 <= screen_y && screen_y <= h) {
      renderer.draw_aaline(0, screen_y, w, screen_y, horizontal_color);
    }
    y += 1;
  }
}
