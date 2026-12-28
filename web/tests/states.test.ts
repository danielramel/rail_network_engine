import { describe, expect, it } from 'vitest';
import { Camera } from '../src/core/graphics/camera';
import { Config } from '../src/core/config/config';
import {
  KeyboardShortcuts,
  CONSTRUCTION_TOOL_SELECTION,
  SETUP_MODE_SELECTION,
  TIME_CONTROL_KEYS,
  TRAIN_PLACEMENT_TOOL_SELECTION,
} from '../src/core/config/keyboard_shortcuts';
import { Event, SimEventType } from '../src/core/models/event';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { Station } from '../src/core/models/station';
import { Time } from '../src/core/models/time';
import { InputState } from '../src/core/input';
import { AppPhase, AppState } from '../src/shared/models/app_state';
import { EdgeAction } from '../src/shared/ui/enums/edge_action';
import { SetupState, SetupView } from '../src/modules/setup/setup_state';
import {
  ConstructionPreview,
  ConstructionState,
  ConstructionTool,
} from '../src/modules/setup/construction/models/construction_state';
import {
  TrainPlacementPreview,
  TrainPlacementState,
  TrainPlacementTool,
} from '../src/modules/setup/train_placement/models/train_placement_state';
import {
  SimulationPreview,
  SimulationState,
  TimeControlMode,
  TimeControlState,
} from '../src/modules/simulation/models/simulation_state';

describe('AppState and SetupState', () => {
  it('switches phases and notifies the registered subscriber', () => {
    const exited: string[] = [];
    const appState = new AppState((filepath) => exited.push(filepath), 'map.json');
    expect(appState.phase).toBe(AppPhase.SETUP);
    expect(appState.filepath).toBe('map.json');

    const events: AppPhase[] = [];
    appState.subscribe((phase) => events.push(phase));
    appState.start_simulation();
    expect(appState.phase).toBe(AppPhase.SIMULATION);
    appState.end_simulation();
    expect(appState.phase).toBe(AppPhase.SETUP);
    expect(events).toEqual([AppPhase.SIMULATION, AppPhase.SETUP]);
    appState.exit('another.json');
    expect(exited).toEqual(['another.json']);
  });

  it('keeps setup view, subscribers and app_state per instance', () => {
    const appState = new AppState(() => undefined, null);
    const setup = new SetupState(appState);
    const other = new SetupState(appState);
    expect(setup.current_view).toBe(SetupView.CONSTRUCTION);
    expect(setup.app_state).toBe(appState);

    const seen: SetupView[] = [];
    setup.subscribe((view) => seen.push(view));
    setup.switch_to(SetupView.TRAIN_PLACEMENT);
    expect(setup.current_view).toBe(SetupView.TRAIN_PLACEMENT);
    expect(seen).toEqual([SetupView.TRAIN_PLACEMENT]);
    expect(other.current_view).toBe(SetupView.CONSTRUCTION);

    other.switch_to(SetupView.TRAIN_PLACEMENT);
    expect(seen).toEqual([SetupView.TRAIN_PLACEMENT]);
    expect(other.current_view).toBe(SetupView.TRAIN_PLACEMENT);
  });
});

