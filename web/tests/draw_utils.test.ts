import { describe, expect, it } from 'vitest';
import { Color, type Rgb } from '../src/core/config/color';
import { Config } from '../src/core/config/config';
import { Camera } from '../src/core/graphics/camera';
import { IconLoader, icon_url } from '../src/core/graphics/icon_loader';
import {
  Renderer,
  configure_canvas,
  type RendererOptions,
} from '../src/core/graphics/renderer';
import { Direction } from '../src/core/models/geometry/direction';
import { Edge } from '../src/core/models/geometry/edge';
import { Node } from '../src/core/models/geometry/node';
import { Pose } from '../src/core/models/geometry/pose';
import { Position } from '../src/core/models/geometry/position';
import { Rail } from '../src/core/models/rail';
import type { RailwaySystem } from '../src/core/models/railway/railway_system';
import { Station } from '../src/core/models/station';
import { Train } from '../src/core/models/train';
import { TrainConfig } from '../src/core/models/train_config';
import { lighten, rgb, rgba } from '../src/lib/color';
import { edgeKey } from '../src/lib/values';
import { EdgeAction } from '../src/shared/ui/enums/edge_action';
import { draw_grid } from '../src/shared/ui/utils/grid';
import { draw_dashed_line, draw_dotted_line } from '../src/shared/ui/utils/lines';
import { draw_junction_node, draw_node } from '../src/shared/ui/utils/nodes';
import { ANGLE_MAP, draw_signal } from '../src/shared/ui/utils/signal';
import { draw_station } from '../src/shared/ui/utils/station';
import {
  draw_track,
  draw_tunnel,
} from '../src/shared/ui/utils/tracks';
import { draw_train, draw_train_car } from '../src/shared/ui/utils/train';

interface ContextState {
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  lineCap: CanvasLineCap;
  lineJoin: CanvasLineJoin;
  font: string;
  textAlign: CanvasTextAlign;
  textBaseline: CanvasTextBaseline;
  globalAlpha: number;
  globalCompositeOperation: GlobalCompositeOperation;
  imageSmoothingEnabled: boolean;
  imageSmoothingQuality: ImageSmoothingQuality;
}

interface RecordedOp {
  op: string;
  args: unknown[];
  state: ContextState;
}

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

  ops: RecordedOp[] = [];
  private state_stack: ContextState[] = [];

  private snapshot(): ContextState {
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

  private push(op: string, args: unknown[]): void {
    this.ops.push({ op, args, state: this.snapshot() });
  }

  save(): void {
    this.push('save', []);
    this.state_stack.push(this.snapshot());
  }

  restore(): void {
    this.push('restore', []);
    const previous = this.state_stack.pop();
    if (previous) {
      Object.assign(this, previous);
    }
  }

  setTransform(...args: number[]): void {
    this.push('setTransform', args);
  }

  clearRect(...args: number[]): void {
    this.push('clearRect', args);
  }

  fillRect(...args: number[]): void {
    this.push('fillRect', args);
  }

  strokeRect(...args: number[]): void {
    this.push('strokeRect', args);
  }

  beginPath(): void {
    this.push('beginPath', []);
  }

  closePath(): void {
    this.push('closePath', []);
  }

  moveTo(x: number, y: number): void {
    this.push('moveTo', [x, y]);
  }

  lineTo(x: number, y: number): void {
    this.push('lineTo', [x, y]);
  }

  rect(x: number, y: number, width: number, height: number): void {
    this.push('rect', [x, y, width, height]);
  }

  arc(cx: number, cy: number, radius: number, start: number, end: number): void {
    this.push('arc', [cx, cy, radius, start, end]);
  }

  clip(): void {
    this.push('clip', []);
  }

  fill(): void {
    this.push('fill', []);
  }

  stroke(): void {
    this.push('stroke', []);
  }

  fillText(text: string, x: number, y: number): void {
    this.push('fillText', [text, x, y]);
  }

  drawImage(image: unknown, x: number, y: number, width: number, height: number): void {
    this.push('drawImage', [image, x, y, width, height]);
  }
}

