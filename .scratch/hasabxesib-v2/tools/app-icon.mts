/**
 * HasabXesib's app icon: one drawing, every size (v2 ticket 07).
 *
 * The drawing is the prototype's `card45` mark
 * (.scratch/hasabxesib-v2/prototypes/icon-candidates.html), on a 108-unit
 * canvas centred at (54, 54):
 *
 *  - a ring sector from 15° to 255° clockwise from 12 o'clock (two thirds of a
 *    circle), inner radius 16 and outer radius 27, in the Dusk gradient
 *    (indigo, violet, pink) with square ends;
 *  - a grey credit card in the gap at the top left: a rounded rectangle 27 by
 *    17 units with corner radius 3, filled with #94A3B8, its centre at radius
 *    22 and angle 315° and turned 45° to the left about that centre, so its
 *    long side follows the circle the way a slice would. A band 4 units tall,
 *    from 5.5 to 1.5 units above its centre line, is CUT OUT of it as a hole:
 *    the ground shows through on the icon and the favicon, transparency on the
 *    Android layers and the splash. Its ink stays inside the safe zone (33
 *    from the centre) and clear of the ring.
 *
 * One run:
 *
 *   node .scratch/hasabxesib-v2/tools/app-icon.mts
 *
 * renders the six PNGs the app uses into assets/, rewrites app-icon.svg (the
 * same drawing as a portable vector file), then decodes every PNG it wrote and
 * checks it pixel by pixel: dimensions and colour type, the ring at the
 * expected angles, the gap, the card's box, its angles and radius, its
 * clearance from the ring, the stripe cut through it (the ground on the icon,
 * nothing on the layers), that the monochrome layer is white where the mark is,
 * and that a second render writes the same bytes.
 *
 * Node's built-in modules only: no dependency, no system tool. Node 22.18 or
 * newer runs the TypeScript file as it is. Run it again whenever the drawing
 * changes; the PNGs and the SVG are committed.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

// --------------------------------------------------------------- the canvas

/** The drawing's own canvas, in the prototype's units. */
const CANVAS = 108;
/** The canvas's centre; every coordinate in this file is written around it. */
const CENTRE = CANVAS / 2;

/** The ring sector: two thirds of a circle, 11 units thick, square ends. */
const RING = { inner: 16, outer: 27, from: 15, to: 255, step: 0.25 } as const;

/**
 * The credit card, in the gap: its centre at 22 units and 315° (the point the
 * dollar sign used), turned 45° to the left, its stripe `from`..`to` units
 * above its own centre line (its top edge is at 8.5).
 */
const CARD = {
  angle: 315,
  radius: 22,
  width: 27,
  height: 17,
  corner: 3,
  turn: -45,
  stripe: { from: 5.5, to: 1.5 },
} as const;

/**
 * The stripe runs the card's full width; a hair past each edge keeps its
 * border from coinciding with the card's own. Two coincident crossings cancel
 * in the non-zero rule, and the rasteriser would then fill nothing at all
 * across the band. A fiftieth of a unit is a twelfth of a pixel on the icon.
 */
const STRIPE_BLEED = 0.02;

/** The mark's colours, as the prototype defines them. */
const DUSK = '#0F172A'; // the app's navy: the general icon's and the layers' ground
const CARD_COLOUR = '#94A3B8'; // the card's grey
const STOPS = [
  { at: 0, colour: '#6366F1' }, // indigo
  { at: 0.5, colour: '#8B5CF6' }, // violet
  { at: 1, colour: '#EC4899' }, // pink
] as const;

/** The mark's scale in each image (the ticket's "sizes per image"). */
const ICON_SCALE = 1.32; // the general icon, the favicon, the monochrome layer
const FOREGROUND_SCALE = 1; // the adaptive icon's foreground: the canvas's own scale
const SPLASH_RING_DIAMETER = 205; // pixels of a 1024 splash image: 20% of the width

/**
 * The prototype fills the sector with
 * `<linearGradient x1="0" y1="0" x2="1" y2="1">` and no `gradientUnits`, so
 * SVG's default `objectBoundingBox` applies: the ramp runs across the sector's
 * own box (a 53.08-unit square from (27.92, 27.92) to (81, 81)), which is what
 * the user saw when they picked the drawing. 'canvas' is the other reading of
 * the ticket — the ramp across the canvas's own diagonal — under which the
 * sector samples only the middle of it (violet to pink, no indigo). Kept as a
 * constant so the choice is one line away.
 */
const GRADIENT_SPACE: 'shape' | 'canvas' = 'shape';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ASSETS = join(ROOT, 'assets');
const SVG_FILE = join(ROOT, '.scratch/hasabxesib-v2/tools/app-icon.svg');

// ------------------------------------------------------------------- types

type Point = { x: number; y: number };
type Rgb = { r: number; g: number; b: number };
type Rgba = Rgb & { a: number };
type Fill =
  | { kind: 'solid'; colour: Rgb }
  | { kind: 'gradient'; from: Point; to: Point; stops: readonly { at: number; colour: Rgb }[] };
/** One region of ink: its outlines (a hole winds the other way) and its fill. */
type Shape = { name: string; contours: Point[][]; fill: Fill };
/** How the 108-unit canvas lands on an image of `size` pixels. */
type View = { size: number; markScale: number };
type Image = { width: number; height: number; channels: 3 | 4; data: Uint8Array };
/** A point's place on the canvas: its radius and its angle clockwise from 12. */
type Place = { radius: number; angle: number };

type Recipe = {
  file: string;
  size: number;
  markScale: number;
  background: Rgb | null;
  silhouette: Rgb | null;
  /** Drawn inside the adaptive icon's central 66 of 108, so the mark must fit. */
  safeZone?: boolean;
};

// ---------------------------------------------------------------- geometry

/** A point `r` units from the centre, `a` degrees clockwise from 12 o'clock. */
function pt(r: number, a: number): Point {
  const rad = (a * Math.PI) / 180;
  return { x: CENTRE + r * Math.sin(rad), y: CENTRE - r * Math.cos(rad) };
}

/** The sector as a closed polygon, outer arc clockwise then inner arc back. */
function sectorContours(): Point[][] {
  const outer: Point[] = [];
  const inner: Point[] = [];
  const steps = Math.round((RING.to - RING.from) / RING.step);
  for (let i = 0; i <= steps; i += 1) outer.push(pt(RING.outer, RING.from + i * RING.step));
  for (let i = steps; i >= 0; i -= 1) inner.push(pt(RING.inner, RING.from + i * RING.step));
  return [[...outer, ...inner]];
}

