import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Camera } from '../src/core/graphics/camera';
import { Position } from '../src/core/models/geometry/position';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';

interface CameraFixture {
  after_drag_update: { x: number; y: number };
  after_reset: { is_reset: boolean; scale: number; x: number; y: number };
  after_zoom_in: { scale: number; x: number; y: number };
  after_zoom_out: { scale: number; x: number; y: number };
  factor_5: number;
  initial: { reset_x: number; reset_y: number; scale: number; x: number; y: number };
  screen_to_world_400_300: { x: number; y: number };
  stop_drag_far: boolean;
  stop_drag_near: boolean;
  world_to_screen_10_10: { x: number; y: number };
  world_to_screen_11_12: { x: number; y: number };
}

interface InteractionFixture {
  camera: CameraFixture;
}

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/interaction.json', import.meta.url)),
    'utf8',
  ),
) as InteractionFixture;

const expected = fixture.camera;

function expectClose(actual: unknown, wanted: unknown, path = '$'): void {
  if (typeof wanted === 'number') {
    expect(typeof actual, `${path} type`).toBe('number');
    expect(Math.abs((actual as number) - wanted), `${path} value`).toBeLessThanOrEqual(1e-9);
    return;
  }
  if (wanted !== null && typeof wanted === 'object') {
    expect(actual !== null && typeof actual === 'object', `${path} is object`).toBe(true);
    const actualObject = actual as Record<string, unknown>;
    const wantedObject = wanted as Record<string, unknown>;
    expect(Object.keys(actualObject).sort(), `${path} keys`).toEqual(
      Object.keys(wantedObject).sort(),
    );
    for (const key of Object.keys(wantedObject)) {
      expectClose(actualObject[key], wantedObject[key], `${path}.${key}`);
    }
    return;
  }
  expect(actual, path).toBe(wanted);
}

describe('Camera', () => {
  it('matches initial state, transforms and zoom/drag/reset fixture', () => {
    const camera = new Camera(new Position(10, 10), 1600, 900);

    expectClose(
      {
        reset_x: camera.reset_x,
        reset_y: camera.reset_y,
        scale: camera.scale,
        x: camera.x,
        y: camera.y,
      },
      expected.initial,
      'initial',
    );

    const world = camera.screen_to_world(new Position(400, 300));
    expectClose({ x: world.x, y: world.y }, expected.screen_to_world_400_300, 'screen_to_world');

    const screen10 = camera.world_to_screen(new Position(10, 10));
    expectClose(
      { x: screen10.x, y: screen10.y },
      expected.world_to_screen_10_10,
      'world_to_screen_10_10',
    );
    const screen11 = camera.world_to_screen(new Node(11, 12));
    expectClose(
      { x: screen11.x, y: screen11.y },
      expected.world_to_screen_11_12,
      'world_to_screen_11_12',
    );

    expectClose(camera.factor(5), expected.factor_5, 'factor_5');

    const edge = new Edge(new Node(0, 0), new Node(1, 0));
    const [screenA, screenB] = camera.world_to_screen_edge(edge);
    expectClose(
      { a: { x: screenA.x, y: screenA.y }, b: { x: screenB.x, y: screenB.y } },
      { a: { x: 640, y: 290 }, b: { x: 656, y: 290 } },
      'world_to_screen_edge',
    );

    camera.zoom(new Position(800, 450), 1);
    expectClose(
      { scale: camera.scale, x: camera.x, y: camera.y },
      expected.after_zoom_in,
      'after_zoom_in',
    );

    camera.zoom(new Position(123, 456), -1);
    expectClose(
      { scale: camera.scale, x: camera.x, y: camera.y },
      expected.after_zoom_out,
      'after_zoom_out',
    );

    camera.start_drag(new Position(100, 100));
    camera.update_drag(new Position(140, 110));
    expectClose(
      { x: camera.x, y: camera.y },
      expected.after_drag_update,
      'after_drag_update',
    );

    expect(camera.stop_drag(new Position(100, 100))).toBe(expected.stop_drag_near);
    expect(camera.stop_drag(new Position(103, 103))).toBe(expected.stop_drag_far);
    expect(camera.stop_drag(new Position(110, 100))).toBe(false);

    camera.reset();
    expectClose(
      { is_reset: camera.is_reset(), scale: camera.scale, x: camera.x, y: camera.y },
      expected.after_reset,
      'after_reset',
    );
  });
});
