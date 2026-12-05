/**
 * The hand-built spending pie on Reports (ADR-0005: no chart/svg libs): the
 * slices the month draws, their geometry, the slice under a finger and the
 * place of the name pill that follows the selected one. The pie itself is
 * drawn with the rotated-halves technique — each arc is a half-disc clip
 * rotated to the arc's start angle holding a half-disc of the slice colour
 * rotated by the sweep — so a single arc can cover at most 180°. Angles are in
 * degrees, clockwise from 12 o'clock.
 */

import { Money } from './types';

/** One slice of the pie as it is drawn: its identity, colour and share. */
export interface PieSlice {
  /** What the slice stands for (a category id, or the "Other" key); the slice's index when omitted. */
  key?: string;
  color: string;
  share: number;
}

/** One drawable arc of the pie. */
export interface PieArc {
  /** Unique among the pie's arcs (the React key). */
  key: string;
  /** The `PieSlice` this arc paints. */
  sliceKey: string;
  color: string;
  start: number;
  sweep: number;
}

/** The angular range of one slice, before it is split into drawable arcs. */
export interface PieSliceRange {
  key: string;
  color: string;
  start: number;
  sweep: number;
}

/** The key of the slice that stands for every category beyond the biggest ones. */
export const PIE_OTHER_KEY = 'other';

/** One slice the pie draws: a category's spending, or the sum of the smaller ones. */
export interface PieSpendSlice {
  /** The category's id, or `PIE_OTHER_KEY`. */
  key: string;
  color: string;
  amount: Money;
  /** 0..1 of the month's spending. */
  share: number;
}

/** Centre-hole comparison chip (prototype .vschip): text + tint pair. */
export interface PieChip {
  text: string;
  color: string;
  background: string;
}

/** Slivers below this many degrees are not worth a view pair. */
const MIN_ARC_DEG = 0.05;

/**
 * A share of the whole as the whole per cent the legends, the labels and the
 * spoken summaries show: 0.4234 reads as 42.
 */
export function percentOf(share: number): number {
  return Math.round(share * 100);
}

/**
 * The month's category spend as the pie draws it: the `maxCategories` biggest
 * rows when there are more than that, plus one "Other" slice for the sum of
 * the rest (in `otherColor`), so the pie adds up to the whole month. A month
 * with `maxCategories` or fewer categories has no "Other" slice. The rows are
 * sorted by amount first, so the pie shows the biggest even if the list did
 * not. The top-categories list is untouched by this: its rows are categories,
 * and an "Other" slice has no row there.
 */
export function pieSlices(
  rows: readonly PieSpendSlice[],
  maxCategories: number,
  otherColor: string,
): PieSpendSlice[] {
  const sorted = [...rows].sort((a, b) => b.amount - a.amount);
  if (sorted.length <= maxCategories) return sorted;
  const biggest = sorted.slice(0, maxCategories);
  const rest = sorted.slice(maxCategories);
  return [
    ...biggest,
    {
      key: PIE_OTHER_KEY,
      color: otherColor,
      amount: rest.reduce((sum, row) => sum + row.amount, 0),
      share: rest.reduce((sum, row) => sum + row.share, 0),
    },
  ];
}

/**
 * Each slice's exact angular range, in drawing order: shares are normalised
 * over the slices received and the last slice absorbs the remainder, so the
 * ranges tile [0, 360] with no gap and no overlap. An unkeyed slice is named
 * by its index, so every range (and the arcs made from it) has a key.
 */
export function pieSliceRanges(slices: readonly PieSlice[]): PieSliceRange[] {
  const total = slices.reduce((sum, slice) => sum + slice.share, 0);
  if (total <= 0) return [];
  const ranges: PieSliceRange[] = [];
  let start = 0;
  slices.forEach((slice, index) => {
    const isLast = index === slices.length - 1;
    const sweep = isLast ? 360 - start : (slice.share / total) * 360;
    ranges.push({ key: slice.key ?? String(index), color: slice.color, start, sweep });
    start += sweep;
  });
  return ranges;
}

/**
 * Turns the slices into contiguous pie arcs. Slices larger than 180° are split
 * into chunks, the last slice's last chunk closes the pie exactly at 360°, and
 * every arc that does not close the pie overlaps the next start by `seamDeg`
 * so antialiasing never opens a seam between slices. Each arc names the slice
 * it paints, which is how a tap becomes a slice again (`pieSliceAt`).
 */