class FakeCanvas {
  width: number;
  height: number;
  context = new FakeContext();

  constructor(width = 0, height = 0) {
    this.width = width;
    this.height = height;
  }

  getContext(kind: string): FakeContext | null {
    return kind === '2d' ? this.context : null;
  }
}

function make_renderer(
  width = 1600,
  height = 900,
  options: RendererOptions = {},
): { ctx: FakeContext; renderer: Renderer } {
  const ctx = new FakeContext();
  const renderer = new Renderer(ctx as unknown as CanvasRenderingContext2D, width, height, options);
  return { ctx, renderer };
}

function make_camera(scale = 1, x = 0, y = 0): Camera {
  const camera = new Camera(new Position(0, 0), 1600, 900);
  camera.scale = scale;
  camera.x = x;
  camera.y = y;
  return camera;
}

function ops_of(ctx: FakeContext, op: string): RecordedOp[] {
  return ctx.ops.filter((entry) => entry.op === op);
}

interface StrokedPath {
  points: Array<[number, number]>;
  closed: boolean;
  state: ContextState;
}

function path_strokes(ctx: FakeContext): StrokedPath[] {
  const result: StrokedPath[] = [];
  let points: Array<[number, number]> = [];
  let closed = false;
  for (const entry of ctx.ops) {
    if (entry.op === 'beginPath') {
      points = [];
      closed = false;
    } else if (entry.op === 'moveTo' || entry.op === 'lineTo') {
      points.push([entry.args[0] as number, entry.args[1] as number]);
    } else if (entry.op === 'closePath') {
      closed = true;
    } else if (entry.op === 'stroke') {
      result.push({ points, closed, state: entry.state });
    }
  }
  return result;
}

function make_train(
  edges: Edge[],
  rail_lengths: number[],
  car_count = 2,
): Train {
  const rails = new Map<string, Rail>();
  edges.forEach((edge, index) => {
    rails.set(edgeKey(edge), new Rail(edge, 100, rail_lengths[index] ?? 100));
  });
  const railway = {
    graph: {
      get_rail: (edge: Edge): Rail => {
        const rail = rails.get(edgeKey(edge));
        if (!rail) {
          throw new Error('missing rail for edge');
        }
        return rail;
      },
    },
  } as unknown as RailwaySystem;
  return new Train(edges, railway, new TrainConfig(car_count));
}

describe('color helpers', () => {
  it('formats rgb/rgba tuples and lightens like the Python reference', () => {
    expect(rgb(Color.RED)).toBe('rgb(200, 0, 0)');
    expect(rgba(Color.RED, 0.5)).toBe('rgba(200, 0, 0, 0.5)');
    expect(lighten(Color.ORANGE)).toEqual([255, 237, 204]);
  });
});

