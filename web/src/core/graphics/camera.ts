import { Config } from '../config/config';
import { pyRound } from '../../lib/values';
import { Node } from '../models/geometry/node';
import { Position } from '../models/geometry/position';
import { Edge } from '../models/geometry/edge';

export class Camera {
  static readonly MIN_SCALE = 0.4;
  static readonly MAX_SCALE = 3.0;

  scale: number;
  reset_x: number;
  reset_y: number;
  x: number;
  y: number;
  drag_start_x = 0;
  drag_start_y = 0;
  drag_start_cam_x = 0;
  drag_start_cam_y = 0;

  constructor(middle_position: Position, screen_width: number, screen_height: number) {
    this.scale = Camera.MIN_SCALE;

    this.reset_x =
      screen_width / (2 * this.scale) - middle_position.x * Config.GRID_SIZE;
    this.reset_y =
      screen_height / (2 * this.scale) - middle_position.y * Config.GRID_SIZE;
    this.x = this.reset_x;
    this.y = this.reset_y;
  }

  factor(value: number): number {
    return value * this.scale;
  }

  screen_to_world(pos: Position): Position {
    const world_x = (pos.x / this.scale - this.x) / Config.GRID_SIZE;
    const world_y = (pos.y / this.scale - this.y) / Config.GRID_SIZE;
    return new Position(world_x, world_y);
  }

  world_to_screen(pos: Position | Node): Position {
    const screen_x = (pos.x * Config.GRID_SIZE + this.x) * this.scale;
    const screen_y = (pos.y * Config.GRID_SIZE + this.y) * this.scale;
    return new Position(screen_x, screen_y);
  }

  world_to_screen_edge(edge: Edge): [Position, Position] {
    const a = this.world_to_screen(edge.a);
    const b = this.world_to_screen(edge.b);
    return [a, b];
  }

  start_drag(mouse_pos: Position): void {
    this.drag_start_x = mouse_pos.x;
    this.drag_start_y = mouse_pos.y;
    this.drag_start_cam_x = this.x;
    this.drag_start_cam_y = this.y;
  }

  update_drag(mouse_pos: Position): void {
    const dx = mouse_pos.x - this.drag_start_x;
    const dy = mouse_pos.y - this.drag_start_y;
    this.x = this.drag_start_cam_x + dx / this.scale;
    this.y = this.drag_start_cam_y + dy / this.scale;
  }

  stop_drag(pos: Position): boolean {
    const buffer = 5;
    return pos.distance_to(new Position(this.drag_start_x, this.drag_start_y)) < buffer;
  }

  zoom(mouse_pos: Position, zoom_direction: number): void {
    const zoom_factor = zoom_direction > 0 ? 1.2 : 1.0 / 1.2;
    let new_scale = pyRound((this.scale * zoom_factor) / 0.05) * 0.05;
    new_scale = Math.max(Camera.MIN_SCALE, Math.min(new_scale, Camera.MAX_SCALE));

    if (new_scale === this.scale) {
      return;
    }

    const world_pos = this.screen_to_world(mouse_pos);

    this.scale = new_scale;

    const new_screen = this.world_to_screen(world_pos);

    const screen_dx = new_screen.x - mouse_pos.x;
    const screen_dy = new_screen.y - mouse_pos.y;

    this.x -= screen_dx / this.scale;
    this.y -= screen_dy / this.scale;
  }

  reset(): void {
    this.x = this.reset_x;
    this.y = this.reset_y;
    this.scale = Camera.MIN_SCALE;
  }

  is_reset(): boolean {
    return this.x === this.reset_x && this.y === this.reset_y && this.scale === Camera.MIN_SCALE;
  }
}
