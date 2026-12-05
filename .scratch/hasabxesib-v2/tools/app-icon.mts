/**
 * HasabXesib's app icon: one drawing, every size (v2 ticket 07).
 *
 * The drawing is the prototype's `pie1` mark
 * (.scratch/hasabxesib-v2/prototypes/icon-candidates.html), on a 108-unit
 * canvas centred at (54, 54):
 *
 *  - a ring sector from 15° to 255° clockwise from 12 o'clock (two thirds of a
 *    circle), inner radius 16 and outer radius 27, in the Dusk gradient
 *    (indigo, violet, pink) with square ends;
 *  - one dollar sign in the gap at the top left, at radius 22 and angle 315°,
 *    font size 28 in the app's own Inter Extra Bold (loaded straight from
 *    node_modules, so nothing is transcribed by hand). Its ink stays inside
 *    the safe zone (33 from the centre) and clear of the ring.
 *
 * One run:
 *
 *   node .scratch/hasabxesib-v2/tools/app-icon.mts
 *
 * renders the six PNGs the app uses into assets/, rewrites app-icon.svg (the
 * same drawing as a portable vector file, the dollar sign as outlines so no
 * font is needed to open it), then decodes every PNG it wrote and checks it
 * pixel by pixel: dimensions, alpha, the ring at the expected angles, the gap
 * at the top left, the sign's size, place and clearance, that the mark is two
 * separate pieces, and — for the monochrome layer — that every drawn pixel is
 * white.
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

/** The dollar sign: in the gap, at 22 units and 315° (top left), font size 28. */
const SIGN = { angle: 315, radius: 22, size: 28 } as const;

/** The mark's colours, as the prototype defines them. */
const DUSK = '#0F172A'; // the app's navy: the general icon's and the layers' ground
const SIGN_COLOUR = '#C7D2FE'; // the soft lavender the charts use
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

/** The app's Inter Extra Bold, the face the prototype asks for. */
const FONT = 'node_modules/@expo-google-fonts/inter/800ExtraBold/Inter_800ExtraBold.ttf';
const DOLLAR = 0x24;

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ASSETS = join(ROOT, 'assets');
const SVG_FILE = join(ROOT, '.scratch/hasabxesib-v2/tools/app-icon.svg');

// ------------------------------------------------------------------- types

type Point = { x: number; y: number };
type Rgb = { r: number; g: number; b: number };
type Rgba = Rgb & { a: number };
type GlyphPoint = Point & { on: boolean };
type Fill =
  | { kind: 'solid'; colour: Rgb }
  | { kind: 'gradient'; from: Point; to: Point; stops: readonly { at: number; colour: Rgb }[] };
type Shape = { name: string; contours: Point[][]; fill: Fill };
/** How the 108-unit canvas lands on an image of `size` pixels. */
type View = { size: number; markScale: number };
type Image = { width: number; height: number; channels: 3 | 4; data: Uint8Array };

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

// ------------------------------------------------------------- the true type

type Glyph = { unitsPerEm: number; contours: GlyphPoint[][]; bounds: { min: Point; max: Point } };

/**
 * Reads one character's outlines out of a TrueType file: the cmap (format 4)
 * for the glyph's number, loca/glyf for its contours, whatever composite
 * components it is built from. Inter's "$" is two overlapping contours, which
 * the non-zero fill rule of the rasteriser merges — as every font renderer does.
 */
