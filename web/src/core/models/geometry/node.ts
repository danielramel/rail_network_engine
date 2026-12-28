import { Config } from '../../config/config';
import { Direction } from './direction';

export interface NodeData {
  x: number;
  y: number;
  level?: number;
}

export class Node {
  readonly x: number;
  readonly y: number;
  readonly level: number;

  constructor(x: number, y: number, level = 0) {
    if (!Number.isInteger(x)) {
      throw new TypeError('x must be int');
    }
    if (!Number.isInteger(y)) {
      throw new TypeError('y must be int');
    }
    this.x = x;
    this.y = y;
    this.level = level;
    Object.freeze(this);
  }

  equals(other: Node): boolean {
    return this.x === other.x && this.y === other.y && this.level === other.level;
  }

  compareTo(other: Node): number {
    if (this.x !== other.x) {
      return this.x < other.x ? -1 : 1;
    }
    if (this.y !== other.y) {
      return this.y < other.y ? -1 : 1;
    }
    if (this.level !== other.level) {
      return this.level < other.level ? -1 : 1;
    }
    return 0;
  }

  distance_to(other: Node): number {
    return Math.hypot(this.x - other.x, this.y - other.y);
  }

  heuristic_to(other: Node): number {
    return Math.max(Math.abs(this.x - other.x), Math.abs(this.y - other.y));
  }

  station_rects_overlap(other: Node): boolean {
    return (
      Math.abs(this.x - other.x) < Config.STATION_RECT_WIDTH + 1 &&
      Math.abs(this.y - other.y) < Config.STATION_RECT_HEIGHT + 1
    );
  }

  tunnel_level(): Node {
    return new Node(this.x, this.y, 1);
  }

  surface_level(): Node {
    return new Node(this.x, this.y, 0);
  }

  toggle_level(): Node {
    return new Node(this.x, this.y, this.level !== 0 ? 0 : 1);
  }

  direction_to(other: Node): Direction {
    const signum = (value: number): number => (value > 0 ? 1 : 0) - (value < 0 ? 1 : 0);

    if (this.equals(other)) {
      throw new Error('Same Point');
    }
    if (Math.abs(this.x - other.x) > 1 || Math.abs(this.y - other.y) > 1) {
      throw new Error('Points are not adjacent');
    }

    return new Direction(signum(other.x - this.x), signum(other.y - this.y));
  }

  is_within_station_rect(center: Node): boolean {
    return (
      Math.abs(center.x - this.x) * 2 < Config.STATION_RECT_WIDTH + 1 &&
      Math.abs(center.y - this.y) * 2 < Config.STATION_RECT_HEIGHT + 1
    );
  }

  to_dict(): { x: number; y: number; level: number } {
    return {
      x: this.x,
      y: this.y,
      level: this.level,
    };
  }

  static from_dict(data: NodeData): Node {
    return new Node(data.x, data.y, data.level);
  }
}
