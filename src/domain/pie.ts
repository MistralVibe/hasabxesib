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
