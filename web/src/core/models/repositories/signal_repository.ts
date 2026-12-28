import { Node } from '../geometry/node';
import { Pose, type PoseData } from '../geometry/pose';
import { Signal } from '../signal';
import { GraphAdapter } from '../railway/graph_adapter';

export interface SignalRepositoryRailway {
  graph: GraphAdapter;
}

export class SignalRepository {
  private readonly _railway: SignalRepositoryRailway;

  constructor(railway: SignalRepositoryRailway) {
    this._railway = railway;
  }

  has(node: Node): boolean {
    return (
      this._railway.graph.has_node(node) &&
      this._railway.graph.has_node_attr(node, 'signal')
    );
  }

  has_with_pose(pose: Pose): boolean {
    if (!this.has(pose.node)) {
      return false;
    }
    const signal = this.get(pose.node);
    return signal !== null && signal.direction.equals(pose.direction);
  }

  get(node: Node): Signal | null {
    if (!this.has(node)) {
      return null;
    }
    return this._railway.graph.get_node_attr(node, 'signal') as Signal;
  }

  set(pose: Pose): void {
    this._railway.graph.set_node_attr(pose.node, 'signal', new Signal(pose));
  }

  remove(node: Node): void {
    this._railway.graph.remove_node_attr(node, 'signal');
  }

  all(): Signal[] {
    return Array.from(this._railway.graph.all_nodes_with_attr('signal').values(), (value) =>
      value as Signal,
    );
  }

  reset_all(): void {
    for (const signal of this.all()) {
      signal.reset();
    }
  }

  to_dict(): PoseData[] {
    return this.all().map((signal) => signal.pose.to_dict());
  }

  static from_dict(railway: SignalRepositoryRailway, data: PoseData[]): SignalRepository {
    const instance = new SignalRepository(railway);
    for (const signal_pose of data) {
      instance.set(Pose.from_dict(signal_pose));
    }
    return instance;
  }
}
