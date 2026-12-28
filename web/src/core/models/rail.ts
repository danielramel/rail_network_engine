import { Edge } from './geometry/edge';

export class Rail {
  edge: Edge;
  speed: number;
  length: number;

  constructor(edge: Edge, speed: number, length: number) {
    this.edge = edge;
    this.speed = speed;
    this.length = length;
  }

  reversed(): Rail {
    return new Rail(this.edge.reversed(), this.speed, this.length);
  }
}
