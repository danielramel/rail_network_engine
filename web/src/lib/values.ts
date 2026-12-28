export interface PointLike {
  readonly x: number;
  readonly y: number;
}

export interface NodeKeyLike extends PointLike {
  readonly level?: number;
}

export interface EdgeKeyLike {
  readonly a: NodeKeyLike;
  readonly b: NodeKeyLike;
}

/**
 * Python-compatible round(): round half to even, returning an integer.
 */
export function pyRound(value: number): number {
  if (!Number.isFinite(value)) {
    throw new RangeError('cannot convert non-finite number to integer');
  }

  const lower = Math.floor(value);
  const fraction = value - lower;

  let result: number;
  if (fraction < 0.5) {
    result = lower;
  } else if (fraction > 0.5) {
    result = lower + 1;
  } else {
    result = lower % 2 === 0 ? lower : lower + 1;
  }

  return result === 0 ? 0 : result;
}

export function nodeKey(node: NodeKeyLike): string {
  return `${node.x},${node.y},${node.level ?? 0}`;
}

export function edgeKey(edge: EdgeKeyLike): string {
  const a = nodeKey(edge.a);
  const b = nodeKey(edge.b);
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

export function compareNodes(a: NodeKeyLike, b: NodeKeyLike): number {
  if (a.x !== b.x) {
    return a.x < b.x ? -1 : 1;
  }
  if (a.y !== b.y) {
    return a.y < b.y ? -1 : 1;
  }
  const aLevel = a.level ?? 0;
  const bLevel = b.level ?? 0;
  if (aLevel !== bLevel) {
    return aLevel < bLevel ? -1 : 1;
  }
  return 0;
}

/**
 * Set with Python-style value equality/hashing for value objects such as
 * Node and Edge (keyed by their canonical string keys, never identity).
 */
export class ValueSet<T> extends Set<T> {
  private readonly _key_of: (value: T) => string;

  constructor(key_of: (value: T) => string, values: Iterable<T> = []) {
    super();
    this._key_of = key_of;
    for (const value of values) {
      this.add(value);
    }
  }

  override add(value: T): this {
    const key = this._key_of(value);
    for (const existing of super.values()) {
      if (this._key_of(existing) === key) {
        return this;
      }
    }
    super.add(value);
    return this;
  }

  override has(value: T): boolean {
    const key = this._key_of(value);
    for (const existing of super.values()) {
      if (this._key_of(existing) === key) {
        return true;
      }
    }
    return false;
  }

  override delete(value: T): boolean {
    const key = this._key_of(value);
    for (const existing of super.values()) {
      if (this._key_of(existing) === key) {
        return super.delete(existing);
      }
    }
    return false;
  }
}
