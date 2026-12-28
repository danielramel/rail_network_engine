import { Config } from '../../../core/config/config';
import { Color, type Rgb } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import type { Node } from '../../../core/models/geometry/node';
import type { Train } from '../../../core/models/train';
import { lighten } from '../../../lib/color';

export function draw_train(
  renderer: Renderer,
  train: Train,
  camera: Camera,
  color: Rgb,
  lighten_flag = false,
  locomotive_different = false,
): void {
  const rails = train.get_occupied_rails();

  let train_color = color;
  if (lighten_flag) {
    train_color = lighten(color);
  }

  let distance = train._path_distance;
  let rail_i = 0;
  let rail = rails[rail_i];
  let car_i = 0;
  let remainder: number | null = null;
  while (car_i < train.config.car_count) {
    if (distance >= rail.length) {
      distance -= rail.length;
      rail_i += 1;
      rail = rails[rail_i];
    }

    if (remainder !== null) {
      const end = remainder / rail.length;
      draw_train_car(
        renderer,
        rail.edge.a,
        rail.edge.b,
        camera,
        train_color,
        0.0,
        end,
        locomotive_different && car_i === train.config.car_count - 1,
      );
      remainder = null;
      car_i += 1;
      continue;
    }

    const start = distance / rail.length;
    const end = (distance + Config.TRAIN_CAR_LENGTH) / rail.length;
    draw_train_car(
      renderer,
      rail.edge.a,
      rail.edge.b,
      camera,
      train_color,
      start,
      end,
      locomotive_different && car_i === train.config.car_count - 1,
    );

    distance += Config.TRAIN_CAR_LENGTH + Config.TRAIN_CAR_GAP;
    if (end > 1.0) {
      remainder = (end - 1.0) * rail.length;
      continue;
    }

    car_i += 1;
  }
}

export function draw_train_car(
  renderer: Renderer,
  a: Node,
  b: Node,
  camera: Camera,
  color: Rgb,
  start: number,
  end: number,
  is_last: boolean,
): void {
  if (end - start <= 0.01) {
    return;
  }

  if (start < 0) {
    start = 0;
  }
  if (end > 1) {
    end = 1;
  }

  const screen_a = camera.world_to_screen(a);
  const screen_b = camera.world_to_screen(b);
  const a_x = screen_a.x;
  const a_y = screen_a.y;
  const b_x = screen_b.x;
  const b_y = screen_b.y;
  const dx = b_x - a_x;
  const dy = b_y - a_y;

  const dash_start_x = a_x + dx * start;
  const dash_start_y = a_y + dy * start;
  const dash_end_x = a_x + dx * end;
  const dash_end_y = a_y + dy * end;

  const width = Math.max(5, Math.trunc(13 * Math.trunc(camera.scale)));
  if (is_last) {
    renderer.draw_line(
      dash_start_x,
      dash_start_y,
      dash_end_x,
      dash_end_y,
      Color.BLUE,
      width,
    );
    return;
  }

  renderer.draw_line(
    dash_start_x,
    dash_start_y,
    dash_end_x,
    dash_end_y,
    color,
    width,
  );
}
