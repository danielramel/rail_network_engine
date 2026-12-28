import { Color } from '../../../../../../core/config/color';
import type { Edge } from '../../../../../../core/models/geometry/edge';
import type { Position } from '../../../../../../core/models/geometry/position';
import { ValueSet, edgeKey } from '../../../../../../lib/values';
import { TrainPlacementToolView } from '../../../models/train_placement_tool_view';
import { draw_node } from '../../../../../../shared/ui/utils/nodes';

export class TrainAdderView extends TrainPlacementToolView {
  render(world_pos: Position | null): void {
    this._state.preview.clear();
    if (world_pos === null) {
      return;
    }
    const closest_edge = this._railway.graph_service.get_closest_edge(
      world_pos,
    );
    if (closest_edge === null) {
      draw_node(this._renderer, world_pos, this._camera, Color.YELLOW);
      return;
    }

    const [is_valid, edges] = this._railway.graph_service.calculate_train_preview(
      closest_edge,
      this._state.train_config.total_length,
    );
    if (!is_valid) {
      this._state.preview.invalid_train_placement_edges = new ValueSet<Edge>(
        edgeKey,
        edges,
      );
    } else {
      this._state.preview.train_to_preview = this._railway.trains.create_train(
        edges,
        this._state.train_config,
      );
    }
  }
}
