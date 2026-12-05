/**
 * Geometry for the hand-built spending-trend chart on Reports (ADR-0005: no
 * chart/svg libs). Pure functions only: the screen maps the results to Views.
 * Values follow the prototype's `.trendwrap` box (prototype-reports.html).
 */

/** Height of the chart box. */
export const TREND_HEIGHT = 148;
/** Gap between the top edge and the top gridline; the peak point sits on that line. */
export const TREND_HEADROOM = 28;
/** Gap between the zero baseline and the bottom edge. */
export const TREND_FOOTROOM = 8;
/** Vertical span in which the values are drawn: the scale max on the top line, zero on the baseline. */
export const TREND_PLOT_HEIGHT = TREND_HEIGHT - TREND_HEADROOM - TREND_FOOTROOM;
/** y of the zero baseline (the area fill closes here). */
export const TREND_BASELINE = TREND_HEIGHT - TREND_FOOTROOM;

export interface Point {
  x: number;
  y: number;
}

/** y of a value on the zero-based scale, in the chart box's coordinates. */
export function trendY(value: number, max: number): number {
  return TREND_BASELINE - (value / max) * TREND_PLOT_HEIGHT;
}

/** Rounds to one significant digit: 400.8 -> 400, 1,800 -> 2,000. */
function roundToOneSignificantDigit(value: number): number {
  if (value <= 0) return 0;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.round(value / magnitude) * magnitude;
}

/**
 * Axis values of the gridlines, top to bottom: the scale max (the peak sits on
 * it), a round figure near 60% of it (the prototype places its middle line at
 * 400 under 668) and zero. The middle line is dropped when the maximum is too
 * small to hold a whole figure between it and zero.
 */
export function trendGridValues(max: number): number[] {
  const top = Math.max(1, max);
  const middle = Math.max(1, roundToOneSignificantDigit(top * 0.6));
  return middle < top ? [top, middle, 0] : [top, 0];
}

/** Polyline points: the months spread evenly over `width`, the first at 0 and the last at `width`. */
export function trendPoints(values: number[], width: number, max: number): Point[] {
  if (values.length === 0) return [];
  return values.map((value, i) => ({
    x: values.length === 1 ? width / 2 : (width * i) / (values.length - 1),
    y: trendY(value, max),
  }));
}

/**
 * The month a finger on the plot reads: the index of the point nearest to a
 * horizontal position, in the plot's own coordinates (0 at the first month's
 * point, `plotWidth` at the last one's — the layout `trendPoints` draws). A
 * position between two months snaps to the nearer one, and one past either end
 * is clamped onto that end, so the selection never leaves the chart and never
 * lands between two months. -1 when there are no months to select; the first
 * month while the plot has no width to snap to.
 */
export function trendNearestIndex(x: number, plotWidth: number, count: number): number {
  const months = Math.trunc(count);
  if (months <= 0) return -1;
  // A one-month chart centres its only point, so every position is that month.
  if (months === 1 || !(plotWidth > 0)) return 0;
  const position = Number.isFinite(x) ? x : 0;
  const nearest = Math.round((position / plotWidth) * (months - 1));
  return Math.min(months - 1, Math.max(0, nearest));
}

export interface TrendAreaRect {
  left: number;
  top: number;
  width: number;
  height: number;
  /** Degrees, clockwise, for a `rotate` transform about the rect's top-left corner. */
  rotate: number;
}

/**
 * A rectangle whose top edge, once rotated by the segment's angle about its
 * top-left corner, is the segment from `a` to `b` and that reaches down past
 * the baseline. Clipped to the segment's own column (x from `a` to `b`, y down
 * to the baseline) it paints exactly the area under the segment: the rect
 * starts `margin` before `a` and ends `margin` after `b` along the segment
 * because a point straight below either end lies across the line's direction,
 * not along it.
 */
export function trendAreaRect(a: Point, b: Point, margin = TREND_HEIGHT): TrendAreaRect {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = Math.hypot(dx, dy) || 1;
  const ux = dx / length;
  const uy = dy / length;
  return {
    left: a.x - margin * ux,
    top: a.y - margin * uy,
    width: length + margin * 2,
    height: margin * 2,
    rotate: (Math.atan2(dy, dx) * 180) / Math.PI,
  };
}

/**
 * A theme hex colour ('#RRGGBB' or '#RGB') at `alpha`, as an rgba string.
 * Gradients that fade a colour out must keep its channels and only drop the
 * alpha: fading to `transparent` dips through black between the stops.
 */
export function withAlpha(hex: string, alpha: number): string {
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!match) throw new Error(`withAlpha expects a hex colour, got "${hex}"`);
  const shorthand = match[1].length === 3;
  const full = shorthand ? match[1].split('').map((channel) => channel + channel).join('') : match[1];
  const rgb = parseInt(full, 16);
  const a = Math.min(1, Math.max(0, alpha));
  return `rgba(${(rgb >> 16) & 255}, ${(rgb >> 8) & 255}, ${rgb & 255}, ${a})`;
}