describe('ConstructionState', () => {
  it('has per-instance previews and value-based preview checks', () => {
    const first = new ConstructionState();
    const second = new ConstructionState();
    expect(first.preview).not.toBe(second.preview);
    expect(first.tool).toBe(ConstructionTool.RAIL);
    expect(first.construction_anchor).toBeNull();
    expect(first.track_speed).toBe(120);
    expect(first.track_length).toBe(Config.SHORT_SECTION_LENGTH);
    expect(first.moving_station).toBeNull();
    expect(first.platform_waiting_for_station).toBe(false);
    expect(first.platform_edge_count).toBe(7);

    const edge = new Edge(new Node(0, 0), new Node(1, 0));
    first.preview.edges.add(edge);
    first.preview.nodes.add(new Node(2, 0));
    first.preview.edge_action = EdgeAction.PLATFORM_SELECTED;
    expect(second.preview.edges.size).toBe(0);
    expect(second.preview.nodes.size).toBe(0);
    expect(second.preview.edge_action).toBeNull();
    expect(first.is_edge_in_preview(new Edge(new Node(1, 0), new Node(0, 0)))).toBe(true);
    expect(first.is_edge_in_preview(new Edge(new Node(1, 0), new Node(2, 0)))).toBe(false);
    expect(first.preview.edges.has(new Edge(new Node(1, 0), new Node(0, 0)))).toBe(true);

    const station = new Station('A', new Node(3, 0), 1);
    const otherStation = new Station('B', new Node(4, 0), 2);
    first.moving_station = station;
    expect(first.is_station_being_moved(station)).toBe(true);
    expect(first.is_station_being_moved(otherStation)).toBe(false);
    expect(first.is_bulldoze_preview_node(new Node(2, 0))).toBe(false);
    first.tool = ConstructionTool.BULLDOZE;
    expect(first.is_bulldoze_preview_node(new Node(2, 0))).toBe(true);
    expect(first.is_bulldoze_preview_node(new Node(5, 0))).toBe(false);
  });

  it('switches tools, keeps same-tool state, and resets initial values', () => {
    const state = new ConstructionState();
    state.construction_anchor = new Pose(
      new Node(0, 0),
      new Direction(1, 0),
    );
    const preview = new ConstructionPreview();
    preview.edges.add(new Edge(new Node(0, 0), new Node(1, 0)));
    state.preview = preview;
    state.platform_waiting_for_station = true;
    state.moving_station = new Station('A', new Node(0, 0), 1);
    state.track_speed = 80;

    const anchor = state.construction_anchor;
    state.switch_tool(ConstructionTool.RAIL);
    expect(state.preview).toBe(preview);
    expect(state.construction_anchor).toBe(anchor);
    expect(state.platform_waiting_for_station).toBe(true);

    state.switch_tool(ConstructionTool.TUNNEL);
    expect(state.tool).toBe(ConstructionTool.TUNNEL);
    expect(state.construction_anchor).toBeNull();
    expect(state.moving_station).toBeNull();
    expect(state.preview.edges.size).toBe(0);
    expect(state.preview.edge_action).toBeNull();
    expect(state.platform_waiting_for_station).toBe(false);

    state.track_speed = 70;
    state.moving_station = new Station('B', new Node(1, 0), 2);
    state.platform_waiting_for_station = true;
    state.preview.edges.add(new Edge(new Node(1, 0), new Node(2, 0)));
    state.reset();
    expect(state.tool).toBe(ConstructionTool.RAIL);
    expect(state.construction_anchor).toBeNull();
    expect(state.track_speed).toBe(120);
    expect(state.moving_station).toBeNull();
    expect(state.platform_waiting_for_station).toBe(false);
    expect(state.preview.edges.size).toBe(0);
    expect(state.preview.nodes.size).toBe(0);
    expect(state.preview.edge_action).toBeNull();

    state.switch_tool(null);
    expect(state.tool).toBeNull();
    expect(state.preview.edges.size).toBe(0);
  });
});

describe('TrainPlacementState', () => {
  it('keeps preview and config per instance and clears on switch', () => {
    const time = new Time();
    const first = new TrainPlacementState(time);
    const second = new TrainPlacementState(time);
    expect(first.time).toBe(time);
    expect(first.tool).toBe(TrainPlacementTool.PLACE_TRAIN);
    expect(first.preview).not.toBe(second.preview);
    expect(first.train_config).not.toBe(second.train_config);

    first.preview.train_id_to_remove = 4;
    first.preview.invalid_train_placement_edges.add(
      new Edge(new Node(0, 0), new Node(1, 0)),
    );
    first.preview.clear();
    expect(first.preview.train_id_to_remove).toBeNull();
    expect(first.preview.train_to_preview).toBeNull();
    expect(first.preview.invalid_train_placement_edges.size).toBe(0);

    first.preview.train_id_to_remove = 7;
    first.switch_tool(TrainPlacementTool.PLACE_TRAIN);
    expect(first.preview.train_id_to_remove).toBe(7);
    first.switch_tool(TrainPlacementTool.REMOVE_TRAIN);
    expect(first.tool).toBe(TrainPlacementTool.REMOVE_TRAIN);
    expect(first.preview.train_id_to_remove).toBeNull();

    const preview = new TrainPlacementPreview();
    preview.train_id_to_remove = 2;
    preview.clear();
    expect(preview.train_id_to_remove).toBeNull();
    first.switch_tool(null);
    expect(first.tool).toBeNull();
  });
});

