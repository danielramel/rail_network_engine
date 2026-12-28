import { describe, expect, it } from 'vitest';
import { Camera } from '../src/core/graphics/camera';
import { Config } from '../src/core/config/config';
import { Event, SimEventType } from '../src/core/models/event';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { Time } from '../src/core/models/time';
import { TrainConfig } from '../src/core/models/train_config';
import { RailwaySystem } from '../src/core/models/railway/railway_system';
import type {
  AppContext,
  InputRequestCallback,
} from '../src/shared/models/app_context';
import { CameraController } from '../src/shared/controllers/camera_controller';
import { EdgeAction } from '../src/shared/ui/enums/edge_action';
import {
  ConstructionState,
  ConstructionTool,
} from '../src/modules/setup/construction/models/construction_state';
import { TrackController } from '../src/modules/setup/construction/ui/tools/track/track_controller';
import { TunnelController } from '../src/modules/setup/construction/ui/tools/tunnel/tunnel_controller';
import { SignalController } from '../src/modules/setup/construction/ui/tools/signal/signal_controller';
import { StationController } from '../src/modules/setup/construction/ui/tools/station/station_controller';
import { PlatformController } from '../src/modules/setup/construction/ui/tools/platform/platform_controller';
import { BulldozeController } from '../src/modules/setup/construction/ui/tools/bulldoze/bulldoze_controller';
import { TrainPlacementState } from '../src/modules/setup/train_placement/models/train_placement_state';
import { TrainAdderController } from '../src/modules/setup/train_placement/ui/tools/train_adder/train_adder_controller';
import { TrainRemovalController } from '../src/modules/setup/train_placement/ui/tools/train_removal/train_removal_controller';
import {
  SimulationState,
  TimeControlMode,
} from '../src/modules/simulation/models/simulation_state';
import { SimulationController } from '../src/modules/simulation/ui/simulation_controller';

interface TestContext extends AppContext {
  alerts: string[];
  requests: Array<{
    message: string;
    callback: InputRequestCallback;
  }>;
}

function makeLine(count: number, speed = 100, length = Config.SHORT_SECTION_LENGTH): {
  railway: RailwaySystem;
  nodes: Node[];
} {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, length);
  return { railway, nodes };
}

function makeContext(railway: RailwaySystem): TestContext {
  const alerts: string[] = [];
  const requests: TestContext['requests'] = [];
  return {
    camera: new Camera(new Position(0, 0), 1600, 900),
    railway,
    alerts,
    requests,
    show_alert(message: string): void {
      alerts.push(message);
    },
    request_input(message: string, callback: InputRequestCallback): void {
      requests.push({ message, callback });
    },
  };
}

function click(
  world_pos: Position | null,
  options: {
    right?: boolean;
    shift?: boolean;
    ctrl?: boolean;
    button?: number;
    screen_pos?: Position;
    last_down?: Position | null;
  } = {},
): Event {
  const button = options.button ?? (options.right ? 3 : 1);
  return new Event(
    {
      type: SimEventType.MOUSEBUTTONUP,
      button,
      shift: options.shift ?? false,
      ctrl: options.ctrl ?? false,
    },
    options.screen_pos ?? new Position(0, 0),
    world_pos,
    options.last_down ?? null,
  );
}

