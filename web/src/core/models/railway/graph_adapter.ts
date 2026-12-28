import { Config } from '../../config/config';
import { Edge } from '../geometry/edge';
import { Node, type NodeData } from '../geometry/node';
import { Rail } from '../rail';
import { edgeKey, nodeKey } from '../../../lib/values';

export type AttrValue = unknown;

export interface GraphNodeLinkNode {
  id: NodeData;
  [key: string]: unknown;
}

export interface GraphNodeLinkEdge {
  source: NodeData;
  target: NodeData;
  [key: string]: unknown;
}

export interface GraphNodeLinkData {
  directed?: boolean;
  multigraph?: boolean;
  graph?: Record<string, unknown>;
  nodes: Array<Record<string, unknown> & { id: NodeData }>;
  edges: Array<Record<string, unknown> & { source: NodeData; target: NodeData }>;
}

interface NodeRecord {
  node: Node;
  attrs: Map<string, AttrValue>;
}

interface EdgeRecord {
  source: Node;
  target: Node;
  attrs: Map<string, AttrValue>;
}

function attrsToObject(
  attrs: Map<string, AttrValue>,
  skip: readonly string[] = [],
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of attrs) {
    if (!skip.includes(key)) {
      result[key] = value;
    }
  }
  return result;
}

export class GraphAdapter {
  private _nodes = new Map<string, NodeRecord>();
  private _edges = new Map<string, EdgeRecord>();
  private _adjacency = new Map<string, Map<string, string>>();
  private _graphAttrs: Record<string, unknown> = {};
  private readonly _on_modified: () => void;

  constructor(on_modified: () => void) {
    this._on_modified = on_modified;
  }

  get nodes(): Node[] {
    return Array.from(this._nodes.values(), (record) => record.node);
  }

  get edges(): Edge[] {
    return Array.from(this._edges.values(), (record) => new Edge(record.source, record.target));
  }

  add_node(node: Node): void {
    const key = nodeKey(node);
    if (!this._nodes.has(key)) {
      this._nodes.set(key, { node, attrs: new Map() });
      this._adjacency.set(key, new Map());
    }
    this._on_modified();
  }

  has_node(node: Node): boolean {
    return this._nodes.has(nodeKey(node));
  }

  remove_node(node: Node): void {
    const key = nodeKey(node);
    if (!this._nodes.has(key)) {
      throw new Error(`node not in graph: ${key}`);
    }

    const adjacency = this._adjacency.get(key) as Map<string, string>;
    for (const [neighborKey, edgeKeyValue] of Array.from(adjacency.entries())) {
      this._edges.delete(edgeKeyValue);
      if (neighborKey !== key) {
        const neighborAdjacency = this._adjacency.get(neighborKey);
        if (neighborAdjacency !== undefined) {
          neighborAdjacency.delete(key);
        }
      }
    }

    this._adjacency.delete(key);
    this._nodes.delete(key);
    this._on_modified();
  }

  has_node_attr(node: Node, key: string): boolean {
    return this.require_node_record(node).attrs.has(key);
  }

  get_node_attr(node: Node, key: string): AttrValue {
    const attrs = this.require_node_record(node).attrs;
    return attrs.has(key) ? attrs.get(key) : null;
  }

  set_node_attr(node: Node, key: string, value: AttrValue): void {
    this.require_node_record(node).attrs.set(key, value);
    this._on_modified();
  }

  block_node(node: Node): void {
    this.require_node_record(node).attrs.set('blocked', true);
  }

  unblock_node(node: Node): void {
    const attrs = this.require_node_record(node).attrs;
    if (!attrs.has('blocked')) {
      throw new Error('node is not blocked');
    }
    attrs.delete('blocked');
  }

  remove_blocked_nodes(): void {
    for (const record of this._nodes.values()) {
      record.attrs.delete('blocked');
    }
  }

  remove_node_attr(node: Node, key: string): void {
    const record = this._nodes.get(nodeKey(node));
    if (record !== undefined && record.attrs.has(key)) {
      record.attrs.delete(key);
      this._on_modified();
    }
  }

