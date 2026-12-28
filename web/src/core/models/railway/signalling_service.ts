import { Edge } from '../geometry/edge';
import { Node } from '../geometry/node';
import { Pose } from '../geometry/pose';
import { Signal } from '../signal';
import { nodeKey } from '../../../lib/values';
import type { RailwaySystem } from './railway_system';

interface HeapEntry<T> {
  score: number;
  order: number;
  value: T;
}

class MinHeap<T> {
  private _items: HeapEntry<T>[] = [];
  private _next_order = 0;
  private readonly _compare_values: (first: T, second: T) => number;

  constructor(compare_values: (first: T, second: T) => number) {
    this._compare_values = compare_values;
  }

  push(score: number, value: T): void {
    const entry: HeapEntry<T> = {
      score,
      order: this._next_order,
      value,
    };
    this._next_order += 1;
    this._items.push(entry);
    this._sift_up(this._items.length - 1);
  }

  pop(): HeapEntry<T> | undefined {
    const items = this._items;
    if (items.length === 0) {
      return undefined;
    }
    const top = items[0];
    const last = items.pop() as HeapEntry<T>;
    if (items.length > 0) {
      items[0] = last;
      this._sift_down(0);
    }
    return top;
  }

  private _less(first: HeapEntry<T>, second: HeapEntry<T>): boolean {
    if (first.score !== second.score) {
      return first.score < second.score;
    }
    const value_comparison = this._compare_values(
      first.value,
      second.value,
    );
    if (value_comparison !== 0) {
      return value_comparison < 0;
    }
    return first.order < second.order;
  }

  private _sift_up(index: number): void {
    const items = this._items;
    let current = index;
    while (current > 0) {
      const parent = Math.floor((current - 1) / 2);
      if (!this._less(items[current], items[parent])) {
        break;
      }
      [items[current], items[parent]] = [items[parent], items[current]];
      current = parent;
    }
  }

  private _sift_down(index: number): void {
    const items = this._items;
    let current = index;
    while (true) {
      const left = current * 2 + 1;
      const right = left + 1;
      let smallest = current;
      if (
        left < items.length &&
        this._less(items[left], items[smallest])
      ) {
        smallest = left;
      }
      if (
        right < items.length &&
        this._less(items[right], items[smallest])
      ) {
        smallest = right;
      }
      if (smallest === current) {
        break;
      }
      [items[current], items[smallest]] = [items[smallest], items[current]];
      current = smallest;
    }
  }
}

function poseKey(pose: Pose): string {
  return `${nodeKey(pose.node)}|${pose.direction.x},${pose.direction.y}`;
}

function compare_pose(first: Pose, second: Pose): number {
  const node_comparison = first.node.compareTo(second.node);
  if (node_comparison !== 0) {
    return node_comparison;
  }
  return first.direction.compareTo(second.direction);
}

function pose_heap(): MinHeap<Pose> {
  return new MinHeap<Pose>(compare_pose);
}

export type PathPreview = Edge[] | [never[], false];

export class SignallingService {
  auto_signals = new Map<string, [Signal, Edge[]]>();
  private readonly _railway: RailwaySystem;

  constructor(railway: RailwaySystem) {
    this._railway = railway;
  }

  reset(): void {
    this.auto_signals.clear();
  }

  lock_path(edges: Edge[]): void {
    for (const edge of edges) {
      this._railway.graph.set_edge_lock(edge, true);
    }
  }

  release_path(edges: Edge[]): void {
    if (edges.length === 0) {
      return;
    }
    for (const edge of edges) {
      if (
        this._railway.signals.has_with_pose(
          Pose.from_nodes(edge.a, edge.b).get_previous_in_direction(),
        )
      ) {
        return;
      }
      this._railway.graph.set_edge_lock(edge, false);
    }
  }

  passed(edge: Edge): void {
    this._railway.graph.set_edge_lock(edge, false);
    const signal = this._railway.signals.get(edge.b);
    if (signal !== null && signal.direction.equals(edge.direction)) {
      signal.passed();
    }
  }