/** The tight box of a polygon set — what SVG's objectBoundingBox refers to. */
function boundsOf(contours: Point[][]): { min: Point; max: Point } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const contour of contours) {
    for (const p of contour) {
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x);
      maxY = Math.max(maxY, p.y);
    }
  }
  return { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } };
}

/** The card's centre on the canvas: the point the dollar sign used. */
function cardCentre(): Point {
  return pt(CARD.radius, CARD.angle);
}

/**
 * A point in the card's own frame — x to the right, y down, (0, 0) at the
 * card's centre — placed on the canvas: turned `CARD.turn` degrees about the
 * card's centre, exactly as SVG's `rotate()` turns it (y grows downwards, so a
 * negative angle turns the card to the left).
 */
function cardToCanvas(local: Point): Point {
  const radians = (CARD.turn * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centre = cardCentre();
  return {
    x: centre.x + local.x * cos - local.y * sin,
    y: centre.y + local.x * sin + local.y * cos,
  };
}

/**
 * A rounded rectangle in the card's frame, as a polygon clockwise on the
 * canvas (top edge left to right, then round the corners): the winding the
 * stripe's hole runs against.
 */
function roundedRectContour(width: number, height: number, corner: number, arcSteps = 16): Point[] {
  const half = { x: width / 2, y: height / 2 };
  const corners = [
    { x: half.x - corner, y: -(half.y - corner), from: -90, to: 0 }, // top right
    { x: half.x - corner, y: half.y - corner, from: 0, to: 90 }, // bottom right
    { x: -(half.x - corner), y: half.y - corner, from: 90, to: 180 }, // bottom left
    { x: -(half.x - corner), y: -(half.y - corner), from: 180, to: 270 }, // top left
  ];
  const points: Point[] = [];
  for (const arc of corners) {
    for (let i = 0; i <= arcSteps; i += 1) {
      const angle = ((arc.from + (arc.to - arc.from) * (i / arcSteps)) * Math.PI) / 180;
      points.push({ x: arc.x + corner * Math.cos(angle), y: arc.y + corner * Math.sin(angle) });
    }
  }
  // Each quarter ends where the next one starts: keep one of the two.
  return points.filter(
    (point, i) => i === 0 || Math.hypot(point.x - points[i - 1].x, point.y - points[i - 1].y) > 1e-9,
  );
}

/** A straight rectangle in the card's frame, walking counterclockwise on the canvas. */
function rectContour(x0: number, y0: number, x1: number, y1: number): Point[] {
  return [
    { x: x0, y: y0 },
    { x: x0, y: y1 },
    { x: x1, y: y1 },
    { x: x1, y: y0 },
  ];
}

/** A radius per corner, clockwise from the top left: a card part's own rounding. */
type Corners = { tl: number; tr: number; br: number; bl: number };

/** A rectangle in the card's own frame, with the radius each corner carries. */
type CardRect = { x0: number; y0: number; x1: number; y1: number; corners: Corners };

/**
 * The card's own parts: the stripe, and the two pieces it cuts the card into —
 * the lower piece (the card's body) and the narrow bar above the stripe. The
 * body's four corners are rounded; each piece keeps the card's two and has
 * square corners where the stripe cut it.
 */
function cardParts(): { stripe: CardRect; lower: CardRect; bar: CardRect } {
  const half = { x: CARD.width / 2, y: CARD.height / 2 };
  const square = { tl: 0, tr: 0, br: 0, bl: 0 };
  const top = { ...square, tl: CARD.corner, tr: CARD.corner };
  const bottom = { ...square, br: CARD.corner, bl: CARD.corner };
  return {
    stripe: {
      x0: -half.x - STRIPE_BLEED,
      y0: -CARD.stripe.from,
      x1: half.x + STRIPE_BLEED,
      y1: -CARD.stripe.to,
      corners: square,
    },
    lower: { x0: -half.x, y0: -CARD.stripe.to, x1: half.x, y1: half.y, corners: bottom },
    bar: { x0: -half.x, y0: -half.y, x1: half.x, y1: -CARD.stripe.from, corners: top },
  };
}

/** A canvas point in the card's own frame: the rotation undone. */
function canvasToCard(point: Point): Point {
  const radians = (CARD.turn * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  const centre = cardCentre();
  const dx = point.x - centre.x;
  const dy = point.y - centre.y;
  return { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
}

/**
 * The card as the rasteriser fills it: the body's outline clockwise, then the
 * stripe's counterclockwise, so the non-zero rule cuts the band out of the
 * card — a hole, not a painted stripe.
 */
function cardContours(): Point[][] {
  const { stripe } = cardParts();
  const body = roundedRectContour(CARD.width, CARD.height, CARD.corner).map(cardToCanvas);
  const hole = rectContour(stripe.x0, stripe.y0, stripe.x1, stripe.y1).map(cardToCanvas);
  return [body, hole];
}

/** Whether a card-local point lies inside a rectangle with its own corner radii. */
function insideRect(point: Point, rect: CardRect): boolean {
  if (point.x < rect.x0 || point.x > rect.x1 || point.y < rect.y0 || point.y > rect.y1) return false;
  const { tl, tr, br, bl } = rect.corners;
  if (point.x < rect.x0 + tl && point.y < rect.y0 + tl) {
    return Math.hypot(point.x - (rect.x0 + tl), point.y - (rect.y0 + tl)) <= tl;
  }
  if (point.x > rect.x1 - tr && point.y < rect.y0 + tr) {
    return Math.hypot(point.x - (rect.x1 - tr), point.y - (rect.y0 + tr)) <= tr;
  }
  if (point.x > rect.x1 - br && point.y > rect.y1 - br) {
    return Math.hypot(point.x - (rect.x1 - br), point.y - (rect.y1 - br)) <= br;
  }
  if (point.x < rect.x0 + bl && point.y > rect.y1 - bl) {
    return Math.hypot(point.x - (rect.x0 + bl), point.y - (rect.y1 + bl)) <= bl;
  }
  return true;
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const t =
    lengthSquared === 0
      ? 0
      : Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
}

/** Where a canvas point sits: its radius from the centre, clockwise from 12 o'clock. */
function place(point: Point): Place {
  const dx = point.x - CENTRE;
  const up = CENTRE - point.y;
  let angle = (Math.atan2(dx, up) * 180) / Math.PI;
  if (angle < 0) angle += 360;
  // The gap runs from 255° through 12 o'clock to 15°; lift the angles below
  // the horizon past 360 so the card's span reads as one range.
  if (angle < 180) angle += 360;
  return { radius: Math.hypot(dx, up), angle };
}

type CardMeasure = { farthest: number; gap: number; from: number; to: number };

/**
 * The card against the canvas, as the ticket asks it: the farthest point of its
 * ink from the centre (the safe zone is 33), its angular span, and its closest
 * approach to the ring — the card and the ring must not touch, so the gap stays
 * above zero (the ticket wants 4 units). Measured on the same polygons the
 * rasteriser fills.
 */
function cardMeasure(): CardMeasure {
  const contours = cardContours();
  const ring = sectorContours()[0];
  let farthest = 0;
  let gap = Infinity;
  let from = Infinity;
  let to = -Infinity;
  for (const contour of contours) {
    for (const point of contour) {
      const where = place(point);
      farthest = Math.max(farthest, where.radius);
      from = Math.min(from, where.angle);
      to = Math.max(to, where.angle);
      for (let i = 0; i < ring.length; i += 1) {
        gap = Math.min(gap, distanceToSegment(point, ring[i], ring[(i + 1) % ring.length]));
      }
    }
  }
  // The other direction: the ring's own vertices against the card's edges.
  for (const vertex of ring) {
    for (const contour of contours) {
      for (let i = 0; i < contour.length; i += 1) {
        gap = Math.min(gap, distanceToSegment(vertex, contour[i], contour[(i + 1) % contour.length]));
      }
    }
  }
  return { farthest, gap, from, to };
}

// ------------------------------------------------------------------- colour

function colourOf(hex: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Unsupported colour "${hex}": expected #rrggbb`);
  const value = Number.parseInt(match[1], 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

function mix(from: Rgb, to: Rgb, t: number): Rgb {
  return {
    r: from.r + (to.r - from.r) * t,
    g: from.g + (to.g - from.g) * t,
    b: from.b + (to.b - from.b) * t,
  };
}

function gradientAt(fill: Extract<Fill, { kind: 'gradient' }>, point: Point): Rgb {
  const dx = fill.to.x - fill.from.x;
  const dy = fill.to.y - fill.from.y;
  const lengthSquared = dx * dx + dy * dy;
  const raw =
    lengthSquared === 0
      ? 0
      : ((point.x - fill.from.x) * dx + (point.y - fill.from.y) * dy) / lengthSquared;
  const t = Math.min(1, Math.max(0, raw));
  const stops = fill.stops;
  if (t <= stops[0].at) return stops[0].colour;
  for (let i = 1; i < stops.length; i += 1) {
    if (t <= stops[i].at) {
      const span = stops[i].at - stops[i - 1].at;
      return mix(stops[i - 1].colour, stops[i].colour, span === 0 ? 0 : (t - stops[i - 1].at) / span);
    }
  }
  return stops[stops.length - 1].colour;
}

// --------------------------------------------------------------- the drawing

/**
 * The mark, defined once: the ring sector and the credit card, in canvas units,
 * each with the fill it carries. Both the PNGs and the SVG come from this.
 */
function markShapes(silhouette: Rgb | null): Shape[] {
  const sector = sectorContours();
  const box = boundsOf(sector);

  const gradientStops = STOPS.map((stop) => ({ at: stop.at, colour: colourOf(stop.colour) }));
  const ringFill: Fill =
    silhouette !== null
      ? { kind: 'solid', colour: silhouette }
      : GRADIENT_SPACE === 'shape'
        ? { kind: 'gradient', from: box.min, to: box.max, stops: gradientStops }
        : {
            kind: 'gradient',
            from: { x: 0, y: 0 },
            to: { x: CANVAS, y: CANVAS },
            stops: gradientStops,
          };

  return [
    { name: 'ring', contours: sector, fill: ringFill },
    {
      name: 'card',
      contours: cardContours(),
      fill: { kind: 'solid', colour: silhouette ?? colourOf(CARD_COLOUR) },
    },
  ];
}

// ------------------------------------------------------------------- canvas

type Target = { size: number; rgba: Float32Array };

function toPixel(view: View, point: Point): Point {
  const scale = (view.markScale * view.size) / CANVAS;
  return { x: view.size / 2 + (point.x - CENTRE) * scale, y: view.size / 2 + (point.y - CENTRE) * scale };
}

function toCanvas(view: View, point: Point): Point {
  const scale = (view.markScale * view.size) / CANVAS;
  return { x: CENTRE + (point.x - view.size / 2) / scale, y: CENTRE + (point.y - view.size / 2) / scale };
}

function newTarget(size: number, background: Rgb | null): Target {
  const rgba = new Float32Array(size * size * 4);
  if (background) {
    for (let i = 0; i < size * size; i += 1) {
      rgba[i * 4] = background.r / 255;
      rgba[i * 4 + 1] = background.g / 255;
      rgba[i * 4 + 2] = background.b / 255;
      rgba[i * 4 + 3] = 1;
    }
  }
  return { size, rgba };
}

/**
 * The share of each pixel covered by the shape: 4 (or 8, for the favicon)
 * sub-sample rows per pixel, the non-zero winding rule over the polygon edges
 * — every contour of the shape at once, so a hole really is a hole.
 */
function coverage(contours: Point[][], size: number, samples: number): Float32Array {
  const result = new Float32Array(size * size);
  const columns = size * samples;
  const row = new Uint8Array(columns);
  const edges: { x0: number; y0: number; x1: number; y1: number }[] = [];
  for (const contour of contours) {
    for (let i = 0; i < contour.length; i += 1) {
      const a = contour[i];
      const b = contour[(i + 1) % contour.length];
      if (a.y !== b.y) edges.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y });
    }
  }
  for (let sub = 0; sub < size * samples; sub += 1) {
    const y = (sub + 0.5) / samples;
    const crossings: { x: number; direction: number }[] = [];
    for (const edge of edges) {
      const down = edge.y0 <= y && edge.y1 > y;
      const up = edge.y1 <= y && edge.y0 > y;
      if (!down && !up) continue;
      const t = (y - edge.y0) / (edge.y1 - edge.y0);
      crossings.push({ x: edge.x0 + t * (edge.x1 - edge.x0), direction: down ? 1 : -1 });
    }
    if (crossings.length === 0) continue;
    crossings.sort((a, b) => a.x - b.x);
    let winding = 0;
    let start = 0;
    let low = columns;
    let high = -1;
    for (const crossing of crossings) {
      const before = winding;
      winding += crossing.direction;
      if (before === 0 && winding !== 0) {
        start = crossing.x;
      } else if (before !== 0 && winding === 0) {
        // Sample columns whose centres lie in [start, crossing.x).
        const from = Math.max(0, Math.ceil(start * samples - 0.5));
        const to = Math.min(columns, Math.floor(crossing.x * samples - 0.5) + 1);
        for (let column = from; column < to; column += 1) row[column] = 1;
        if (to > from) {
          low = Math.min(low, from);
          high = Math.max(high, to);
        }
      }
    }
    if (high < 0) continue;
    const base = Math.floor(sub / samples) * size;
    for (let column = low; column < high; column += 1) {
      if (row[column] === 0) continue;
      result[base + Math.floor(column / samples)] += 1;
    }
    row.fill(0, low, high);
  }
  const total = samples * samples;
  for (let i = 0; i < result.length; i += 1) result[i] /= total;
  return result;
}

function drawShape(target: Target, shape: Shape, view: View): void {
  const size = target.size;
  const samples = size <= 64 ? 8 : 4;
  const pixels = shape.contours.map((contour) => contour.map((point) => toPixel(view, point)));
  const cover = coverage(pixels, size, samples);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const alpha = cover[y * size + x];
      if (alpha <= 0) continue;
      const point =
        shape.fill.kind === 'gradient'
          ? gradientAt(shape.fill, toCanvas(view, { x: x + 0.5, y: y + 0.5 }))
          : shape.fill.colour;
      const index = (y * size + x) * 4;
      const source = [point.r / 255, point.g / 255, point.b / 255];
      const destinationAlpha = target.rgba[index + 3];
      const outAlpha = alpha + destinationAlpha * (1 - alpha);
      for (let channel = 0; channel < 3; channel += 1) {
        const under = target.rgba[index + channel] * destinationAlpha * (1 - alpha);
        target.rgba[index + channel] = (source[channel] * alpha + under) / outAlpha;
      }
      target.rgba[index + 3] = outAlpha;
    }
  }
}

function toImage(target: Target, channels: 3 | 4): Image {
  const data = new Uint8Array(target.size * target.size * channels);
  for (let i = 0; i < target.size * target.size; i += 1) {
    const at = i * 4;
    const out = i * channels;
    data[out] = Math.round(target.rgba[at] * 255);
    data[out + 1] = Math.round(target.rgba[at + 1] * 255);
    data[out + 2] = Math.round(target.rgba[at + 2] * 255);
    if (channels === 4) {
      data[out + 3] = Math.round(target.rgba[at + 3] * 255);
    } else if (Math.round(target.rgba[at + 3] * 255) !== 255) {
      throw new Error('A PNG without an alpha channel has a transparent pixel');
    }
  }
  return { width: target.size, height: target.size, channels, data };
}

// --------------------------------------------------------------------- PNG

const CRC = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let k = 0; k < 8; k += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[n] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = CRC[(value ^ byte) & 0xff] ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function encodePng(image: Image): Uint8Array {
  const stride = image.width * image.channels;
  const raw = new Uint8Array(image.height * (stride + 1));
  for (let y = 0; y < image.height; y += 1) {
    const out = y * (stride + 1);
    const row = y * stride;
    if (y === 0) {
      raw[out] = 0; // filter: none
      raw.set(image.data.subarray(row, row + stride), out + 1);
    } else {
      raw[out] = 2; // filter: up (the rows of a gradient compress well)
      const previous = (y - 1) * stride;
      for (let i = 0; i < stride; i += 1) {
        raw[out + 1 + i] = (image.data[row + i] - image.data[previous + i]) & 0xff;
      }
    }
  }
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, image.width);
  headerView.setUint32(4, image.height);
  header[8] = 8; // bits per channel
  header[9] = image.channels === 4 ? 6 : 2; // colour type: RGBA or RGB
  return concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function decodePng(bytes: Uint8Array): Image {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < signature.length; i += 1) {
    if (bytes[i] !== signature[i]) throw new Error('Not a PNG');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let width = 0;
  let height = 0;
  let channels: 3 | 4 = 3;
  const idat: Uint8Array[] = [];
  let at = 8;
  while (at < bytes.length) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(bytes[at + 4], bytes[at + 5], bytes[at + 6], bytes[at + 7]);
    const body = bytes.subarray(at + 8, at + 8 + length);
    const expected = view.getUint32(at + 8 + length);
    if (crc32(bytes.subarray(at + 4, at + 8 + length)) !== expected) throw new Error(`Bad CRC in ${type}`);
    if (type === 'IHDR') {
      width = view.getUint32(at + 8);
      height = view.getUint32(at + 12);
      const depth = bytes[at + 16];
      const colourType = bytes[at + 17];
      const interlace = bytes[at + 20];
      if (depth !== 8) throw new Error(`Unsupported bit depth ${depth}`);
      if (colourType !== 2 && colourType !== 6) throw new Error(`Unsupported colour type ${colourType}`);
      if (interlace !== 0) throw new Error('Unsupported interlacing');
      channels = colourType === 6 ? 4 : 3;
    } else if (type === 'IDAT') {
      idat.push(body);
    } else if (type === 'IEND') {
      break;
    }
    at += 12 + length;
  }
  const raw = inflateSync(concat(idat));
  const stride = width * channels;
  const data = new Uint8Array(width * height * channels);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const out = data.subarray(y * stride, (y + 1) * stride);
    for (let i = 0; i < stride; i += 1) {
      const a = i >= channels ? out[i - channels] : 0;
      const b = previous[i];
      const c = i >= channels ? previous[i - channels] : 0;
      let value = line[i];
      if (filter === 1) value += a;
      else if (filter === 2) value += b;
      else if (filter === 3) value += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[i] = value & 0xff;
    }
    previous = out;
  }
  return { width, height, channels, data };
}