  all_nodes_with_attr(key: string): Map<Node, AttrValue> {
    const result = new Map<Node, AttrValue>();
    for (const record of this._nodes.values()) {
      if (record.attrs.has(key)) {
        result.set(record.node, record.attrs.get(key));
      }
    }
    return result;
  }

  degree_at(node: Node): number {
    const key = nodeKey(node);
    const adjacency = this._adjacency.get(key);
    if (adjacency === undefined || !this._nodes.has(key)) {
      throw new Error(`node not in graph: ${key}`);
    }
    const selfLoop = adjacency.has(key) ? 1 : 0;
    return adjacency.size + selfLoop;
  }

  has_edge(edge: Edge): boolean {
    return this._edges.has(edgeKey(edge));
  }

  set_edge_attr(edge: Edge, key: string, value: AttrValue): void {
    this.require_edge_record(edge).attrs.set(key, value);
    this._on_modified();
  }

  set_edge_lock(edge: Edge, locked: boolean): void {
    this.require_edge_record(edge).attrs.set('locked', locked);
  }

  has_edge_attr(edge: Edge, key: string): boolean {
    return this.require_edge_record(edge).attrs.has(key);
  }

  get_edge_attr(edge: Edge, key: string): AttrValue {
    const attrs = this.require_edge_record(edge).attrs;
    return attrs.has(key) ? attrs.get(key) : null;
  }

  remove_edge_attr(edge: Edge, key: string): void {
    const attrs = this.require_edge_record(edge).attrs;
    if (!attrs.has(key)) {
      throw new Error(`edge attribute not found: ${key}`);
    }
    attrs.delete(key);
    this._on_modified();
  }

  get_edge_length(edge: Edge): number {
    const attrs = this.require_edge_record(edge).attrs;
    if (!attrs.has('length')) {
      throw new Error('edge has no length');
    }
    return attrs.get('length') as number;
  }

  get_edge_speed(edge: Edge): number {
    const attrs = this.require_edge_record(edge).attrs;
    if (!attrs.has('speed')) {
      throw new Error('edge has no speed');
    }
    return attrs.get('speed') as number;
  }

  get_rail(edge: Edge): Rail {
    return new Rail(edge, this.get_edge_speed(edge), this.get_edge_length(edge));
  }

  all_edges_with_data(): Array<[Edge, Record<string, unknown>]> {
    return Array.from(this._edges.values(), (record) => [
      new Edge(record.source, record.target),
      attrsToObject(record.attrs),
    ]);
  }

  neighbors(node: Node): Node[] {
    const key = nodeKey(node);
    const adjacency = this._adjacency.get(key);
    if (adjacency === undefined || !this._nodes.has(key)) {
      throw new Error(`node not in graph: ${key}`);
    }
    const result: Node[] = [];
    for (const neighborKey of adjacency.keys()) {
      const record = this._nodes.get(neighborKey);
      if (record !== undefined) {
        result.push(record.node);
      }
    }
    return result;
  }

  add_edge(a: Node, b: Node, speed: number, length: number, level = 0): void {
    this.add_edge_internal(a, b, [
      ['speed', speed],
      ['length', length],
      ['level', level],
    ]);
    this._on_modified();
  }

  remove_edge(edge: Edge): void {
    const key = edgeKey(edge);
    const record = this._edges.get(key);
    if (record === undefined) {
      throw new Error(`edge not in graph: ${key}`);
    }
    this.remove_edge_record(key, record);
    this._on_modified();
  }

  get_edges(node: Node): Edge[] {
    const key = nodeKey(node);
    if (!this._nodes.has(key)) {
      throw new Error(`node not in graph: ${key}`);
    }
    const nodeRecord = this._nodes.get(key) as NodeRecord;
    const adjacency = this._adjacency.get(key) as Map<string, string>;
    const result: Edge[] = [];
    for (const neighborKey of adjacency.keys()) {
      const neighborRecord = this._nodes.get(neighborKey);
      if (neighborRecord !== undefined) {
        result.push(new Edge(nodeRecord.node, neighborRecord.node));
      }
    }
    return result;
  }