describe('Renderer', () => {
  it('handles canvas DPR setup once at init, in logical coordinates', () => {
    const canvas = new FakeCanvas();
    const context = configure_canvas(
      canvas as unknown as HTMLCanvasElement,
      1600,
      900,
      2,
    );
    expect(canvas.width).toBe(3200);
    expect(canvas.height).toBe(1800);
    expect(context).toBe(canvas.context);
    expect(ops_of(canvas.context, 'setTransform')[0].args).toEqual([2, 0, 0, 2, 0, 0]);

    const canvas2 = new FakeCanvas();
    const renderer = Renderer.from_canvas(
      canvas2 as unknown as HTMLCanvasElement,
      1600,
      900,
      1.5,
    );
    expect(renderer.width).toBe(1600);
    expect(renderer.height).toBe(900);
    expect(renderer.get_size()).toEqual([1600, 900]);
    expect(canvas2.width).toBe(2400);
    expect(canvas2.height).toBe(1350);
    expect(ops_of(canvas2.context, 'setTransform')[0].args).toEqual([1.5, 0, 0, 1.5, 0, 0]);
  });

  it('supports fill/clear, clip, alpha overlay and polygon primitives', () => {
    const { ctx, renderer } = make_renderer();
    renderer.clear();
    renderer.fill(Color.RED);
    expect(ops_of(ctx, 'clearRect')[0].args).toEqual([0, 0, 1600, 900]);
    const fill_rect = ops_of(ctx, 'fillRect')[0];
    expect(fill_rect.args).toEqual([0, 0, 1600, 900]);
    expect(fill_rect.state.fillStyle).toBe(rgb(Color.RED));

    renderer.save();
    renderer.clip(10, 20, 30, 40);
    renderer.restore();
    expect(ops_of(ctx, 'rect')[0].args).toEqual([10, 20, 30, 40]);
    expect(ops_of(ctx, 'clip').length).toBe(1);
    expect(ops_of(ctx, 'save').length).toBe(1);
    expect(ops_of(ctx, 'restore').length).toBe(1);

    renderer.alpha_overlay(Color.BLACK, 0.5, 0, 0, 100, 50);
    const overlay = ops_of(ctx, 'fillRect')[1];
    expect(overlay.args).toEqual([0, 0, 100, 50]);
    expect(overlay.state.globalAlpha).toBe(0.5);
    expect(overlay.state.fillStyle).toBe(rgb(Color.BLACK));
    expect(ctx.globalAlpha).toBe(1);

    renderer.draw_polyline(
      [
        [0, 0],
        [10, 10],
        [20, 0],
      ],
      Color.CYAN,
      3,
      true,
    );
    const polyline = path_strokes(ctx)[0];
    expect(polyline.points).toEqual([
      [0, 0],
      [10, 10],
      [20, 0],
    ]);
    expect(polyline.closed).toBe(true);
    expect(polyline.state.strokeStyle).toBe(rgb(Color.CYAN));
    expect(polyline.state.lineWidth).toBe(3);

    renderer.draw_rect(1, 2, 3, 4, Color.RED, 2);
    const outline_rect = ops_of(ctx, 'strokeRect')[0];
    expect(outline_rect.args).toEqual([1, 2, 3, 4]);
    expect(outline_rect.state.lineWidth).toBe(2);
    expect(outline_rect.state.strokeStyle).toBe(rgb(Color.RED));

    renderer.draw_circle(5, 6, 7, Color.GREEN);
    const circle_fill = ops_of(ctx, 'fill')[0];
    expect(circle_fill.state.fillStyle).toBe(rgb(Color.GREEN));
    expect(ops_of(ctx, 'arc')[0].args.slice(0, 3)).toEqual([5, 6, 7]);
  });

  it('sets font family/size/weight and center alignment for text', () => {
    const { ctx, renderer } = make_renderer();
    renderer.draw_text('A', 1, 2, Color.WHITE, {
      size: 14,
      family: 'monospace',
      weight: 'bold',
      align: 'right',
      baseline: 'top',
    });
    const text = ops_of(ctx, 'fillText')[0];
    expect(text.args).toEqual(['A', 1, 2]);
    expect(text.state.font).toBe('bold 14px monospace');
    expect(text.state.textAlign).toBe('right');
    expect(text.state.textBaseline).toBe('top');

    renderer.draw_text_centered('B', 5, 6, Color.BLUE, { size: 12 });
    const centered = ops_of(ctx, 'fillText')[1];
    expect(centered.args).toEqual(['B', 5, 6]);
    expect(centered.state.font).toBe('normal 12px sans-serif');
    expect(centered.state.textAlign).toBe('center');
    expect(centered.state.textBaseline).toBe('middle');
  });

  it('caches image URLs and toggles smooth scaling', () => {
    let created = 0;
    const fake_image = {
      complete: true,
      naturalWidth: 16,
      naturalHeight: 16,
    } as unknown as HTMLImageElement;
    const { ctx, renderer } = make_renderer(1600, 900, {
      create_image: () => {
        created += 1;
        return fake_image;
      },
    });

    expect(renderer.draw_image_url('/icons/a.png', 1, 2, 8, 8, true)).toBe(true);
    expect(renderer.draw_image_url('/icons/a.png', 3, 4, 8, 8, false)).toBe(true);
    expect(created).toBe(1);

    const draws = ops_of(ctx, 'drawImage');
    expect(draws.length).toBe(2);
    expect(draws[0].args.slice(1)).toEqual([1, 2, 8, 8]);
    expect(draws[0].state.imageSmoothingEnabled).toBe(true);
    expect(draws[0].state.imageSmoothingQuality).toBe('high');
    expect(draws[1].args.slice(1)).toEqual([3, 4, 8, 8]);
    expect(draws[1].state.imageSmoothingEnabled).toBe(false);
    expect(draws[1].state.imageSmoothingQuality).toBe('low');
  });

  it('does not draw unloaded images', () => {
    const unloaded = {
      complete: false,
      naturalWidth: 0,
    } as unknown as HTMLImageElement;
    const { ctx, renderer } = make_renderer(1600, 900, {
      create_image: () => unloaded,
    });
    expect(renderer.draw_image_url('/icons/a.png', 0, 0, 8, 8)).toBe(false);
    expect(ops_of(ctx, 'drawImage').length).toBe(0);
  });
});

