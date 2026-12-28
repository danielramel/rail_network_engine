import { describe, expect, it, vi } from 'vitest';
import { Config } from '../src/core/config/config';
import { Camera } from '../src/core/graphics/camera';
import { Renderer } from '../src/core/graphics/renderer';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Direction } from '../src/core/models/geometry/direction';
import { Position } from '../src/core/models/geometry/position';
import { RailwaySystem } from '../src/core/models/railway/railway_system';
import { SetupMode } from '../src/modules/setup/setup_mode';
import { AppState } from '../src/shared/models/app_state';
import type {
  AppContext,
  InputRequestCallback,
} from '../src/shared/models/app_context';
import { FixedStepLoop } from '../src/shared/controllers/app_loop';
import {
  fetch_map_manifest,
  load_railway_from_text,
  load_railway_from_url,
  serialize_railway,
  type FetchLike,
  type SetupFileIO,
} from '../src/shared/ui/services/app_io';

function make_line(count: number): RailwaySystem {
  const railway = new RailwaySystem();
  const nodes = Array.from({ length: count }, (_, index) => new Node(index, 0));
  railway.graph_service.add_section(nodes, 120, Config.SHORT_SECTION_LENGTH);
  return railway;
}

function make_context(railway: RailwaySystem): AppContext & {
  alerts: string[];
  requests: Array<{ message: string; callback: InputRequestCallback }>;
} {
  const alerts: string[] = [];
  const requests: Array<{
    message: string;
    callback: InputRequestCallback;
  }> = [];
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
  files = new Map<string, string>();
  open_source: { path: string; text: string } | null = null;
  confirm_result: boolean | null = null;
  save_dialog_result: string | null | undefined = undefined;
  saved_dialogs = 0;
  writes: Array<{ path: string; data: string }> = [];

  async save_json_file(
    _title: string,
    data: string,
    suggested_name: string,
  ): Promise<string | null> {
    this.saved_dialogs += 1;
    if (this.save_dialog_result !== undefined) {
      if (this.save_dialog_result === null) {
        return null;
      }
      this.files.set(this.save_dialog_result, data);
      return this.save_dialog_result;
    }
    const path = `/virtual/${suggested_name}`;
    this.files.set(path, data);
    return path;
  }

  async write_existing_file(filepath: string, data: string): Promise<boolean> {
    if (!this.files.has(filepath)) {
      return false;
    }
    this.files.set(filepath, data);
    this.writes.push({ path: filepath, data });
    return true;
  }

  async open_json_file(
    _title: string,
  ): Promise<{ path: string; text: string } | null> {
    return this.open_source;
  }

  async confirm_unsaved_changes(
    _title: string,
    _message: string,
  ): Promise<boolean | null> {
    return this.confirm_result;
  }
}

describe('fixed-step accumulator', () => {
  it('accumulates fractional frames at 20 FPS', () => {
    const loop = new FixedStepLoop();
    expect(loop.step_ms).toBe(50);
    expect(loop.advance(49)).toBe(0);
    expect(loop.accumulator_ms).toBeCloseTo(49, 10);
    expect(loop.advance(1)).toBe(1);
    expect(loop.accumulator_ms).toBeCloseTo(0, 10);
    expect(loop.advance(100)).toBe(2);
    expect(loop.advance(25)).toBe(0);
    expect(loop.advance(25)).toBe(1);
  });

  it('clamps huge deltas and ignores non-positive deltas', () => {
    const loop = new FixedStepLoop(Config.FPS, 5);
    expect(loop.advance(10_000)).toBe(5);
    expect(loop.advance(0)).toBe(0);
    expect(loop.advance(-100)).toBe(0);
    expect(loop.advance(Number.NaN)).toBe(0);
    loop.reset();
    expect(loop.accumulator_ms).toBe(0);
    expect(loop.advance(50)).toBe(1);
  });

  it('uses frame timestamps and ignores the first frame delta', () => {
    const loop = new FixedStepLoop();
    expect(loop.frame(1000)).toBe(0);
    expect(loop.frame(1050)).toBe(1);
    expect(loop.frame(1100)).toBe(1);
    expect(loop.frame(1149)).toBe(0);
    expect(loop.frame(1150)).toBe(1);
  });
});