describe('SimulationState', () => {
  it('matches TimeControlMode values and pause/reset behavior', () => {
    expect(TimeControlMode.PAUSE).toBe(0);
    expect(TimeControlMode.PLAY).toBe(1);
    expect(TimeControlMode.FAST_FORWARD).toBe(5);
    expect(TimeControlMode.SUPER_FAST_FORWARD).toBe(30);

    const control = new TimeControlState();
    expect(control.mode).toBe(TimeControlMode.PAUSE);
    expect(control.paused).toBe(true);
    control.switch_mode(TimeControlMode.FAST_FORWARD);
    expect(control.paused).toBe(false);
    control.toggle_pause();
    expect(control.mode).toBe(TimeControlMode.PAUSE);
    control.toggle_pause();
    expect(control.mode).toBe(TimeControlMode.PLAY);
    control.time.current_time = 42;
    control.reset();
    expect(control.mode).toBe(TimeControlMode.PAUSE);
    expect(control.time.current_time).toBe(0);
  });

  it('ticks according to mode, selects trains and clears preview', () => {
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    const other = new SimulationState(time);
    expect(state.time_control).not.toBe(other.time_control);
    expect(state.preview).not.toBe(other.preview);
    expect(state.selected_trains).not.toBe(other.selected_trains);

    state.tick();
    expect(time.current_time).toBe(0);
    state.time_control.switch_mode(TimeControlMode.PLAY);
    state.tick();
    expect(time.current_time).toBeCloseTo(0.05, 12);
    state.time_control.switch_mode(TimeControlMode.FAST_FORWARD);
    state.tick();
    expect(time.current_time).toBeCloseTo(0.3, 12);
    state.time_control.switch_mode(TimeControlMode.SUPER_FAST_FORWARD);
    state.tick();
    expect(time.current_time).toBeCloseTo(1.8, 12);

    const selected: number[] = [];
    const deselected: number[] = [];
    state.subscribe_to_train_selected((id) => selected.push(id));
    state.subscribe_to_train_deselected((id) => deselected.push(id));
    state.select_train(1);
    state.select_train(1);
    state.select_train(2);
    expect(selected).toEqual([1, 1, 2]);
    expect(Array.from(state.selected_trains).sort()).toEqual([1, 2]);
    expect(state._selected_train).toBe(2);
    state.deselect_train(1);
    expect(deselected).toEqual([1]);
    expect(Array.from(state.selected_trains)).toEqual([2]);
    expect(state._selected_train).toBe(2);
    state.deselect_train(2);
    expect(state._selected_train).toBeNull();
    expect(() => state.deselect_train(99)).toThrow();

    const preview = new SimulationPreview();
    preview.path = [new Edge(new Node(0, 0), new Node(1, 0))];
    preview.automatic_signal = true;
    preview.train_id = 3;
    preview.clear();
    expect(preview.path).toEqual([]);
    expect(preview.signal).toBeNull();
    expect(preview.automatic_signal).toBe(false);
    expect(preview.train_id).toBeNull();

    state.preview.automatic_signal = true;
    state.preview.train_id = 5;
    state.preview.clear();
    expect(state.preview.automatic_signal).toBe(false);
    expect(state.preview.train_id).toBeNull();
  });
});

