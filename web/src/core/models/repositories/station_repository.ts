import { Edge } from '../geometry/edge';
import { Node } from '../geometry/node';
import { Position } from '../geometry/position';
import { Station, type StationData } from '../station';
import { GraphAdapter } from '../railway/graph_adapter';
import { edgeKey } from '../../../lib/values';

export interface StationRepositoryRailway {
  graph: GraphAdapter;
  timetables: {
    remove_station_from_all(station_id: number): void;
  };
  mark_modified(): void;
}

export interface StationRepositoryData {
  next_id: number;
  stations: StationData[];
}

function compareEdges(first: Edge, second: Edge): number {
  const first_result = first.a.compareTo(second.a);
  if (first_result !== 0) {
    return first_result;
  }
  return first.b.compareTo(second.b);
}

export class StationRepository {
  private _stations = new Map<number, Station>();
  private _next_id = 1;
  private readonly _railway: StationRepositoryRailway;

  constructor(railway: StationRepositoryRailway) {
    this._railway = railway;
  }

  add(node: Node, name: string): Station | null {
    for (const station of this._stations.values()) {
      if (station.name === name) {
        return null;
      }
    }
    const station = new Station(name, node, this._next_id);
    this._stations.set(station.id, station);
    this._next_id += 1;
    this._railway.mark_modified();
    return station;
  }

  _remove(station_id: number): Station {
    const station = this.get(station_id);
    this._stations.delete(station_id);
    this._railway.mark_modified();
    return station;
  }

  move(station_id: number, new_node: Node): void {
    const station = this.get(station_id);
    station.node = new_node;
    this._railway.mark_modified();
  }

  get(station_id: number): Station {
    const station = this._stations.get(station_id);
    if (station === undefined) {
      throw new Error(`station not found: ${station_id}`);
    }
    return station;
  }

  get_by_node(node: Node): Station | null {
    for (const station of this._stations.values()) {
      if (station.node.equals(node)) {
        return station;
      }
    }
    return null;
  }

  get_by_name(name: string): Station | null {
    for (const station of this._stations.values()) {
      if (station.name === name) {
        return station;
      }
    }
    return null;
  }

  all(): Station[] {
    return Array.from(this._stations.values());
  }

  is_within_any(node: Node): boolean {
    for (const station of this._stations.values()) {
      if (node.is_within_station_rect(station.node)) {
        return true;
      }
    }
    return false;
  }

  add_platform(station_id: number, edges: Iterable<Edge>): void {
    const edge_list = Array.from(edges);
    const platform = edge_list.sort(compareEdges).map((edge) => edge.sorted());
    if (platform.length === 0) {
      throw new Error('platform cannot be empty');
    }
    this._railway.graph.set_edge_attr(platform[0], 'station', station_id);
    for (const edge of platform.slice(1)) {
      this._railway.graph.set_edge_attr(edge, 'station', station_id);
      this._railway.graph.set_node_attr(edge.a, 'station', station_id);
    }
    this.get(station_id).platforms.add(edge_list);
  }

  _remove_platform(edges: Iterable<Edge>): void {
    for (const edge of edges) {
      this._railway.graph.remove_edge_attr(edge, 'station');
      this._railway.graph.remove_node_attr(edge.a, 'station');
      this._railway.graph.remove_node_attr(edge.b, 'station');
    }
  }

  is_node_platform(node: Node): boolean {
    if (!this._railway.graph.has_node(node)) {
      return false;
    }
    return this._railway.graph.has_node_attr(node, 'station');
  }

  _remove_platform_from_station(station_id: number, edges: Iterable<Edge>): void {
    this.get(station_id).platforms.remove(edges);
  }

  get_platform_at(node: Node): number | null {
    return this._railway.graph.get_node_attr(node, 'station') as number | null;
  }

  is_edge_platform(edge: Edge): boolean {
    if (!this._railway.graph.has_edge(edge)) {
      return false;
    }
    return this._railway.graph.has_edge_attr(edge, 'station');
  }

  get_edge_station(edge: Edge): number | null {
    if (!this.is_edge_platform(edge)) {
      return null;
    }
    return this._railway.graph.get_edge_attr(edge, 'station') as number | null;
  }

  get_platform_from_edge(edge: Edge): Set<Edge> | null {
    if (!this.is_edge_platform(edge)) {
      return null;
    }
    const station_id = this._railway.graph.get_edge_attr(edge, 'station') as number;
    const target_key = edgeKey(edge);
    for (const platform of this.get(station_id).platforms) {
      for (const platform_edge of platform) {
        if (edgeKey(platform_edge) === target_key) {
          return platform;
        }
      }
    }
    return null;
  }

  platforms_middle_points(station: Station): Position[] {
    const unique = new Map<string, Position>();
    for (const platform of station.platforms) {
      const point = this.get_middle_of_platform(platform);
      if (point !== null) {
        unique.set(`${point.x},${point.y}`, point);
      }
    }
    return Array.from(unique.values());
  }

  get_middle_of_platform(edges: Iterable<Edge>): Position | null {
    const sorted_edges = Array.from(edges).sort(compareEdges);
    if (sorted_edges.length === 0) {
      throw new Error('platform cannot be empty');
    }
    const mid_edge = sorted_edges[Math.floor(sorted_edges.length / 2)];
    return mid_edge.midpoint();
  }

  remove_station_at(node: Node): void {
    const station = this.get_by_node(node);
    if (station === null) {
      throw new Error(`station not found at node: ${node.x},${node.y},${node.level}`);
    }
    this._remove(station.id);
    for (const platform of Array.from(station.platforms)) {
      this._remove_platform(platform);
    }
    this._railway.timetables.remove_station_from_all(station.id);
  }

  remove_platform_at(edge: Edge): void {
    const platform_edges = this.get_platform_from_edge(edge);
    if (platform_edges === null) {
      throw new Error('edge is not part of a platform');
    }
    const station_id = this._railway.graph.get_edge_attr(edge, 'station') as number;
    this._remove_platform(platform_edges);
    this._remove_platform_from_station(station_id, platform_edges);
  }

  to_dict(): StationRepositoryData {
    return {
      next_id: this._next_id,
      stations: Array.from(this._stations.values(), (station) => station.to_dict()),
    };
  }

  static from_dict(railway: StationRepositoryRailway, data: StationRepositoryData): StationRepository {
    const instance = new StationRepository(railway);
    instance._next_id = data.next_id;
    for (const station_data of data.stations) {
      const station = Station.from_dict(station_data);
      instance._stations.set(station.id, station);
    }
    return instance;
  }
}