describe('draw_grid', () => {
  it('draws visible vertical/horizontal antialiased grid lines', () => {
    const { ctx, renderer } = make_renderer(1600, 900);
    draw_grid(renderer, make_camera(1, 0, 0));
    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(64);

    const vertical = strokes.filter((stroke) => stroke.state.strokeStyle === 'rgb(40, 40, 40)');
    const horizontal = strokes.filter(
      (stroke) => stroke.state.strokeStyle === 'rgb(60, 60, 60)',
    );
    expect(vertical.length).toBe(41);
    expect(horizontal.length).toBe(23);
    expect(vertical[0].points).toEqual([
      [0, 0],
      [0, 900],
    ]);
    expect(vertical[40].points).toEqual([
      [1600, 0],
      [1600, 900],
    ]);
    expect(horizontal[0].points).toEqual([
      [0, 0],
      [1600, 0],
    ]);
    expect(horizontal[22].points).toEqual([
      [0, 880],
      [1600, 880],
    ]);
  });
});

describe('draw_track', () => {
  const camera = make_camera(1, 0, 0);
  const edge = new Edge(new Node(0, 0), new Node(1, 0));

  it('draws SPEED/NO_SPEED/BULLDOZE/LOCKED/PREVIEW rail actions with expected colors', () => {
    const cases: Array<[EdgeAction, Rgb, number | null]> = [
      [EdgeAction.NO_SPEED, Color.WHITE, null],
      [EdgeAction.BULLDOZE, Color.RED, null],
      [EdgeAction.INVALID_TRAIN_PLACEMENT, Color.RED, null],
      [EdgeAction.LOCKED, Color.LIME, null],
      [EdgeAction.LOCKED_PREVIEW, Color.GREEN, null],
      [EdgeAction.SPEED, [127, 182, 100], 100],
    ];
    for (const [action, expected_color, speed] of cases) {
      const { ctx, renderer } = make_renderer();
      draw_track(renderer, edge, camera, action, Config.SHORT_SECTION_LENGTH, speed);
      const strokes = path_strokes(ctx);
      expect(strokes.length, EdgeAction[action]).toBe(1);
      expect(strokes[0].points).toEqual([
        [0, 0],
        [40, 0],
      ]);
      expect(strokes[0].state.strokeStyle, EdgeAction[action]).toBe(rgb(expected_color));
      expect(strokes[0].state.lineWidth, EdgeAction[action]).toBe(2);
    }
  });

  it('draws platform actions as two offset perpendicular lines', () => {
    const cases: Array<[EdgeAction, Rgb]> = [
      [EdgeAction.PLATFORM, Color.PURPLE],
      [EdgeAction.PLATFORM_SELECTED, Color.LIGHTBLUE],
      [EdgeAction.PLATFORM_PREVIEW, Color.GREEN],
      [EdgeAction.INVALID_PLATFORM, Color.RED],
      [EdgeAction.LOCKED_PLATFORM, Color.LIME],
    ];
    for (const [action, expected_color] of cases) {
      const { ctx, renderer } = make_renderer();
      draw_track(renderer, edge, camera, action, Config.SHORT_SECTION_LENGTH);
      const strokes = path_strokes(ctx);
      expect(strokes.length, EdgeAction[action]).toBe(2);
      expect(strokes[0].points).toEqual([
        [0, 2],
        [40, 2],
      ]);
      expect(strokes[1].points).toEqual([
        [0, -2],
        [40, -2],
      ]);
      expect(strokes[0].state.strokeStyle).toBe(rgb(expected_color));
      expect(strokes[1].state.strokeStyle).toBe(rgb(expected_color));
      expect(strokes[0].state.lineWidth).toBe(1);
      expect(strokes[1].state.lineWidth).toBe(1);
    }
  });

  it('draws LONG_SECTION_LENGTH as two dotted dashes', () => {
    const { ctx, renderer } = make_renderer();
    draw_track(renderer, edge, camera, EdgeAction.NO_SPEED, Config.LONG_SECTION_LENGTH);
    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(2);
    expect(strokes[0].points).toEqual([
      [4, 0],
      [16, 0],
    ]);
    expect(strokes[1].points).toEqual([
      [24, 0],
      [36, 0],
    ]);
    expect(strokes[0].state.strokeStyle).toBe(rgb(Color.WHITE));
    expect(strokes[0].state.lineWidth).toBe(2);
  });

  it('draws tunnel edges as evenly spaced dots', () => {
    const { ctx, renderer } = make_renderer();
    const tunnel_edge = new Edge(new Node(0, 0, 1), new Node(1, 0, 1));
    draw_track(
      renderer,
      tunnel_edge,
      camera,
      EdgeAction.NO_SPEED,
      Config.SHORT_SECTION_LENGTH,
    );
    const fills = ops_of(ctx, 'fill');
    expect(fills.length).toBe(5);
    expect(fills.every((entry) => entry.state.fillStyle === rgb(Color.WHITE))).toBe(true);
    expect(
      ops_of(ctx, 'arc').map((entry) => entry.args.slice(0, 3)),
    ).toEqual([
      [0, 0, 1],
      [10, 0, 1],
      [20, 0, 1],
      [30, 0, 1],
      [40, 0, 1],
    ]);

    const { ctx: empty_ctx, renderer: empty_renderer } = make_renderer();
    draw_tunnel(
      empty_renderer,
      [new Position(5, 5), new Position(5, 5)],
      Color.WHITE,
      Config.SHORT_SECTION_LENGTH,
    );
    expect(ops_of(empty_ctx, 'fill').length).toBe(0);
  });

  it('throws for unsupported section lengths and missing SPEED color', () => {
    const { renderer } = make_renderer();
    expect(() =>
      draw_track(renderer, edge, camera, EdgeAction.NO_SPEED, 123),
    ).toThrow(/not implemented/);
    expect(() =>
      draw_track(renderer, edge, camera, EdgeAction.SPEED, Config.SHORT_SECTION_LENGTH),
    ).toThrow(TypeError);
  });
});

