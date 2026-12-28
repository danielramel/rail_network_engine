import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Config } from '../src/core/config/config';
import { Color } from '../src/core/config/color';
import { color_from_speed } from '../src/shared/ui/services/color_from_speed';
import { EdgeAction } from '../src/shared/ui/enums/edge_action';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Rail } from '../src/core/models/rail';

interface NodeFixture {
  x: number;
  y: number;
  level: number;
}

interface ConfigFixture {
  config: Record<string, unknown>;
  colors: Record<string, [number, number, number]>;
  color_from_speed: Record<string, [number, number, number]>;
  edge_action_order: string[];
  rail_reverse: {
    edge: { a: NodeFixture; b: NodeFixture };
    length: number;
    speed: number;
  };
  time_control_modes: Record<string, number>;
}

const fixture = JSON.parse(
  readFileSync(
    fileURLToPath(new URL('../../MIGRATION/fixtures/config.json', import.meta.url)),
    'utf8',
  ),
) as ConfigFixture;

describe('Config', () => {
  it('matches every fixture constant', () => {
    for (const [key, expected] of Object.entries(fixture.config)) {
      const actual = (Config as unknown as Record<string, unknown>)[key];
      expect(actual, key).toBe(expected);
    }
  });
});

describe('Color', () => {
  it('matches every fixture color and lookup fallback', () => {
    for (const [name, expected] of Object.entries(fixture.colors)) {
      expect(Color.get(name), name).toEqual(expected);
      expect(Color.get(name.toLowerCase()), name).toEqual(expected);
      const direct = (Color as unknown as Record<string, unknown>)[name];
      expect(direct, name).toEqual(expected);
    }

    const fixtureNames = Object.keys(fixture.colors).sort();
    expect(Color.all()).toEqual(fixtureNames);
    expect(Color.get('not_a_color')).toEqual(fixture.colors.WHITE);
  });
});

describe('color_from_speed', () => {
  it('matches all fixture speeds including clamping', () => {
    for (const [speed, expected] of Object.entries(fixture.color_from_speed)) {
      expect(color_from_speed(Number(speed)), speed).toEqual(expected);
    }
  });
});

describe('EdgeAction', () => {
  it('matches fixture enum order and auto() values', () => {
    const names = Object.keys(EdgeAction).filter((key) => !/^\d+$/.test(key));
    expect(names).toEqual(fixture.edge_action_order);
    names.forEach((name, index) => {
      const value = EdgeAction[name as keyof typeof EdgeAction];
      expect(value, name).toBe(index + 1);
    });
  });
});

describe('Rail', () => {
  it('reverses its edge while keeping speed and length', () => {
    const rail = new Rail(new Edge(new Node(0, 0), new Node(1, 0)), 100, 50);
    const reversed = rail.reversed();
    expect({
      edge: reversed.edge.to_dict(),
      speed: reversed.speed,
      length: reversed.length,
    }).toEqual(fixture.rail_reverse);
    expect({
      edge: rail.edge.to_dict(),
      speed: rail.speed,
      length: rail.length,
    }).toEqual({
      ...fixture.rail_reverse,
      edge: {
        a: fixture.rail_reverse.edge.b,
        b: fixture.rail_reverse.edge.a,
      },
    });
  });
});

// Note: fixture.time_control_modes belongs to TimeControlMode in simulation_state.py,
// which is ported with the simulation module in phase 05.
void fixture.time_control_modes;