function readGlyph(file: string, codePoint: number): Glyph {
  const font = readFileSync(join(ROOT, file));
  const view = new DataView(font.buffer, font.byteOffset, font.byteLength);
  const tables = new Map<string, { offset: number; length: number }>();
  const tableCount = view.getUint16(4);
  for (let i = 0; i < tableCount; i += 1) {
    const record = 12 + i * 16;
    const tag = font.toString('latin1', record, record + 4);
    tables.set(tag, { offset: view.getUint32(record + 8), length: view.getUint32(record + 12) });
  }
  const table = (tag: string): { offset: number; length: number } => {
    const found = tables.get(tag);
    if (!found) throw new Error(`${file}: no '${tag}' table`);
    return found;
  };

  const head = table('head').offset;
  const unitsPerEm = view.getUint16(head + 18);
  const longLoca = view.getInt16(head + 50) === 1;
  const loca = table('loca').offset;
  const glyf = table('glyf').offset;
  const glyphStart = (index: number): number =>
    glyf + (longLoca ? view.getUint32(loca + index * 4) : view.getUint16(loca + index * 2) * 2);

  // cmap: the Windows Unicode BMP subtable (format 4) covers ASCII.
  const cmap = table('cmap').offset;
  const subtables = view.getUint16(cmap + 2);
  let format4 = -1;
  for (let i = 0; i < subtables; i += 1) {
    const platform = view.getUint16(cmap + 4 + i * 8);
    const encoding = view.getUint16(cmap + 6 + i * 8);
    const offset = cmap + view.getUint32(cmap + 8 + i * 8);
    if (platform === 3 && encoding === 1 && view.getUint16(offset) === 4) format4 = offset;
  }
  if (format4 < 0) throw new Error(`${file}: no cmap format 4 subtable`);
  const segments = view.getUint16(format4 + 6) / 2;
  const ends = format4 + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const ranges = deltas + segments * 2;

  let glyphIndex = 0;
  for (let s = 0; s < segments; s += 1) {
    const end = view.getUint16(ends + s * 2);
    const start = view.getUint16(starts + s * 2);
    if (codePoint < start || codePoint > end) continue;
    const delta = view.getInt16(deltas + s * 2);
    const rangeOffset = view.getUint16(ranges + s * 2);
    if (rangeOffset === 0) {
      glyphIndex = (codePoint + delta) & 0xffff;
    } else {
      const at = ranges + s * 2 + rangeOffset + (codePoint - start) * 2;
      const raw = view.getUint16(at);
      glyphIndex = raw === 0 ? 0 : (raw + delta) & 0xffff;
    }
    break;
  }
  if (glyphIndex === 0) throw new Error(`${file}: no glyph for U+${codePoint.toString(16)}`);

  const contours: GlyphPoint[][] = [];
  const read = (index: number, dx: number, dy: number): void => {
    const start = glyphStart(index);
    if (start === glyphStart(index + 1)) return; // an empty glyph
    const contourCount = view.getInt16(start);
    if (contourCount < 0) {
      // A composite: follow its components, offset (and possibly scaled).
      let at = start + 10;
      for (;;) {
        const flags = view.getUint16(at);
        const component = view.getUint16(at + 2);
        at += 4;
        let ox = 0;
        let oy = 0;
        if (flags & 0x0001) {
          ox = view.getInt16(at);
          oy = view.getInt16(at + 2);
          at += 4;
        } else {
          ox = view.getInt8(at);
          oy = view.getInt8(at + 1);
          at += 2;
        }
        if (flags & 0x0008) at += 2;
        else if (flags & 0x0040) at += 4;
        else if (flags & 0x0080) at += 8;
        read(component, dx + ox, dy + oy);
        if (!(flags & 0x0020)) break;
      }
      return;
    }

    let at = start + 10;
    const ends: number[] = [];
    for (let i = 0; i < contourCount; i += 1) {
      ends.push(view.getUint16(at));
      at += 2;
    }
    const instructionLength = view.getUint16(at);
    at += 2 + instructionLength;
    const pointCount = contourCount === 0 ? 0 : ends[contourCount - 1] + 1;

    const flags: number[] = [];
    while (flags.length < pointCount) {
      const flag = view.getUint8(at);
      at += 1;
      flags.push(flag);
      if (flag & 0x08) {
        let repeat = view.getUint8(at);
        at += 1;
        while (repeat > 0) {
          flags.push(flag);
          repeat -= 1;
        }
      }
    }
    const xs: number[] = [];
    let x = 0;
    for (const flag of flags) {
      if (flag & 0x02) {
        const delta = view.getUint8(at);
        at += 1;
        x += flag & 0x10 ? delta : -delta;
      } else if (!(flag & 0x10)) {
        x += view.getInt16(at);
        at += 2;
      }
      xs.push(x);
    }
    const ys: number[] = [];
    let y = 0;
    for (const flag of flags) {
      if (flag & 0x04) {
        const delta = view.getUint8(at);
        at += 1;
        y += flag & 0x20 ? delta : -delta;
      } else if (!(flag & 0x20)) {
        y += view.getInt16(at);
        at += 2;
      }
      ys.push(y);
    }
    let point = 0;
    for (let i = 0; i < contourCount; i += 1) {
      const contour: GlyphPoint[] = [];
      for (; point <= ends[i]; point += 1) {
        contour.push({ x: xs[point] + dx, y: ys[point] + dy, on: (flags[point] & 0x01) !== 0 });
      }
      contours.push(contour);
    }
  };
  read(glyphIndex, 0, 0);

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
  if (!Number.isFinite(minX)) throw new Error(`${file}: the glyph has no outline`);
  return { unitsPerEm, contours, bounds: { min: { x: minX, y: minY }, max: { x: maxX, y: maxY } } };
}