describe('TrackController and TunnelController', () => {
  it('creates a track section path and updates the anchor', () => {
    const railway = new RailwaySystem();
    const state = new ConstructionState();
    const context = makeContext(railway);
    const controller = new TrackController(railway, state, context);

    controller._on_click(click(new Position(0, 0)));
    expect(state.construction_anchor?.to_dict()).toEqual({
      node: { x: 0, y: 0, level: 0 },
      direction: { x: 0, y: 0 },
    });

    controller._on_click(click(new Position(3, 0)));
    expect(railway.graph.edges.length).toBe(3);
    for (let index = 0; index < 3; index += 1) {
      const edge = new Edge(new Node(index, 0), new Node(index + 1, 0));
      expect(railway.graph.has_edge(edge)).toBe(true);
      expect(railway.graph.get_edge_speed(edge)).toBe(120);
      expect(railway.graph.get_edge_length(edge)).toBe(
        Config.SHORT_SECTION_LENGTH,
      );
    }
    expect(state.construction_anchor?.to_dict()).toEqual({
      node: { x: 3, y: 0, level: 0 },
      direction: { x: 1, y: 0 },
    });

    controller._on_click(click(null, { right: true }));
    expect(state.construction_anchor).toBeNull();
    expect(state.tool).toBe(ConstructionTool.RAIL);
    controller._on_click(click(null, { right: true }));
    expect(state.tool).toBeNull();
  });

  it('handles tunnel alerts and anchors', () => {
    const railway = new RailwaySystem();
    const state = new ConstructionState();
    const context = makeContext(railway);
    const controller = new TunnelController(railway, state, context);

    controller._on_click(click(new Position(0, 0)));
    expect(context.alerts).toEqual([
      'Tunnel has to start/end on existing section endpoint!',
    ]);

    railway.graph_service.add_section(
      [new Node(0, 0), new Node(1, 0)],
      100,
      Config.SHORT_SECTION_LENGTH,
    );
    controller._on_click(click(new Position(0, 0)));
    expect(state.construction_anchor?.to_dict()).toEqual({
      node: { x: 0, y: 0, level: 0 },
      direction: { x: -1, y: 0 },
    });
    controller._on_click(click(new Position(0, 0), { right: true }));
    expect(state.construction_anchor).toBeNull();
    expect(state.tool).toBe(ConstructionTool.RAIL);
    controller._on_click(click(new Position(0, 0), { right: true }));
    expect(state.tool).toBeNull();
  });
});

describe('BulldozeController', () => {
  it('removes signals, stations, platforms and sections', () => {
    const contextFor = (railway: RailwaySystem) => {
      const state = new ConstructionState();
      state.tool = ConstructionTool.BULLDOZE;
      const context = makeContext(railway);
      const controller = new BulldozeController(railway, state, context);
      return { state, context, controller };
    };

    const signalRailway = makeLine(3).railway;
    signalRailway.signals.set(
      new Pose(new Node(1, 0), new Direction(1, 0)),
    );
    const signalRun = contextFor(signalRailway);
    expect(
      signalRun.controller._on_click(click(new Position(1, 0))),
    ).toBe(true);
    expect(signalRailway.signals.has(new Node(1, 0))).toBe(false);

    const stationRailway = makeLine(3).railway;
    stationRailway.stations.add(new Node(1, 0), 'S');
    const stationRun = contextFor(stationRailway);
    expect(
      stationRun.controller._on_click(click(new Position(1.1, 0.1))),
    ).toBe(true);
    expect(stationRailway.stations.all().length).toBe(0);

    const platformRailway = makeLine(4).railway;
    const station = platformRailway.stations.add(
      new Node(5, 0),
      'PlatformStation',
    );
    const platformEdge = new Edge(new Node(0, 0), new Node(1, 0));
    platformRailway.stations.add_platform((station as NonNullable<typeof station>).id, [
      platformEdge,
    ]);
    const platformRun = contextFor(platformRailway);
    expect(
      platformRun.controller._on_click(click(new Position(0.5, 0.1))),
    ).toBe(true);
    expect(platformRailway.stations.is_edge_platform(platformEdge)).toBe(false);
    expect((station as NonNullable<typeof station>).platforms.size).toBe(0);

    const sectionRailway = makeLine(4).railway;
    const sectionRun = contextFor(sectionRailway);
    expect(
      sectionRun.controller._on_click(click(new Position(1.5, 0.1))),
    ).toBe(true);
    expect(sectionRailway.graph.edges.length).toBe(0);
    expect(sectionRailway.graph.nodes.length).toBe(0);

    const noneRailway = makeLine(2).railway;
    const noneRun = contextFor(noneRailway);
    expect(
      noneRun.controller._on_click(click(new Position(100, 100))),
    ).toBe(false);
    expect(
      noneRun.controller._on_click(click(null, { right: true })),
    ).toBe(true);
    expect(noneRun.state.tool).toBeNull();
  });
});