// ------------------------------------------------------------- the SVG file

/** A number as SVG writes it: at most three decimals, no trailing zeros. */
function num(value: number): string {
  const text = value.toFixed(3);
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
}

/**
 * The card in its own frame, as one path of two sub-paths: the body's outline
 * with its corners as arcs, then the stripe the other way round, which the
 * non-zero rule cuts out as a hole.
 */
function cardSvgPath(): string {
  const half = { x: CARD.width / 2, y: CARD.height / 2 };
  const corner = CARD.corner;
  const body = [
    `M ${num(-(half.x - corner))} ${num(-half.y)}`,
    `L ${num(half.x - corner)} ${num(-half.y)}`,
    `A ${num(corner)} ${num(corner)} 0 0 1 ${num(half.x)} ${num(-(half.y - corner))}`,
    `L ${num(half.x)} ${num(half.y - corner)}`,
    `A ${num(corner)} ${num(corner)} 0 0 1 ${num(half.x - corner)} ${num(half.y)}`,
    `L ${num(-(half.x - corner))} ${num(half.y)}`,
    `A ${num(corner)} ${num(corner)} 0 0 1 ${num(-half.x)} ${num(half.y - corner)}`,
    `L ${num(-half.x)} ${num(-(half.y - corner))}`,
    `A ${num(corner)} ${num(corner)} 0 0 1 ${num(-(half.x - corner))} ${num(-half.y)}`,
    'Z',
  ].join(' ');
  const hole = cardParts().stripe;
  const stripe = [
    `M ${num(hole.x0)} ${num(hole.y0)}`,
    `L ${num(hole.x0)} ${num(hole.y1)}`,
    `L ${num(hole.x1)} ${num(hole.y1)}`,
    `L ${num(hole.x1)} ${num(hole.y0)}`,
    'Z',
  ].join(' ');
  return `${body} ${stripe}`;
}

