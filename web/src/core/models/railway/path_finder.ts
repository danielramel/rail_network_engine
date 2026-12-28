import { Edge } from '../geometry/edge';
import { Node } from '../geometry/node';
import { Pose } from '../geometry/pose';
import { edgeKey, nodeKey } from '../../../lib/values';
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

function throw_value_error(message: string): never {
  const error = new Error(message);
  error.name = 'ValueError';
  throw error;
}

export class PathFinder {
  private readonly _railway: RailwaySystem;
  private _edge_blocked_cache = new Map<string, boolean>();
  private _node_blocked_cache = new Map<string, boolean>();
  private _tunnel_edge_blocked_cache = new Map<string, boolean>();
  private _tunnel_node_blocked_cache = new Map<string, boolean>();

  constructor(railway: RailwaySystem) {
    this._railway = railway;
    railway.subscribe_to_modifications(() => this._on_railway_modified());
  }

  is_node_blocked(node: Node): boolean {
    const key = nodeKey(node);
    const cached = this._node_blocked_cache.get(key);
    if (cached !== undefined) {
      return cached;
    }
    const blocked =
      this._railway.stations.is_within_any(node) ||
      this._railway.graph_service.is_tunnel_entry(node);
    this._node_blocked_cache.set(key, blocked);
    return blocked;
  }

  _on_railway_modified(): void {
    this._edge_blocked_cache.clear();
    this._node_blocked_cache.clear();
    this._tunnel_edge_blocked_cache.clear();
    this._tunnel_node_blocked_cache.clear();
  }