  reached(edge: Edge): void {
    const signal = this._railway.signals.get(edge.a);
    if (signal !== null) {
      signal.reached();
    }
  }

  lock_paths_under_trains(): void {
    for (const train of this._railway.trains.all()) {
      for (const rail of train.get_occupied_rails()) {
        this._railway.graph.set_edge_lock(rail.edge, true);
      }
    }
  }

  unlock_all_paths(): void {
    for (const edge of this._railway.graph.edges) {
      this._railway.graph.set_edge_lock(edge, false);
    }
  }

  is_edge_locked(edge: Edge): boolean {
    return this._railway.graph.get_edge_attr(edge, 'locked') === true;
  }

  is_node_locked(node: Node): boolean {
    return this._railway.graph
      .neighbors(node)
      .some((neighbor) =>
        this.is_edge_locked(new Edge(node, neighbor)),
      );
  }

  drop_signal(signal: Signal): void {
    for (const edge of signal.path) {
      this._railway.graph.set_edge_lock(edge, false);
    }
    signal.drop();
    const key = poseKey(signal.pose);
    if (this.auto_signals.has(key)) {
      this.auto_signals.delete(key);
    }
  }

  get_path_preview(start: Signal, end: Signal): PathPreview {
    let current = start;
    while (current.next_signal !== null) {
      current = current.next_signal;
    }
    const poses = this.find_path(current.pose, end.pose);
    if (poses === null) {
      return [[], false];
    }
    const edges: Edge[] = [];
    for (let i = 0; i < poses.length - 1; i += 1) {
      edges.push(new Edge(poses[i].node, poses[i + 1].node));
    }
    return edges;
  }

  connect_signals(from_signal: Signal, to_signal: Signal): boolean {
    let current_signal = from_signal;
    while (current_signal.next_signal !== null) {
      current_signal = current_signal.next_signal;
    }
    const poses = this.find_path(current_signal.pose, to_signal.pose);
    if (poses === null) {
      return false;
    }

    if (
      poses
        .slice(1, -1)
        .some((pose) => this.is_node_locked(pose.node))
    ) {
      return false;
    }

    const edges: Edge[] = [];
    for (let i = 0; i < poses.length - 1; i += 1) {
      edges.push(new Edge(poses[i].node, poses[i + 1].node));
    }
    let active_signal = current_signal;
    let current_signal_index = 0;
    for (let i = 1; i < poses.length; i += 1) {
      const pose = poses[i];
      if (this._railway.signals.has_with_pose(pose)) {
        const signal = this._railway.signals.get(pose.node) as Signal;
        active_signal.connect(
          edges.slice(current_signal_index, i),
          signal,
        );
        active_signal = signal;
        current_signal_index = i;
      }
    }

    this.lock_path(edges);

    return true;
  }

  auto_connect_signals(
    from_signal: Signal,
    to_signal: Signal,
  ): string | null {
    const poses = this.find_path(from_signal.pose, to_signal.pose, true);
    if (poses === null) {
      return 'No path found between signals.';
    }

    if (
      poses.some((pose) =>
        this._railway.graph_service.is_junction(pose.node),
      )
    ) {
      return 'Cannot connect auto-signals through junctions.';
    }

    const edges: Edge[] = [];
    for (let i = 0; i < poses.length - 1; i += 1) {
      edges.push(new Edge(poses[i].node, poses[i + 1].node));
    }
    let current_signal = from_signal;
    let current_signal_index = 0;
    let is_occupied = false;
    for (let i = 1; i < poses.length; i += 1) {
      const pose = poses[i];
      if (this.is_node_locked(pose.node)) {
        is_occupied = true;
      }
      if (this._railway.signals.has_with_pose(pose)) {
        const signal = this._railway.signals.get(pose.node) as Signal;
        if (!is_occupied) {
          // only connect right now if the path is not locked
          current_signal.connect(
            edges.slice(current_signal_index, i),
            signal,
          );
        }
        this.auto_signals.set(poseKey(current_signal.pose), [
          signal,
          edges.slice(current_signal_index, i),
        ]);
        signal.passed_subscribe(
          this._create_auto_reconnect_callback(current_signal),
        );
        current_signal = signal;
        current_signal_index = i;
        is_occupied = false;
      }
    }
    this.lock_path(edges);
    return null;
  }

