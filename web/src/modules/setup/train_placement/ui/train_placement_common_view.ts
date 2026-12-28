import { Color } from '../../../../core/config/color';
import type { Camera } from '../../../../core/graphics/camera';
import type { Renderer } from '../../../../core/graphics/renderer';
import type { Edge } from '../../../../core/models/geometry/edge';
import type { Position } from '../../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../../core/models/railway/railway_system';
import type { TrainPlacementState } from '../models/train_placement_state';
import { EdgeAction } from '../../../../shared/ui/enums/edge_action';
import { draw_grid } from '../../../../shared/ui/utils/grid';
import { draw_junction_node } from '../../../../shared/ui/utils/nodes';
import { draw_signal } from '../../../../shared/ui/utils/signal';
import { draw_station } from '../../../../shared/ui/utils/station';
import { draw_track } from '../../../../shared/ui/utils/tracks';
import { draw_train } from '../../../../shared/ui/utils/train';

function contains_edge(edges: Set<Edge>, edge: Edge): boolean {
  for (const candidate of edges) {
    if (candidate.equals(edge)) {
      return true;
    }
  }
  return false;
}

export class TrainPlacementCommonView {
  private readonly _railway: RailwaySystem;
  private readonly _state: TrainPlacementState;
  private readonly _camera: Camera;
  private readonly _renderer: Renderer;

  constructor(
    railway: RailwaySystem,
    state: TrainPlacementState,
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
      const speed = data.speed as number | undefined;
      const length = data.length as number;
      const invalid = contains_edge(
        this._state.preview.invalid_train_placement_edges,
        edge,
      );
      let edge_action: EdgeAction;
      if (this._railway.stations.is_edge_platform(edge)) {
        edge_action = invalid
          ? EdgeAction.INVALID_PLATFORM
          : EdgeAction.PLATFORM;
      } else {
        edge_action = invalid
          ? EdgeAction.INVALID_TRAIN_PLACEMENT
          : EdgeAction.SPEED;
      }

      draw_track(
        renderer,
        edge,
        camera,
        edge_action,
        length,
        speed ?? null,
      );
    }

    for (const node of this._railway.graph_service.junctions) {
      draw_junction_node(renderer, node, camera);
    }

    for (const signal of this._railway.signals.all()) {
      draw_signal(renderer, signal.pose, camera, Color.RED);
    }

    for (const station of this._railway.stations.all()) {
      draw_station(renderer, station, camera);
    }

    for (const train of this._railway.trains.all()) {
      if (this._state.preview.train_id_to_remove === train.id) {
        draw_train(renderer, train, camera, Color.RED);
        continue;
      }
      draw_train(renderer, train, camera, Color.DARKGREY);
    }

    if (this._state.preview.train_to_preview !== null) {
      draw_train(
        renderer,
        this._state.preview.train_to_preview,
        camera,
        Color.GREY,
      );
    }
  }
}
