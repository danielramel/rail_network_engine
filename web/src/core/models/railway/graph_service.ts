import { Config } from '../../config/config';
import { Edge } from '../geometry/edge';
import { Node } from '../geometry/node';
import { Pose } from '../geometry/pose';
import { Position } from '../geometry/position';
import { edgeKey, nodeKey } from '../../../lib/values';
import type { RailwaySystem } from './railway_system';

export class GraphService {
  private readonly _railway: RailwaySystem;

  constructor(railway: RailwaySystem) {
    this._railway = railway;
  }

  is_junction(node: Node): boolean {
    if (this._railway.graph.degree_at(node) > 2) {
      return true;
    }
    if (this._railway.graph.degree_at(node) < 2) {
      return false;
    }

    const neighbors = this._railway.graph.neighbors(node);
    const inbound = neighbors[0].direction_to(node);
    const outbound = node.direction_to(neighbors[1]);
    return !inbound
      .get_valid_turns()
      .some((valid_turn) => valid_turn.equals(outbound));
  }

  is_curve(node: Node): boolean {
    if (this._railway.graph.degree_at(node) !== 2) {
      return false;
    }

    const neighbors = this._railway.graph.neighbors(node);
    return !neighbors[0]
      .direction_to(node)
      .equals(node.direction_to(neighbors[1]));
  }

  get junctions(): Node[] {
    return this._railway.graph.nodes.filter((node) => this.is_junction(node));
  }

  get_turn_neighbors(pose: Pose): Pose[] {
    const connections: Pose[] = [];
    const graph_neighbors = this._railway.graph.neighbors(pose.node);
    for (const neighbor_pose of pose.get_connecting_poses(true)) {
      if (
        graph_neighbors.some((neighbor) =>
          neighbor.equals(neighbor_pose.node),
        )
      ) {
        connections.push(neighbor_pose);
      }
    }

    return connections;
  }

  remove_section(edges: Edge[]): void {
    for (const edge of edges) {
      this._railway.graph.remove_edge(edge);
      const train_id = this._railway.trains.get_train_on_edge(edge);
      if (train_id) {
        this._railway.trains.remove(train_id);
      }
    }

    for (const node of this._railway.graph.nodes) {
      if (this._railway.graph.degree_at(node) === 0) {
        this._railway.graph.remove_node(node);
      } else if (
        this._railway.graph.degree_at(node) === 1 &&
        this._railway.signals.has(node)
      ) {
        this._railway.signals.set(
          new Pose(
            node,
            this._railway.graph.neighbors(node)[0].direction_to(node),
          ),
        );
      }
    }
  }

  add_section(nodes: Node[], speed: number, length: number): void {
    for (let i = 0; i < nodes.length - 1; i += 1) {
      this._railway.graph.add_edge(nodes[i], nodes[i + 1], speed, length);
    }
  }

  add_tunnel_section(nodes: Node[], speed: number, length: number): void {
    for (let i = 0; i < nodes.length - 1; i += 1) {
      this._railway.graph.add_edge(nodes[i], nodes[i + 1], speed, length, 1);
    }
  }

  is_station_blocked_by_node(station_pos: Node): boolean {
    return this._railway.graph.nodes.some((node_pos) =>
      node_pos.is_within_station_rect(station_pos),
    );
  }

  is_tunnel_entry(node: Node): boolean {
    if (!this._railway.graph.has_node(node)) {
      return false;
    }
    return this._railway.graph
      .neighbors(node)
      .some((neighbor) => neighbor.level !== 0);
  }

  get_closest_edge(world_pos: Position): Edge | null {
    let closest_edge: Edge | null = null;
    let min_distance = 1.0;
    for (const edge of world_pos.get_grid_edges()) {
      if (!this._railway.graph.has_edge(edge)) {
        continue;
      }
      const distance = world_pos.distance_to_edge(edge);
      if (distance < min_distance) {
        min_distance = distance;
        closest_edge = edge;
      }
    }

    return closest_edge;
  }

  get_section(edge: Edge): [Set<Node>, Set<Edge>] {
    const is_node_blocked = (node: Node): boolean => {
      if (this.is_junction(node)) {
        return true;
      }
      if (
        this._railway.graph.has_node_attr(node, 'signal') &&
        this._railway.graph.degree_at(node) > 1
      ) {
        return true;
      }
      return false;
    };

    const initial_track_length = this._railway.graph.get_edge_length(edge);
    const initial_track_speed = this._railway.graph.get_edge_speed(edge);
    const is_initial_platform = this._railway.stations.is_edge_platform(edge);

    const is_edge_blocked = (candidate: Edge): boolean => {
      // never stop at tunnel edges
      if (candidate.level === 1) {
        return false;
      }

      if (
        is_initial_platform !==
        this._railway.stations.is_edge_platform(candidate)
      ) {
        return true;
      }
      if (
        this._railway.graph.get_edge_length(candidate) !==
        initial_track_length
      ) {
        return true;
      }
      if (
        this._railway.graph.get_edge_speed(candidate) !== initial_track_speed
      ) {
        return true;
      }
      return false;
    };

    const edges = new Map<string, Edge>();
    const nodes = new Map<string, Node>();
    const stack: Pose[] = [];
    let head = 0;
    const stack_node_keys = new Set<string>();
    const push_pose = (pose: Pose): void => {
      stack.push(pose);
      stack_node_keys.add(nodeKey(pose.node));
    };
    edges.set(edgeKey(edge), edge);

    const a = edge.a;
    const b = edge.b;
    const pose_to_a = Pose.from_nodes(b, a);
    const pose_to_b = Pose.from_nodes(a, b);

    if (a.level === 0 && b.level === 1) {
      push_pose(pose_to_b);
    } else if (b.level === 0 && a.level === 1) {
      push_pose(pose_to_a);
    } else {
      if (!is_node_blocked(a)) {
        push_pose(pose_to_a);
      }
      if (!is_node_blocked(b)) {
        push_pose(pose_to_b);
      }
    }

    while (head < stack.length) {
      const pose = stack[head];
      head += 1;
      stack_node_keys.delete(nodeKey(pose.node));
      nodes.set(nodeKey(pose.node), pose.node);

      for (const neighbor_pose of this.get_turn_neighbors(pose)) {
        const neighbor = neighbor_pose.node;
        const direction = neighbor_pose.direction;
        const edge_to_neighbor = new Edge(pose.node, neighbor);
        if (is_edge_blocked(edge_to_neighbor)) {
          continue;
        }

        edges.set(edgeKey(edge_to_neighbor), edge_to_neighbor);

        if (
          nodes.has(nodeKey(neighbor)) ||
          stack_node_keys.has(nodeKey(neighbor))
        ) {
          continue;
        }

        if (is_node_blocked(neighbor)) {
          continue;
        }

        // prevent going from tunnel to surface (not vice versa)
        if (pose.node.level === 1 && neighbor.level === 0) {
          continue;
        }

        push_pose(new Pose(neighbor, direction));
      }
    }

    return [new Set(nodes.values()), new Set(edges.values())];
  }

