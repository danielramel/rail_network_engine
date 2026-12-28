export interface DirectionData {
  x: number;
  y: number;
}

export class Direction {
  readonly x: number;
  readonly y: number;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    Object.freeze(this);
  }

  equals(other: Direction): boolean {
    return this.x === other.x && this.y === other.y;
  }

  compareTo(other: Direction): number {
    if (this.x !== other.x) {
      return this.x < other.x ? -1 : 1;
    }
    if (this.y !== other.y) {
      return this.y < other.y ? -1 : 1;
    }
    return 0;
  }

  opposite(): Direction {
    return new Direction(
      this.x === 0 ? 0 : -this.x,
      this.y === 0 ? 0 : -this.y,
    );
  }

  *[Symbol.iterator](): Iterator<number> {
    yield this.x;
    yield this.y;
  }

  is_zero(): boolean {
    return this.x === 0 && this.y === 0;
  }

  get_valid_turns(): Direction[] {
    const turns = VALID_TURNS[`${this.x},${this.y}`];
    if (!turns) {
      throw new Error(`Invalid direction: ${this.x},${this.y}`);
    }
    return [...turns];
  }

  to_dict(): DirectionData {
    return {
      x: this.x,
      y: this.y,
    };
  }
}

const VALID_TURNS: Record<string, Direction[]> = {
  '-1,-1': [new Direction(-1, -1), new Direction(-1, 0), new Direction(0, -1)],
  '-1,1': [new Direction(-1, 1), new Direction(-1, 0), new Direction(0, 1)],
  '1,-1': [new Direction(1, -1), new Direction(1, 0), new Direction(0, -1)],
  '1,1': [new Direction(1, 1), new Direction(1, 0), new Direction(0, 1)],
  '-1,0': [new Direction(-1, 0), new Direction(-1, -1), new Direction(-1, 1)],
  '1,0': [new Direction(1, 0), new Direction(1, -1), new Direction(1, 1)],
  '0,-1': [new Direction(0, -1), new Direction(-1, -1), new Direction(1, -1)],
  '0,1': [new Direction(0, 1), new Direction(-1, 1), new Direction(1, 1)],
  '0,0': [
    new Direction(-1, -1),
    new Direction(-1, 0),
    new Direction(-1, 1),
    new Direction(1, -1),
    new Direction(1, 0),
    new Direction(1, 1),
    new Direction(0, -1),
    new Direction(0, 1),
  ],
};