/** The drawing as one portable file: no viewer needed, the same mark. */
function markSvg(): string {
  // The sector as two arcs, as the prototype writes it (a flat polygon would
  // be exact too, but the arc keeps the file small and the shape crisp).
  const outerFrom = pt(RING.outer, RING.from);
  const outerTo = pt(RING.outer, RING.to);
  const innerTo = pt(RING.inner, RING.from);
  const innerFrom = pt(RING.inner, RING.to);
  const large = RING.to - RING.from > 180 ? 1 : 0;
  const sectorPath = [
    `M ${outerFrom.x.toFixed(3)} ${outerFrom.y.toFixed(3)}`,
    `A ${RING.outer} ${RING.outer} 0 ${large} 1 ${outerTo.x.toFixed(3)} ${outerTo.y.toFixed(3)}`,
    `L ${innerFrom.x.toFixed(3)} ${innerFrom.y.toFixed(3)}`,
    `A ${RING.inner} ${RING.inner} 0 ${large} 0 ${innerTo.x.toFixed(3)} ${innerTo.y.toFixed(3)}`,
    'Z',
  ].join(' ');

  // The prototype's own gradient: the default objectBoundingBox runs (0,0) to
  // (1,1) of the sector's box; the canvas reading spells its corners out.
  const gradient =
    GRADIENT_SPACE === 'shape'
      ? 'x1="0" y1="0" x2="1" y2="1"'
      : `gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${CANVAS}" y2="${CANVAS}"`;
  const centre = cardCentre();
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- HasabXesib's mark. Generated by tools/app-icon.mts; edit the drawing there. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}">
  <defs>
    <linearGradient id="dusk" ${gradient}>
${STOPS.map((stop) => `      <stop offset="${stop.at}" stop-color="${stop.colour}"/>`).join('\n')}
    </linearGradient>
  </defs>
  <path d="${sectorPath}" fill="url(#dusk)"/>
  <!-- the card, turned to the left; the stripe is the second sub-path, a hole -->
  <path d="${cardSvgPath()}" transform="translate(${num(centre.x)} ${num(centre.y)}) rotate(${num(CARD.turn)})" fill="${CARD_COLOUR}"/>
</svg>
`;
}

// --------------------------------------------------------------- the images

function recipes(): Recipe[] {
  return [
    { file: 'icon.png', size: 1024, markScale: ICON_SCALE, background: colourOf(DUSK), silhouette: null },
    {
      file: 'android-icon-foreground.png',
      size: 1024,
      markScale: FOREGROUND_SCALE,
      background: null,
      silhouette: null,
      safeZone: true,
    },
    { file: 'android-icon-background.png', size: 1024, markScale: 0, background: colourOf(DUSK), silhouette: null },
    {
      file: 'android-icon-monochrome.png',
      size: 1024,
      markScale: ICON_SCALE,
      background: null,
      silhouette: { r: 255, g: 255, b: 255 },
    },
    { file: 'favicon.png', size: 48, markScale: ICON_SCALE, background: colourOf(DUSK), silhouette: null },
    { file: 'splash-icon.png', size: 1024, markScale: splashScale(1024), background: null, silhouette: null },
  ];
}

/** The splash's scale: the ring's outer radius is 102.5 pixels of a 1024 image. */
function splashScale(size: number): number {
  return SPLASH_RING_DIAMETER / 2 / ((RING.outer * size) / CANVAS);
}

/** One image of the recipe, in memory: the drawing at the recipe's scale. */
function renderImage(recipe: Recipe): Image {
  const target = newTarget(recipe.size, recipe.background);
  const drawn = recipe.file === 'android-icon-background.png' ? [] : markShapes(recipe.silhouette);
  for (const shape of drawn) drawShape(target, shape, { size: recipe.size, markScale: recipe.markScale });
  return toImage(target, recipe.background ? 3 : 4);
}

function render(): void {
  for (const recipe of recipes()) {
    const image = renderImage(recipe);
    const png = encodePng(image);
    writeFileSync(join(ASSETS, recipe.file), png);
    console.log(
      `${recipe.file.padEnd(30)} ${String(image.width).padStart(4)}x${image.height}  ` +
        `${image.channels === 4 ? 'RGBA' : 'RGB '}  ${(png.length / 1024).toFixed(1).padStart(6)} KiB  ` +
        `mark x${recipe.markScale.toFixed(4)}`,
    );
  }
  writeFileSync(SVG_FILE, markSvg());
  console.log(`app-icon.svg                   ${CANVAS} units on one canvas`);
}

// ------------------------------------------------------------------- checks

type Check = { ok: boolean; name: string; detail: string };

function readPixel(image: Image, x: number, y: number): Rgba {
  const at = (y * image.width + x) * image.channels;
  return {
    r: image.data[at],
    g: image.data[at + 1],
    b: image.data[at + 2],
    a: image.channels === 4 ? image.data[at + 3] : 255,
  };
}

function clamp(value: number, limit: number): number {
  return Math.min(limit - 1, Math.max(0, value));
}

function hexOf(colour: Rgb): string {
  const channel = (value: number): string => Math.round(value).toString(16).padStart(2, '0');
  return `#${channel(colour.r)}${channel(colour.g)}${channel(colour.b)}`;
}

