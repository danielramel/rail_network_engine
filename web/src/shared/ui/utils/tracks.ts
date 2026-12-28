import { Color, type Rgb } from '../../../core/config/color';
import { Config } from '../../../core/config/config';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import type { Edge } from '../../../core/models/geometry/edge';
import type { Position } from '../../../core/models/geometry/position';
import { EdgeAction } from '../enums/edge_action';
import { color_from_speed } from '../services/color_from_speed';

export function draw_track(
  renderer: Renderer,
  world_edge: Edge,
  camera: Camera,
  edge_action: EdgeAction,
  length: number,
  speed: number | null = null,
): void {
  const screen_edge = camera.world_to_screen_edge(world_edge);
  if (
    edge_action === EdgeAction.BULLDOZE ||
    edge_action === EdgeAction.INVALID_TRAIN_PLACEMENT
  ) {
    _draw_rail(renderer, screen_edge, camera, Color.RED, length, world_edge.level);
  } else if (edge_action === EdgeAction.INVALID_PLATFORM) {
    draw_platform(renderer, screen_edge, camera, Color.RED);
  } else if (edge_action === EdgeAction.PLATFORM_SELECTED) {
    draw_platform(renderer, screen_edge, camera, Color.LIGHTBLUE);
  } else if (edge_action === EdgeAction.PLATFORM_PREVIEW) {
    draw_platform(renderer, screen_edge, camera, Color.GREEN);
  } else if (edge_action === EdgeAction.PLATFORM) {
    draw_platform(renderer, screen_edge, camera, Color.PURPLE);
  } else if (edge_action === EdgeAction.LOCKED_PLATFORM) {
    draw_platform(renderer, screen_edge, camera, Color.LIME);
  } else if (edge_action === EdgeAction.LOCKED_PREVIEW) {
    _draw_rail(renderer, screen_edge, camera, Color.GREEN, length, world_edge.level);
  } else if (edge_action === EdgeAction.LOCKED) {
    _draw_rail(renderer, screen_edge, camera, Color.LIME, length, world_edge.level);
  } else if (edge_action === EdgeAction.NO_SPEED) {
    _draw_rail(renderer, screen_edge, camera, Color.WHITE, length, world_edge.level);
  } else if (edge_action === EdgeAction.SPEED) {
    if (speed === null) {
      throw new TypeError('speed is required for EdgeAction.SPEED');
    }
    const color = color_from_speed(speed);
    _draw_rail(renderer, screen_edge, camera, color, length, world_edge.level);
  }
}

export function _draw_rail(
  renderer: Renderer,
  screen_edge: readonly [Position, Position],
  camera: Camera,
  color: Rgb,
  length: number,
  level: number,
): void {
  if (level === 1) {
    draw_tunnel(renderer, screen_edge, color, length);
    return;
  }
  if (length === Config.SHORT_SECTION_LENGTH) {
    const [a, b] = screen_edge;
    renderer.draw_aaline(
      a.x,
      a.y,
      b.x,
      b.y,
      color,
      Math.max(1, 2 * Math.trunc(camera.scale)),
    );
  } else if (length === Config.LONG_SECTION_LENGTH) {
    _draw_long_track(
      renderer,
      screen_edge,
      color,
      Math.max(1, 2 * Math.trunc(camera.scale)),
    );
  } else {
    throw new Error(`Edge length drawing not implemented for length: ${length}`);
  }
}

export function _draw_long_track(
  renderer: Renderer,
  screen_edge: readonly [Position, Position],
  color: Rgb,
  width: number,
): void {
  const [a, b] = screen_edge;
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const dash_start_x = a.x + dx * 0.1;
  const dash_start_y = a.y + dy * 0.1;
  const dash_end_x = a.x + dx * 0.4;
  const dash_end_y = a.y + dy * 0.4;
  renderer.draw_aaline(dash_start_x, dash_start_y, dash_end_x, dash_end_y, color, width);

  const dash_start_x2 = a.x + dx * 0.6;
  const dash_start_y2 = a.y + dy * 0.6;
  const dash_end_x2 = a.x + dx * 0.9;
  const dash_end_y2 = a.y + dy * 0.9;
  renderer.draw_aaline(dash_start_x2, dash_start_y2, dash_end_x2, dash_end_y2, color, width);
}

export function draw_platform(
  renderer: Renderer,
  screen_edge: readonly [Position, Position],
  camera: Camera,
  color: Rgb = Color.PURPLE,
): void {
  const [a, b] = screen_edge;
  const offset = Math.trunc(2 * camera.scale);
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const distance = (dx ** 2 + dy ** 2) ** 0.5;
  let perp_x: number;
  let perp_y: number;
  if (distance !== 0) {
    perp_x = -dy / distance;
    perp_y = dx / distance;
  } else {
    perp_x = 0;
    perp_y = 0;
  }

  const width = Math.max(1, Math.trunc(camera.scale));
  renderer.draw_aaline(
    a.x + perp_x * offset,
    a.y + perp_y * offset,
    b.x + perp_x * offset,
    b.y + perp_y * offset,
    color,
    width,
  );
  renderer.draw_aaline(
    a.x - perp_x * offset,
    a.y - perp_y * offset,
    b.x - perp_x * offset,
    b.y - perp_y * offset,
    color,
    width,
  );
}

export function draw_tunnel(
  renderer: Renderer,
  screen_edge: readonly [Position, Position],
  color: Rgb,
  length: number,
): void {
  void length;
  const [a, b] = screen_edge;
  if (a.equals(b)) {
    return;
  }
  const dx = b.x - a.x;
  const dy = b.y - a.y;

  const distance = a.distance_to(b);
  const num_dots = Math.max(1, Math.floor(distance / 30) + 3);
  const dot_spacing = distance / num_dots;
  for (let i = 0; i <= num_dots; i += 1) {
    const dot_x = a.x + (dx * (i * dot_spacing)) / distance;
    const dot_y = a.y + (dy * (i * dot_spacing)) / distance;
    renderer.draw_circle(Math.trunc(dot_x), Math.trunc(dot_y), 1, color);
  }
}
