import { Direction } from './direction';
import { Node, type NodeData } from './node';
import { Position } from './position';
import { edgeKey } from '../../../lib/values';

export interface EdgeData {
  a: NodeData;
  b: NodeData;
}

export class Edge {
  readonly a: Node;
  readonly b: Node;

  constructor(a: Node, b: Node) {
    this.a = a;
    this.b = b;
    Object.freeze(this);
  }

  equals(other: unknown): boolean {
    return other instanceof Edge && edgeKey(this) === edgeKey(other);
  }

  toString(): string {
    return edgeKey(this);
  }

  *[Symbol.iterator](): Iterator<Node> {
    yield this.a;
    yield this.b;
  }

  get direction(): Direction {
    return this.a.direction_to(this.b);
  }

  get level(): number {
    return this.a.level === 1 || this.b.level === 1 ? 1 : 0;
  }

  tunnel_level(): Edge {
    return new Edge(this.a.tunnel_level(), this.b.tunnel_level());
  }

  surface_level(): Edge {
    return new Edge(this.a.surface_level(), this.b.surface_level());
  }

  toggle_level(): Edge {
    return new Edge(this.a.toggle_level(), this.b.toggle_level());
  }

  equals_ordered(other: Edge): boolean {
    return this.a.equals(other.a) && this.b.equals(other.b);
  }

  midpoint(): Position {
    return new Position((this.a.x + this.b.x) / 2, (this.a.y + this.b.y) / 2);
  }

  is_diagonal(): boolean {
    return this.a.x !== this.b.x && this.a.y !== this.b.y;
  }

  sorted(reversed = false): Edge {
    const [low, high] =
      this.a.compareTo(this.b) <= 0 ? [this.a, this.b] : [this.b, this.a];
    return reversed ? new Edge(high, low) : new Edge(low, high);
  }

  reversed(): Edge {
    return new Edge(this.b, this.a);
  }

  to_dict(): { a: NodeData; b: NodeData } {
    return {
      a: this.a.to_dict(),
      b: this.b.to_dict(),
    };
  }

  static from_dict(data: EdgeData): Edge {
    return new Edge(Node.from_dict(data.a), Node.from_dict(data.b));
  }
}
