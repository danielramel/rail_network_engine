import type { Edge } from './geometry/edge';
import type { Direction } from './geometry/direction';
import type { Node } from './geometry/node';
import { Pose, type PoseData } from './geometry/pose';

export type ReleaseSubscriber = (signal: Signal) => void;
export type PassedSubscriber = () => void;
export type DropSubscriber = () => void;

export interface SignalData {
  pose: PoseData;
}

export interface SignalLegacyData {
  pose: {
    pose: PoseData;
  };
}

export class Signal {
  pose: Pose;
  next_signal: Signal | null = null;
  path: Edge[] = [];
  _release_subscriber: ReleaseSubscriber | null = null;
  _drop_subscriber: DropSubscriber | null = null;
  _passed_subscriber: PassedSubscriber | null = null;

  constructor(pose: Pose) {
    this.pose = pose;
  }

  connect(path: Edge[], next_signal: Signal): void {
    this.next_signal = next_signal;
    this.path = path;
    if (this._release_subscriber !== null) {
      this._release_subscriber(this);
    }
  }

  subscribe_release(func: ReleaseSubscriber): () => void {
    this._release_subscriber = func;
    return () => {
      this._release_subscriber = null;
    };
  }

  passed_subscribe(func: PassedSubscriber): () => void {
    this._passed_subscriber = func;
    return () => {
      this._passed_subscriber = null;
    };
  }

  subscribe_drop(func: DropSubscriber): void {
    this._drop_subscriber = func;
  }

  reached(): void {
    this._release_subscriber = null;
    this.next_signal = null;
    this.path = [];
  }

  passed(): void {
    if (this._passed_subscriber !== null) {
      this._passed_subscriber();
    }
  }

  drop(): void {
    this.next_signal = null;
    this.path = [];

    if (this._drop_subscriber !== null) {
      const func = this._drop_subscriber;
      this._drop_subscriber = null;
      func();
    }
  }

  reset(): void {
    this.next_signal = null;
    this.path = [];
    this._release_subscriber = null;
    this._passed_subscriber = null;
    this._drop_subscriber = null;
  }

  get direction(): Direction {
    return this.pose.direction;
  }

  get node(): Node {
    return this.pose.node;
  }

  to_dict(): SignalData {
    return {
      pose: this.pose.to_dict(),
    };
  }

  static from_dict(data: SignalLegacyData): Signal {
    return new Signal(Pose.from_dict(data.pose.pose));
  }
}