describe('SignalController', () => {
  it('adds and toggles signals and reports invalid positions', () => {
    const { railway } = makeLine(6);
    const state = new ConstructionState();
    const context = makeContext(railway);
    const controller = new SignalController(railway, state, context);

    controller._on_click(click(new Position(1.2, 0.2)));
    expect(railway.signals.has(new Node(1, 0))).toBe(true);
    expect(
      railway.signals.get(new Node(1, 0))?.pose.to_dict(),
    ).toEqual({
      node: { x: 1, y: 0, level: 0 },
      direction: { x: 1, y: 0 },
    });

    controller._on_click(click(new Position(1.2, 0.2)));
    expect(
      railway.signals.get(new Node(1, 0))?.pose.to_dict(),
    ).toEqual({
      node: { x: 1, y: 0, level: 0 },
      direction: { x: -1, y: 0 },
    });

    controller._on_click(click(new Position(10, 10)));
    expect(context.alerts).toEqual(['No track at this position!']);

    controller._on_click(click(null, { right: true }));
    expect(state.tool).toBeNull();
  });
});

describe('StationController and PlatformController', () => {
  it('requests station names, rejects duplicates and moves stations', () => {
    const railway = new RailwaySystem();
    const state = new ConstructionState();
    const context = makeContext(railway);
    const controller = new StationController(railway, state, context);

    controller._on_click(click(new Position(0.2, 0.2)));
    expect(context.requests.length).toBe(1);
    expect(context.requests[0].message).toBe('Enter station name:');
    context.requests[0].callback('  ');
    expect(railway.stations.all().length).toBe(0);
    context.requests[0].callback('Alpha');
    expect(railway.stations.all().length).toBe(1);
    expect(railway.stations.all()[0].node.equals(new Node(0, 0))).toBe(true);

    controller._on_click(click(new Position(10.2, 10.2)));
    expect(context.requests.length).toBe(2);
    context.requests[1].callback('Alpha');
    expect(context.alerts).toEqual(['Station name already exists!']);

    controller._on_click(click(new Position(0.1, 0.1)));
    expect(state.moving_station?.name).toBe('Alpha');
    controller._on_click(click(new Position(10.2, 10.2)));
    expect(state.moving_station).toBeNull();
    expect(
      railway.stations.all()[0].node.equals(new Node(10, 10)),
    ).toBe(true);

    controller._on_click(click(null, { right: true }));
    expect(state.tool).toBeNull();
  });

  it('builds platform previews and attaches them to a selected station', () => {
    const emptyRailway = new RailwaySystem();
    const emptyState = new ConstructionState();
    const emptyContext = makeContext(emptyRailway);
    const emptyController = new PlatformController(
      emptyRailway,
      emptyState,
      emptyContext,
    );
    emptyController._on_click(click(new Position(0, 0)));
    expect(emptyContext.alerts).toEqual([
      'Please build a station first.',
    ]);

    const { railway } = makeLine(4);
    const station = railway.stations.add(new Node(10, 10), 'P');
    const state = new ConstructionState();
    state.tool = ConstructionTool.PLATFORM;
    state.platform_edge_count = 2;
    const context = makeContext(railway);
    const controller = new PlatformController(railway, state, context);

    controller._on_click(click(new Position(1.5, 0.1)));
    expect(state.platform_waiting_for_station).toBe(true);
    expect(state.preview.edge_action).toBe(
      EdgeAction.PLATFORM_SELECTED,
    );
    controller._on_click(click(null, { right: true }));
    expect(state.platform_waiting_for_station).toBe(false);
    expect(state.tool).toBe(ConstructionTool.PLATFORM);

    controller._on_click(click(new Position(1.5, 0.1)));
    expect(state.platform_waiting_for_station).toBe(true);
    state.preview.edges = new Set([
      new Edge(new Node(1, 0), new Node(2, 0)),
      new Edge(new Node(2, 0), new Node(3, 0)),
    ]);
    controller._on_click(click(new Position(10.1, 10.1)));
    expect(state.platform_waiting_for_station).toBe(false);
    expect((station as NonNullable<typeof station>).platforms.size).toBe(1);
    expect(
      railway.stations.is_edge_platform(
        new Edge(new Node(1, 0), new Node(2, 0)),
      ),
    ).toBe(true);

    controller._on_click(click(null, { right: true }));
    expect(state.tool).toBeNull();
  });
});