/** A pixel for a report line: its colour, and its alpha when that is not opaque. */
function show(pixel: Rgba): string {
  return pixel.a === 255 ? hexOf(pixel) : `${hexOf(pixel)}@${pixel.a}`;
}

function sameColour(pixel: Rgba, colour: Rgb, tolerance = 1): boolean {
  return (
    Math.abs(pixel.r - colour.r) <= tolerance &&
    Math.abs(pixel.g - colour.g) <= tolerance &&
    Math.abs(pixel.b - colour.b) <= tolerance
  );
}

/** The distinct colours of a read region, for a report line. */
function coloursOf(pixels: Rgba[]): string {
  const distinct = [...new Set(pixels.map(show))];
  return distinct.length <= 3 ? distinct.join(' ') : `${distinct.slice(0, 3).join(' ')} and ${distinct.length - 3} more`;
}

/**
 * Reads a part of the card back from an image: the pixels that lie wholly
 * inside it — the centre and the four corners of the pixel square, which the
 * card's 45° turn puts on its own axes — so the colour is the part's own and
 * never the anti-aliasing of an edge. Shrinking the rectangle by a margin
 * instead would misplace the corners of a thin part: the bar above the stripe
 * is 3 units tall and its corners are radius 3. On the 48-pixel favicon (0.59
 * pixels per unit) that bar is 1.8 pixels tall and simply holds no whole pixel;
 * the card's box and the gap's samples prove it there.
 */