describe('draw_node / draw_junction_node', () => {
  it('draws node outer/inner circles with clamped radii', () => {
    const { ctx, renderer } = make_renderer();
    draw_node(renderer, new Node(1, 2), make_camera(2, 0, 0), Color.ORANGE);
    const arcs = ops_of(ctx, 'arc');
    expect(arcs.length).toBe(2);
    expect(arcs[0].args.slice(0, 3)).toEqual([80, 160, 12]);
    expect(arcs[1].args.slice(0, 3)).toEqual([80, 160, 6]);
    const fills = ops_of(ctx, 'fill');
    expect(fills[0].state.fillStyle).toBe(rgb(Color.ORANGE));
    expect(fills[1].state.fillStyle).toBe(rgb(Color.BLACK));
  });

  it('draws smaller junction markers with default white outer color', () => {
    const { ctx, renderer } = make_renderer();
    draw_junction_node(renderer, new Node(1, 2), make_camera(2, 0, 0));
    const arcs = ops_of(ctx, 'arc');
    expect(arcs.length).toBe(2);
    expect(arcs[0].args.slice(0, 3)).toEqual([80, 160, 4]);
    expect(arcs[1].args.slice(0, 3)).toEqual([80, 160, 2]);
    expect(ops_of(ctx, 'fill')[0].state.fillStyle).toBe(rgb(Color.WHITE));
    expect(ops_of(ctx, 'fill')[1].state.fillStyle).toBe(rgb(Color.BLACK));
  });
});