/** Where the sign's own box goes: its ink box centred on its point of the ring. */
function signPlacement(glyph: Glyph): { scale: number; origin: Point } {
  const anchor = pt(SIGN.radius, SIGN.angle);
  const inkCentre = {
    x: (glyph.bounds.min.x + glyph.bounds.max.x) / 2,
    y: (glyph.bounds.min.y + glyph.bounds.max.y) / 2,
  };
  // Font units are y-up; the canvas is y-down. Inter's ink centre sits at the
  // em box's centre, which is where the prototype's `dominant-baseline: central`
  // puts the text, and its ink is symmetric about the advance width.
  return {
    scale: SIGN.size / glyph.unitsPerEm,
    origin: { x: anchor.x - inkCentre.x * (SIGN.size / glyph.unitsPerEm), y: anchor.y + inkCentre.y * (SIGN.size / glyph.unitsPerEm) },
  };
}

function fontToCanvas(point: Point, placement: { scale: number; origin: Point }): Point {
  return { x: placement.origin.x + point.x * placement.scale, y: placement.origin.y - point.y * placement.scale };
}

type Command =
  | { kind: 'M' | 'L'; to: Point }
  | { kind: 'Q'; control: Point; to: Point }
  | { kind: 'Z' };

/**
 * A TrueType contour as SVG-style commands, resolving implied on-curve points
 * (two off-curve points in a row) exactly as the format intends.
 */
function contourCommands(contour: GlyphPoint[]): Command[] {
  const count = contour.length;
  if (count === 0) return [];
  const first = contour.findIndex((point) => point.on);
  const commands: Command[] = [];
  // An all-off-curve contour starts at the midpoint of two of its points, the
  // first of which is then the control point of the opening curve.
  const start = first < 0 ? { x: (contour[0].x + contour[1].x) / 2, y: (contour[0].y + contour[1].y) / 2 } : contour[first];
  const origin = first < 0 ? 0 : first;
  commands.push({ kind: 'M', to: start });
  let step = 1;
  while (step <= count) {
    const current = contour[(origin + step) % count];
    if (current.on) {
      commands.push({ kind: 'L', to: current });
      step += 1;
    } else {
      const next = contour[(origin + step + 1) % count];
      // Two off-curve points in a row imply an on-curve point between them.
      const end = next.on ? next : { x: (current.x + next.x) / 2, y: (current.y + next.y) / 2, on: true };
      commands.push({ kind: 'Q', control: current, to: end });
      step += next.on ? 2 : 1;
    }
  }
  // The walk returns to where it started; 'Z' draws that closing line.
  commands.push({ kind: 'Z' });
  return commands;
}