function readCardRegion(image: Image, view: View, rect: CardRect): Rgba[] {
  const perUnit = (view.markScale * view.size) / CANVAS;
  const reach = 0.75 / perUnit; // a pixel's half diagonal is 0.71, a hair of slack
  const corners = [
    { x: rect.x0, y: rect.y0 },
    { x: rect.x1, y: rect.y0 },
    { x: rect.x1, y: rect.y1 },
    { x: rect.x0, y: rect.y1 },
  ];
  const box = boundsOf([corners.map(cardToCanvas)]);
  const from = toPixel(view, box.min);
  const to = toPixel(view, box.max);
  const pixels: Rgba[] = [];
  for (let y = Math.max(0, Math.floor(from.y)); y < Math.min(image.height, Math.ceil(to.y)); y += 1) {
    for (let x = Math.max(0, Math.floor(from.x)); x < Math.min(image.width, Math.ceil(to.x)); x += 1) {
      const local = canvasToCard(toCanvas(view, { x: x + 0.5, y: y + 0.5 }));
      if (
        !insideRect(local, rect) ||
        !insideRect({ x: local.x + reach, y: local.y }, rect) ||
        !insideRect({ x: local.x - reach, y: local.y }, rect) ||
        !insideRect({ x: local.x, y: local.y + reach }, rect) ||
        !insideRect({ x: local.x, y: local.y - reach }, rect)
      ) {
        continue;
      }
      pixels.push(readPixel(image, x, y));
    }
  }
  return pixels;
}

function sameBytes(one: Uint8Array, other: Uint8Array): boolean {
  return one.length === other.length && one.every((byte, index) => byte === other[index]);
}