describe('draw_dotted_line / draw_dashed_line', () => {
  it('draws dotted line dots and skips equal endpoints', () => {
    const camera = make_camera(1, 0, 0);
    const { ctx, renderer } = make_renderer();
    draw_dotted_line(renderer, new Position(0, 0), new Position(1, 0), camera, Color.CYAN);
    const fills = ops_of(ctx, 'fill');
    expect(fills.length).toBe(4);
    expect(
      ops_of(ctx, 'arc').map((entry) => entry.args.slice(0, 3)),
    ).toEqual([
      [0, 0, 1],
      [10, 0, 1],
      [20, 0, 1],
      [30, 0, 1],
    ]);
    expect(fills.every((entry) => entry.state.fillStyle === rgb(Color.CYAN))).toBe(true);

    const { ctx: empty_ctx, renderer: empty_renderer } = make_renderer();
    draw_dotted_line(
      empty_renderer,
      new Position(2, 2),
      new Position(2, 2),
      camera,
      Color.CYAN,
    );
    expect(ops_of(empty_ctx, 'fill').length).toBe(0);
  });

  it('draws dashed lines with integer dash geometry and width from camera scale', () => {
    const camera = make_camera(2, 0, 0);
    const { ctx, renderer } = make_renderer();
    draw_dashed_line(renderer, new Position(0, 0), new Position(1, 0), camera, Color.WHITE);
    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(10);
    expect(strokes[0].points).toEqual([
      [2, 0],
      [6, 0],
    ]);
    expect(strokes[9].points).toEqual([
      [74, 0],
      [78, 0],
    ]);
    expect(strokes[0].state.strokeStyle).toBe(rgb(Color.WHITE));
    expect(strokes[0].state.lineWidth).toBe(1);
  });
});

describe('draw_signal', () => {
  it('draws a black-filled, colored-outline signal triangle by default', () => {
    const { ctx, renderer } = make_renderer();
    const camera = make_camera(1, 0, 0);
    const alignment = new Pose(new Node(2, 3), new Direction(0, 1));
    draw_signal(renderer, alignment, camera);

    const fills = ops_of(ctx, 'fill');
    expect(fills.length).toBe(1);
    expect(fills[0].state.fillStyle).toBe(rgb(Color.BLACK));
    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(1);
    expect(strokes[0].closed).toBe(true);
    expect(strokes[0].points.length).toBe(3);
    expect(strokes[0].state.strokeStyle).toBe(rgb(Color.WHITE));
    expect(strokes[0].state.lineWidth).toBe(1);
    // direction (0,1) rotated by 180 degrees points the triangle downward
    expect(strokes[0].points[0][0]).toBeCloseTo(80, 6);
    expect(strokes[0].points[0][1]).toBeCloseTo(140, 6);
    expect(ANGLE_MAP['0,1']).toBe(0);
  });

  it('draws a filled colored signal for automatic signals', () => {
    const { ctx, renderer } = make_renderer();
    const camera = make_camera(1, 0, 0);
    const alignment = new Pose(new Node(2, 3), new Direction(1, 0));
    draw_signal(renderer, alignment, camera, Color.GREEN, true);
    const fills = ops_of(ctx, 'fill');
    expect(fills.length).toBe(1);
    expect(fills[0].state.fillStyle).toBe(rgb(Color.GREEN));
    expect(path_strokes(ctx).length).toBe(0);
  });
});

