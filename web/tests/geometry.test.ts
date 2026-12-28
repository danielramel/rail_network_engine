import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { edgeKey, nodeKey, pyRound } from '../src/lib/values';
import { Direction } from '../src/core/models/geometry/direction';
import { Node } from '../src/core/models/geometry/node';
import { Position } from '../src/core/models/geometry/position';
import { Edge } from '../src/core/models/geometry/edge';
import { Pose } from '../src/core/models/geometry/pose';

interface DirectionFixture {
  x: number;
  y: number;
}

interface NodeFixture {
  x: number;
  y: number;
  level: number;
}

interface EdgeFixture {
  a: NodeFixture;
  b: NodeFixture;
}

interface PoseFixture {
  node: NodeFixture;
  direction: DirectionFixture;
}

interface GeometryFixture {
  direction: {
    is_zero: Record<string, boolean>;
    opposite: DirectionFixture;
    valid_turns: Record<string, DirectionFixture[]>;
  };
  edge: {
    a_b: EdgeFixture;
    direction: DirectionFixture;
    equals_undirected: boolean;
    hash_equals_undirected: boolean;
    is_diagonal: { diagonal: boolean; orthogonal: boolean };
    level: { mixed: number; surface: number; tunnel: number };
    midpoint: { x: number; y: number };
    reversed: EdgeFixture;
    reversed_method: EdgeFixture;
    sorted: EdgeFixture;
    tunnel_level: EdgeFixture;
    unordered_pair: Record<string, NodeFixture[]>;
  };
  node: {
    direction_to: Record<string, DirectionFixture>;
    heuristic_0_0_to_3_4: number;
    station_rects_overlap: Record<string, boolean>;
    to_dict: NodeFixture;
    toggle_level: NodeFixture;
    tunnel_level: NodeFixture;
  };
  pose: {
    connecting_poses: Record<string, PoseFixture[]>;
    from_edge: PoseFixture;
    from_nodes: PoseFixture;
    next_in_direction: PoseFixture;
    opposite: PoseFixture;
    previous_in_direction: PoseFixture;
    to_dict: PoseFixture;
  };
  position: {
    distance_3_4_to_0_0: number;
    distance_to_edge: number;
    grid_edges: EdgeFixture[];
    is_within_station_rect: Record<string, boolean>;
  };
  python_math: Array<{ floor: number; input: number; round: number }>;
  snap_to_grid: Array<{ input: number; node: NodeFixture }>;
}

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/geometry.json', import.meta.url)),
    'utf8',
  ),
) as GeometryFixture;

function expectClose(actual: unknown, expected: unknown, path = '$'): void {
  if (typeof expected === 'number') {
    expect(typeof actual, `${path} type`).toBe('number');
    expect(Math.abs((actual as number) - expected), `${path} value`).toBeLessThanOrEqual(1e-9);
    return;
  }
  if (Array.isArray(expected)) {
    expect(Array.isArray(actual), `${path} is array`).toBe(true);
    const actualArray = actual as unknown[];
    expect(actualArray.length, `${path} length`).toBe(expected.length);
    expected.forEach((item, index) => expectClose(actualArray[index], item, `${path}[${index}]`));
    return;
  }
  if (expected !== null && typeof expected === 'object') {
    expect(actual !== null && typeof actual === 'object', `${path} is object`).toBe(true);
    const actualObject = actual as Record<string, unknown>;
    const expectedObject = expected as Record<string, unknown>;
    expect(Object.keys(actualObject).sort(), `${path} keys`).toEqual(
      Object.keys(expectedObject).sort(),
    );
    for (const key of Object.keys(expectedObject)) {
      expectClose(actualObject[key], expectedObject[key], `${path}.${key}`);
    }
    return;
  }
  expect(actual, path).toBe(expected);
}

function parsePair(key: string, separator = ','): [number, number] {
  const parts = key.split(separator).map(Number);
  return [parts[0], parts[1]];
}