function verify(): { checks: Check[]; ok: boolean } {
  const checks: Check[] = [];
  const add = (ok: boolean, name: string, detail: string): void => {
    checks.push({ ok, name, detail });
  };
  const near = (actual: number, expected: number, tolerance: number): boolean => Math.abs(actual - expected) <= tolerance;

  const dusk = colourOf(DUSK);
  const cardGrey = colourOf(CARD_COLOUR);
  const white = { r: 255, g: 255, b: 255 };
  /** The card's ink at full strength: the blends along its edge are not counted. */
  const isCardGrey = (pixel: Rgba): boolean => pixel.a >= 250 && sameColour(pixel, cardGrey, 6);

  // The drawing itself, before any image: the card's ink must sit inside the
  // safe zone and inside the gap, and leave clear space to the ring (the
  // ticket's 4 units; the prototype's rendering measured 6.2).
  const measure = cardMeasure();
  add(measure.farthest <= 33, 'the drawing: the card inside the safe zone', `${measure.farthest.toFixed(2)} of 33 units`);
  add(measure.gap >= 4, 'the drawing: the card clear of the ring', `${measure.gap.toFixed(2)} units (at least 4)`);
  add(
    measure.from >= 255 && measure.to <= 375,
    'the drawing: the card inside the gap',
    `${measure.from.toFixed(1)}° to ${measure.to.toFixed(1)}° (255° to 375°)`,
  );

  for (const recipe of recipes()) {
    const name = recipe.file;
    const image = decodePng(readFileSync(join(ASSETS, name)));
    const view: View = { size: recipe.size, markScale: recipe.markScale };
    const perUnit = (recipe.markScale * recipe.size) / CANVAS;

    add(
      image.width === recipe.size && image.height === recipe.size,
      `${name}: size`,
      `${image.width}x${image.height} (expected ${recipe.size}x${recipe.size})`,
    );
    add(
      image.channels === (recipe.background ? 3 : 4),
      `${name}: colour type`,
      `${image.channels === 4 ? 'RGBA' : 'RGB'} (expected ${recipe.background ? 'RGB, no transparency' : 'RGBA'})`,
    );

    if (name === 'android-icon-background.png') {
      let solid = true;
      for (let y = 0; y < image.height && solid; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          if (!sameColour(readPixel(image, x, y), dusk, 0)) {
            solid = false;
            break;
          }
        }
      }
      add(solid, `${name}: solid Dusk navy`, `${DUSK} on every pixel`);
      continue;
    }

    // The mark's ink: white on transparency for the monochrome layer, the
    // colours of the drawing elsewhere.
    const inkColour = recipe.silhouette;
    const ground = recipe.background;
    const isInk = (pixel: Rgba): boolean =>
      inkColour !== null ? pixel.a > 127 : ground !== null ? !sameColour(pixel, ground) : pixel.a > 127;
    const isCardInk = (pixel: Rgba): boolean =>
      inkColour !== null ? pixel.a >= 250 && sameColour(pixel, inkColour, 2) : isCardGrey(pixel);

    // The mark's box in pixel space, from the drawing's own geometry: the union
    // of the ring's ink (27 units right and down at 90° and 180°, 27·cos(15°)
    // up and left, since the gap takes the top left) and the card's.
    const box = boundsOf(markShapes(null).flatMap((shape) => shape.contours));
    const left = toPixel(view, box.min).x;
    const top = toPixel(view, box.min).y;
    const right = toPixel(view, box.max).x;
    const bottom = toPixel(view, box.max).y;
    const tolerance = Math.max(1.5, 0.02 * (right - left));

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let farthest = 0;
    let inkCount = 0;
    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const pixel = readPixel(image, x, y);
        if (!isInk(pixel)) continue;
        inkCount += 1;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x + 1);
        maxY = Math.max(maxY, y + 1);
        farthest = Math.max(farthest, Math.hypot(x + 0.5 - image.width / 2, y + 0.5 - image.height / 2));
      }
    }
    add(inkCount > 0, `${name}: the mark is drawn`, `${inkCount} pixels`);
    add(
      near(minX, left, tolerance) && near(minY, top, tolerance) && near(maxX, right, tolerance) && near(maxY, bottom, tolerance),
      `${name}: the mark's box`,
      `${minX},${minY}..${maxX},${maxY} px (expected ${left.toFixed(1)},${top.toFixed(1)}..${right.toFixed(1)},${bottom.toFixed(1)})`,
    );

    const outerRadius = RING.outer * perUnit;
    const edgeTolerance = Math.max(1.5, outerRadius * 0.02);

    // The ring's outer edge, walked out along rays that only cross the ring
    // (the card sits at 274°..356° of the 255°..375° gap).
    const edgeAngles = [45, 90, 135, 180, 225];
    const edges = edgeAngles.map((angle) => {
      let last = 0;
      for (let radius = 1; radius <= 45; radius += 0.05) {
        const point = toPixel(view, pt(radius, angle));
        const pixel = readPixel(image, clamp(Math.round(point.x), image.width), clamp(Math.round(point.y), image.height));
        if (isInk(pixel)) last = radius;
      }
      return last;
    });
    add(
      edges.every((edge) => near(edge * perUnit, outerRadius, edgeTolerance)),
      `${name}: the ring's outer edge at ${edgeAngles.join('°, ')}°`,
      `${edges.map((edge) => edge.toFixed(2)).join(' ')} units (expected ${RING.outer.toFixed(2)})`,
    );

    // The ring, sampled every 45° inside the drawn two thirds, mid-band.
    const midRadius = (RING.inner + RING.outer) / 2;
    const ringAngles = [20, 45, 90, 135, 180, 225, 250];
    const ringPixels: Rgba[] = [];
    let ringOk = true;
    for (const angle of ringAngles) {
      const point = toPixel(view, pt(midRadius, angle));
      const pixel = readPixel(image, Math.round(point.x), Math.round(point.y));
      ringPixels.push(pixel);
      if (!isInk(pixel)) ringOk = false;
      if (inkColour && !sameColour(pixel, inkColour, 0)) ringOk = false;
    }
    add(ringOk, `${name}: the ring at ${ringAngles.join('°, ')}°`, ringPixels.map(show).join(' '));

    // The gap at the top left, sampled where neither the ring nor the card is:
    // the ring ends at 255° and 15°, and the card fills 274° to 356°.
    const gapAngles = [262, 268, 360, 366];
    let gapOk = true;
    const gapPixels: Rgba[] = [];
    for (const angle of gapAngles) {
      const point = toPixel(view, pt(midRadius, angle));
      const pixel = readPixel(image, Math.round(point.x), Math.round(point.y));
      gapPixels.push(pixel);
      if (ground ? !sameColour(pixel, ground, 2) : pixel.a !== 0) gapOk = false;
    }
    add(gapOk, `${name}: the gap at ${gapAngles.join('°, ')}°`, gapPixels.map(show).join(' '));

    // The card's box: its own ink, gathered inside the box the drawing gives it.
    const cardBox = boundsOf(cardContours());
    const cardLeft = toPixel(view, cardBox.min).x;
    const cardTop = toPixel(view, cardBox.min).y;
    const cardRight = toPixel(view, cardBox.max).x;
    const cardBottom = toPixel(view, cardBox.max).y;
    let cardMinX = Infinity;
    let cardMinY = Infinity;
    let cardMaxX = -Infinity;
    let cardMaxY = -Infinity;
    let cardInkCount = 0;
    const fromX = Math.max(0, Math.floor(cardLeft - 2));
    const toX = Math.min(image.width, Math.ceil(cardRight + 2));
    const fromY = Math.max(0, Math.floor(cardTop - 2));
    const toY = Math.min(image.height, Math.ceil(cardBottom + 2));
    for (let y = fromY; y < toY; y += 1) {
      for (let x = fromX; x < toX; x += 1) {
        if (!isCardInk(readPixel(image, x, y))) continue;
        cardInkCount += 1;
        cardMinX = Math.min(cardMinX, x);
        cardMinY = Math.min(cardMinY, y);
        cardMaxX = Math.max(cardMaxX, x + 1);
        cardMaxY = Math.max(cardMaxY, y + 1);
      }
    }
    const cardTolerance = Math.max(2, 0.02 * (cardBottom - cardTop));
    add(
      cardInkCount > 0 &&
        near(cardMinX, cardLeft, cardTolerance) &&
        near(cardMinY, cardTop, cardTolerance) &&
        near(cardMaxX, cardRight, cardTolerance) &&
        near(cardMaxY, cardBottom, cardTolerance),
      `${name}: the card's box`,
      `${cardMinX},${cardMinY}..${cardMaxX},${cardMaxY} px (expected ${cardLeft.toFixed(1)},${cardTop.toFixed(1)}..${cardRight.toFixed(1)},${cardBottom.toFixed(1)})`,
    );

    if (!recipe.silhouette) {
      // (a) The grey lies in the gap only and inside radius 33; (b) none of it
      // is inside the ring's sector and the nearest grey keeps 4 units clear.
      const grey: { x: number; y: number; radius: number; angle: number }[] = [];
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          if (!isCardGrey(readPixel(image, x, y))) continue;
          const where = place(toCanvas(view, { x: x + 0.5, y: y + 0.5 }));
          grey.push({ x, y, radius: where.radius, angle: where.angle });
        }
      }
      let minAngle = Infinity;
      let maxAngle = -Infinity;
      let nearestRadius = Infinity;
      let farthestRadius = 0;
      for (const pixel of grey) {
        minAngle = Math.min(minAngle, pixel.angle);
        maxAngle = Math.max(maxAngle, pixel.angle);
        nearestRadius = Math.min(nearestRadius, pixel.radius);
        farthestRadius = Math.max(farthestRadius, pixel.radius);
      }
      add(
        grey.length > 0 && minAngle >= 255 && maxAngle <= 375,
        `${name}: the grey only in the gap`,
        `${grey.length} pixels, ${minAngle.toFixed(1)}° to ${maxAngle.toFixed(1)}° (the gap is 255° to 375°)`,
      );
      add(
        grey.length > 0 && farthestRadius <= 33,
        `${name}: the grey inside radius 33`,
        `${farthestRadius.toFixed(2)} of 33 units (${(farthestRadius * perUnit).toFixed(1)} px at this scale)`,
      );
      const inSector = grey.filter(
        (pixel) => pixel.angle >= 15 && pixel.angle <= 255 && pixel.radius >= RING.inner && pixel.radius <= RING.outer,
      );
      add(
        inSector.length === 0,
        `${name}: no grey inside the ring sector`,
        `${inSector.length} of ${grey.length} grey pixels at 15° to 255°, radius 16 to 27`,
      );
      const ring = sectorContours()[0];
      let nearest = Infinity;
      for (const pixel of grey) {
        const point = toCanvas(view, { x: pixel.x + 0.5, y: pixel.y + 0.5 });
        for (let i = 0; i < ring.length; i += 1) {
          nearest = Math.min(nearest, distanceToSegment(point, ring[i], ring[(i + 1) % ring.length]));
        }
      }
      add(
        grey.length > 0 && nearest >= 4,
        `${name}: the card clear of the ring`,
        `${nearest.toFixed(2)} units (at least 4)`,
      );
      if (name === 'splash-icon.png') {
        add(
          grey.length > 0,
          `${name}: the card in the gap at the splash scale`,
          `${grey.length} grey pixels, radius ${nearestRadius.toFixed(1)} to ${farthestRadius.toFixed(1)} units, mark x${recipe.markScale.toFixed(4)}`,
        );
      }
    }

    // (c) The stripe is a hole: every pixel that lies wholly inside it is the
    // ground on the icon and the favicon, and nothing at all on the layers and
    // the splash — while the card's pieces are solid. That reading is what
    // distinguishes a hole from a painted band: a painted stripe would be grey
    // (or opaque white) here. A count of pieces cannot: where the stripe runs
    // out to the card's own edge, the anti-aliased edge itself joins the parts.
    const parts = cardParts();
    const stripePixels = readCardRegion(image, view, parts.stripe);
    add(
      stripePixels.length > 0 && stripePixels.every((pixel) => (ground ? sameColour(pixel, ground, 1) : pixel.a === 0)),
      `${name}: the stripe is a hole`,
      `${stripePixels.length} pixels that lie wholly inside it: ${coloursOf(stripePixels)}`,
    );
    const solidPixels = [...readCardRegion(image, view, parts.lower), ...readCardRegion(image, view, parts.bar)];
    add(
      solidPixels.length > 0 &&
        solidPixels.every((pixel) => pixel.a >= 250 && sameColour(pixel, inkColour ?? cardGrey, 2)),
      `${name}: the card's body is solid`,
      `${solidPixels.length} pixels that lie wholly inside its two pieces: ${coloursOf(solidPixels)}`,
    );

    const corners = [
      readPixel(image, 0, 0),
      readPixel(image, recipe.size - 1, 0),
      readPixel(image, 0, recipe.size - 1),
      readPixel(image, recipe.size - 1, recipe.size - 1),
    ];
    if (ground !== null) {
      add(corners.every((p) => sameColour(p, ground, 0)), `${name}: the ground at the corners`, corners.map(show).join(' '));
    } else {
      add(corners.every((p) => p.a === 0), `${name}: transparent at the corners`, corners.map((p) => `alpha ${p.a}`).join(' '));
    }

    // The ink's farthest pixel, in the drawing's own units: the safe zone is 33
    // at every scale (the foreground shows the mark at the canvas's own scale).
    const farthestUnits = farthest / perUnit;
    if (recipe.safeZone) {
      add(farthestUnits <= 33, `${name}: the ink inside the safe zone`, `${farthestUnits.toFixed(2)} of 33 units`);
    }

    if (recipe.silhouette) {
      // (d) White only where the mark is, and nothing at all in the stripe.
      let whiteOnly = true;
      let transparentOnly = true;
      for (let y = 0; y < image.height; y += 1) {
        for (let x = 0; x < image.width; x += 1) {
          const pixel = readPixel(image, x, y);
          if (pixel.a > 0 && !sameColour(pixel, white, 0)) whiteOnly = false;
          if (pixel.a === 0 && (pixel.r !== 0 || pixel.g !== 0 || pixel.b !== 0)) transparentOnly = false;
        }
      }
      add(whiteOnly, `${name}: white only`, 'every drawn pixel is #FFFFFF');
      add(transparentOnly, `${name}: nothing in the empty pixels`, 'alpha 0 elsewhere, colour 0');
    } else if (!recipe.background) {
      const samples = ringAngles.map((angle) => {
        const point = toPixel(view, pt(midRadius, angle));
        return readPixel(image, Math.round(point.x), Math.round(point.y));
      });
      const distinct = new Set(samples.map((p) => `${p.r},${p.g},${p.b}`));
      add(distinct.size > 2, `${name}: the gradient along the ring`, `${distinct.size} distinct colours at the sampled angles`);
    }

    // (g) The same drawing gives the same bytes on a second run, and the file
    // on disk is that render.
    const once = encodePng(renderImage(recipe));
    const twice = encodePng(renderImage(recipe));
    add(
      sameBytes(once, twice) && sameBytes(once, readFileSync(join(ASSETS, name))),
      `${name}: the same bytes on a second render`,
      `${once.length} bytes from both renders and on disk`,
    );
  }

  // (f) Every file's size and colour type are checked in the loop above.
  const svg = readFileSync(SVG_FILE, 'utf8');
  add(svg.includes('viewBox="0 0 108 108"'), 'app-icon.svg: the 108 canvas', 'viewBox 0 0 108 108');
  add(
    svg.includes('stop-color="#6366F1"') && svg.includes('stop-color="#8B5CF6"') && svg.includes('stop-color="#EC4899"'),
    'app-icon.svg: the three stops',
    'indigo, violet, pink',
  );
  add(
    svg.includes(`fill="${CARD_COLOUR}"`) && (svg.match(/<path /g) ?? []).length === 2,
    'app-icon.svg: two paths',
    'the ring and the card',
  );
  add(
    svg.includes(`rotate(${CARD.turn})`) && (svg.match(/Z/g) ?? []).length === 3,
    'app-icon.svg: the stripe as a hole',
    'the card path has two sub-paths (the body and the stripe)',
  );

  return { checks, ok: checks.every((check) => check.ok) };
}