export function pieArcs(slices: readonly PieSlice[], seamDeg = 0.5): PieArc[] {
  const arcs: PieArc[] = [];
  for (const range of pieSliceRanges(slices)) {
    let start = range.start;
    let remaining = range.sweep;
    while (remaining > MIN_ARC_DEG) {
      const part = Math.min(remaining, 180);
      // A chunk that reaches 360 is the one that closes the pie: no seam overlap.
      const closesPie = start + part >= 360 - MIN_ARC_DEG;
      arcs.push({
        key: `${range.key}-${arcs.length}`,
        sliceKey: range.key,
        color: range.color,
        start,
        sweep: part + (closesPie ? 0 : seamDeg),
      });
      start += part;
      remaining -= part;
    }
  }
  return arcs;
}

/** A point in a box: points from its top-left corner. */
export interface PiePoint {
  x: number;
  y: number;
}

/** The tap's pie and what it draws, for `pieSliceAt`. */
export interface PieTapOptions {
  /** The pie's box, square, in points. */
  size: number;
  /** Ring thickness: the hole is inset this much from the pie's edge. */
  holeInset: number;
  /** The arcs as the pie draws them. */
  arcs: readonly PieArc[];
  /**
   * The slice drawn pulled out of the pie, and the vector its arcs moved by:
   * a tap on the pulled-out copy belongs to it, not to the space it left.
   */
  exploded?: { key: string; dx: number; dy: number };
}

/**
 * The key of the slice drawn under a tap, or null when the tap is in the hole,
 * outside the ring, or past the pie's box. Taps are resolved by geometry: the
 * distance from the centre says whether the tap is on the ring and the angle
 * says which arc, in the frame each slice is drawn in (so the pulled-out slice
 * answers where it is now, not where it was).
 */
export function pieSliceAt(
  point: PiePoint,
  { size, holeInset, arcs, exploded }: PieTapOptions,
): string | null {
  const centre = size / 2;
  const holeRadius = centre - holeInset;
  for (const arc of arcs) {
    const moved = exploded && arc.sliceKey === exploded.key ? exploded : null;
    const x = point.x - centre - (moved?.dx ?? 0);
    const y = point.y - centre - (moved?.dy ?? 0);
    const distance = Math.hypot(x, y);
    if (distance < holeRadius || distance > centre) continue;
    // The angle of the tap in its slice's frame, clockwise from 12 o'clock.
    const angle = ((((Math.atan2(x, -y) * 180) / Math.PI) % 360) + 360) % 360;
    const fromStart = (((angle - arc.start) % 360) + 360) % 360;
    if (fromStart < arc.sweep) return arc.sliceKey;
  }
  return null;
}

/**
 * The unit direction of an angle, in the pie's coordinates (y grows down), so
 * `x: sin(angle)`, `y: -cos(angle)`: 0° points up, 90° right, 180° down.
 */
export function pieDirection(angle: number): { x: number; y: number } {
  const radians = (angle * Math.PI) / 180;
  return { x: Math.sin(radians), y: -Math.cos(radians) };
}

/** A box in points. */
export interface PieBox {
  width: number;
  height: number;
}

/** Where one box sits in another: points from the container's top-left corner. */
export interface PieBoxPlacement {
  left: number;
  top: number;
}

/**
 * Height of the box the pie is drawn in: the pie itself plus, above and below
 * it, the name pill's height and `margin`, so a pill pointing straight up or
 * down still fits inside the box.
 */
export function pieContainerHeight(size: number, pillHeight: number, margin = 12): number {
  return size + 2 * (pillHeight + margin);
}

/** The selected slice's direction, the pull-out and the pill, for `piePillPlacement`. */
export interface PiePillOptions {
  /** The middle of the slice's angle, in degrees clockwise from 12 o'clock. */
  angle: number;
  /** The pie's box, square, in points; the pie is centred in its container. */
  size: number;
  /** How far the selected slice is pulled out of the pie. */
  explode: number;
  /** Air between the ring as drawn and the pill's near edge. */
  gap: number;
  /** The pill once laid out: its text is one line, so its size is known then. */
  pill: PieBox;
  /** The box the pill must stay inside (the pie's container). */
  container: PieBox;
}

/**
 * Where the name pill goes: its box inside the pie's container. The pill's
 * centre is placed in the direction of the slice's middle angle, with its near
 * edge the `gap` beyond the ring as drawn (beyond the pull-out too), and a pill
 * that would leave the container at an edge is pushed back inside instead — so
 * it may overlap the faded part of the pie, and never the card's edge.
 */
