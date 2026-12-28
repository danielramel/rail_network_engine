import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Config } from '../src/core/config/config';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge, type EdgeData } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { Signal } from '../src/core/models/signal';
import { TrainConfig } from '../src/core/models/train_config';
import { RailwaySystem } from '../src/core/models/railway/railway_system';

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/operations.json', import.meta.url)),
    'utf8',
  ),
) as any;

function expectClose(actual: unknown, expected: unknown, path = ''): void {
  if (typeof expected === 'number' && typeof actual === 'number') {
    expect(Math.abs(actual - expected), path).toBeLessThanOrEqual(1e-9);
    return;
  }
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), path).toBe(true);
    const actualArray = actual as unknown[];
    expect(actualArray.length, `${path}.length`).toBe(expected.length);
    expected.forEach((value, index) => {
      expectClose(actualArray[index], value, `${path}[${index}]`);
    });
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    expect(actual !== null && typeof actual === 'object', path).toBe(true);
    const actualObject = actual as Record<string, unknown>;
    const expectedObject = expected as Record<string, unknown>;
    expect(Object.keys(actualObject).sort(), `${path}.keys`).toEqual(
      Object.keys(expectedObject).sort(),
    );
    for (const key of Object.keys(expectedObject)) {
      expectClose(actualObject[key], expectedObject[key], `${path}.${key}`);
    }
    return;
  }
  expect(actual, path).toEqual(expected);
}

function makeLine(
  count: number,
  speed = 100,
  length: number = Config.SHORT_SECTION_LENGTH,
): { railway: RailwaySystem; nodes: Node[] } {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, length);
  return { railway, nodes };
}

function nodeTuple(node: Node): [number, number, number] {
  return [node.x, node.y, node.level];
}

function compareTuples(first: readonly number[], second: readonly number[]): number {
  for (let index = 0; index < Math.max(first.length, second.length); index += 1) {
    const a = first[index] ?? 0;
    const b = second[index] ?? 0;
    if (a !== b) {
      return a < b ? -1 : 1;
    }
  }
  return 0;
}

function edgeEndpoints(edge: Edge): [[number, number, number], [number, number, number]] {
  const a = nodeTuple(edge.a);
  const b = nodeTuple(edge.b);
  return compareTuples(a, b) <= 0 ? [a, b] : [b, a];
}

function sortedNodeDicts(nodes: Iterable<Node>) {
  return Array.from(nodes, (node) => node.to_dict()).sort((a, b) =>
    compareTuples([a.x, a.y, a.level], [b.x, b.y, b.level]),
  );
}

function sortedEdgeDicts(edges: Iterable<Edge>): EdgeData[] {
  return Array.from(edges, edgeEndpoints)
    .sort((a, b) =>
      compareTuples([...a[0], ...a[1]], [...b[0], ...b[1]]),
    )
    .map(([a, b]) =>
      new Edge(
        new Node(a[0], a[1], a[2]),
        new Node(b[0], b[1], b[2]),
      ).to_dict(),
    );
}