// --------------------------------------------------------------------- main

function main(): void {
  const args = new Set(process.argv.slice(2));
  const renderStep = !args.has('--verify-only');
  const verifyStep = !args.has('--render-only');
  if (renderStep) {
    console.log('Rendering the mark into assets/ (and app-icon.svg):');
    render();
    console.log('');
  }
  if (!verifyStep) return;
  const { checks, ok } = verify();
  console.log('Checks on the files as written:');
  for (const check of checks) console.log(`  ${check.ok ? 'PASS' : 'FAIL'}  ${check.name.padEnd(46)} ${check.detail}`);
  const failed = checks.filter((check) => !check.ok).length;
  console.log('');
  console.log(`${checks.length - failed}/${checks.length} checks pass.`);
  for (const name of [
    'icon.png',
    'android-icon-foreground.png',
    'android-icon-background.png',
    'android-icon-monochrome.png',
    'favicon.png',
    'splash-icon.png',
  ]) {
    const bytes = readFileSync(join(ASSETS, name)).length;
    console.log(`  assets/${name} ${(bytes / 1024).toFixed(1)} KiB`);
  }
  console.log(`  ${relative(ROOT, SVG_FILE)} ${(readFileSync(SVG_FILE).length / 1024).toFixed(1)} KiB`);
  if (!ok) process.exitCode = 1;
}

main();
