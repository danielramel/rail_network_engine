import { Color } from '../../../../../../core/config/color';
import type { Position } from '../../../../../../core/models/geometry/position';
import { Station } from '../../../../../../core/models/station';
import { ConstructionToolView } from '../../../models/construction_tool_view';
import { draw_dotted_line } from '../../../../../../shared/ui/utils/lines';
import { draw_station } from '../../../../../../shared/ui/utils/station';
import { find_station_target, StationTargetType } from './station_target';

export class StationView extends ConstructionToolView {
  render(world_pos: Position | null): void {
    if (world_pos === null) {
      return;
    }
    const moving_station = this._state.moving_station;
    const target = find_station_target(
      this._railway,
      world_pos,
      moving_station,
    );

    if (target.kind === StationTargetType.HOVERED) {
      const station = this._railway.stations.get_by_node(target.node!);
      if (station !== null) {
        draw_station(this._renderer, station, this._camera, Color.LIGHTBLUE);
      }
      return;
    }

    if (moving_station) {
      const color =
        target.kind === StationTargetType.BLOCKED
          ? Color.RED
          : Color.LIGHTBLUE;
      const station = new Station(moving_station.name, target.node!, -1);
      draw_station(this._renderer, station, this._camera, color);
      for (const middle_point of this._railway.stations.platforms_middle_points(
        moving_station,
      )) {
        draw_dotted_line(
          this._renderer,
          middle_point,
          target.node!,
          this._camera,
          color,
        );
      }
    } else {
      const color =
        target.kind === StationTargetType.BLOCKED ? Color.RED : Color.YELLOW;
      const station = new Station('STATION', target.node!, -1);
      draw_station(this._renderer, station, this._camera, color);
    }
  }
}