describe('draw_station', () => {
  it('draws a black filled station rect, colored outline and centered label', () => {
    const { ctx, renderer } = make_renderer();
    const station = new Station('Test Station', new Node(10, 5), 1);
    draw_station(renderer, station, make_camera(1, 0, 0));

    const fill_rects = ops_of(ctx, 'fillRect');
    expect(fill_rects.length).toBe(1);
    expect(fill_rects[0].args).toEqual([280, 180, 240, 40]);
    expect(fill_rects[0].state.fillStyle).toBe(rgb(Color.BLACK));

    const stroke_rects = ops_of(ctx, 'strokeRect');
    expect(stroke_rects.length).toBe(1);
    expect(stroke_rects[0].args).toEqual([280, 180, 240, 40]);
    expect(stroke_rects[0].state.strokeStyle).toBe(rgb(Color.PURPLE));
    expect(stroke_rects[0].state.lineWidth).toBe(3);

    const texts = ops_of(ctx, 'fillText');
    expect(texts.length).toBe(1);
    expect(texts[0].args).toEqual(['Test Station', 400, 200]);
    expect(texts[0].state.fillStyle).toBe(rgb(Color.PURPLE));
    expect(texts[0].state.font).toBe('normal 24px sans-serif');
    expect(texts[0].state.textAlign).toBe('center');
    expect(texts[0].state.textBaseline).toBe('middle');
  });

  it('uses Python half-to-even rounding for the outline width', () => {
    const { ctx, renderer } = make_renderer();
    const station = new Station('Round', new Node(10, 5), 1);
    draw_station(renderer, station, make_camera(1.5, 0, 0));
    expect(ops_of(ctx, 'strokeRect')[0].state.lineWidth).toBe(4);
  });
});

describe('draw_train', () => {
  const camera = make_camera(1, 0, 0);
  const edge1 = new Edge(new Node(0, 0), new Node(1, 0));

  it('draws cars along occupied rails with expected width and color', () => {
    const train = make_train([edge1], [100], 2);
    expect(train._path_distance).toBe(45);
    const { ctx, renderer } = make_renderer();
    draw_train(renderer, train, camera, Color.ORANGE);

    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(2);
    expect(strokes[0].points[0][0]).toBeCloseTo(18, 9);
    expect(strokes[0].points[0][1]).toBe(0);
    expect(strokes[0].points[1][0]).toBeCloseTo(28, 9);
    expect(strokes[1].points[0][0]).toBeCloseTo(30, 9);
    expect(strokes[1].points[1][0]).toBeCloseTo(40, 9);
    expect(strokes[0].state.strokeStyle).toBe(rgb(Color.ORANGE));
    expect(strokes[1].state.strokeStyle).toBe(rgb(Color.ORANGE));
    expect(strokes[0].state.lineWidth).toBe(13);
  });

  it('applies the lighten flag and blue locomotive difference', () => {
    const train = make_train([edge1], [100], 2);
    const lightened = make_renderer();
    draw_train(lightened.renderer, train, camera, Color.ORANGE, true, false);
    const lightened_strokes = path_strokes(lightened.ctx);
    expect(lightened_strokes.length).toBe(2);
    expect(lightened_strokes[0].state.strokeStyle).toBe(rgb(lighten(Color.ORANGE)));
    expect(lightened_strokes[1].state.strokeStyle).toBe(rgb(lighten(Color.ORANGE)));

    const locomotive = make_renderer();
    draw_train(locomotive.renderer, train, camera, Color.ORANGE, false, true);
    const locomotive_strokes = path_strokes(locomotive.ctx);
    expect(locomotive_strokes.length).toBe(2);
    expect(locomotive_strokes[0].state.strokeStyle).toBe(rgb(Color.ORANGE));
    expect(locomotive_strokes[1].state.strokeStyle).toBe(rgb(Color.BLUE));
  });

  it('splits a car across rail boundaries using the remainder branch', () => {
    const edge2 = new Edge(new Node(1, 0), new Node(2, 0));
    const train = make_train([edge1, edge2], [100, 100], 2);
    train._path_distance = 90;
    train._occupied_edge_count_cache = null;
    const { ctx, renderer } = make_renderer();
    draw_train(renderer, train, camera, Color.ORANGE);

    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(3);
    expect(strokes[0].points[0][0]).toBeCloseTo(36, 9);
    expect(strokes[0].points[1][0]).toBeCloseTo(40, 9);
    expect(strokes[1].points[0][0]).toBeCloseTo(40, 9);
    expect(strokes[1].points[1][0]).toBeCloseTo(46, 9);
    expect(strokes[2].points[0][0]).toBeCloseTo(48, 9);
    expect(strokes[2].points[1][0]).toBeCloseTo(58, 9);
  });

  it('clamps car segments and skips segments no longer than 0.01', () => {
    const { ctx, renderer } = make_renderer();
    const node_a = new Node(0, 0);
    const node_b = new Node(1, 0);
    draw_train_car(renderer, node_a, node_b, camera, Color.MAGENTA, -0.5, 1.5, false);
    const strokes = path_strokes(ctx);
    expect(strokes.length).toBe(1);
    expect(strokes[0].points[0][0]).toBeCloseTo(0, 9);
    expect(strokes[0].points[1][0]).toBeCloseTo(40, 9);
    expect(strokes[0].state.strokeStyle).toBe(rgb(Color.MAGENTA));

    draw_train_car(renderer, node_a, node_b, camera, Color.MAGENTA, 0, 0.005, false);
    expect(path_strokes(ctx).length).toBe(1);
  });
});