describe('TrainAdderController and TrainRemovalController', () => {
  it('alerts on invalid placement and adds/removes trains', () => {
    const { railway } = makeLine(6);
    const context = makeContext(railway);
    const state = new TrainPlacementState(new Time());
    const adder = new TrainAdderController(railway, state, context);

    adder._on_click(click(new Position(0, 0)));
    expect(context.alerts).toEqual([
      'Click on a section of track to place a train.',
    ]);

    state.preview.invalid_train_placement_edges.add(
      new Edge(new Node(0, 0), new Node(1, 0)),
    );
    adder._on_click(click(new Position(0, 0)));
    expect(context.alerts[1]).toBe(
      'Cannot place train here! The path is already occupied or invalid.',
    );
    state.preview.clear();

    const train = railway.trains.create_train(
      [new Edge(new Node(0, 0), new Node(1, 0))],
      new TrainConfig(1),
    );
    state.preview.train_to_preview = train;
    adder._on_click(click(new Position(0, 0)));
    expect(railway.trains.all().length).toBe(1);
    expect(railway.trains.all()[0].id).toBe(1);
    adder._on_click(click(null, { right: true }));
    expect(state.tool).toBeNull();

    const removeContext = makeContext(railway);
    const removeState = new TrainPlacementState(new Time());
    const remover = new TrainRemovalController(
      railway,
      removeState,
      removeContext,
    );
    remover._on_click(click(new Position(0, 0)));
    expect(removeContext.alerts).toEqual(['No train found here!']);
    removeState.preview.train_id_to_remove = 1;
    remover._on_click(click(new Position(0, 0)));
    expect(railway.trains.all().length).toBe(0);
    remover._on_click(click(null, { right: true }));
    expect(removeState.tool).toBeNull();
  });
});

