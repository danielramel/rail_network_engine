import { Color } from '../../../../../../core/config/color';
import type { Position } from '../../../../../../core/models/geometry/position';
import { TrainPlacementToolView } from '../../../models/train_placement_tool_view';
import { draw_node } from '../../../../../../shared/ui/utils/nodes';

export class TrainRemovalView extends TrainPlacementToolView {
  render(world_pos: Position | null): void {
    this._state.preview.clear();
    if (world_pos === null) {
      return;
    }
    const closest_edge = this._railway.graph_service.get_closest_edge(
      world_pos,
    );
    if (closest_edge !== null) {
      const id = this._railway.trains.get_train_on_edge(closest_edge);
      if (id !== null) {
        this._state.preview.train_id_to_remove = id;
        return;
      }
    }

    draw_node(this._renderer, world_pos, this._camera, Color.RED);
  }
}
