import { SetupView } from '../../modules/setup/setup_state';
import { ConstructionTool } from '../../modules/setup/construction/models/construction_state';
import { TimeControlMode } from '../../modules/simulation/models/simulation_state';
import { TrainPlacementTool } from '../../modules/setup/train_placement/models/train_placement_state';

export type TimeControlAction = TimeControlMode | 'toggle_pause';

export const SETUP_MODE_SELECTION: Record<string, SetupView> = {
  t: SetupView.TRAIN_PLACEMENT,
  c: SetupView.CONSTRUCTION,
};

export const CONSTRUCTION_TOOL_SELECTION: Record<string, ConstructionTool> = {
  '1': ConstructionTool.RAIL,
  '2': ConstructionTool.TUNNEL,
  '3': ConstructionTool.SIGNAL,
  '4': ConstructionTool.STATION,
  '5': ConstructionTool.PLATFORM,
  '0': ConstructionTool.BULLDOZE,
};

export const TIME_CONTROL_KEYS: Record<string, TimeControlAction> = {
  '1': TimeControlMode.PAUSE,
  '2': TimeControlMode.PLAY,
  '3': TimeControlMode.FAST_FORWARD,
  '4': TimeControlMode.SUPER_FAST_FORWARD,
  space: 'toggle_pause',
};

export const TRAIN_PLACEMENT_TOOL_SELECTION: Record<
  string,
  TrainPlacementTool
> = {
  '1': TrainPlacementTool.PLACE_TRAIN,
  '2': TrainPlacementTool.REMOVE_TRAIN,
};

function normalize_key(key: string): string {
  if (key === ' ' || key === 'Spacebar' || key === 'Space') {
    return 'space';
  }
  return key.length === 1 ? key.toLowerCase() : key;
}

/**
 * Key-independent shortcut mappings/actions. Browser KeyboardEvent.key values
 * (for example "1", "c", "t", " ") are normalized into the mapping keys.
 */
export class KeyboardShortcuts {
  static readonly SETUP_MODE_SELECTION = SETUP_MODE_SELECTION;
  static readonly CONSTRUCTION_TOOL_SELECTION = CONSTRUCTION_TOOL_SELECTION;
  static readonly TIME_CONTROL_KEYS = TIME_CONTROL_KEYS;
  static readonly TRAIN_PLACEMENT_TOOL_SELECTION =
    TRAIN_PLACEMENT_TOOL_SELECTION;

  static normalize_key(key: string): string {
    return normalize_key(key);
  }

  static get_setup_view(key: string): SetupView | null {
    return SETUP_MODE_SELECTION[normalize_key(key)] ?? null;
  }

  static get_construction_tool(key: string): ConstructionTool | null {
    return CONSTRUCTION_TOOL_SELECTION[normalize_key(key)] ?? null;
  }

  static get_time_control_action(key: string): TimeControlAction | null {
    return TIME_CONTROL_KEYS[normalize_key(key)] ?? null;
  }

  static get_train_placement_tool(key: string): TrainPlacementTool | null {
    return TRAIN_PLACEMENT_TOOL_SELECTION[normalize_key(key)] ?? null;
  }
}
