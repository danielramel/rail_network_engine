import { Color } from '../../../../core/config/color';
import type { Camera } from '../../../../core/graphics/camera';
import type { Renderer } from '../../../../core/graphics/renderer';
import type { Position } from '../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../core/models/railway/railway_system';
import type { ConstructionState } from '../models/construction_state';
import { EdgeAction } from '../../../../shared/ui/enums/edge_action';
import { draw_grid } from '../../../../shared/ui/utils/grid';
import { draw_dotted_line } from '../../../../shared/ui/utils/lines';
import { draw_junction_node } from '../../../../shared/ui/utils/nodes';
import { draw_signal } from '../../../../shared/ui/utils/signal';
import { draw_station } from '../../../../shared/ui/utils/station';
import { draw_track } from '../../../../shared/ui/utils/tracks';

export class ConstructionCommonView {
  private readonly _railway: RailwaySystem;
  private readonly _state: ConstructionState;
  private readonly _camera: Camera;
  private readonly _renderer: Renderer;

  constructor(
    railway: RailwaySystem,
    state: ConstructionState,
    camera: Camera,
    renderer: Renderer,
  ) {
    this._railway = railway;
    this._state = state;
    this._camera = camera;
    this._renderer = renderer;
  }

  render(_world_pos: Position | null): void {
    const renderer = this._renderer;
    const camera = this._camera;

    draw_grid(renderer, camera);

    for (const [edge, data] of this._railway.graph.all_edges_with_data()) {
      const speed = data.speed as number;
      const length = data.length as number;
      let edge_action: EdgeAction;
      if (this._state.is_edge_in_preview(edge)) {
        edge_action = this._state.preview.edge_action ?? EdgeAction.SPEED;
      } else if (this._railway.stations.is_edge_platform(edge)) {
        edge_action = EdgeAction.PLATFORM;
      } else {
        edge_action = EdgeAction.SPEED;
      }

      draw_track(renderer, edge, camera, edge_action, length, speed);
    }

    for (const node of this._railway.graph_service.junctions) {
      draw_junction_node(renderer, node, camera);
    }

    for (const signal of this._railway.signals.all()) {
      if (this._state.is_bulldoze_preview_node(signal.node)) {
        draw_signal(renderer, signal.pose, camera, Color.RED);
      } else {
        draw_signal(renderer, signal.pose, camera);
      }
    }

    for (const station of this._railway.stations.all()) {
      if (this._state.is_station_being_moved(station)) {
        continue;
      }
      for (const middle_point of this._railway.stations.platforms_middle_points(
        station,
      )) {
        draw_dotted_line(
          renderer,
          middle_point,
          station.node,
          camera,
          Color.PURPLE,
        );
      }
      draw_station(renderer, station, camera);
    }
  }
}