describe('GraphService', () => {
  it('matches junctions, curves, middle, closest edge and previews', () => {
    const expected = fixture.graph_service;
    const { railway: graphLine } = makeLine(6);
    graphLine.graph_service.add_section([new Node(2, 0), new Node(2, 1)], 100, 50);
    graphLine.graph_service.add_section(
      [new Node(5, 0), new Node(5, 1), new Node(6, 1)],
      80,
      500,
    );

    const allNodes = [...graphLine.graph.nodes].sort((a, b) => a.compareTo(b));
    expect(graphLine.graph.nodes.length).toBe(expected.node_count);
    expect(graphLine.graph.edges.length).toBe(expected.edge_count);
    expect(sortedNodeDicts(graphLine.graph_service.junctions)).toEqual(expected.junctions);
    expectClose(
      Object.fromEntries(
        allNodes.map((node) => [
          `${node.x},${node.y},${node.level}`,
          graphLine.graph_service.is_curve(node),
        ]),
      ),
      expected.is_curve,
      'is_curve',
    );
    const middle = graphLine.graph_service.get_graph_middle();
    expectClose({ x: middle.x, y: middle.y }, expected.graph_middle, 'graph_middle');
    expect(graphLine.graph_service.is_tunnel_entry(new Node(2, 0))).toBe(
      expected.is_tunnel_entry_2_0,
    );
    expect(graphLine.graph_service.is_tunnel_entry(new Node(5, 0))).toBe(
      expected.is_tunnel_entry_5_0,
    );

    const nearEdge = graphLine.graph_service.get_closest_edge(new Position(1.2, 0.1));
    expect(nearEdge).not.toBeNull();
    expect(nearEdge?.to_dict()).toEqual(expected.closest_edge_at_1_2.value);
    expect(graphLine.graph_service.get_closest_edge(new Position(10, 10))).toBe(
      expected.closest_edge_at_10_10.value,
    );

    const { railway: plain } = makeLine(9);
    const centerEdge = new Edge(new Node(3, 0), new Node(4, 0));
    const [sectionNodes, sectionEdges] = plain.graph_service.get_section(centerEdge);
    expect(sortedNodeDicts(sectionNodes)).toEqual(expected.section_nodes);
    expect(sortedEdgeDicts(sectionEdges)).toEqual(expected.section_edges);

    const [platformOk, platformEdges] =
      plain.graph_service.calculate_platform_preview(centerEdge, 3);
    expect(platformOk).toBe(expected.platform_preview_3.ok);
    expect(sortedEdgeDicts(platformEdges)).toEqual(expected.platform_preview_3.edges);

    const [trainOk, trainEdges] = plain.graph_service.calculate_train_preview(
      centerEdge,
      new TrainConfig(2).total_length,
    );
    expect(trainOk).toBe(expected.train_preview_len2.ok);
    expect(sortedEdgeDicts(trainEdges)).toEqual(expected.train_preview_len2.edges);
  });
});

describe('PathFinder', () => {
  it('finds grid and tunnel paths and rejects blocked endpoints', () => {
    const expected = fixture.pathfinder;
    const { railway: line } = makeLine(6);
    expect(
      line.pathfinder
        .find_grid_path(new Pose(new Node(0, 0), new Direction(1, 0)), new Node(4, 0))
        ?.map((node) => node.to_dict()),
    ).toEqual(expected.grid_path_pose_1_0);
    expect(
      line.pathfinder
        .find_grid_path(new Pose(new Node(0, 0), new Direction(0, 0)), new Node(3, 1))
        ?.map((node) => node.to_dict()),
    ).toEqual(expected.grid_path_pose_zero);
    expect(
      line.pathfinder.find_tunnel_path(
        new Pose(new Node(0, 0), new Direction(1, 0)),
        new Pose(new Node(4, 0), new Direction(1, 0)),
      ),
    ).toBe(expected.tunnel_path_under_existing_track);

    const { railway: tunnelLine } = makeLine(2);
    tunnelLine.graph_service.add_section([new Node(5, 0), new Node(6, 0)], 100, 50);
    expect(
      tunnelLine.pathfinder
        .find_tunnel_path(
          new Pose(new Node(0, 0), new Direction(-1, 0)),
          new Pose(new Node(5, 0), new Direction(1, 0)),
        )
        ?.map((node) => node.to_dict()),
    ).toEqual(expected.tunnel_path_between_stubs);

    const blockedExpected = fixture.pathfinder_blocked;
    const { railway: blockedLine } = makeLine(6);
    blockedLine.stations.add(new Node(2, 0), 'Blocked');
    expect(blockedLine.pathfinder.is_node_blocked(new Node(2, 0))).toBe(
      blockedExpected.is_node_blocked_2,
    );
    expect(blockedLine.pathfinder.is_node_blocked(new Node(5, 0))).toBe(
      blockedExpected.is_node_blocked_5,
    );

    let caught: unknown;
    try {
      blockedLine.pathfinder.find_grid_path(
        new Pose(new Node(0, 0), new Direction(1, 0)),
        new Node(5, 0),
      );
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).name).toBe(blockedExpected.find_grid_path_blocked.error_type);
    expect((caught as Error).message).toBe(blockedExpected.find_grid_path_blocked.error);
  });
});

