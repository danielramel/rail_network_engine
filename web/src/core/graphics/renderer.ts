import type { Rgb } from '../config/color';
import { rgb } from '../../lib/color';

export const LOGICAL_WIDTH = 1600;
export const LOGICAL_HEIGHT = 900;

export type Point2 = readonly [number, number];

export interface TextOptions {
  size?: number;
  family?: string;
  weight?: string;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
}

export interface RendererOptions {
  create_image?: (url: string) => HTMLImageElement;
}

/**
 * Apply the device pixel ratio to a canvas backing store once, then keep all
 * drawing in fixed logical coordinates (world -> screen is done by Camera).
 */
export function configure_canvas(
  canvas: HTMLCanvasElement,
  logical_width = LOGICAL_WIDTH,
  logical_height = LOGICAL_HEIGHT,
  dpr?: number,
): CanvasRenderingContext2D | null {
  const ratio =
    dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  canvas.width = Math.round(logical_width * ratio);
  canvas.height = Math.round(logical_height * ratio);
  const context = canvas.getContext('2d');
  if (context) {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  return context;
}

/**
 * Thin Canvas 2D wrapper mirroring the pygame drawing primitives used by the
 * desktop reference. Coordinates and sizes are always logical (1600x900)
 * pixels; the DPR transform is installed exclusively by configure_canvas().
 */
export class Renderer {
  readonly context: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;

  private readonly _create_image?: (url: string) => HTMLImageElement;
  private readonly _images = new Map<string, HTMLImageElement>();

  constructor(
    context: CanvasRenderingContext2D,
    width = LOGICAL_WIDTH,
    height = LOGICAL_HEIGHT,
    options: RendererOptions = {},
  ) {
    this.context = context;
    this.width = width;
    this.height = height;
    this._create_image = options.create_image;
  }

  static from_canvas(
    canvas: HTMLCanvasElement,
    logical_width = LOGICAL_WIDTH,
    logical_height = LOGICAL_HEIGHT,
    dpr?: number,
    options: RendererOptions = {},
  ): Renderer {
    const context = configure_canvas(canvas, logical_width, logical_height, dpr);
    if (!context) {
      throw new Error('Canvas 2D context is unavailable');
    }
    return new Renderer(context, logical_width, logical_height, options);
  }

  get_size(): [number, number] {
    return [this.width, this.height];
  }

  clear(): void {
    this.context.clearRect(0, 0, this.width, this.height);
  }

  fill(color: Rgb, x = 0, y = 0, width = this.width, height = this.height): void {
    this.context.fillStyle = rgb(color);
    this.context.fillRect(x, y, width, height);
  }

  save(): void {
    this.context.save();
  }

  restore(): void {
    this.context.restore();
  }

  clip(x: number, y: number, width: number, height: number): void {
    this.context.beginPath();
    this.context.rect(x, y, width, height);
    this.context.clip();
  }

  clip_polygon(points: readonly Point2[]): void {
    if (points.length === 0) {
      return;
    }
    this.context.beginPath();
    this.context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      this.context.lineTo(points[i][0], points[i][1]);
    }
    this.context.closePath();
    this.context.clip();
  }

  alpha_overlay(
    color: Rgb,
    alpha: number,
    x = 0,
    y = 0,
    width = this.width,
    height = this.height,
  ): void {
    this.context.save();
    this.context.globalAlpha = alpha;
    this.context.fillStyle = rgb(color);
    this.context.fillRect(x, y, width, height);
    this.context.restore();
  }

  draw_aaline(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: Rgb,
    width = 1,
  ): void {
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = width;
    this.context.lineCap = 'round';
    this.context.lineJoin = 'round';
    this.context.beginPath();
    this.context.moveTo(x1, y1);
    this.context.lineTo(x2, y2);
    this.context.stroke();
  }

  draw_line(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: Rgb,
    width = 1,
  ): void {
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = width;
    this.context.lineCap = 'butt';
    this.context.lineJoin = 'miter';
    this.context.beginPath();
    this.context.moveTo(x1, y1);
    this.context.lineTo(x2, y2);
    this.context.stroke();
  }

  draw_polyline(
    points: readonly Point2[],
    color: Rgb,
    width = 1,
    closed = false,
    antialiased = true,
  ): void {
    if (points.length === 0) {
      return;
    }
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = width;
    this.context.lineCap = antialiased ? 'round' : 'butt';
    this.context.lineJoin = 'round';
    this.context.beginPath();
    this.context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      this.context.lineTo(points[i][0], points[i][1]);
    }
    if (closed) {
      this.context.closePath();
    }
    this.context.stroke();
  }

  draw_rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: Rgb,
    line_width = 0,
  ): void {
    if (line_width === 0) {
      this.context.fillStyle = rgb(color);
      this.context.fillRect(x, y, width, height);
      return;
    }
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = line_width;
    this.context.lineJoin = 'miter';
    this.context.strokeRect(x, y, width, height);
  }

  draw_circle(
    cx: number,
    cy: number,
    radius: number,
    color: Rgb,
    line_width = 0,
  ): void {
    if (radius < 0) {
      throw new RangeError('circle radius must be non-negative');
    }
    if (line_width === 0) {
      this.context.fillStyle = rgb(color);
      this.context.beginPath();
      this.context.arc(cx, cy, radius, 0, Math.PI * 2);
      this.context.fill();
      return;
    }
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = line_width;
    this.context.beginPath();
    this.context.arc(cx, cy, radius, 0, Math.PI * 2);
    this.context.stroke();
  }

  draw_polygon(
    points: readonly Point2[],
    color: Rgb,
    line_width = 0,
  ): void {
    if (points.length === 0) {
      return;
    }
    this.context.beginPath();
    this.context.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i += 1) {
      this.context.lineTo(points[i][0], points[i][1]);
    }
    this.context.closePath();
    if (line_width === 0) {
      this.context.fillStyle = rgb(color);
      this.context.fill();
      return;
    }
    this.context.strokeStyle = rgb(color);
    this.context.lineWidth = line_width;
    this.context.lineJoin = 'round';
    this.context.stroke();
  }

  draw_text(
    text: string,
    x: number,
    y: number,
    color: Rgb,
    options: TextOptions = {},
  ): void {
    const size = options.size ?? 20;
    const family = options.family ?? 'sans-serif';
    const weight = options.weight ?? 'normal';
    this.context.font = `${weight} ${size}px ${family}`;
    this.context.fillStyle = rgb(color);
    this.context.textAlign = options.align ?? 'left';
    this.context.textBaseline = options.baseline ?? 'alphabetic';
    this.context.fillText(text, x, y);
  }

  draw_text_centered(
    text: string,
    cx: number,
    cy: number,
    color: Rgb,
    options: Omit<TextOptions, 'align' | 'baseline'> = {},
  ): void {
    this.draw_text(text, cx, cy, color, {
      ...options,
      align: 'center',
      baseline: 'middle',
    });
  }

  load_image(url: string): HTMLImageElement | null {
    const cached = this._images.get(url);
    if (cached) {
      return cached;
    }
    let image: HTMLImageElement | null = null;
    if (this._create_image) {
      image = this._create_image(url);
    } else if (typeof Image !== 'undefined') {
      image = new Image();
      image.src = url;
    }
    if (image) {
      this._images.set(url, image);
    }
    return image;
  }

  draw_image(
    image: CanvasImageSource,
    x: number,
    y: number,
    width: number,
    height: number,
    smooth = true,
  ): void {
    this.context.imageSmoothingEnabled = smooth;
    this.context.imageSmoothingQuality = smooth ? 'high' : 'low';
    this.context.drawImage(image, x, y, width, height);
  }

  draw_image_url(
    url: string,
    x: number,
    y: number,
    width: number,
    height: number,
    smooth = true,
  ): boolean {
    const image = this.load_image(url);
    if (!image || !image.complete || image.naturalWidth === 0) {
      return false;
    }
    this.draw_image(image, x, y, width, height, smooth);
    return true;
  }
}