/** A quadratic curve as a polyline, fine enough for 1024 pixels. */
function flattenQuad(from: Point, control: Point, to: Point): Point[] {
  const length = Math.hypot(control.x - from.x, control.y - from.y) + Math.hypot(to.x - control.x, to.y - control.y);
  const steps = Math.min(24, Math.max(1, Math.ceil(length / 0.15)));
  const points: Point[] = [];
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    points.push({
      x: u * u * from.x + 2 * u * t * control.x + t * t * to.x,
      y: u * u * from.y + 2 * u * t * control.y + t * t * to.y,
    });
  }
  return points;
}

function glyphPolygons(glyph: Glyph, placement: { scale: number; origin: Point }): Point[][] {
  return glyph.contours.map((contour) => {
    const commands = contourCommands(contour);
    const polygon: Point[] = [];
    let current = { x: 0, y: 0 };
    for (const command of commands) {
      if (command.kind === 'M') {
        current = fontToCanvas(command.to, placement);
        polygon.push(current);
      } else if (command.kind === 'L') {
        current = fontToCanvas(command.to, placement);
        polygon.push(current);
      } else if (command.kind === 'Q') {
        const control = fontToCanvas(command.control, placement);
        const to = fontToCanvas(command.to, placement);
        polygon.push(...flattenQuad(current, control, to));
        current = to;
      }
    }
    return polygon;
  });
}

// --------------------------------------------------------------- the drawing

function colourOf(hex: string): Rgb {
  const match = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`Unsupported colour "${hex}": expected #rrggbb`);
  const value = Number.parseInt(match[1], 16);
  return { r: (value >> 16) & 0xff, g: (value >> 8) & 0xff, b: value & 0xff };
}

function hexOf(colour: Rgb): string {
  const channel = (value: number): string => Math.round(value).toString(16).padStart(2, '0');
  return `#${channel(colour.r)}${channel(colour.g)}${channel(colour.b)}`;
}

/**
 * The mark, defined once: the ring sector and the dollar sign, in canvas units,
 * each with the fill it carries. Both the PNGs and the SVG come from this.
 */
function markShapes(silhouette: Rgb | null): Shape[] {
  const sector = sectorContours();
  const box = boundsOf(sector);
  const glyph = readGlyph(FONT, DOLLAR);
  const placement = signPlacement(glyph);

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
      name: 'sign',
      contours: glyphPolygons(glyph, placement),
      fill: { kind: 'solid', colour: silhouette ?? colourOf(SIGN_COLOUR) },
    },
  ];
}

/** The sign's box in canvas units — used by the checks and printed as a report. */
function signBox(silhouette: Rgb | null = null): Shape {
  const shapes = markShapes(silhouette);
  return shapes[1];
}

function distanceToSegment(point: Point, from: Point, to: Point): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.min(1, Math.max(0, ((point.x - from.x) * dx + (point.y - from.y) * dy) / lengthSquared));
  return Math.hypot(point.x - (from.x + t * dx), point.y - (from.y + t * dy));
}

/**
 * The sign against the canvas, as the ticket asks it: the farthest point of its
 * ink from the centre (the safe zone is 33), and its closest approach to the
 * ring — the two must not touch, so the gap has to stay above zero. Both are
 * measured on the same polygons the rasteriser fills.
 */
