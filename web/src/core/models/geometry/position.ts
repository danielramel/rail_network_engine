import { Config } from '../../config/config';
import { pyRound, type PointLike } from '../../../lib/values';
import { Node } from './node';
import { Edge } from './edge';

export class Position {
  readonly x: number;
  readonly y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    Object.freeze(this);
  }

  equals(other: Position): boolean {
    return this.x === other.x && this.y === other.y;
  }

  compareTo(other: Position): number {
    if (this.x !== other.x) {
      return this.x < other.x ? -1 : 1;
    }
    if (this.y !== other.y) {
      return this.y < other.y ? -1 : 1;
    }
    return 0;
  }

  *[Symbol.iterator](): Iterator<number> {
    yield this.x;
    yield this.y;
  }

  snap_to_grid(): Node {
    return new Node(pyRound(this.x), pyRound(this.y));
  }

  is_within_station_rect(center: Node): boolean {
    return (
      Math.abs(center.x - this.x) * 2 < Config.STATION_RECT_WIDTH + 1 &&
      Math.abs(center.y - this.y) * 2 < Config.STATION_RECT_HEIGHT + 1
    );
  }

  distance_to(other: PointLike): number {
    return Math.hypot(this.x - other.x, this.y - other.y);
  }

  get_grid_edges(): Edge[] {
    const cell_x = Math.floor(this.x);
    const cell_y = Math.floor(this.y);

    const corners = [
      new Node(cell_x, cell_y),
      new Node(cell_x + 1, cell_y),
      new Node(cell_x + 1, cell_y + 1),
      new Node(cell_x, cell_y + 1),
    ];
    const edges = [
      new Edge(corners[0], corners[1]),
      new Edge(corners[1], corners[2]),
      new Edge(corners[2], corners[3]),
      new Edge(corners[3], corners[0]),
      new Edge(corners[0], corners[2]),
      new Edge(corners[1], corners[3]),
    ];

    return [
      ...edges,
      ...edges.map((edge) => edge.tunnel_level()),
      ...edges.map((edge) => new Edge(edge.a, edge.b.tunnel_level())),
      ...edges.map((edge) => new Edge(edge.a.tunnel_level(), edge.b)),
    ];
  }

  distance_to_edge(edge: Edge): number {
    const ax = edge.a.x;
    const ay = edge.a.y;
    const bx = edge.b.x;
    const by = edge.b.y;
    const px = this.x;
    const py = this.y;

    const abx = bx - ax;
    const aby = by - ay;
    const apx = px - ax;
    const apy = py - ay;
    const ab_len_sq = abx * abx + aby * aby;

    if (ab_len_sq === 0.0) {
      return Math.hypot(apx, apy);
    }

    const t = (apx * abx + apy * aby) / ab_len_sq;
    let nx: number;
    let ny: number;
    if (t <= 0.0) {
      nx = ax;
      ny = ay;
    } else if (t >= 1.0) {
      nx = bx;
      ny = by;
    } else {
      nx = ax + t * abx;
      ny = ay + t * aby;
    }

    return Math.hypot(px - nx, py - ny);
  }
}
