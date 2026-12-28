import { Direction, type DirectionData } from './direction';
import { Edge } from './edge';
import { Node, type NodeData } from './node';

export interface PoseData {
  node: NodeData;
  direction: DirectionData;
}

export class Pose {
  readonly node: Node;
  readonly direction: Direction;

  constructor(node: Node, direction: Direction) {
    this.node = node;
    this.direction = direction;
    Object.freeze(this);
  }

  equals(other: Pose): boolean {
    return this.node.equals(other.node) && this.direction.equals(other.direction);
  }

  *[Symbol.iterator](): Iterator<Node | Direction> {
    yield this.node;
    yield this.direction;
  }

  static from_nodes(previous: Node, current: Node): Pose {
    return new Pose(current, previous.direction_to(current));
  }

  static from_edge(edge: Edge): Pose {
    return Pose.from_nodes(edge.a, edge.b);
  }

  get_connecting_poses(other_level = false): Pose[] {
    const neighbors: Pose[] = [];
    for (const dir of this.direction.get_valid_turns()) {
      const nx = this.node.x + dir.x;
      const ny = this.node.y + dir.y;
      const new_state = new Pose(new Node(nx, ny, this.node.level), dir);

      neighbors.push(new_state);
      if (other_level) {
        neighbors.push(new_state.toggle_level());
      }
    }
    return neighbors;
  }

  tunnel_level(): Pose {
    return new Pose(this.node.tunnel_level(), this.direction);
  }

  toggle_level(): Pose {
    return new Pose(this.node.toggle_level(), this.direction);
  }

  opposite(): Pose {
    return new Pose(this.node, this.direction.opposite());
  }

  get_next_in_direction(): Pose {
    return new Pose(
      new Node(this.node.x + this.direction.x, this.node.y + this.direction.y, this.node.level),
      this.direction,
    );
  }

  get_previous_in_direction(): Pose {
    return new Pose(
      new Node(this.node.x - this.direction.x, this.node.y - this.direction.y, this.node.level),
      this.direction,
    );
  }

  to_dict(): PoseData {
    return {
      node: this.node.to_dict(),
      direction: this.direction.to_dict(),
    };
  }

  static from_dict(data: PoseData): Pose {
    return new Pose(
      Node.from_dict(data.node),
      new Direction(data.direction.x, data.direction.y),
    );
  }
}