describe('SignallingService', () => {
  it('connects, previews, locks, drops and auto-connects signals', () => {
    const expected = fixture.signalling;
    const signalAPose = new Pose(new Node(1, 0), new Direction(1, 0));
    const signalBPose = new Pose(new Node(5, 0), new Direction(1, 0));

    const { railway: sigRailway } = makeLine(9);
    sigRailway.signals.set(signalAPose);
    sigRailway.signals.set(signalBPose);
    const signalA = sigRailway.signals.get(new Node(1, 0)) as Signal;
    const signalB = sigRailway.signals.get(new Node(5, 0)) as Signal;

    const path = sigRailway.signalling.find_path(signalA.pose, signalB.pose);
    expect(path?.map((pose) => pose.to_dict()) ?? null).toEqual(expected.find_path);
    const preview = sigRailway.signalling.get_path_preview(signalA, signalB);
    expect(Array.isArray(preview)).toBe(true);
    expect(sortedEdgeDicts(preview as Edge[])).toEqual(expected.path_preview);

    expect(sigRailway.signalling.connect_signals(signalA, signalB)).toBe(
      expected.connect_success,
    );
    expect(signalA.next_signal?.pose.to_dict() ?? null).toEqual(
      expected.connected_next_signal_pose,
    );
    expect(sortedEdgeDicts(signalA.path)).toEqual(expected.connected_path);

    const lockStates = (railway: RailwaySystem) =>
      Object.fromEntries(
        Array.from({ length: 8 }, (_, index) => {
          const a = new Node(index, 0);
          const b = new Node(index + 1, 0);
          return [
            `${a.x},${a.y}->${b.x},${b.y}`,
            railway.signalling.is_edge_locked(new Edge(a, b)),
          ];
        }),
      );
    expect(lockStates(sigRailway)).toEqual(expected.locked_after_connect);
    sigRailway.signalling.drop_signal(signalA);
    expect(lockStates(sigRailway)).toEqual(expected.locked_after_drop);
    expect(
      sigRailway.signalling.find_path(signalA.pose, signalA.pose),
    ).toBe(expected.find_path_same_node);

    const { railway: autoRailway } = makeLine(9);
    autoRailway.signals.set(signalAPose);
    autoRailway.signals.set(signalBPose);
    const autoA = autoRailway.signals.get(new Node(1, 0)) as Signal;
    const autoB = autoRailway.signals.get(new Node(5, 0)) as Signal;
    expect(autoRailway.signalling.auto_connect_signals(autoA, autoB)).toBe(
      expected.auto_connect_message,
    );
    expect(autoA.next_signal?.pose.to_dict() ?? null).toEqual(
      expected.auto_connect_next_signal_pose,
    );
    expect(autoRailway.signalling.auto_signals.size).toBe(expected.auto_signals_count);

    const { railway: initRailway } = makeLine(9);
    initRailway.signals.set(signalAPose);
    const [initialEdges, initialSignal] = initRailway.signalling.set_initial_path(
      new Pose(new Node(0, 0), new Direction(1, 0)),
    );
    expect(sortedEdgeDicts(initialEdges)).toEqual(expected.set_initial_path_edges);
    expect(initialSignal?.pose.to_dict() ?? null).toEqual(
      expected.set_initial_path_signal_pose,
    );
  });

  it('keeps auto_signals per RailwaySystem instance', () => {
    const { railway: first } = makeLine(9);
    const { railway: second } = makeLine(9);
    const startPose = new Pose(new Node(1, 0), new Direction(1, 0));
    const endPose = new Pose(new Node(5, 0), new Direction(1, 0));
    for (const railway of [first, second]) {
      railway.signals.set(startPose);
      railway.signals.set(endPose);
    }
    const firstStart = first.signals.get(new Node(1, 0)) as Signal;
    const firstEnd = first.signals.get(new Node(5, 0)) as Signal;
    expect(first.signalling.auto_connect_signals(firstStart, firstEnd)).toBeNull();
    expect(first.signalling.auto_signals.size).toBe(1);
    expect(second.signalling.auto_signals.size).toBe(0);
  });
});