describe('values helpers', () => {
  it('matches Python round() and floor() vectors', () => {
    for (const vector of fixture.python_math) {
      expect(pyRound(vector.input), `round(${vector.input})`).toBe(vector.round);
      expect(Math.floor(vector.input), `floor(${vector.input})`).toBe(vector.floor);
    }
  });

  it('builds stable node and undirected edge keys', () => {
    expect(nodeKey(new Node(0, 0, 0))).toBe('0,0,0');
    expect(nodeKey(new Node(4, 5, 1))).toBe('4,5,1');
    const e1 = new Edge(new Node(0, 0), new Node(1, 1));
    const e2 = new Edge(new Node(1, 1), new Node(0, 0));
    expect(edgeKey(e1)).toBe(edgeKey(e2));
  });
});

describe('Direction', () => {
  it('matches is_zero and opposite', () => {
    for (const [key, expected] of Object.entries(fixture.direction.is_zero)) {
      const [x, y] = parsePair(key);
      expect(new Direction(x, y).is_zero()).toBe(expected);
    }
    expectClose(new Direction(1, -1).opposite().to_dict(), fixture.direction.opposite);
  });

  it('matches valid_turns order', () => {
    for (const [key, expected] of Object.entries(fixture.direction.valid_turns)) {
      const [x, y] = parsePair(key);
      const actual = new Direction(x, y).get_valid_turns().map((direction) => direction.to_dict());
      expectClose(actual, expected, `valid_turns[${key}]`);
    }
  });
});

describe('Node', () => {
  it('matches direction_to for adjacent nodes', () => {
    for (const [key, expected] of Object.entries(fixture.node.direction_to)) {
      const [dx, dy] = parsePair(key);
      const actual = new Node(0, 0).direction_to(new Node(dx, dy)).to_dict();
      expectClose(actual, expected, `direction_to[${key}]`);
    }
  });

  it('matches heuristic and station rectangle overlap', () => {
    expect(new Node(0, 0).heuristic_to(new Node(3, 4))).toBe(fixture.node.heuristic_0_0_to_3_4);

    for (const [key, expected] of Object.entries(fixture.node.station_rects_overlap)) {
      const [left, right] = key.split('_vs_');
      const [ax, ay] = left.split('_').map(Number);
      const [bx, by] = right.split('_').map(Number);
      expect(new Node(ax, ay).station_rects_overlap(new Node(bx, by)), key).toBe(expected);
    }
  });

  it('matches level helpers and dict conversion', () => {
    expectClose(new Node(1, 2, 1).to_dict(), fixture.node.to_dict);
    expectClose(new Node(4, 5, 1).toggle_level().to_dict(), fixture.node.toggle_level);
    expectClose(new Node(4, 5, 0).tunnel_level().to_dict(), fixture.node.tunnel_level);
    expect(new Node(4, 5, 1).surface_level().level).toBe(0);
    const roundtrip = Node.from_dict(fixture.node.to_dict);
    expectClose(roundtrip.to_dict(), fixture.node.to_dict);
  });
});

describe('Edge', () => {
  it('matches dict, direction, reversal and ordering helpers', () => {
    const edge = new Edge(new Node(0, 0), new Node(1, 1));
    expectClose(edge.to_dict(), fixture.edge.a_b);

    const horizontal = new Edge(new Node(0, 0), new Node(1, 0));
    expectClose(horizontal.direction.to_dict(), fixture.edge.direction);

    const reversed = edge.reversed();
    expectClose(reversed.to_dict(), fixture.edge.reversed);
    expectClose(reversed.to_dict(), fixture.edge.reversed_method);
    expect(edge.equals_ordered(reversed)).toBe(false);
    expect(edge.equals(reversed)).toBe(fixture.edge.equals_undirected);
    expect(edgeKey(edge) === edgeKey(reversed)).toBe(fixture.edge.hash_equals_undirected);

    const unsorted = new Edge(new Node(1, 1), new Node(0, 0));
    expectClose(unsorted.sorted().to_dict(), fixture.edge.sorted);
    expectClose(unsorted.sorted(true).to_dict(), fixture.edge.reversed);
  });

  it('matches diagonal, level, midpoint and tunnel helpers', () => {
    const diagonal = new Edge(new Node(0, 0), new Node(1, 1));
    const orthogonal = new Edge(new Node(0, 0), new Node(1, 0));
    expect(diagonal.is_diagonal()).toBe(fixture.edge.is_diagonal.diagonal);
    expect(orthogonal.is_diagonal()).toBe(fixture.edge.is_diagonal.orthogonal);

    expect(orthogonal.level).toBe(fixture.edge.level.surface);
    expect(new Edge(new Node(0, 0, 1), new Node(1, 0, 1)).level).toBe(fixture.edge.level.tunnel);
    expect(new Edge(new Node(0, 0, 1), new Node(1, 0, 0)).level).toBe(fixture.edge.level.mixed);

    const wide = new Edge(new Node(0, 0), new Node(2, 2));
    expectClose({ x: wide.midpoint().x, y: wide.midpoint().y }, fixture.edge.midpoint);

    expectClose(orthogonal.tunnel_level().to_dict(), fixture.edge.tunnel_level);

    const edge = new Edge(new Node(0, 0), new Node(1, 1));
    const pair = Array.from(edgeItems(edge)).map((node) => node.to_dict());
    expectClose(pair, fixture.edge.unordered_pair['a,b']);
  });
});