describe('SimulationController', () => {
  it('handles signal selection, blocking, connecting and dropping', () => {
    const { railway } = makeLine(8);
    railway.signals.set(
      new Pose(new Node(1, 0), new Direction(1, 0)),
    );
    railway.signals.set(
      new Pose(new Node(5, 0), new Direction(1, 0)),
    );
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    const context = makeContext(railway);
    const controller = new SimulationController(
      railway,
      state,
      context,
    );
    const signalA = railway.signals.get(new Node(1, 0));
    const signalB = railway.signals.get(new Node(5, 0));
    expect(signalA).not.toBeNull();
    expect(signalB).not.toBeNull();

    controller._on_click(click(new Position(1, 0)));
    expect(state.selected_signal).toBe(signalA);

    controller._on_click(click(new Position(2, 0)));
    expect(
      Boolean(railway.graph.get_node_attr(new Node(2, 0), 'blocked')),
    ).toBe(true);
    controller._on_click(click(new Position(2, 0)));
    expect(railway.graph.get_node_attr(new Node(2, 0), 'blocked')).toBeNull();

    controller._on_click(click(new Position(5, 0)));
    expect(state.selected_signal).toBeNull();
    expect(signalA?.next_signal).toBe(signalB);
    expect(signalA?.path.length).toBe(4);

    controller._on_click(click(new Position(1, 0)));
    expect(state.selected_signal).toBe(signalA);
    controller._on_click(click(new Position(5, 0)));
    expect(context.alerts).toEqual([
      'Selected signal is already connected to another signal.',
    ]);
    expect(state.selected_signal).toBeNull();

    controller._on_click(click(new Position(1, 0), { right: true }));
    expect(state.selected_signal).toBeNull();
    expect(signalA?.next_signal).toBeNull();
    expect(signalA?.path).toEqual([]);

    controller._on_click(click(new Position(5, 0)));
    expect(state.selected_signal).toBe(signalB);
    controller._on_click(click(new Position(2, 0), { right: true }));
    expect(state.selected_signal).toBeNull();
    expect(railway.graph.get_node_attr(new Node(2, 0), 'blocked')).toBeNull();
  });

  it('reports blocked signal connections and supports shift auto-connect', () => {
    const blockedRun = (() => {
      const { railway } = makeLine(8);
      railway.signals.set(
        new Pose(new Node(1, 0), new Direction(1, 0)),
      );
      railway.signals.set(
        new Pose(new Node(5, 0), new Direction(1, 0)),
      );
      railway.graph.block_node(new Node(3, 0));
      const time = new Time();
      time.current_time = 0;
      const state = new SimulationState(time);
      const context = makeContext(railway);
      const controller = new SimulationController(railway, state, context);
      return { railway, state, context, controller };
    })();

    blockedRun.controller._on_click(click(new Position(1, 0)));
    const signalA = blockedRun.railway.signals.get(new Node(1, 0));
    blockedRun.controller._on_click(click(new Position(5, 0)));
    expect(blockedRun.context.alerts).toEqual([
      'Failed to connect signals: Path is blocked or invalid.',
    ]);
    expect(blockedRun.state.selected_signal).toBe(signalA);
    expect(signalA?.next_signal).toBeNull();

    const { railway } = makeLine(8);
    railway.signals.set(
      new Pose(new Node(1, 0), new Direction(1, 0)),
    );
    railway.signals.set(
      new Pose(new Node(5, 0), new Direction(1, 0)),
    );
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    const context = makeContext(railway);
    const controller = new SimulationController(railway, state, context);
    const autoA = railway.signals.get(new Node(1, 0));
    const autoB = railway.signals.get(new Node(5, 0));

    controller._on_click(click(new Position(1, 0)));
    controller._on_click(click(new Position(5, 0), { shift: true }));
    expect(state.selected_signal).toBeNull();
    expect(autoA?.next_signal).toBe(autoB);
    expect(railway.signalling.auto_signals.size).toBe(1);
  });

  it('selects trains on click and ticks with speed modes', () => {
    const { railway } = makeLine(6);
    const train = railway.trains.create_train(
      [new Edge(new Node(0, 0), new Node(1, 0))],
      new TrainConfig(1),
    );
    railway.trains.add_to_repository(train);
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    const context = makeContext(railway);
    const controller = new SimulationController(railway, state, context);

    controller._on_click(click(new Position(0.5, 0.1)));
    expect(state._selected_train).toBe(1);
    expect(state.selected_trains.has(1)).toBe(true);

    let railwayTicks = 0;
    railway.tick = () => {
      railwayTicks += 1;
    };

    controller.tick();
    expect(time.current_time).toBe(0);
    expect(railwayTicks).toBe(0);

    state.time_control.switch_mode(TimeControlMode.PLAY);
    controller.tick();
    expect(time.current_time).toBeCloseTo(0.05, 12);
    expect(railwayTicks).toBe(1);

    state.time_control.switch_mode(TimeControlMode.FAST_FORWARD);
    controller.tick();
    expect(time.current_time).toBeCloseTo(0.3, 12);
    expect(railwayTicks).toBe(6);
  });
});

describe('CameraController', () => {
  it('handles drag, wheel and click suppression logic', () => {
    const camera = new Camera(new Position(10, 10), 1600, 900);
    const controller = new CameraController(camera);
    const down = new Event(
      { type: SimEventType.MOUSEBUTTONDOWN, button: 1 },
      new Position(100, 100),
      null,
      null,
    );
    expect(controller.handle_event(down)).toBe(true);

    const move = new Event(
      { type: SimEventType.MOUSEMOTION },
      new Position(140, 110),
      null,
      null,
    );
    expect(controller.handle_event(move)).toBe(true);
    expect(camera.x).toBeCloseTo(1700, 12);
    expect(camera.y).toBeCloseTo(750, 12);

    const farUp = new Event(
      { type: SimEventType.MOUSEBUTTONUP, button: 1 },
      new Position(200, 200),
      null,
      new Position(100, 100),
    );
    expect(controller.handle_event(farUp)).toBe(true);

    const upWithoutDrag = new Event(
      { type: SimEventType.MOUSEBUTTONUP, button: 1 },
      new Position(200, 200),
      null,
      null,
    );
    expect(controller.handle_event(upWithoutDrag)).toBe(false);

    const wheel = new Event(
      { type: SimEventType.MOUSEWHEEL, y: 1 },
      new Position(800, 450),
      null,
      null,
    );
    expect(controller.handle_event(wheel)).toBe(true);
    expect(camera.scale).toBe(0.5);
    expect(controller.contains(new Position(0, 0))).toBe(false);
  });
});