describe('Event, InputState and KeyboardShortcuts', () => {
  it('derives click flags, modifiers and far-click distance', () => {
    const screen = new Position(10, 10);
    const world = new Position(1, 1);
    const left = new Event(
      { type: SimEventType.MOUSEBUTTONUP, button: 1, shift: true, ctrl: false },
      screen,
      world,
      new Position(10, 10),
    );
    expect(left.is_left_click).toBe(true);
    expect(left.is_right_click).toBe(false);
    expect(left.is_far_click).toBe(false);
    expect(left.shift).toBe(true);
    expect(left.ctrl).toBe(false);

    const right = new Event(
      { type: SimEventType.MOUSEBUTTONUP, button: 3 },
      screen,
      world,
      new Position(10, 10),
    );
    expect(right.is_right_click).toBe(true);
    expect(right.is_left_click).toBe(false);
    expect(right.is_far_click).toBe(false);
    expect(
      new Event(
        { type: SimEventType.MOUSEBUTTONUP, button: 1 },
        screen,
        world,
        new Position(0, 0),
      ).is_far_click,
    ).toBe(true);
    expect(
      new Event(
        { type: SimEventType.MOUSEBUTTONUP, button: 1 },
        new Position(10, 10),
        world,
        new Position(10, 20),
      ).is_far_click,
    ).toBe(true);
    expect(
      new Event(
        { type: SimEventType.MOUSEBUTTONDOWN, button: 1 },
        screen,
        world,
        new Position(0, 0),
      ).is_left_click,
    ).toBe(false);
  });

  it('tracks pointer, modifiers, wheel and keyboard events', () => {
    const camera = new Camera(new Position(10, 10), 1600, 900);
    const input = new InputState(camera);
    const downPos = new Position(800, 450);
    const down = input.mouse_down(1, downPos, true, false);
    expect(down.type).toBe(SimEventType.MOUSEBUTTONDOWN);
    expect(down.button).toBe(1);
    expect(down.shift).toBe(true);
    expect(down.ctrl).toBe(false);
    expect(down.world_pos?.equals(camera.screen_to_world(downPos))).toBe(true);
    expect(input.last_mouse_button_down_pos).toBe(downPos);

    const move = input.mouse_move(new Position(810, 450), true, true);
    expect(move.type).toBe(SimEventType.MOUSEMOTION);
    expect(move.ctrl).toBe(true);
    expect(move.world_pos?.equals(camera.screen_to_world(new Position(810, 450)))).toBe(true);

    const up = input.mouse_up(1, new Position(810, 450), true, true);
    expect(up.type).toBe(SimEventType.MOUSEBUTTONUP);
    expect(up.is_far_click).toBe(true);
    expect(input.last_mouse_button_down_pos).toBeNull();
    expect(
      input.mouse_up(1, new Position(810, 450)).is_far_click,
    ).toBe(false);

    const wheel = input.mouse_wheel(new Position(100, 100), 2, false, true);
    expect(wheel.type).toBe(SimEventType.MOUSEWHEEL);
    expect(wheel.y).toBe(2);
    expect(wheel.ctrl).toBe(true);
    expect(wheel.button).toBeNull();

    const key = input.key_event(
      SimEventType.KEYDOWN,
      'c',
      true,
      false,
    );
    expect(key.type).toBe(SimEventType.KEYDOWN);
    expect(key.key).toBe('c');
    expect(key.shift).toBe(true);
  });

  it('maps browser key strings to actions without keycodes', () => {
    expect(SETUP_MODE_SELECTION.c).toBe(SetupView.CONSTRUCTION);
    expect(SETUP_MODE_SELECTION.t).toBe(SetupView.TRAIN_PLACEMENT);
    expect(CONSTRUCTION_TOOL_SELECTION['1']).toBe(ConstructionTool.RAIL);
    expect(CONSTRUCTION_TOOL_SELECTION['2']).toBe(ConstructionTool.TUNNEL);
    expect(CONSTRUCTION_TOOL_SELECTION['3']).toBe(ConstructionTool.SIGNAL);
    expect(CONSTRUCTION_TOOL_SELECTION['4']).toBe(ConstructionTool.STATION);
    expect(CONSTRUCTION_TOOL_SELECTION['5']).toBe(ConstructionTool.PLATFORM);
    expect(CONSTRUCTION_TOOL_SELECTION['0']).toBe(ConstructionTool.BULLDOZE);
    expect(TIME_CONTROL_KEYS['1']).toBe(TimeControlMode.PAUSE);
    expect(TIME_CONTROL_KEYS['2']).toBe(TimeControlMode.PLAY);
    expect(TIME_CONTROL_KEYS['3']).toBe(TimeControlMode.FAST_FORWARD);
    expect(TIME_CONTROL_KEYS['4']).toBe(TimeControlMode.SUPER_FAST_FORWARD);
    expect(TIME_CONTROL_KEYS.space).toBe('toggle_pause');
    expect(TRAIN_PLACEMENT_TOOL_SELECTION['1']).toBe(
      TrainPlacementTool.PLACE_TRAIN,
    );
    expect(TRAIN_PLACEMENT_TOOL_SELECTION['2']).toBe(
      TrainPlacementTool.REMOVE_TRAIN,
    );

    expect(KeyboardShortcuts.get_setup_view('C')).toBe(SetupView.CONSTRUCTION);
    expect(KeyboardShortcuts.get_construction_tool('0')).toBe(
      ConstructionTool.BULLDOZE,
    );
    expect(KeyboardShortcuts.get_time_control_action(' ')).toBe(
      'toggle_pause',
    );
    expect(KeyboardShortcuts.get_time_control_action('3')).toBe(
      TimeControlMode.FAST_FORWARD,
    );
    expect(KeyboardShortcuts.get_train_placement_tool('2')).toBe(
      TrainPlacementTool.REMOVE_TRAIN,
    );
    expect(KeyboardShortcuts.get_setup_view('z')).toBeNull();
  });
});