function edgeItems(edge: Edge): Node[] {
  const items: Node[] = [];
  for (const node of edge) {
    items.push(node);
  }
  return items;
}

describe('Pose', () => {
  it('matches constructors, movement and opposite', () => {
    const horizontal = new Edge(new Node(0, 0), new Node(1, 0));
    expectClose(Pose.from_edge(horizontal).to_dict(), fixture.pose.from_edge);
    expectClose(Pose.from_nodes(new Node(0, 0), new Node(1, 0)).to_dict(), fixture.pose.from_nodes);

    const pose = new Pose(new Node(2, 2, 0), new Direction(1, 1));
    expectClose(pose.to_dict(), fixture.pose.to_dict);
    expectClose(pose.get_next_in_direction().to_dict(), fixture.pose.next_in_direction);
    expectClose(pose.get_previous_in_direction().to_dict(), fixture.pose.previous_in_direction);
    expectClose(pose.opposite().to_dict(), fixture.pose.opposite);
    expectClose(Pose.from_dict(pose.to_dict()).to_dict(), fixture.pose.to_dict);
  });

  it('matches connecting pose expansion with and without other level', () => {
    const pose = new Pose(new Node(0, 0, 0), new Direction(1, 0));
    const surfaceOnly = pose.get_connecting_poses(false).map((item) => item.to_dict());
    const bothLevels = pose.get_connecting_poses(true).map((item) => item.to_dict());
    expectClose(surfaceOnly, fixture.pose.connecting_poses['1,0_level0_only']);
    expectClose(bothLevels, fixture.pose.connecting_poses['1,0_with_other_level']);
    expect(pose.tunnel_level().node.level).toBe(1);
    expect(pose.toggle_level().node.level).toBe(1);
  });
});

describe('Position', () => {
  it('matches distance helpers and station rectangle containment', () => {
    expectClose(
      new Position(3, 4).distance_to(new Node(0, 0)),
      fixture.position.distance_3_4_to_0_0,
    );
    expectClose(
      new Position(0, 1).distance_to_edge(new Edge(new Node(0, 0), new Node(1, 0))),
      fixture.position.distance_to_edge,
    );

    for (const [key, expected] of Object.entries(fixture.position.is_within_station_rect)) {
      const [x, y] = parsePair(key);
      expect(new Position(x, y).is_within_station_rect(new Node(0, 0)), key).toBe(expected);
    }
  });

  it('matches snap_to_grid vectors', () => {
    for (const vector of fixture.snap_to_grid) {
      const snapped = new Position(vector.input, vector.input).snap_to_grid();
      expectClose(snapped.to_dict(), vector.node, `snap_to_grid(${vector.input})`);
    }
  });

  it('matches grid cell edge expansion order', () => {
    const edges = new Position(0.5, 0.5).get_grid_edges();
    expectClose(edges.map((edge) => edge.to_dict()), fixture.position.grid_edges);
  });
});