function signClearance(): { farthest: number; gap: number } {
  const shapes = markShapes(null);
  const ring = shapes[0].contours[0];
  const sign = shapes[1].contours;
  let farthest = 0;
  let gap = Infinity;
  for (const contour of sign) {
    for (const point of contour) {
      farthest = Math.max(farthest, Math.hypot(point.x - CENTRE, point.y - CENTRE));
      for (let i = 0; i < ring.length; i += 1) {
        gap = Math.min(gap, distanceToSegment(point, ring[i], ring[(i + 1) % ring.length]));
      }
    }
  }
  // The other direction: the ring's own vertices against the sign's edges.
  for (const vertex of ring) {
    for (const contour of sign) {
      for (let i = 0; i < contour.length; i += 1) {
        gap = Math.min(gap, distanceToSegment(vertex, contour[i], contour[(i + 1) % contour.length]));
      }
    }
  }
  return { farthest, gap };
}

// ------------------------------------------------------------------- colour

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
  const raw = lengthSquared === 0 ? 0 : ((point.x - fill.from.x) * dx + (point.y - fill.from.y) * dy) / lengthSquared;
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
 * sub-sample rows per pixel, the non-zero winding rule over the polygon edges.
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
        shape.fill.kind === 'gradient' ? gradientAt(shape.fill, toCanvas(view, { x: x + 0.5, y: y + 0.5 })) : shape.fill.colour;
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
      for (let i = 0; i < stride; i += 1) raw[out + 1 + i] = (image.data[row + i] - image.data[previous + i]) & 0xff;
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

function pathData(commands: Command[], map: (point: Point) => Point, precision = 3): string {
  const round = (value: number): string => {
    const text = value.toFixed(precision);
    return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
  };
  const point = (p: Point): string => `${round(map(p).x)} ${round(map(p).y)}`;
  return commands
    .map((command) => {
      if (command.kind === 'M') return `M ${point(command.to)}`;
      if (command.kind === 'L') return `L ${point(command.to)}`;
      if (command.kind === 'Q') return `Q ${point(command.control)} ${point(command.to)}`;
      return 'Z';
    })
    .join(' ');
}

/** The drawing as one portable file: no font, no viewer needed, the same mark. */
function markSvg(): string {
  const glyph = readGlyph(FONT, DOLLAR);
  const placement = signPlacement(glyph);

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

  const signPath = glyph.contours
    .map((contour) => pathData(contourCommands(contour), (point) => fontToCanvas(point, placement)))
    .join(' ');

  // The prototype's own gradient: the default objectBoundingBox runs (0,0) to
  // (1,1) of the sector's box; the canvas reading spells its corners out.
  const gradient =
    GRADIENT_SPACE === 'shape'
      ? 'x1="0" y1="0" x2="1" y2="1"'
      : `gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${CANVAS}" y2="${CANVAS}"`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- HasabXesib's mark. Generated by tools/app-icon.ts; edit the drawing there. -->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}" width="${CANVAS}" height="${CANVAS}">
  <defs>
    <linearGradient id="dusk" ${gradient}>
${STOPS.map((stop) => `      <stop offset="${stop.at}" stop-color="${stop.colour}"/>`).join('\n')}
    </linearGradient>
  </defs>
  <path d="${sectorPath}" fill="url(#dusk)"/>
  <path d="${signPath}" fill="${SIGN_COLOUR}"/>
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
    { file: 'splash-icon.png', size: 1024, markScale: 0, background: null, silhouette: null },
  ];
}

/** The splash's scale: the ring's outer radius is 102.5 pixels of a 1024 image. */
function splashScale(size: number): number {
  return SPLASH_RING_DIAMETER / 2 / ((RING.outer * size) / CANVAS);
}