  find_grid_path(start: Pose, end: Node): Node[] | null {
    const is_edge_blocked = (edge: Edge): boolean => {
      const key = edgeKey(edge);
      const cached = this._edge_blocked_cache.get(key);
      if (cached !== undefined) {
        return cached;
      }

      const blocked_func = (candidate: Edge): boolean => {
        if (this._railway.graph.has_edge(candidate.toggle_level())) {
          return true;
        }

        if (this._railway.signals.has(candidate.a)) {
          const signal = this._railway.signals.get(candidate.a);
          if (signal !== null) {
            const opposite = signal.direction.opposite();
            if (
              !edge_direction_in(
                candidate.direction.opposite(),
                [signal.direction, opposite],
              )
            ) {
              return true;
            }
          }
        }

        if (this._railway.signals.has(candidate.b)) {
          const signal = this._railway.signals.get(candidate.b);
          if (signal !== null) {
            const opposite = signal.direction.opposite();
            if (
              !edge_direction_in(candidate.direction, [
                signal.direction,
                opposite,
              ])
            ) {
              return true;
            }
          }
        }

        if (this._railway.stations.is_node_platform(candidate.a)) {
          if (
            !this._railway.graph
              .neighbors(candidate.a)
              .some((neighbor) => neighbor.equals(candidate.b))
          ) {
            return true;
          }
        }

        if (this._railway.stations.is_node_platform(candidate.b)) {
          if (
            !this._railway.graph
              .neighbors(candidate.b)
              .some((neighbor) => neighbor.equals(candidate.a))
          ) {
            return true;
          }
        }

        // check for diagonal platform cutting
        if (
          candidate.is_diagonal() &&
          this._railway.stations.is_edge_platform(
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

      const blocked = blocked_func(edge);
      this._edge_blocked_cache.set(key, blocked);
      return blocked;
    };

    if (this.is_node_blocked(start.node) || this.is_node_blocked(end)) {
      throw_value_error('Start or end node is blocked');
    }

    const priority_queue = pose_heap();
    const came_from = new Map<string, Pose>();
    const g_score = new Map<string, number>();
    const f_score = new Map<string, number>();

    const start_key = poseKey(start);
    g_score.set(start_key, 0);
    const start_f = start.node.heuristic_to(end);
    f_score.set(start_key, start_f);
    priority_queue.push(start_f, start);

    while (true) {
      const popped = priority_queue.pop();
      if (popped === undefined) {
        break;
      }
      let current_pose = popped.value;

      if (current_pose.node.equals(end)) {
        const path: Node[] = [current_pose.node];

        let current_key = poseKey(current_pose);
        while (came_from.has(current_key)) {
          current_pose = came_from.get(current_key) as Pose;
          path.push(current_pose.node);
          current_key = poseKey(current_pose);
        }

        return path.reverse();
      }

      for (const neighbor_pose of current_pose.get_connecting_poses()) {
        if (this.is_node_blocked(neighbor_pose.node)) {
          continue;
        }

        if (
          is_edge_blocked(
            new Edge(current_pose.node, neighbor_pose.node),
          )
        ) {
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
          const neighbor_f =
            tentative_g_score + neighbor_pose.node.heuristic_to(end);
          f_score.set(neighbor_key, neighbor_f);
          if (neighbor_f > (f_score.get(start_key) as number) + 20) {
            return null;
          }

          priority_queue.push(neighbor_f, neighbor_pose);
        }
      }
    }

    return null;
  }

  find_tunnel_path(start: Pose, end: Pose): Node[] | null {
    const is_node_blocked = (node: Node): boolean => {
      const key = nodeKey(node);
      const cached = this._tunnel_node_blocked_cache.get(key);
      if (cached !== undefined) {
        return cached;
      }
      const blocked =
        this._railway.stations.is_within_any(node) ||
        this._railway.graph.has_node(node);
      this._tunnel_node_blocked_cache.set(key, blocked);
      return blocked;
    };

    const is_edge_blocked = (edge: Edge): boolean => {
      const key = edgeKey(edge);
      const cached = this._tunnel_edge_blocked_cache.get(key);
      if (cached !== undefined) {
        return cached;
      }
      const blocked = this._railway.graph.has_edge(edge.surface_level());
      this._tunnel_edge_blocked_cache.set(key, blocked);
      return blocked;
    };

    const entrance = start.get_next_in_direction().tunnel_level();

    // length 1 tunnel
    if (
      entrance.node.surface_level().equals(end.node) &&
      entrance.direction.equals(end.direction)
    ) {
      return [start.node, end.node];
    }

    const exit = end.get_previous_in_direction().tunnel_level();

    if (is_node_blocked(entrance.node) || is_node_blocked(exit.node)) {
      return null;
    }

    const priority_queue = pose_heap();
    const came_from = new Map<string, Pose>();
    const g_score = new Map<string, number>();
    const f_score = new Map<string, number>();

    const entrance_key = poseKey(entrance);
    g_score.set(entrance_key, 0);
    const entrance_f = entrance.node.heuristic_to(exit.node);
    f_score.set(entrance_key, entrance_f);
    priority_queue.push(entrance_f, entrance);

    while (true) {
      const popped = priority_queue.pop();
      if (popped === undefined) {
        break;
      }
      let current_pose = popped.value;

      if (current_pose.equals(exit)) {
        const path: Node[] = [end.node, current_pose.node];

        let current_key = poseKey(current_pose);
        while (came_from.has(current_key)) {
          current_pose = came_from.get(current_key) as Pose;
          path.push(current_pose.node);
          current_key = poseKey(current_pose);
        }

        path.push(start.node);
        return path.reverse();
      }

      for (const neighbor_pose of current_pose.get_connecting_poses()) {
        if (is_node_blocked(neighbor_pose.node)) {
          continue;
        }
        const edge = new Edge(current_pose.node, neighbor_pose.node);
        if (is_edge_blocked(edge)) {
          continue;
        }

        let cost = 1.0;
        if (!current_pose.direction.equals(neighbor_pose.direction)) {
          cost += 0.1;
        }
        if (this._railway.graph.has_edge(edge)) {
          cost += 5.0; // heavy penalty for reusing existing track
        }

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
          const neighbor_f =
            tentative_g_score + neighbor_pose.node.heuristic_to(exit.node);
          f_score.set(neighbor_key, neighbor_f);
          if (neighbor_f > (f_score.get(entrance_key) as number) + 20) {
            return null; // Path too long
          }

          priority_queue.push(neighbor_f, neighbor_pose);
        }
      }
    }

    return null;
  }
}

function edge_direction_in(
  edge_direction: { x: number; y: number },
  directions: Array<{ x: number; y: number }>,
): boolean {
  return directions.some(
    (direction) =>
      direction.x === edge_direction.x && direction.y === edge_direction.y,
  );
}
