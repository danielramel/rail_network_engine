import { describe, expect, it } from 'vitest';
import { Color } from '../src/core/config/color';
import { Config } from '../src/core/config/config';
import { Camera } from '../src/core/graphics/camera';
import { Renderer } from '../src/core/graphics/renderer';
import { Event, SimEventType } from '../src/core/models/event';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { RailwaySystem } from '../src/core/models/railway/railway_system';
import { Station } from '../src/core/models/station';
import { Time } from '../src/core/models/time';
import { Timetable } from '../src/core/models/timetable';
import { TrainConfig } from '../src/core/models/train_config';
import {
  SimulationMode,
  START_TIME_PROMPT,
} from '../src/modules/simulation/simulation_mode';
import {
  SimulationState,
  TimeControlMode,
  TimeControlState,
} from '../src/modules/simulation/models/simulation_state';
import { ScheduleSelector } from '../src/modules/simulation/ui/schedule_selector';
import { SimulationView } from '../src/modules/simulation/ui/simulation_view';
import { TimeControlButtons } from '../src/modules/simulation/ui/time_control_buttons';
import { TrainPanelManager } from '../src/modules/simulation/ui/panel/train_panel_manager';
import { AppPhaseStrategy } from '../src/shared/controllers/app_phase_strategy';
import type {
  AppContext,
  InputRequestCallback,
} from '../src/shared/models/app_context';
import { AppPhase, AppState } from '../src/shared/models/app_state';
import type { SetupFileIO } from '../src/shared/ui/services/app_io';

interface TestContext extends AppContext {
  alerts: string[];
  requests: Array<{ message: string; callback: InputRequestCallback }>;
}

function make_line(
  count: number,
  speed = 100,
  length = Config.SHORT_SECTION_LENGTH,
): { railway: RailwaySystem; nodes: Node[] } {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, speed, length);
  return { railway, nodes };
}

