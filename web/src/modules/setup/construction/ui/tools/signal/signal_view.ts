import { Color } from '../../../../../../core/config/color';
import type { Position } from '../../../../../../core/models/geometry/position';
import { ConstructionToolView } from '../../../models/construction_tool_view';
import { draw_signal } from '../../../../../../shared/ui/utils/signal';
import { find_signal_target, SignalTargetType } from './signal_target';

export class SignalView extends ConstructionToolView {
  render(world_pos: Position | null): void {
    if (world_pos === null) {
      return;
    }
    const target = find_signal_target(this._railway, world_pos);
    if (target.pose === null) {
      return;
    }

    const color =
      target.kind === SignalTargetType.INVALID ? Color.RED : Color.YELLOW;
    draw_signal(this._renderer, target.pose, this._camera, color);
  }
}
