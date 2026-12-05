/**
 * Geometry for the hand-built spending pie on Reports (ADR-0005: no chart/svg
 * libs). The pie is drawn with the rotated-halves technique — each arc is a
 * half-disc clip rotated to the arc's start angle holding a half-disc of the
 * slice colour rotated by the sweep — so a single arc can cover at most 180°.
 */

/** One drawable arc of the pie. Angles in degrees, clockwise from 12 o'clock. */
export interface PieArc {
  key: string;
  color: string;
  start: number;
  sweep: number;
}

export interface PieSlice {
  color: string;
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
 * Turns shares into contiguous pie arcs. Shares are normalised over the
 * slices received, slices larger than 180° are split into chunks, the last
 * slice absorbs the remainder so the pie always closes exactly at 360°, and
 * every arc that does not close the pie overlaps the next start by `seamDeg`
 * so antialiasing never opens a seam between slices.
 */
export function pieArcs(slices: PieSlice[], seamDeg = 0.5): PieArc[] {
  const total = slices.reduce((sum, s) => sum + s.share, 0);
  if (total <= 0) return [];
  const arcs: PieArc[] = [];
  let start = 0;
  slices.forEach((slice, sliceIndex) => {
    const isLast = sliceIndex === slices.length - 1;
    // The last slice fills whatever remains so the pie closes exactly.
    const sweep = isLast ? 360 - start : (slice.share / total) * 360;
    let remaining = sweep;
    while (remaining > MIN_ARC_DEG) {
      const part = Math.min(remaining, 180);
      const closesPie = isLast && remaining - part <= MIN_ARC_DEG;
      arcs.push({
        key: `${sliceIndex}-${arcs.length}`,
        color: slice.color,
        start,
        sweep: part + (closesPie ? 0 : seamDeg),
      });
      start += part;
      remaining -= part;
    }
  });
  return arcs;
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