function make_context(railway: RailwaySystem): TestContext {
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

function make_renderer(): Renderer {
  return new Renderer({} as CanvasRenderingContext2D, 1600, 900);
}

class MemoryIO implements SetupFileIO {
  async save_json_file(): Promise<string | null> {
    return null;
  }
  async write_existing_file(): Promise<boolean> {
    return false;
  }
  async open_json_file(): Promise<{ path: string; text: string } | null> {
    return null;
  }
  async confirm_unsaved_changes(): Promise<boolean | null> {
    return null;
  }
}

function make_timetable(
  railway: RailwaySystem,
  options: {
    code: string;
    color?: string;
    first_train?: number;
    last_train?: number;
    frequency?: number;
    start_times?: number[];
  },
): { timetable: Timetable; alpha: Station; beta: Station } {
  const alpha = railway.stations.add(new Node(0, 0), `${options.code}-A`) as Station;
  const beta = railway.stations.add(new Node(1, 0), `${options.code}-B`) as Station;
  const timetable = new Timetable(
    options.code,
    options.color ?? 'GREEN',
    options.first_train ?? 420,
    options.last_train ?? 540,
    options.frequency ?? 60,
    options.start_times ?? [],
    [
      { station: alpha, travel_time: null, stop_time: null },
      { station: beta, travel_time: 5, stop_time: null },
    ],
  );
  return { timetable, alpha, beta };
}

function keydown(key: string, shift = false, ctrl = false): Event {
  return new Event(
    { type: SimEventType.KEYDOWN, key, shift, ctrl },
    null,
    null,
    null,
  );
}

describe('ScheduleSelector', () => {
  it('lists timetables with colors and emits chosen timetable/start time', () => {
    const { railway } = make_line(2);
    const first = make_timetable(railway, {
      code: 'T1',
      color: 'GREEN',
      start_times: [420, 480],
    });
    const second = make_timetable(railway, {
      code: 'T2',
      color: 'BLUE',
      start_times: [],
    });
    second.timetable.stops = [];

    const selector = new ScheduleSelector([
      first.timetable,
      second.timetable,
    ]);
    expect(ScheduleSelector.format_time(480)).toBe('08:00');
    expect(selector.entries.map((entry) => entry.label)).toEqual([
      `T1 — ${first.alpha.name} → ${first.beta.name}`,
      'T2 — (no stations)',
    ]);
    expect(selector.entries[0].color_rgb).toEqual(Color.get('GREEN'));
    expect(selector.entries[1].color_rgb).toEqual(Color.get('BLUE'));

    expect(selector.selected_timetable).toBeNull();
    expect(selector.can_confirm).toBe(false);
    expect(selector.confirm()).toEqual({
      selection: null,
      error: {
        title: 'Incomplete selection',
        message: 'Select both timetable and start time.',
      },
    });

    selector.select_timetable(0);
    expect(selector.selected_index).toBe(0);
    expect(selector.can_confirm).toBe(true);
    expect(selector.snapshot().start_times).toEqual([
      { minutes: 420, label: '07:00', selected: false },
      { minutes: 480, label: '08:00', selected: false },
    ]);
    expect(selector.confirm()).toEqual({
      selection: null,
      error: {
        title: 'Incomplete selection',
        message: 'Select both timetable and start time.',
      },
    });

    selector.select_start_time(480);
    expect(selector.snapshot().start_times[1].selected).toBe(true);
    expect(selector.confirm()).toEqual({
      selection: { timetable: first.timetable, start_time: 480 },
      error: null,
    });

    selector.select_timetable(1);
    expect(selector.selected_timetable).toBe(second.timetable);
    expect(selector.selected_start_time).toBeNull();
    expect(selector.can_confirm).toBe(false);
    expect(selector.snapshot().no_start_times).toBe(true);
    expect(selector.start_times).toEqual([]);

    selector.select_timetable(99);
    expect(selector.selected_timetable).toBeNull();
  });
});

describe('TimeControlButtons', () => {
  it('mirrors layout, click handling and keyboard shortcuts', () => {
    const state = new TimeControlState();
    const buttons = new TimeControlButtons(state);
    expect(buttons.buttons.map((button) => button.x)).toEqual([10, 70, 130, 190]);
    expect(buttons.buttons.map((button) => button.y)).toEqual([10, 10, 10, 10]);
    expect(buttons.buttons.map((button) => button.icon)).toEqual([
      'PAUSE',
      'PLAY',
      'FAST_FORWARD',
      'SUPER_FAST_FORWARD',
    ]);
    expect(buttons.contains(15, 15)).toBe(true);
    expect(buttons.contains(5, 15)).toBe(false);

    expect(buttons.handle_click(15, 15, true)).toBe(true);
    expect(state.mode).toBe(TimeControlMode.PAUSE);
    expect(buttons.handle_click(75, 15, true)).toBe(true);
    expect(state.mode).toBe(TimeControlMode.PLAY);
    expect(buttons.handle_click(15, 15, false)).toBe(true);
    expect(state.mode).toBe(TimeControlMode.PLAY);

    expect(buttons.handle_key('3')).toBe(true);
    expect(state.mode).toBe(TimeControlMode.FAST_FORWARD);
    expect(buttons.handle_key('4')).toBe(true);
    expect(state.mode).toBe(TimeControlMode.SUPER_FAST_FORWARD);
    expect(buttons.handle_key(' ')).toBe(true);
    expect(state.mode).toBe(TimeControlMode.PAUSE);
    expect(buttons.handle_key(' ')).toBe(true);
    expect(state.mode).toBe(TimeControlMode.PLAY);
    expect(buttons.handle_key('x')).toBe(false);
    expect(state.mode).toBe(TimeControlMode.PLAY);
  });
});

describe('SimulationMode', () => {
  it('prompts for start time, re-prompts on invalid input and cancels to setup', () => {
    const { railway } = make_line(4);
    const context = make_context(railway);
    const app_state = new AppState(() => undefined, null);
    app_state.start_simulation();
    const mode = new SimulationMode(
      app_state,
      railway,
      context,
      make_renderer(),
    );

    expect(context.requests).toHaveLength(1);
    expect(context.requests[0].message).toBe(START_TIME_PROMPT);
    expect(mode.ready).toBe(false);
    expect(mode.get_ui_snapshot()).toBeNull();

    context.requests[0].callback('not-a-time');
    expect(context.alerts).toEqual(['Invalid time format. Use HH:MM.']);
    expect(context.requests).toHaveLength(2);
    expect(context.requests[1].message).toBe(START_TIME_PROMPT);
    expect(mode.ready).toBe(false);

    context.requests[1].callback('04:49');
    expect(mode.ready).toBe(true);
    expect(railway.time.current_time).toBe((4 * 60 + 49) * 60);
    expect(mode.get_ui_snapshot()?.time_text).toBe('04:49:00');
    expect(mode.get_ui_snapshot()?.hms).toEqual(['04', '49', '00']);

    const cancel_railway = make_line(4).railway;
    const cancel_context = make_context(cancel_railway);
    const cancel_state = new AppState(() => undefined, null);
    const phases: AppPhase[] = [];
    cancel_state.subscribe((phase) => phases.push(phase));
    cancel_state.start_simulation();
    const cancel_mode = new SimulationMode(
      cancel_state,
      cancel_railway,
      cancel_context,
      make_renderer(),
    );
    cancel_context.requests[0].callback(null);
    expect(cancel_state.phase).toBe(AppPhase.SETUP);
    expect(phases).toEqual([AppPhase.SIMULATION, AppPhase.SETUP]);
    expect(cancel_mode.ready).toBe(false);
  });

  it('ticks only when unpaused and loops railway ticks by mode value', () => {
    const { railway } = make_line(6);
    const context = make_context(railway);
    const app_state = new AppState(() => undefined, null);
    const mode = new SimulationMode(
      app_state,
      railway,
      context,
      make_renderer(),
    );
    context.requests[0].callback('04:49');

    let railway_ticks = 0;
    railway.tick = () => {
      railway_ticks += 1;
    };

    mode.tick();
    expect(railway.time.current_time).toBe((4 * 60 + 49) * 60);
    expect(railway_ticks).toBe(0);

    expect(mode.dispatch_event(keydown('2'))).toBe(true);
    expect(mode.state?.time_control.mode).toBe(TimeControlMode.PLAY);
    mode.tick();
    expect(railway.time.current_time).toBeCloseTo(
      (4 * 60 + 49) * 60 + 0.05,
      12,
    );
    expect(railway_ticks).toBe(1);

    expect(mode.dispatch_event(keydown('3'))).toBe(true);
    expect(mode.state?.time_control.mode).toBe(TimeControlMode.FAST_FORWARD);
    mode.tick();
    expect(railway.time.current_time).toBeCloseTo(
      (4 * 60 + 49) * 60 + 0.3,
      12,
    );
    expect(railway_ticks).toBe(6);

    expect(mode.dispatch_event(keydown('4'))).toBe(true);
    mode.tick();
    expect(railway_ticks).toBe(36);

    // Shortcut handling ignores ctrl/shift modified keys; space toggles pause.
    expect(mode.dispatch_event(keydown('2', true))).toBe(false);
    expect(mode.dispatch_event(keydown('2', false, true))).toBe(false);
    expect(mode.dispatch_event(keydown(' '))).toBe(true);
    expect(mode.state?.time_control.mode).toBe(TimeControlMode.PAUSE);
    const frozen_time = railway.time.current_time;
    mode.tick();
    expect(railway.time.current_time).toBe(frozen_time);
    expect(railway_ticks).toBe(36);
  });

  it('wires simulation start/end transitions, train state and start times', () => {
    const { railway } = make_line(4);
    const { timetable } = make_timetable(railway, { code: 'T1' });
    railway.timetables.add(timetable);
    railway.signals.set(new Pose(new Node(1, 0), new Direction(1, 0)));
    const train = railway.trains.create_train(
      [new Edge(new Node(0, 0), new Node(1, 0))],
      new TrainConfig(1),
    );
    railway.trains.add_to_repository(train);

    const context = make_context(railway);
    const app_state = new AppState(() => undefined, null);
    const strategy = new AppPhaseStrategy(
      app_state,
      railway,
      context,
      make_renderer(),
      new MemoryIO(),
    );

    app_state.start_simulation();
    expect(strategy.simulation_mode).not.toBeNull();
    expect(context.requests).toHaveLength(1);
    expect(strategy.simulation_mode?.ready).toBe(false);
    context.requests[0].callback('05:00');
    expect(strategy.simulation_mode?.ready).toBe(true);
    expect(railway.time.current_time).toBe(5 * 3600);
    expect(timetable.start_times).toEqual([420, 480, 540]);

    // Simulate production changes after save_state, then verify load_state on end.
    railway.trains.remove(1);
    expect(railway.trains.all()).toHaveLength(0);
    app_state.end_simulation();
    expect(app_state.phase).toBe(AppPhase.SETUP);
    expect(strategy.setup_mode).not.toBeNull();
    expect(strategy.simulation_mode).toBeNull();
    expect(railway.trains.all()).toHaveLength(1);
    expect(railway.trains.all()[0].id).toBe(1);

    const cancel_context = make_context(railway);
    const cancel_state = new AppState(() => undefined, null);
    const cancel_strategy = new AppPhaseStrategy(
      cancel_state,
      railway,
      cancel_context,
      make_renderer(),
      new MemoryIO(),
    );
    cancel_state.start_simulation();
    expect(cancel_strategy.simulation_mode).not.toBeNull();
    cancel_context.requests[0].callback(null);
    expect(cancel_state.phase).toBe(AppPhase.SETUP);
    expect(cancel_strategy.setup_mode).not.toBeNull();
    expect(cancel_strategy.simulation_mode).toBeNull();
  });
});

describe('TrainPanelManager and train panels', () => {
  it('limits panels to four, evicts oldest and updates selected highlighting', () => {
    const { railway } = make_line(6);
    const train_ids: number[] = [];
    for (let index = 0; index < 5; index += 1) {
      const train = railway.trains.create_train(
        [new Edge(new Node(0, 0), new Node(1, 0))],
        new TrainConfig(1),
      );
      train_ids.push(railway.trains.add_to_repository(train));
    }
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    let now = 100;
    const manager = new TrainPanelManager(
      railway,
      state,
      railway.timetables,
      () => now,
    );

    for (let index = 0; index < 5; index += 1) {
      now = 100 + index;
      state.select_train(train_ids[index]);
    }

    expect(manager.elements).toHaveLength(4);
    expect(manager.get_panel(train_ids[0])).toBeNull();
    expect(state.selected_trains.has(train_ids[0])).toBe(false);
    expect(manager.get_panel(train_ids[4])?.index).toBe(0);
    expect(manager.get_panel(train_ids[4])?.selected).toBe(true);
    expect(
      manager.elements.filter((panel) => panel.selected).map((panel) => panel.train_id),
    ).toEqual([train_ids[4]]);

    manager.get_panel(train_ids[4])?.close();
    expect(manager.get_panel(train_ids[4])).toBeNull();
    expect(state.selected_trains.has(train_ids[4])).toBe(false);
  });

  it('selects schedules, updates train state and removes schedules', () => {
    const { railway } = make_line(6);
    const { timetable, alpha, beta } = make_timetable(railway, {
      code: 'T1',
      color: 'GREEN',
      start_times: [420, 480],
    });
    railway.timetables.add(timetable);
    const train = railway.trains.create_train(
      [new Edge(new Node(0, 0), new Node(1, 0))],
      new TrainConfig(1),
    );
    const train_id = railway.trains.add_to_repository(train);
    railway.time.current_time = 0;
    const state = new SimulationState(railway.time);
    const manager = new TrainPanelManager(railway, state, railway.timetables);
    state.select_train(train_id);
    const panel = manager.get_panel(train_id);
    expect(panel).not.toBeNull();

    expect(panel?.schedule_code).toBe('No schedule');
    expect(panel?.border_color).toEqual(Color.DARKGREY);
    expect(panel?.speed_text).toBe('0 km/h');

    panel?.open_schedule_selector();
    const selector = panel?.schedule_selector as ScheduleSelector;
    expect(selector.entries).toHaveLength(1);
    selector.select_timetable(0);
    selector.select_start_time(420);
    const result = selector.confirm();
    expect(result.error).toBeNull();
    if (result.selection !== null) {
      panel?.on_schedule_chosen(
        result.selection.timetable,
        result.selection.start_time,
      );
    }

    expect(train.schedule).not.toBeNull();
    expect(train.schedule?.timetable_code).toBe('T1');
    expect(train.schedule?.stops[0].station.name).toBe(alpha.name);
    expect(train.schedule?.stops[1].station.name).toBe(beta.name);
    expect(timetable.start_times).toEqual([480]);
    expect(panel?.snapshot().schedule_code).toBe('T1');
    expect(panel?.snapshot().schedule_color).toBe('GREEN');
    expect(panel?.border_color).toEqual(Color.get('GREEN'));
    expect(panel?.remaining_stops).toEqual([
      {
        station: alpha.name,
        type: 'stop',
        arrival: 'DEP',
        departure: '07:00',
      },
      {
        station: beta.name,
        type: 'stop',
        arrival: '07:05',
        departure: 'ARR',
      },
    ]);

    // Change schedule: train.set_schedule returns the previous slot via routes.
    panel?.open_schedule_selector();
    const change_selector = panel?.schedule_selector as ScheduleSelector;
    change_selector.select_timetable(0);
    change_selector.select_start_time(480);
    const changed = change_selector.confirm();
    expect(changed.error).toBeNull();
    if (changed.selection !== null) {
      panel?.on_schedule_chosen(
        changed.selection.timetable,
        changed.selection.start_time,
      );
    }
    expect(train.schedule?.stops[0].departure_time).toBe(480);
    expect(timetable.start_times).toContain(480);

    train.remove_schedule();
    expect(train.schedule).toBeNull();
    expect(panel?.snapshot().schedule_code).toBe('No schedule');
  });
});

class FakeContext {
  fillStyle = '';
  strokeStyle = '';
  lineWidth = 1;
  lineCap: CanvasLineCap = 'butt';
  lineJoin: CanvasLineJoin = 'miter';
  font = '';
  textAlign: CanvasTextAlign = 'left';
  textBaseline: CanvasTextBaseline = 'alphabetic';
  globalAlpha = 1;
  globalCompositeOperation: GlobalCompositeOperation = 'source-over';
  imageSmoothingEnabled = true;
  imageSmoothingQuality: ImageSmoothingQuality = 'low';
  ops: string[] = [];
  private stack: Array<Record<string, unknown>> = [];

  private snapshot(): Record<string, unknown> {
    return {
      fillStyle: this.fillStyle,
      strokeStyle: this.strokeStyle,
      lineWidth: this.lineWidth,
      lineCap: this.lineCap,
      lineJoin: this.lineJoin,
      font: this.font,
      textAlign: this.textAlign,
      textBaseline: this.textBaseline,
      globalAlpha: this.globalAlpha,
      globalCompositeOperation: this.globalCompositeOperation,
      imageSmoothingEnabled: this.imageSmoothingEnabled,
      imageSmoothingQuality: this.imageSmoothingQuality,
    };
  }

  save(): void {
    this.stack.push(this.snapshot());
  }
  restore(): void {
    const previous = this.stack.pop();
    if (previous) {
      Object.assign(this, previous);
    }
  }
  setTransform(): void {}
  clearRect(): void {}
  fillRect(): void {
    this.ops.push(`fillRect:${this.fillStyle}`);
  }
  strokeRect(): void {
    this.ops.push(`strokeRect:${this.strokeStyle}:${this.lineWidth}`);
  }
  beginPath(): void {}
  closePath(): void {}
  moveTo(): void {}
  lineTo(): void {}
  rect(): void {}
  arc(): void {}
  fill(): void {
    this.ops.push(`fill:${this.fillStyle}`);
  }
  stroke(): void {
    this.ops.push(`stroke:${this.strokeStyle}:${this.lineWidth}`);
  }
  fillText(): void {}
  clip(): void {}
  drawImage(): void {}
}

describe('SimulationView', () => {
  it('renders grid, signals, previews and target colors in order', () => {
    const { railway } = make_line(6);
    railway.signals.set(new Pose(new Node(1, 0), new Direction(1, 0)));
    railway.signals.set(new Pose(new Node(4, 0), new Direction(1, 0)));
    const time = new Time();
    time.current_time = 0;
    const state = new SimulationState(time);
    const fake = new FakeContext();
    const renderer = new Renderer(
      fake as unknown as CanvasRenderingContext2D,
      1600,
      900,
    );
    const camera = new Camera(new Position(2, 0), 1600, 900);
    const view = new SimulationView(railway, state, renderer, camera);

    view.render(null);
    expect(fake.ops).toContain('stroke:rgb(200, 0, 0):1');
    expect(fake.ops.some((op) => op.startsWith('stroke:rgb(40, 40, 40)'))).toBe(
      true,
    );

    // Hovering a signal uses LIGHTBLUE; with shift it becomes automatic/filled.
    fake.ops = [];
    view.render(new Position(4, 0), false);
    expect(fake.ops).toContain('stroke:rgb(173, 216, 230):1');
    fake.ops = [];
    view.render(new Position(4, 0), true);
    expect(fake.ops).toContain('fill:rgb(173, 216, 230)');

    // Select the first signal, then hover the second: preview path is drawn.
    const signal_a = railway.signals.get(new Node(1, 0));
    state.selected_signal = signal_a;
    fake.ops = [];
    view.render(new Position(4, 0), false);
    expect(fake.ops).toContain('stroke:rgb(0, 255, 0):1');
    expect(fake.ops).toContain('stroke:rgb(0, 200, 0):1');
    expect(state.preview.path).toEqual([]);
  });
});
