import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Config } from '../src/core/config/config';
import { Direction } from '../src/core/models/geometry/direction';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { RailwaySystem } from '../src/core/models/railway/railway_system';
import {
  SimulationTargetType,
  find_simulation_target,
} from '../src/modules/simulation/ui/simulation_target';
import {
  SignalTargetType,
  find_signal_target,
} from '../src/modules/setup/construction/ui/tools/signal/signal_target';
import {
  TrackTargetType,
  find_track_target,
} from '../src/modules/setup/construction/ui/tools/track/track_target';

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(
      new URL('../../MIGRATION/fixtures/interaction.json', import.meta.url),
    ),
    'utf8',
  ),
) as {
  simulation_target: Record<string, any>;
  signal_target: Record<string, any>;
  track_target: Record<string, any>;
};

function makeLine(count: number, speed = 100, length = Config.SHORT_SECTION_LENGTH): {
  railway: RailwaySystem;
  nodes: Node[];
} {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, length);
  return { railway, nodes };
}

describe('SimulationTarget', () => {
  it('matches the interaction fixture target resolution cases', () => {
    const expected = fixture.simulation_target;
    const { railway } = makeLine(6);
    railway.signals.set(
      new Pose(new Node(4, 0), new Direction(1, 0)),
    );

    const nodeTarget = find_simulation_target(
      railway,
      new Position(2.2, 0.2),
    );
    expect(SimulationTargetType[nodeTarget.kind]).toBe(
      expected.node_at_2_2.kind,
    );
    expect(nodeTarget.train_id).toBe(expected.node_at_2_2.train_id);
    expect(nodeTarget.signal).toBeNull();
    expect(nodeTarget.node?.to_dict()).toEqual(
      expected.node_at_2_2.node,
    );

    const noneTarget = find_simulation_target(
      railway,
      new Position(100, 100),
    );
    expect(SimulationTargetType[noneTarget.kind]).toBe(
      expected.none_far.kind,
    );
    expect(noneTarget.train_id).toBeNull();
    expect(noneTarget.signal).toBeNull();
    expect(noneTarget.node?.to_dict()).toEqual(
      expected.none_far.node,
    );

    const oob = find_simulation_target(railway, null);
    expect(SimulationTargetType[oob.kind]).toBe(
      expected.out_of_bounds.kind,
    );
    expect(oob.node).toBeNull();
    expect(oob.signal).toBeNull();
    expect(oob.train_id).toBeNull();

    const signalTarget = find_simulation_target(
      railway,
      new Position(4, 0),
    );
    expect(SimulationTargetType[signalTarget.kind]).toBe(
      expected.signal_at_4_0.kind,
    );
    expect(signalTarget.train_id).toBeNull();
    expect(signalTarget.node).toBeNull();
    expect(signalTarget.signal?.pose.to_dict()).toEqual(
      expected.signal_at_4_0.signal,
    );
  });
});

describe('TrackTarget', () => {
  it('matches anchor, anchor-same and path fixture cases', () => {
    const expected = fixture.track_target;
    const { railway } = makeLine(6);

    const anchorTarget = find_track_target(
      railway,
      new Position(2.2, 0.2),
      null,
    );
    expect(TrackTargetType[anchorTarget.kind]).toBe(
      expected.anchor_none.kind,
    );
    expect(anchorTarget.node.to_dict()).toEqual(
      expected.anchor_none.node,
    );
    expect(anchorTarget.anchor?.to_dict()).toEqual(
      expected.anchor_none.anchor,
    );

    const anchor = new Pose(new Node(0, 0), new Direction(1, 0));
    const sameTarget = find_track_target(
      railway,
      new Position(0.2, 0.2),
      anchor,
    );
    expect(TrackTargetType[sameTarget.kind]).toBe(
      expected.anchor_same.kind,
    );
    expect(sameTarget.node.to_dict()).toEqual(
      expected.anchor_same.node,
    );

    const pathTarget = find_track_target(
      railway,
      new Position(3.2, 0.2),
      anchor,
    );
    expect(TrackTargetType[pathTarget.kind]).toBe(expected.path.kind);
    expect(pathTarget.node.to_dict()).toEqual(expected.path.node);
    expect(
      pathTarget.found_path?.map((node) => node.to_dict()) ?? null,
    ).toEqual(expected.path.found_path);
  });
});

describe('SignalTarget', () => {
  it('matches add, invalid and toggle fixture cases', () => {
    const expected = fixture.signal_target;
    const { railway } = makeLine(6);

    const addTarget = find_signal_target(
      railway,
      new Position(2.2, 0.2),
    );
    expect(SignalTargetType[addTarget.kind]).toBe(
      expected.add_at_2.kind,
    );
    expect(addTarget.message).toBe(expected.add_at_2.message);
    expect(addTarget.pose.to_dict()).toEqual(expected.add_at_2.pose);

    const invalidTarget = find_signal_target(
      railway,
      new Position(2.2, 2.2),
    );
    expect(SignalTargetType[invalidTarget.kind]).toBe(
      expected.invalid_no_track.kind,
    );
    expect(invalidTarget.message).toBe(
      expected.invalid_no_track.message,
    );
    expect(invalidTarget.pose.to_dict()).toEqual(
      expected.invalid_no_track.pose,
    );

    railway.signals.set(
      new Pose(new Node(4, 0), new Direction(1, 0)),
    );
    const toggleTarget = find_signal_target(
      railway,
      new Position(4.2, 0.2),
    );
    expect(SignalTargetType[toggleTarget.kind]).toBe(
      expected.toggle_at_4.kind,
    );
    expect(toggleTarget.message).toBe(expected.toggle_at_4.message);
    expect(toggleTarget.pose.to_dict()).toEqual(
      expected.toggle_at_4.pose,
    );
  });
});