  to_dict(): GraphNodeLinkData {
    const nodes = Array.from(this._nodes.values(), (record) => {
      const entry: Record<string, unknown> = attrsToObject(record.attrs, ['signal', 'blocked']);
      entry.id = record.node.to_dict();
      return entry as Record<string, unknown> & { id: NodeData };
    });

    const edges = Array.from(this._edges.values(), (record) => {
      const entry: Record<string, unknown> = attrsToObject(record.attrs, ['locked']);
      entry.source = record.source.to_dict();
      entry.target = record.target.to_dict();
      return entry as Record<string, unknown> & { source: NodeData; target: NodeData };
    });

    return {
      directed: false,
      multigraph: false,
      graph: { ...this._graphAttrs },
      nodes,
      edges,
    };
  }

  static from_dict(graph_data: GraphNodeLinkData, on_modified: () => void): GraphAdapter {
    const instance = new GraphAdapter(on_modified);

    if (graph_data.graph !== undefined) {
      for (const [key, value] of Object.entries(graph_data.graph)) {
        instance._graphAttrs[key] = value;
      }
    }

    for (const node_entry of graph_data.nodes) {
      const node = Node.from_dict(node_entry.id);
      const record = instance.ensure_node_internal(node);
      for (const [key, value] of Object.entries(node_entry)) {
        if (key === 'id') {
          continue;
        }
        record.attrs.set(key, value);
      }
    }

    for (const edge_entry of graph_data.edges) {
      const source = Node.from_dict(edge_entry.source);
      const target = Node.from_dict(edge_entry.target);
      const entries: Array<[string, AttrValue]> = [];
      for (const [key, value] of Object.entries(edge_entry)) {
        if (key === 'source' || key === 'target') {
          continue;
        }
        if (key === 'length') {
          if (value !== Config.SHORT_SECTION_LENGTH && value !== Config.LONG_SECTION_LENGTH) {
            entries.push([key, Config.LONG_SECTION_LENGTH]);
          } else {
            entries.push([key, value]);
          }
        } else {
          entries.push([key, value]);
        }
      }
      instance.add_edge_internal(source, target, entries);
    }

    return instance;
  }

  private require_node_record(node: Node): NodeRecord {
    const key = nodeKey(node);
    const record = this._nodes.get(key);
    if (record === undefined) {
      throw new Error(`node not in graph: ${key}`);
    }
    return record;
  }

  private require_edge_record(edge: Edge): EdgeRecord {
    const key = edgeKey(edge);
    const record = this._edges.get(key);
    if (record === undefined) {
      throw new Error(`edge not in graph: ${key}`);
    }
    return record;
  }

  private ensure_node_internal(node: Node): NodeRecord {
    const key = nodeKey(node);
    const existing = this._nodes.get(key);
    if (existing !== undefined) {
      return existing;
    }
    const record: NodeRecord = { node, attrs: new Map() };
    this._nodes.set(key, record);
    this._adjacency.set(key, new Map());
    return record;
  }

  private add_edge_internal(
    a: Node,
    b: Node,
    entries: Iterable<[string, AttrValue]>,
  ): void {
    const node_a = this.ensure_node_internal(a);
    const node_b = this.ensure_node_internal(b);
    const key = edgeKey({ a: node_a.node, b: node_b.node });
    const existing = this._edges.get(key);
    if (existing !== undefined) {
      for (const [attr_key, value] of entries) {
        existing.attrs.set(attr_key, value);
      }
      return;
    }

    const record: EdgeRecord = {
      source: node_a.node,
      target: node_b.node,
      attrs: new Map(entries),
    };
    this._edges.set(key, record);

    const key_a = nodeKey(node_a.node);
    const key_b = nodeKey(node_b.node);
    (this._adjacency.get(key_a) as Map<string, string>).set(key_b, key);
    (this._adjacency.get(key_b) as Map<string, string>).set(key_a, key);
  }

  private remove_edge_record(key: string, record: EdgeRecord): void {
    this._edges.delete(key);
    const key_a = nodeKey(record.source);
    const key_b = nodeKey(record.target);
    this._adjacency.get(key_a)?.delete(key_b);
    this._adjacency.get(key_b)?.delete(key_a);
  }
}
