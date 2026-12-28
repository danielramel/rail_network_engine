import { Color, type Rgb } from '../../../core/config/color';
import { Config } from '../../../core/config/config';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import type { Station } from '../../../core/models/station';
import { pyRound } from '../../../lib/values';

export function draw_station(
  renderer: Renderer,
  station: Station,
  camera: Camera,
  color: Rgb = Color.PURPLE,
): void {
  const width = Math.max(1, pyRound(3 * camera.scale));
  const w = Config.STATION_RECT_WIDTH * Config.GRID_SIZE;
  const h = Config.STATION_RECT_HEIGHT * Config.GRID_SIZE;

  const rect_w = Math.trunc(w * camera.scale);
  const rect_h = Math.trunc(h * camera.scale);
  const center = camera.world_to_screen(station.node);
  const cx = Math.trunc(center.x);
  const cy = Math.trunc(center.y);
  const x = cx - Math.floor(rect_w / 2);
  const y = cy - Math.floor(rect_h / 2);

  renderer.draw_rect(x, y, rect_w, rect_h, Color.BLACK);
  renderer.draw_rect(x, y, rect_w, rect_h, color, width);

  // Render station name text in the middle of the rect
  const font_size = Math.trunc(rect_h * 0.6);
  renderer.draw_text_centered(station.name, cx, cy, color, { size: font_size });
}
