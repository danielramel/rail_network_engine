import { Edge } from '../../../../core/models/geometry/edge';
import { Time } from '../../../../core/models/time';
import { Train } from '../../../../core/models/train';
import { TrainConfig } from '../../../../core/models/train_config';
import { ValueSet, edgeKey } from '../../../../lib/values';

export enum TrainPlacementTool {
  PLACE_TRAIN = 1,
  REMOVE_TRAIN = 2,
}

export class TrainPlacementPreview {
  train_id_to_remove: number | null = null;
  train_to_preview: Train | null = null;
  invalid_train_placement_edges: Set<Edge> = new ValueSet<Edge>(edgeKey);

  clear(): void {
    this.train_to_preview = null;
    this.train_id_to_remove = null;
    this.invalid_train_placement_edges = new ValueSet<Edge>(edgeKey);
  }
}

export class TrainPlacementState {
  time: Time;
  preview: TrainPlacementPreview = new TrainPlacementPreview();
  tool: TrainPlacementTool | null = TrainPlacementTool.PLACE_TRAIN;
  train_config: TrainConfig = new TrainConfig();

  constructor(time: Time) {
    this.time = time;
  }

  switch_tool(new_tool: TrainPlacementTool | null): void {
    if (new_tool === this.tool) {
      return;
    }
    this.tool = new_tool;
    this.preview.clear();
  }
}