describe('IconLoader', () => {
  it('normalizes icon paths to synced /icons URLs', () => {
    expect(icon_url('src/assets/icons/construction/rail.png')).toBe(
      '/icons/construction/rail.png',
    );
    expect(icon_url('/icons/simulation/play.png')).toBe('/icons/simulation/play.png');
    expect(icon_url('icons/open.png')).toBe('/icons/open.png');
  });

  it('scales, tints white and caches by path ignoring later size changes', () => {
    const requested_urls: string[] = [];
    const canvases: FakeCanvas[] = [];
    const fake_image = {
      complete: true,
      naturalWidth: 32,
      naturalHeight: 32,
    } as unknown as HTMLImageElement;

    const loader = new IconLoader({
      create_image: (url) => {
        requested_urls.push(url);
        return fake_image;
      },
      create_canvas: (width, height) => {
        const canvas = new FakeCanvas(width, height);
        canvases.push(canvas);
        return canvas as unknown as HTMLCanvasElement;
      },
    });

    const first = loader.get_icon('src/assets/icons/construction/rail.png', 40);
    expect(first.url).toBe('/icons/construction/rail.png');
    expect(first.size).toBe(32);
    expect(first.ready).toBe(true);
    expect(first.tinted).toBe(canvases[0]);
    expect(requested_urls.length).toBe(1);
    expect(canvases.length).toBe(1);
    expect(canvases[0].width).toBe(32);
    expect(canvases[0].height).toBe(32);

    const tint_ctx = canvases[0].context;
    const drawn = ops_of(tint_ctx, 'drawImage')[0];
    expect(drawn.args.slice(1)).toEqual([0, 0, 32, 32]);
    const white_fill = ops_of(tint_ctx, 'fillRect')[0];
    expect(white_fill.args).toEqual([0, 0, 32, 32]);
    expect(white_fill.state.fillStyle).toBe('rgb(255, 255, 255)');
    expect(white_fill.state.globalCompositeOperation).toBe('source-in');

    const second = loader.get_icon('src/assets/icons/construction/rail.png', 999);
    expect(second).toBe(first);
    expect(requested_urls.length).toBe(1);
  });

  it('is a singleton via get_instance', () => {
    IconLoader.reset_instance();
    expect(IconLoader.get_instance()).toBe(IconLoader.get_instance());
    IconLoader.reset_instance();
  });
});