describe('JSON open/save', () => {
  it('serializes the exact railway to_dict shape and reloads cleanly', () => {
    const railway = make_line(4);
    railway.stations.add(new Node(0, 0), 'Alpha');
    railway.signals.set(new Pose(new Node(2, 0), new Direction(1, 0)));
    const expected = railway.to_dict();

    const text = serialize_railway(railway);
    expect(text).toBe(JSON.stringify(expected, null, 4));
    expect(JSON.parse(text)).toEqual(expected);
    expect(Object.keys(JSON.parse(text) as Record<string, unknown>)).toEqual([
      'graph',
      'station_repository',
      'signal_repository',
      'timetable_repository',
      'train_repository',
    ]);

    const reloaded = new RailwaySystem();
    load_railway_from_text(reloaded, text);
    expect(reloaded.is_saved).toBe(true);
    expect(reloaded.graph.nodes).toHaveLength(4);
    expect(reloaded.graph.edges).toHaveLength(3);
    expect(reloaded.stations.all()[0].name).toBe('Alpha');
    expect(reloaded.signals.all()).toHaveLength(1);
    expect(serialize_railway(reloaded)).toBe(text);
  });

  it('saves via SetupMode, updates filepath, marks saved and writes existing', async () => {
    const railway = make_line(2);
    const app_state = new AppState(() => undefined, null);
    const context = make_context(railway);
    const io = new MemoryIO();
    const setup = new SetupMode(
      app_state,
      railway,
      context,
      make_renderer(),
      io,
    );

    railway.mark_modified();
    expect(railway.is_saved).toBe(false);

    const saved = await setup.save(true);
    expect(saved).toBe(true);
    expect(io.saved_dialogs).toBe(1);
    expect(app_state.filepath).toBe('/virtual/railway.json');
    expect(railway.is_saved).toBe(true);
    const persisted = io.files.get('/virtual/railway.json');
    expect(persisted).toBeDefined();
    expect(JSON.parse(persisted as string)).toEqual(railway.to_dict());

    railway.graph_service.add_section(
      [new Node(2, 0), new Node(3, 0)],
      120,
      Config.SHORT_SECTION_LENGTH,
    );
    expect(railway.is_saved).toBe(false);
    const saved_without_dialog = await setup.save(false);
    expect(saved_without_dialog).toBe(true);
    expect(io.saved_dialogs).toBe(1);
    expect(io.writes).toHaveLength(1);
    expect(io.writes[0].path).toBe('/virtual/railway.json');
    expect(railway.is_saved).toBe(true);
  });

  it('cancels save and keeps state unchanged when the dialog is cancelled', async () => {
    const railway = make_line(2);
    const app_state = new AppState(() => undefined, null);
    const context = make_context(railway);
    const io = new MemoryIO();
    io.save_dialog_result = null;
    const setup = new SetupMode(
      app_state,
      railway,
      context,
      make_renderer(),
      io,
    );
    railway.mark_modified();

    expect(await setup.save(true)).toBe(false);
    expect(app_state.filepath).toBeNull();
    expect(railway.is_saved).toBe(false);
  });

  it('opens a document, resets current mode and reports load errors', async () => {
    const railway = make_line(2);
    const app_state = new AppState(() => undefined, '/virtual/existing.json');
    const context = make_context(railway);
    const io = new MemoryIO();
    const setup = new SetupMode(
      app_state,
      railway,
      context,
      make_renderer(),
      io,
    );

    const source = make_line(5);
    source.stations.add(new Node(1, 0), 'Source');
    io.open_source = {
      path: '/virtual/opened.json',
      text: serialize_railway(source),
    };
    io.confirm_result = false;
    railway.mark_modified();
    await setup.on_open();
    expect(app_state.filepath).toBe('/virtual/opened.json');
    expect(railway.graph.nodes).toHaveLength(5);
    expect(railway.stations.all()[0].name).toBe('Source');
    expect(railway.is_saved).toBe(true);

    io.open_source = { path: '/virtual/broken.json', text: '{not json' };
    await setup.on_open();
    expect(app_state.filepath).toBeNull();
    expect(context.alerts[context.alerts.length - 1]).toContain(
      'Failed to load file: /virtual/broken.json',
    );
    expect(context.alerts[context.alerts.length - 1]).toContain(
      'Issue with loading:',
    );
  });

  it('confirms unsaved changes on exit and supports save/discard/cancel', async () => {
    const railway = make_line(2);
    const exited: string[] = [];
    const app_state = new AppState(
      (filepath) => exited.push(filepath),
      '/virtual/map.json',
    );
    const context = make_context(railway);
    const io = new MemoryIO();
    const setup = new SetupMode(
      app_state,
      railway,
      context,
      make_renderer(),
      io,
    );
    railway.mark_modified();

    io.confirm_result = null;
    await setup.on_exit();
    expect(exited).toEqual([]);

    io.confirm_result = false;
    await setup.on_exit();
    expect(exited).toEqual(['/virtual/map.json']);

    io.confirm_result = true;
    io.files.set('/virtual/map.json', '');
    await setup.on_exit();
    expect(io.writes).toHaveLength(1);
    expect(railway.is_saved).toBe(true);
    expect(exited).toEqual(['/virtual/map.json', '/virtual/map.json']);
  });

  it('loads train state when setup mode is constructed', () => {
    const railway = make_line(2);
    const app_state = new AppState(() => undefined, null);
    const context = make_context(railway);
    const load_state = vi.spyOn(railway.trains, 'load_state');
    new SetupMode(app_state, railway, context, make_renderer(), new MemoryIO());
    expect(load_state).toHaveBeenCalledTimes(1);
  });
});