export function piePillPlacement({
  angle,
  size,
  explode,
  gap,
  pill,
  container,
}: PiePillOptions): PieBoxPlacement {
  const direction = pieDirection(angle);
  const halfWidth = pill.width / 2;
  const halfHeight = pill.height / 2;
  // How far a ray from the centre leaves the pill's box: the rectangle's reach
  // in that direction, so the near edge always sits on the ring and never cuts it.
  const reach = Math.min(
    direction.x === 0 ? Infinity : halfWidth / Math.abs(direction.x),
    direction.y === 0 ? Infinity : halfHeight / Math.abs(direction.y),
  );
  const distance = size / 2 + explode + gap + reach;
  const centreX = container.width / 2 + direction.x * distance;
  const centreY = container.height / 2 + direction.y * distance;
  const within = (value: number, max: number) => Math.max(0, Math.min(max, value));
  return {
    left: within(centreX - halfWidth, Math.max(0, container.width - pill.width)),
    top: within(centreY - halfHeight, Math.max(0, container.height - pill.height)),
  };
}

/** Width of a circle of `radius` at `distance` from its centre: 0 at and beyond the edge. */
export function circleWidthAt(radius: number, distance: number): number {
  const d = Math.min(Math.abs(distance), radius);
  return 2 * Math.sqrt(radius * radius - d * d);
}

/**
 * One row of the pie's centre stack, measured from its laid-out box. `height` is
 * the box at the row's natural font size and `minHeight` the box once its text has
 * shrunk to its minimum font scale (`adjustsFontSizeToFit`); a text row's glyphs
 * (cap height plus descender) are about `fontSize` tall and sit at the bottom of
 * its box, the leading above them carries nothing visible; a pill (fully rounded
 * chip) is visible to the ends of its box.
 */
export type PieCenterRow = {
  height: number;
  /** Space between the row and the one above it. */
  gapAbove: number;
  minHeight?: number;
} & ({ shape: 'text'; fontSize: number } | { shape: 'pill' });

/**
 * The widest width of each row of the centre stack — stacked top to bottom with
 * their gaps and centred in the hole — that keeps the row's visible shape inside a
 * circle of `radius`. A text row is limited by the chord at the top of its glyphs
 * (the farthest visible edge from the centre), a pill by its rounded ends: the
 * centre of its far end must stay within `radius` minus the end's radius. The rows
 * are placed as if none had shrunk, which is the worst case for the top and bottom
 * rows (a shorter stack only moves them towards the centre); an edge may still move
 * away from the centre by half of what shrinks on its other side, so that is added.
 */
export function pieCenterRowWidths(radius: number, rows: PieCenterRow[]): number[] {
  const total = rows.reduce((sum, row, i) => sum + row.height + (i > 0 ? row.gapAbove : 0), 0);
  const shrink = rows.map((row) => row.height - (row.minHeight ?? row.height));
  // How far an edge at `y` (negative above the centre) can end up from the centre.
  const edgeDistance = (y: number, above: number, below: number) =>
    Math.abs(y) + (y < 0 ? above : below) / 2;

  let top = -total / 2;
  let shrinkAbove = 0;
  let shrinkBelow = shrink.reduce((sum, s) => sum + s, 0);
  return rows.map((row, i) => {
    if (i > 0) top += row.gapAbove;
    const bottom = top + row.height;
    const ownShrink = shrink[i];
    shrinkBelow -= ownShrink;
    let width: number;
    if (row.shape === 'pill') {
      const endRadius = row.height / 2;
      const centre = edgeDistance((top + bottom) / 2, shrinkAbove, shrinkBelow);
      // The end's cap centre must stay within `radius` minus the end's radius; a pill whose
      // own height no longer fits gets no width at all.
      width =
        centre + endRadius > radius
          ? 0
          : 2 * (endRadius + Math.sqrt(Math.max(0, (radius - endRadius) ** 2 - centre ** 2)));
    } else {
      const far = Math.max(
        edgeDistance(bottom - row.fontSize, shrinkAbove, shrinkBelow),
        edgeDistance(bottom, shrinkAbove, shrinkBelow),
      );
      width = circleWidthAt(radius, far);
    }
    top = bottom;
    shrinkAbove += ownShrink;
    return width;
  });
}
