import { Color } from '../../../core/config/color';
import type { Camera } from '../../../core/graphics/camera';
import type { Renderer } from '../../../core/graphics/renderer';
import { Edge } from '../../../core/models/geometry/edge';
import type { Node } from '../../../core/models/geometry/node';
import type { Pose } from '../../../core/models/geometry/pose';
import type { Position } from '../../../core/models/geometry/position';
import type { RailwaySystem } from '../../../core/models/railway/railway_system';
import { edgeKey, nodeKey } from '../../../lib/values';
import { EdgeAction } from '../../../shared/ui/enums/edge_action';
import { draw_grid } from '../../../shared/ui/utils/grid';
import { draw_dotted_line } from '../../../shared/ui/utils/lines';
import { draw_junction_node, draw_node } from '../../../shared/ui/utils/nodes';
import { draw_signal } from '../../../shared/ui/utils/signal';
import { draw_station } from '../../../shared/ui/utils/station';
import { draw_track } from '../../../shared/ui/utils/tracks';
import { draw_train } from '../../../shared/ui/utils/train';
import type { SimulationState } from '../models/simulation_state';
import {
  SimulationTargetType,
  find_simulation_target,
} from './simulation_target';

function signal_pose_key(pose: Pose): string {
  return `${nodeKey(pose.node)}|${pose.direction.x},${pose.direction.y}`;
}

/**
 * Canvas 2D simulation world view. Rendering order and colors mirror
 * simulation_view.py: grid, edges by action/lock/platform, junctions, blocked
 * nodes, signals (with preview/auto colors), stations, trains and target node
 * / preview dotted line.
 */
export class SimulationView {
  private readonly _railway: RailwaySystem;
  private readonly _state: SimulationState;
  private readonly _renderer: Renderer;
  private readonly _camera: Camera;

  constructor(
    railway: RailwaySystem,
    simulation_state: SimulationState,
    renderer: Renderer,
    camera: Camera,
  ) {
    this._railway = railway;
    this._state = simulation_state;
    this._renderer = renderer;
    this._camera = camera;
  }

  render(world_pos: Position | null, shift_pressed = false): void {
    this._state.preview.clear();

    const target = find_simulation_target(this._railway, world_pos);

    let preview_path: Edge[] = [];
    if (
      target.kind === SimulationTargetType.SIGNAL &&
      this._state.selected_signal !== null &&
      target.signal !== null
    ) {
      const path = this._railway.signalling.get_path_preview(
        this._state.selected_signal,
        target.signal,
      );
      if (
        Array.isArray(path) &&
        path.every((entry) => entry instanceof Edge)
      ) {
        preview_path = path;
      }
    }
    const preview_keys = new Set(preview_path.map((edge) => edgeKey(edge)));

    draw_grid(this._renderer, this._camera);

    for (const [edge, data] of this._railway.graph.all_edges_with_data()) {
      let edge_action = EdgeAction.NO_SPEED;
      const is_locked = this._railway.signalling.is_edge_locked(edge);
      const is_platform = this._railway.stations.is_edge_platform(edge);
      const is_in_preview = preview_keys.has(edgeKey(edge));

      if (is_platform) {
        if (is_in_preview) {
          edge_action = EdgeAction.PLATFORM_PREVIEW;
        } else if (is_locked) {
          edge_action = EdgeAction.LOCKED_PLATFORM;
        } else {
          edge_action = EdgeAction.PLATFORM;
        }
      } else if (is_in_preview) {
        edge_action = EdgeAction.LOCKED_PREVIEW;
      } else if (is_locked) {
        edge_action = EdgeAction.LOCKED;
      } else {
        edge_action = EdgeAction.NO_SPEED;
      }

      draw_track(
        this._renderer,
        edge,
        this._camera,
        edge_action,
        data.length as number,
      );
    }

    for (const node of this._railway.graph_service.junctions) {
      draw_junction_node(this._renderer, node, this._camera, Color.WHITE);
    }

    for (const node of this._railway.graph
      .all_nodes_with_attr('blocked')
      .keys()) {
      draw_node(this._renderer, node, this._camera, Color.RED);
    }

    for (const signal of this._railway.signals.all()) {
      let automatic = this._railway.signalling.auto_signals.has(
        signal_pose_key(signal.pose),
      );
      let color = Color.RED;
      if (signal === this._state.selected_signal) {
        automatic = automatic || shift_pressed;
        color = Color.LIME;
      } else if (target.signal === signal) {
        automatic =
          automatic || (shift_pressed && this._state.selected_signal === null);
        color = Color.LIGHTBLUE;
      } else if (signal.next_signal !== null) {
        color = Color.GREEN;
      } else if (automatic) {
        color = Color.ORANGE;
      } else {
        color = Color.RED;
      }

      draw_signal(
        this._renderer,
        signal.pose,
        this._camera,
        color,
        automatic,
      );
    }

    for (const station of this._railway.stations.all()) {
      draw_station(this._renderer, station, this._camera);
    }

    for (const train of this._railway.trains.all()) {
      let color = Color.DARKGREY;
      if (train.schedule !== null) {
        color = Color.get(train.schedule.color);
      } else if (train.live) {
        color = Color.GREY;
      }

      const lighten_flag =
        target.train_id === train.id ||
        this._state._selected_train === train.id;
      draw_train(
        this._renderer,
        train,
        this._camera,
        color,
        lighten_flag,
        true,
      );
    }

    if (
      target.kind === SimulationTargetType.NODE &&
      this._state.selected_signal !== null &&
      target.node !== null
    ) {
      const blocked = Boolean(
        this._railway.graph.get_node_attr(target.node, 'blocked'),
      );
      const color = blocked ? Color.GREEN : Color.RED;
      draw_node(this._renderer, target.node, this._camera, color);
    } else if (
      (target.kind === SimulationTargetType.NONE ||
        target.kind === SimulationTargetType.NODE) &&
      target.node !== null
    ) {
      draw_node(this._renderer, target.node, this._camera, Color.LIME);
      if (
        this._state.selected_signal !== null &&
        this._state.preview.path.length === 0
      ) {
        const node = target.node as Node;
        draw_dotted_line(
          this._renderer,
          this._state.selected_signal.node,
          node,
          this._camera,
          Color.LIME,
        );
      }
    }
  }
}
