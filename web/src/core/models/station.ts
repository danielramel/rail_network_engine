import { Edge, type EdgeData } from './geometry/edge';
import { Node } from './geometry/node';
import { edgeKey } from '../../lib/values';

function platformKey(edges: Iterable<Edge>): string {
  const keys = new Set<string>();
  for (const edge of edges) {
    keys.add(edgeKey(edge));
  }
  return Array.from(keys).sort().join(';');
}

export class PlatformSet implements Iterable<Set<Edge>> {
  private readonly _platforms = new Map<string, Set<Edge>>();

  get size(): number {
    return this._platforms.size;
  }

  add(edges: Iterable<Edge>): this {
    const uniqueEdges = new Map<string, Edge>();
    for (const edge of edges) {
      const key = edgeKey(edge);
      if (!uniqueEdges.has(key)) {
        uniqueEdges.set(key, edge);
      }
    }
    const key = platformKey(uniqueEdges.values());
    if (!this._platforms.has(key)) {
      this._platforms.set(key, new Set(uniqueEdges.values()));
    }
    return this;
  }

  has(edges: Iterable<Edge>): boolean {
    return this._platforms.has(platformKey(edges));
  }

  delete(edges: Iterable<Edge>): boolean {
    return this._platforms.delete(platformKey(edges));
  }

  remove(edges: Iterable<Edge>): void {
    const key = platformKey(edges);
    if (!this._platforms.delete(key)) {
      throw new Error('platform not found');
    }
  }

  clear(): void {
    this._platforms.clear();
  }

  values(): IterableIterator<Set<Edge>> {
    return this._platforms.values();
  }

  [Symbol.iterator](): Iterator<Set<Edge>> {
    return this._platforms.values();
  }
}

export interface StationData {
  id: number;
  name: string;
  node: { x: number; y: number; level: number };
  platforms: EdgeData[][];
}

export class Station {
  name: string;
  node: Node;
  id: number;
  platforms: PlatformSet;

  constructor(name: string, node: Node, id: number, platforms: PlatformSet = new PlatformSet()) {
    this.name = name;
    this.node = node;
    this.id = id;
    this.platforms = platforms;
  }

  to_dict(): StationData {
    return {
      id: this.id,
      name: this.name,
      node: this.node.to_dict(),
      platforms: Array.from(this.platforms, (platform) =>
        Array.from(platform, (edge) => edge.to_dict()),
      ),
    };
  }

  static from_dict(data: StationData): Station {
    const platforms = new PlatformSet();
    for (const platform_data of data.platforms) {
      const platform = new Set<Edge>();
      for (const edge_data of platform_data) {
        platform.add(Edge.from_dict(edge_data));
      }
      platforms.add(platform);
    }
    return new Station(data.name, Node.from_dict(data.node), data.id, platforms);
  }
}