function render(): void {
  const splashScaleValue = splashScale(1024);
  for (const recipe of recipes()) {
    const markScale = recipe.file === 'splash-icon.png' ? splashScaleValue : recipe.markScale;
    const target = newTarget(recipe.size, recipe.background);
    const drawn = recipe.file === 'android-icon-background.png' ? [] : markShapes(recipe.silhouette);
    for (const shape of drawn) drawShape(target, shape, { size: recipe.size, markScale });
    const image = toImage(target, recipe.background ? 3 : 4);
    const png = encodePng(image);
    writeFileSync(join(ASSETS, recipe.file), png);
    console.log(
      `${recipe.file.padEnd(30)} ${String(image.width).padStart(4)}x${image.height}  ` +
        `${image.channels === 4 ? 'RGBA' : 'RGB '}  ${(png.length / 1024).toFixed(1).padStart(6)} KiB  ` +
        `mark x${markScale.toFixed(4)}`,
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

/** How many separate pieces of ink there are, counting diagonal neighbours. */
function pieces(mask: Uint8Array, size: number): number {
  const seen = new Uint8Array(mask.length);
  const stack: number[] = [];
  let count = 0;
  for (let start = 0; start < mask.length; start += 1) {
    if (mask[start] === 0 || seen[start] !== 0) continue;
    count += 1;
    seen[start] = 1;
    stack.push(start);
    while (stack.length > 0) {
      const at = stack.pop() ?? 0;
      const x = at % size;
      const y = (at - x) / size;
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const next = ny * size + nx;
          if (mask[next] === 0 || seen[next] !== 0) continue;
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
  }
  return count;
}

function sameColour(pixel: Rgba, colour: Rgb, tolerance = 1): boolean {
  return Math.abs(pixel.r - colour.r) <= tolerance && Math.abs(pixel.g - colour.g) <= tolerance && Math.abs(pixel.b - colour.b) <= tolerance;
}

function verify(): { checks: Check[]; ok: boolean } {
  const checks: Check[] = [];
  const add = (ok: boolean, name: string, detail: string): void => {
    checks.push({ ok, name, detail });
  };
  const near = (actual: number, expected: number, tolerance: number): boolean => Math.abs(actual - expected) <= tolerance;

  const dusk = colourOf(DUSK);
  const lavender = colourOf(SIGN_COLOUR);
  const white = { r: 255, g: 255, b: 255 };
  const splashScaleValue = splashScale(1024);

  // The drawing itself, before any image: the sign's ink must sit inside the
  // safe zone and leave clear space to the ring (the ticket's rule).
  const clearance = signClearance();
  add(clearance.farthest <= 33, 'the drawing: the sign inside the safe zone', `${clearance.farthest.toFixed(2)} of 33 units`);
  add(clearance.gap > 0, 'the drawing: the sign clear of the ring', `${clearance.gap.toFixed(2)} units of clear space`);

  for (const recipe of recipes()) {
    const name = recipe.file;
    const image = decodePng(readFileSync(join(ASSETS, name)));
    const markScale = name === 'splash-icon.png' ? splashScaleValue : recipe.markScale;
    const view: View = { size: recipe.size, markScale };
    // The mark's ink: white on transparency for the monochrome layer, the
    // colours of the drawing elsewhere.
    const inkColour = recipe.silhouette;
    const ground = recipe.background;
    const isInk = (pixel: Rgba): boolean =>
      inkColour !== null ? pixel.a > 127 : ground !== null ? !sameColour(pixel, ground) : pixel.a > 127;

    add(image.width === recipe.size && image.height === recipe.size, `${name}: size`, `${image.width}x${image.height} (expected ${recipe.size}x${recipe.size})`);
    add(image.channels === (recipe.background ? 3 : 4), `${name}: colour type`, `${image.channels === 4 ? 'RGBA' : 'RGB'} (expected ${recipe.background ? 'RGB, no transparency' : 'RGBA'})`);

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

    // The mark's box in pixel space, from the drawing's own geometry: the union
    // of the ring's ink (27 units right and down at 90° and 180°, 27·cos(15°)
    // up and left, since the gap takes the top left corner) and the sign's.
    const markShapesForBox = markShapes(null);
    const box = boundsOf(markShapesForBox.flatMap((shape) => shape.contours));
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
    const inkMask = new Uint8Array(image.width * image.height);
    for (let y = 0; y < image.height; y += 1) {
      for (let x = 0; x < image.width; x += 1) {
        const pixel = readPixel(image, x, y);
        if (!isInk(pixel)) continue;
        inkCount += 1;
        inkMask[y * image.width + x] = 1;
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

    const outerRadius = RING.outer * markScale * (recipe.size / CANVAS);
    const edgeTolerance = Math.max(1.5, outerRadius * 0.02);

    // The ring's outer edge, walked out along rays that only cross the ring
    // (the sign sits at 285°..340° of the 255°..375° gap).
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
      edges.every((edge) => near(edge * (markScale * recipe.size) / CANVAS, outerRadius, edgeTolerance)),
      `${name}: the ring's outer edge at ${edgeAngles.join('°, ')}°`,
      `${edges.map((edge) => edge.toFixed(2)).join(' ')} units (expected ${RING.outer.toFixed(2)})`,
    );

    const farthestUnits = farthest / ((markScale * recipe.size) / CANVAS);
    if (recipe.safeZone) {
      // The adaptive icon's safe zone: the central 66 of the 108 canvas.
      add(farthestUnits <= 33, `${name}: the mark inside the safe zone`, `${farthestUnits.toFixed(2)} of 33 units`);
    }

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
    add(ringOk, `${name}: the ring at ${ringAngles.join('°, ')}°`, ringPixels.map((p) => hexOf(p)).join(' '));

    // The gap at the top left, sampled clear of the sign (it spans 285°..340°).
    const gapAngles = [262, 270, 278, 352, 360, 368];
    let gapOk = true;
    const gapPixels: Rgba[] = [];
    for (const angle of gapAngles) {
      const point = toPixel(view, pt(midRadius, angle));
      const pixel = readPixel(image, Math.round(point.x), Math.round(point.y));
      gapPixels.push(pixel);
      if (recipe.background ? !sameColour(pixel, recipe.background, 2) : pixel.a !== 0) gapOk = false;
    }
    add(gapOk, `${name}: the gap at ${gapAngles.join('°, ')}°`, gapPixels.map((p) => hexOf(p)).join(' '));

    // The dollar sign: its own ink, classified by colour, inside the sign's box.
    const sign = signBox(recipe.silhouette);
    const signBounds = boundsOf(sign.contours);
    const signLeft = toPixel(view, signBounds.min).x;
    const signTop = toPixel(view, signBounds.min).y;
    const signRight = toPixel(view, signBounds.max).x;
    const signBottom = toPixel(view, signBounds.max).y;
    let signInk = 0;
    let signMinX = Infinity;
    let signMinY = Infinity;
    let signMaxX = -Infinity;
    let signMaxY = -Infinity;
    let signFarthest = 0;
    const isSign = (pixel: Rgba): boolean => {
      if (inkColour) return sameColour(pixel, inkColour, 2);
      if (pixel.a < 128) return false;
      // The soft lavender: bright, and bluer than the ring's indigo-to-pink ramp.
      return pixel.r > 180 && pixel.g > 190 && pixel.b > 235;
    };
    const fromX = Math.max(0, Math.floor(signLeft - 2));
    const toX = Math.min(image.width, Math.ceil(signRight + 2));
    const fromY = Math.max(0, Math.floor(signTop - 2));
    const toY = Math.min(image.height, Math.ceil(signBottom + 2));
    for (let y = fromY; y < toY; y += 1) {
      for (let x = fromX; x < toX; x += 1) {
        const pixel = readPixel(image, x, y);
        if (!isSign(pixel)) continue;
        signInk += 1;
        signMinX = Math.min(signMinX, x);
        signMinY = Math.min(signMinY, y);
        signMaxX = Math.max(signMaxX, x + 1);
        signMaxY = Math.max(signMaxY, y + 1);
        signFarthest = Math.max(signFarthest, Math.hypot(x + 0.5 - image.width / 2, y + 0.5 - image.height / 2));
      }
    }
    const signTolerance = Math.max(2, 0.06 * (signBottom - signTop));
    add(signInk > 0, `${name}: the dollar sign in the gap`, `${signInk} pixels`);
    add(
      near(signMinX, signLeft, signTolerance) &&
        near(signMinY, signTop, signTolerance) &&
        near(signMaxX, signRight, signTolerance) &&
        near(signMaxY, signBottom, signTolerance),
      `${name}: the sign's box`,
      `${signMinX},${signMinY}..${signMaxX},${signMaxY} px (expected ${signLeft.toFixed(1)},${signTop.toFixed(1)}..${signRight.toFixed(1)},${signBottom.toFixed(1)})`,
    );

    // The sign's ink, measured on the pixels: how far its farthest one sits
    // from the centre in canvas units (the drawing's own value is
    // `clearance.farthest`, and the safe zone is 33).
    const perUnit = (markScale * recipe.size) / CANVAS;
    const signFarthestUnits = signFarthest / perUnit;
    const signUnitTolerance = Math.max(0.3, 1.5 / perUnit);
    const signInside = recipe.safeZone ? signFarthestUnits <= 33 : true;
    add(
      near(signFarthestUnits, clearance.farthest, signUnitTolerance) && signInside,
      `${name}: the sign's ink in the safe zone`,
      `${signFarthestUnits.toFixed(2)} units (expected ${clearance.farthest.toFixed(2)}${recipe.safeZone ? ', of 33' : ''})`,
    );

    // The sign touches no part of the ring: the ink is exactly two separate
    // pieces, the ring and the sign. If they touched, this would be one piece.
    const count = pieces(inkMask, image.width);
    add(count === 2, `${name}: the mark is two separate pieces`, `${count} pieces (the ring and the sign)`);

    const corners = [
      readPixel(image, 0, 0),
      readPixel(image, recipe.size - 1, 0),
      readPixel(image, 0, recipe.size - 1),
      readPixel(image, recipe.size - 1, recipe.size - 1),
    ];
    if (ground !== null) {
      add(corners.every((p) => sameColour(p, ground, 0)), `${name}: the ground at the corners`, corners.map((p) => hexOf(p)).join(' '));
    } else {
      add(corners.every((p) => p.a === 0), `${name}: transparent at the corners`, corners.map((p) => `alpha ${p.a}`).join(' '));
    }

    if (recipe.silhouette) {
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
  }

  const svg = readFileSync(SVG_FILE, 'utf8');
  add(svg.includes('viewBox="0 0 108 108"'), 'app-icon.svg: the 108 canvas', 'viewBox 0 0 108 108');
  add(svg.includes('stop-color="#6366F1"') && svg.includes('stop-color="#8B5CF6"') && svg.includes('stop-color="#EC4899"'), 'app-icon.svg: the three stops', 'indigo, violet, pink');
  add(svg.includes(`fill="${SIGN_COLOUR}"`) && (svg.match(/<path /g) ?? []).length === 2, 'app-icon.svg: two paths', 'the ring and the sign');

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
  for (const check of checks) console.log(`  ${check.ok ? 'PASS' : 'FAIL'}  ${check.name.padEnd(44)} ${check.detail}`);
  const failed = checks.filter((check) => !check.ok).length;
  console.log('');
  console.log(`${checks.length - failed}/${checks.length} checks pass.`);
  for (const name of ['icon.png', 'android-icon-foreground.png', 'android-icon-background.png', 'android-icon-monochrome.png', 'favicon.png', 'splash-icon.png']) {
    const bytes = readFileSync(join(ASSETS, name)).length;
    console.log(`  assets/${name} ${(bytes / 1024).toFixed(1)} KiB`);
  }
  console.log(`  ${relative(ROOT, SVG_FILE)} ${(readFileSync(SVG_FILE).length / 1024).toFixed(1)} KiB`);
  if (!ok) process.exitCode = 1;
}

main();
