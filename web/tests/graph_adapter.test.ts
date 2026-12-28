import { describe, expect, it, vi } from 'vitest';
import { Config } from '../src/core/config/config';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import {
  GraphAdapter,
  type GraphNodeLinkData,
} from '../src/core/models/railway/graph_adapter';

function node_dict(node: Node): { x: number; y: number; level: number } {
  return node.to_dict();
}

describe('GraphAdapter', () => {
  it('tracks nodes, edges, neighbors, degrees and edge data', () => {
    const on_modified = vi.fn();
    const graph = new GraphAdapter(on_modified);
    const a = new Node(0, 0);
    const b = new Node(1, 0);
    const c = new Node(1, 1);

    graph.add_node(a);
    graph.add_node(b);
    graph.add_node(c);
    expect(on_modified).toHaveBeenCalledTimes(3);
    expect(graph.nodes.map(node_dict)).toEqual([node_dict(a), node_dict(b), node_dict(c)]);
    expect(graph.has_node(new Node(0, 0))).toBe(true);
    expect(graph.has_node(new Node(5, 5))).toBe(false);

    graph.add_edge(a, b, 80, Config.SHORT_SECTION_LENGTH);
    graph.add_edge(b, c, 120, Config.LONG_SECTION_LENGTH, 1);
    expect(on_modified).toHaveBeenCalledTimes(5);
    expect(graph.edges.map((edge) => edge.to_dict())).toEqual([
      new Edge(a, b).to_dict(),
      new Edge(b, c).to_dict(),
    ]);

    expect(graph.degree_at(a)).toBe(1);
    expect(graph.degree_at(b)).toBe(2);
    expect(() => graph.degree_at(new Node(9, 9))).toThrow();
    expect(graph.neighbors(b).map(node_dict)).toEqual([node_dict(a), node_dict(c)]);
    expect(graph.get_edges(b).map((edge) => edge.to_dict())).toEqual([
      new Edge(b, a).to_dict(),
      new Edge(b, c).to_dict(),
    ]);

    const reversed = new Edge(b, a);
    const edge_ab = new Edge(a, b);
    expect(graph.has_edge(reversed)).toBe(true);
    expect(graph.has_edge(new Edge(a, c))).toBe(false);
    expect(graph.get_edge_length(reversed)).toBe(Config.SHORT_SECTION_LENGTH);
    expect(graph.get_edge_speed(edge_ab)).toBe(80);
    expect(graph.get_edge_attr(edge_ab, 'level')).toBe(0);
    expect(graph.get_rail(edge_ab).speed).toBe(80);
    expect(graph.get_rail(edge_ab).length).toBe(Config.SHORT_SECTION_LENGTH);

    graph.set_edge_attr(edge_ab, 'station', 7);
    expect(on_modified).toHaveBeenCalledTimes(6);
    expect(graph.has_edge_attr(reversed, 'station')).toBe(true);
    expect(graph.get_edge_attr(reversed, 'station')).toBe(7);
    const edge_data = graph.all_edges_with_data();
    expect(edge_data[0][0].equals(edge_ab)).toBe(true);
    expect(edge_data[0][1]).toMatchObject({ speed: 80, length: 50, level: 0, station: 7 });
    expect(graph.get_edge_attr(edge_ab, 'missing')).toBeNull();

    graph.remove_edge_attr(edge_ab, 'station');
    expect(graph.has_edge_attr(edge_ab, 'station')).toBe(false);
    expect(on_modified).toHaveBeenCalledTimes(7);
    expect(() => graph.remove_edge_attr(edge_ab, 'station')).toThrow();

    graph.remove_edge(reversed);
    expect(graph.has_edge(edge_ab)).toBe(false);
    expect(graph.degree_at(b)).toBe(1);
    expect(on_modified).toHaveBeenCalledTimes(8);

    graph.remove_node(b);
    expect(graph.has_node(b)).toBe(false);
    expect(graph.has_edge(new Edge(b, c))).toBe(false);
    expect(graph.degree_at(c)).toBe(0);
    expect(on_modified).toHaveBeenCalledTimes(9);
    expect(() => graph.remove_node(new Node(99, 99))).toThrow();
  });

  it('adds implicit nodes for edges and updates existing edge attributes', () => {
    const on_modified = vi.fn();
    const graph = new GraphAdapter(on_modified);
    const a = new Node(2, 3);
    const b = new Node(3, 3);

    graph.add_edge(a, b, 60, 50);
    expect(on_modified).toHaveBeenCalledTimes(1);
    expect(graph.has_node(a)).toBe(true);
    expect(graph.has_node(b)).toBe(true);
    expect(graph.degree_at(a)).toBe(1);

    graph.add_edge(b, a, 100, 500, 1);
    expect(on_modified).toHaveBeenCalledTimes(2);
    expect(graph.get_edge_speed(new Edge(a, b))).toBe(100);
    expect(graph.get_edge_length(new Edge(a, b))).toBe(500);
    expect(graph.get_edge_attr(new Edge(a, b), 'level')).toBe(1);
    expect(graph.edges).toHaveLength(1);
    expect(graph.all_edges_with_data()).toHaveLength(1);
  });

  it('stores node and edge attributes and strips transient ones on save', () => {
    const on_modified = vi.fn();
    const graph = new GraphAdapter(on_modified);
    const a = new Node(0, 0);
    const b = new Node(1, 0);
    graph.add_node(a);
    graph.add_node(b);
    graph.add_edge(a, b, 90, 50);

    graph.set_node_attr(a, 'station', 3);
    graph.set_node_attr(a, 'signal', { sentinel: true });
    graph.block_node(a);
    graph.set_edge_lock(new Edge(a, b), true);
    graph.set_edge_attr(new Edge(a, b), 'station', 3);
    expect(on_modified).toHaveBeenCalledTimes(6);

    expect(graph.has_node_attr(a, 'station')).toBe(true);
    expect(graph.get_node_attr(a, 'station')).toBe(3);
    expect(graph.get_node_attr(a, 'missing')).toBeNull();
    expect(graph.all_nodes_with_attr('station').size).toBe(1);
    expect(Array.from(graph.all_nodes_with_attr('signal').values())).toEqual([{ sentinel: true }]);
    expect(() => graph.has_node_attr(new Node(8, 8), 'station')).toThrow();

    const saved = graph.to_dict();
    expect(saved).toEqual({
      directed: false,
      multigraph: false,
      graph: {},
      nodes: [
        { id: { x: 0, y: 0, level: 0 }, station: 3 },
        { id: { x: 1, y: 0, level: 0 } },
      ],
      edges: [
        {
          speed: 90,
          length: 50,
          level: 0,
          station: 3,
          source: { x: 0, y: 0, level: 0 },
          target: { x: 1, y: 0, level: 0 },
        },
      ],
    });

    graph.unblock_node(a);
    expect(graph.has_node_attr(a, 'blocked')).toBe(false);
    graph.block_node(a);
    graph.block_node(b);
    graph.remove_blocked_nodes();
    expect(graph.has_node_attr(a, 'blocked')).toBe(false);
    expect(graph.has_node_attr(b, 'blocked')).toBe(false);

    graph.remove_node_attr(a, 'signal');
    expect(graph.has_node_attr(a, 'signal')).toBe(false);
    const calls_before = on_modified.mock.calls.length;
    graph.remove_node_attr(a, 'signal');
    expect(on_modified.mock.calls.length).toBe(calls_before);

    graph.remove_node(a);
    expect(graph.has_edge(new Edge(a, b))).toBe(false);
    expect(graph.neighbors(b)).toEqual([]);
  });

  it('roundtrips a raw node-link graph without mutating input', () => {
    const raw: GraphNodeLinkData = {
      directed: false,
      multigraph: false,
      graph: {},
      nodes: [
        { id: { x: 0, y: 0, level: 0 }, station: 2 },
        { id: { x: 1, y: 0, level: 0 } },
        { id: { x: 1, y: 1, level: 1 } },
      ],
      edges: [
        {
          speed: 80,
          length: 50,
          level: 0,
          station: 2,
          source: { x: 0, y: 0, level: 0 },
          target: { x: 1, y: 0, level: 0 },
        },
        {
          speed: 120,
          length: 123,
          level: 1,
          source: { x: 1, y: 0, level: 0 },
          target: { x: 1, y: 1, level: 1 },
        },
      ],
    };
    const snapshot = JSON.parse(JSON.stringify(raw)) as GraphNodeLinkData;
    const on_modified = vi.fn();
    const graph = GraphAdapter.from_dict(raw, on_modified);

    expect(on_modified).not.toHaveBeenCalled();
    expect(raw).toEqual(snapshot);
    expect(raw.edges[1].length).toBe(123);

    const saved = graph.to_dict();
    expect(saved.nodes).toEqual(raw.nodes);
    expect(saved.edges).toEqual([
      raw.edges[0],
      {
        ...raw.edges[1],
        length: Config.LONG_SECTION_LENGTH,
      },
    ]);
    expect(saved).toMatchObject({ directed: false, multigraph: false, graph: {} });

    const node_a = new Node(0, 0);
    const node_b = new Node(1, 0);
    expect(graph.get_node_attr(node_a, 'station')).toBe(2);
    expect(graph.neighbors(node_b).map(node_dict)).toEqual([
      { x: 0, y: 0, level: 0 },
      { x: 1, y: 1, level: 1 },
    ]);
    expect(graph.get_edge_length(new Edge(node_b, new Node(1, 1, 1)))).toBe(
      Config.LONG_SECTION_LENGTH,
    );
  });
});