describe('map manifest fetch/load', () => {
  it('fetches the manifest and loads a map from its URL', async () => {
    const source = make_line(3);
    const document = JSON.parse(
      JSON.stringify(source.to_dict()),
    ) as Record<string, unknown>;
    const responses: Record<string, unknown> = {
      '/maps/index.json': [
        { name: 'demo.json', title: 'Demo', url: '/maps/demo.json' },
      ],
      '/maps/demo.json': document,
    };
    const requested: string[] = [];
    const fake_fetch: FetchLike = async (url: string) => {
      requested.push(url);
      const present = Object.prototype.hasOwnProperty.call(responses, url);
      return {
        ok: present,
        status: present ? 200 : 404,
        statusText: present ? 'OK' : 'Not Found',
        json: async () => responses[url],
      };
    };

    const manifest = await fetch_map_manifest(fake_fetch);
    expect(requested).toEqual(['/maps/index.json']);
    expect(manifest).toEqual([
      { name: 'demo.json', title: 'Demo', url: '/maps/demo.json' },
    ]);

    const railway = new RailwaySystem();
    await load_railway_from_url(railway, manifest[0].url, fake_fetch);
    expect(requested).toEqual(['/maps/index.json', '/maps/demo.json']);
    expect(railway.graph.nodes).toHaveLength(3);
    expect(railway.graph.edges).toHaveLength(2);
    expect(railway.is_saved).toBe(true);

    await expect(
      load_railway_from_url(railway, '/maps/missing.json', fake_fetch),
    ).rejects.toThrow('Failed to fetch map');
  });

  it('rejects non-ok and malformed manifests', async () => {
    const not_found: FetchLike = async () => ({
      ok: false,
      status: 404,
      json: async () => [],
    });
    await expect(fetch_map_manifest(not_found)).rejects.toThrow(
      'Failed to fetch map manifest',
    );

    const malformed: FetchLike = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ not: 'an array' }),
    });
    await expect(fetch_map_manifest(malformed)).rejects.toThrow(
      'Invalid map manifest',
    );
  });
});