  _create_auto_reconnect_callback(signal: Signal): () => void {
    return () => {
      const key = poseKey(signal.pose);
      if (this.auto_signals.has(key)) {
        const entry = this.auto_signals.get(key) as [Signal, Edge[]];
        const [next_signal, path_edges] = entry;
        signal.connect(path_edges, next_signal);
        this.lock_path(path_edges);
      }
    };
  }

  set_initial_path(train_pose: Pose): [Edge[], Signal | null] {
    const get_initial_path = (
      start_pose: Pose,
    ): [Edge[], Signal | null] => {
      const visited = new Set<string>();
      let pose = start_pose;
      const path: Edge[] = [];
      while (true) {
        visited.add(nodeKey(pose.node));
        if (this._railway.signals.has_with_pose(pose)) {
          return [
            path,
            this._railway.signals.get(pose.node) as Signal,
          ];
        }

        const neighbors = this._railway.graph_service.get_turn_neighbors(pose);
        if (neighbors.length === 0) {
          return [path, null];
        }

        // if multiple connections, pick the first one
        const connection = neighbors[0];
        if (visited.has(nodeKey(connection.node))) {
          throw new Error('Loop encountered in railway graph.');
        }

        const edge = new Edge(pose.node, connection.node);
        if (this.is_edge_locked(edge)) {
          return [path, null];
        }
        path.push(edge);
        pose = connection;
      }
    };

    const [path, signal] = get_initial_path(train_pose);
    this.lock_path(path);
    return [path, signal];
  }

  find_path(
    start: Pose,
    end: Pose,
    ignore_locks = false,
  ): Pose[] | null {
    const is_node_blocked = (node: Node): boolean => {
      if (this._railway.graph.get_node_attr(node, 'blocked')) {
        return true;
      }

      if (!ignore_locks && this.is_node_locked(node)) {
        return true;
      }
      return false;
    };

    if (start.node.equals(end.node)) {
      return null;
    }

    const priority_queue = pose_heap();
    const came_from = new Map<string, Pose>();
    const g_score = new Map<string, number>();

    const start_key = poseKey(start);
    g_score.set(start_key, 0);
    let f_score = start.node.heuristic_to(end.node);
    priority_queue.push(f_score, start);

    while (true) {
      const popped = priority_queue.pop();
      if (popped === undefined) {
        break;
      }
      let current_pose = popped.value;
      for (const neighbor_pose of this._railway.graph_service.get_turn_neighbors(
        current_pose,
      )) {
        if (neighbor_pose.equals(end)) {
          const current_key = poseKey(current_pose);
          came_from.set(poseKey(neighbor_pose), current_pose);
          const path: Pose[] = [neighbor_pose, current_pose];

          let walk_pose = current_pose;
          let walk_key = current_key;
          while (came_from.has(walk_key)) {
            walk_pose = came_from.get(walk_key) as Pose;
            path.push(walk_pose);
            walk_key = poseKey(walk_pose);
          }

          return path.reverse();
        }

        if (is_node_blocked(neighbor_pose.node)) {
          continue;
        }

        const cost = current_pose.direction.equals(neighbor_pose.direction)
          ? 1.0
          : 1.01; // slight penalty for turning
        const current_key = poseKey(current_pose);
        const neighbor_key = poseKey(neighbor_pose);
        const tentative_g_score =
          (g_score.get(current_key) as number) + cost;

        if (
          !g_score.has(neighbor_key) ||
          tentative_g_score < (g_score.get(neighbor_key) as number)
        ) {
          came_from.set(neighbor_key, current_pose);
          g_score.set(neighbor_key, tentative_g_score);
          f_score =
            tentative_g_score + neighbor_pose.node.heuristic_to(end.node);

          priority_queue.push(f_score, neighbor_pose);
        }
      }
    }

    return null;
  }
}
