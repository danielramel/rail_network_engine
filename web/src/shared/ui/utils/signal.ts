import { Color, type Rgb } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Point2, Renderer } from '../../../core/graphics/renderer';
import type { Pose } from '../../../core/models/geometry/pose';

export const ANGLE_MAP: Record<string, number> = {
  '0,1': 0,
  '-1,1': 45,
  '-1,0': 90,
  '-1,-1': 135,
  '0,-1': 180,
  '1,-1': 225,
  '1,0': 270,
  '1,1': 315,
};

export function draw_signal(
  renderer: Renderer,
  alignment: Pose,
  camera: Camera,
  color: Rgb = Color.WHITE,
  automatic = false,
): void {
  const size = Math.trunc(20 * camera.scale);

  // local triangle points with origin at TOP vertex
  const h = Math.floor(size / 2);
  const local_pts: Point2[] = [
    [0, -size], // top point (anchor)
    [-h, 0], // bottom-left
    [h, 0], // bottom-right
  ];

  const key = `${alignment.direction.x},${alignment.direction.y}`;
  const base_angle = ANGLE_MAP[key];
  if (base_angle === undefined) {
    throw new Error(`Invalid direction: ${key}`);
  }
  const angle_deg = base_angle + 180;
  const ang = (angle_deg * Math.PI) / 180;

  const cos_a = Math.cos(ang);
  const sin_a = Math.sin(ang);

  // rotate local points
  const rot_pts: Point2[] = local_pts.map(([x, y]): Point2 => [
    x * cos_a - y * sin_a,
    x * sin_a + y * cos_a,
  ]);

  // translate so anchor is exactly at world -> screen position
  const screen = camera.world_to_screen(alignment.node);
  const sx = screen.x;
  const sy = screen.y;
  const scr_pts: Point2[] = rot_pts.map(([px, py]): Point2 => [sx + px, sy + py]);

  if (!automatic) {
    renderer.draw_polygon(scr_pts, Color.BLACK);
    const width = Math.max(1, Math.trunc(camera.scale));
    renderer.draw_polygon(scr_pts, color, width);
  } else {
    renderer.draw_polygon(scr_pts, color);
  }
}