  calculate_platform_preview(
    edge: Edge,
    edge_count: number,
  ): [boolean, Set<Edge>] {
    const is_node_blocked = (node: Node): boolean =>
      this.is_junction(node) || this._railway.signals.has(node);

    const is_edge_blocked = (candidate: Edge): boolean => {
      if (!this._railway.graph.has_edge(candidate)) {
        return true;
      }
      if (
        this._railway.graph.get_edge_length(candidate) !==
        Config.SHORT_SECTION_LENGTH
      ) {
        return true;
      }
      if (this._railway.stations.is_edge_platform(candidate)) {
        return true;
      }
      if (
        candidate.is_diagonal() &&
        this._railway.graph.has_edge(
          new Edge(
            new Node(candidate.a.x, candidate.b.y),
            new Node(candidate.b.x, candidate.a.y),
          ),
        )
      ) {
        return true;
      }
      return false;
    };

    if (is_edge_blocked(edge)) {
      return [false, new Set([edge])];
    }

    const edges = new Map<string, Edge>();
    const stack: Pose[] = [];
    let head = 0;
    edges.set(edgeKey(edge), edge);

    const a = edge.a;
    const b = edge.b;
    const pose_to_a = Pose.from_nodes(b, a);
    const pose_to_b = Pose.from_nodes(a, b);

    if (!is_node_blocked(a)) {
      stack.push(pose_to_a);
    }

    if (!is_node_blocked(b)) {
      stack.push(pose_to_b);
    }

    while (head < stack.length) {
      const pose = stack[head];
      head += 1;

      const next_pose = pose.get_next_in_direction();
      const edge_from_pose = new Edge(pose.node, next_pose.node);

      if (is_edge_blocked(edge_from_pose)) {
        continue;
      }

      edges.set(edgeKey(edge_from_pose), edge_from_pose);

      if (edges.size >= edge_count) {
        return [true, new Set(edges.values())];
      }

      if (is_node_blocked(next_pose.node)) {
        continue;
      }

      stack.push(next_pose);
    }

    return [false, new Set(edges.values())];
  }

  calculate_train_preview(
    edge: Edge,
    total_length: number,
  ): [boolean, Set<Edge>] {
    const edge_count =
      Math.floor(
        (total_length + Config.TRAIN_SAFETY_BUFFER) /
          Config.SHORT_SECTION_LENGTH,
      ) + 1;

    const is_edge_blocked = (candidate: Edge): boolean => {
      if (
        this._railway.graph.get_edge_length(candidate) !==
        Config.SHORT_SECTION_LENGTH
      ) {
        return true;
      }
      if (this._railway.trains.get_train_on_edge(candidate) !== null) {
        return true;
      }
      return false;
    };

    if (is_edge_blocked(edge)) {
      return [false, new Set([edge])];
    }

    if (edge_count === 1) {
      return [true, new Set([edge])];
    }

    const edges = new Map<string, Edge>();
    const stack: Pose[] = [];
    let head = 0;
    edges.set(edgeKey(edge), edge);

    const a = edge.a;
    const b = edge.b;
    const pose_to_a = Pose.from_nodes(b, a);
    const pose_to_b = Pose.from_nodes(a, b);

    stack.push(pose_to_a);
    stack.push(pose_to_b);

    while (head < stack.length) {
      const pose = stack[head];
      head += 1;

      const connections = this.get_turn_neighbors(pose);
      if (connections.length === 0) {
        continue;
      }
      const neighbor_pose = connections[0];

      const edge_from_pose = new Edge(pose.node, neighbor_pose.node);

      if (is_edge_blocked(edge_from_pose)) {
        continue;
      }

      edges.set(edgeKey(edge_from_pose), edge_from_pose);

      if (edges.size >= edge_count) {
        return [true, new Set(edges.values())];
      }

      stack.push(neighbor_pose);
    }

    return [false, new Set(edges.values())];
  }

  get_graph_middle(): Position {
    const nodes = this._railway.graph.nodes;
    const avg_x =
      nodes.length > 0
        ? nodes.reduce((sum, node) => sum + node.x, 0) / nodes.length
        : 0;
    const avg_y =
      nodes.length > 0
        ? nodes.reduce((sum, node) => sum + node.y, 0) / nodes.length
        : 0;
    return new Position(avg_x, avg_y);
  }
}
