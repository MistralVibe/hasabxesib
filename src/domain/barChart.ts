/**
 * Geometry for the hand-built income-vs-expenses chart on Reports (ADR-0005: no
 * chart/svg libs). Pure functions only: the screen maps the results to Views.
 * The box is the prototype's `.chart` (prototype-reports.html); the window is
 * the v2 one (ticket 02): twelve months, four of them filling the plot's width
 * and the newest at the right edge, scrollable sideways into the past.
 */

/** Height of the chart box, unchanged from v1. */
export const BAR_CHART_HEIGHT = 150;
/** Headroom above the tallest bar, so its value label fits inside the box. */
export const BAR_LABEL_HEADROOM = 32;
/** Vertical span the values are drawn in: the scale max on the top gridline, zero on the baseline. */
export const BAR_PLOT_HEIGHT = BAR_CHART_HEIGHT - BAR_LABEL_HEADROOM;
/** How many month cells fill the plot's width; the chart scrolls over the rest. */
export const BAR_CELLS_VISIBLE = 4;
/** Each bar takes this share of its cell's width (v1's 9px bars are wide now). */
export const BAR_WIDTH_RATIO = 0.3;
/** The column of a cell that answers a tap is this share of it, centred on its bar. */
export const BAR_COLUMN_RATIO = 0.32;
/** Gap between the income bar and the expenses bar of one cell. */
export const BAR_PAIR_GAP = 3;
/** Gap between a bar's top and its value label. */
export const BAR_VALUE_GAP = 3;
/** Shortest drawn bar, so a month of almost nothing still shows a mark. */
export const BAR_MIN_HEIGHT = 2;

/** The two bars of a month, in the order they are drawn (income on the left). */
export type BarSeries = 'income' | 'expense';

/** One month's place in the scrolled content, in the plot's coordinates. */
export interface BarCell {
  index: number;
  left: number;
  width: number;
}

/** One bar's place inside its cell: the tap column and the bar drawn centred in it. */
export interface BarColumn {
  series: BarSeries;
  /** Left edge of the tappable column, inside the cell. */
  left: number;
  /** Width of the tappable column. */
  width: number;
  /** Width of the drawn bar. */
  barWidth: number;
}

/** A cell's width: a quarter of the plot, so four months fill it. */
function cellWidthOf(plotWidth: number): number {
  return Math.max(0, plotWidth) / BAR_CELLS_VISIBLE;
}

/**
 * The month cells of the scrolled content, oldest first, each a quarter of the
 * plot's width. A cell is only as wide as it should be once the screen has
 * measured the plot; before that every cell collapses to zero.
 */
export function barCells(count: number, plotWidth: number): BarCell[] {
  const width = cellWidthOf(plotWidth);
  return Array.from({ length: Math.max(0, Math.trunc(count)) }, (_, index) => ({
    index,
    left: index * width,
    width,
  }));
}

/** Width of the scrolled content: all the cells together (three plots for twelve months). */
export function barChartContentWidth(count: number, plotWidth: number): number {
  const cells = barCells(count, plotWidth);
  const last = cells[cells.length - 1];
  return last ? last.left + last.width : 0;
}

/**
 * Scroll offset the chart opens at: the content's width minus the plot's width,
 * so the newest month sits at the right edge. Never negative — a chart whose
 * months already fit does not scroll.
 */
export function barChartInitialOffset(count: number, plotWidth: number): number {
  return Math.max(0, barChartContentWidth(count, plotWidth) - Math.max(0, plotWidth));
}

/**
 * The two columns of a cell: the income bar left of the expenses bar, the pair
 * and its gap centred in the cell. Each column is a hair wider than its bar, so
 * a full-height tap on the column catches the bar and the empty space above it
 * (a month with nothing in it answers too), while the cell's sides and the gap
 * between the two columns stay background.
 */
export function barColumns(cellWidth: number): [BarColumn, BarColumn] {
  const width = Math.max(0, cellWidth);
  const bar = width * BAR_WIDTH_RATIO;
  const column = width * BAR_COLUMN_RATIO;
  // The pair is 2 bars wide plus their gap, centred: the bars' centres sit half of
  // that apart, and never so far apart that a column would leave its cell.
  const offset = Math.min((bar + BAR_PAIR_GAP) / 2, Math.max(0, (width - column) / 2));
  const centre = width / 2;
  return [
    { series: 'income', left: centre - offset - column / 2, width: column, barWidth: bar },
    { series: 'expense', left: centre + offset - column / 2, width: column, barWidth: bar },
  ];
}

/**
 * Height of a bar: the figure against the tallest of the window's twelve
 * months, on the plot's vertical span. Nothing is drawn for zero, and a tiny
 * figure keeps a sliver.
 */
export function barHeight(value: number, max: number): number {
  if (!(value > 0) || !(max > 0)) return 0;
  return Math.max(BAR_MIN_HEIGHT, (value / max) * BAR_PLOT_HEIGHT);
}

/**
 * Top of a bar's value label in the chart box's coordinates: one gap above the
 * bar, and never above the plot's top — the headroom absorbs the label of the
 * tallest bar, and a shorter box pushes its label down over the bar instead.
 * A zero bar's label lands at the baseline, where its 0 is read.
 */
export function barValueLabelTop(barHeight: number, labelHeight: number): number {
  return Math.max(0, BAR_CHART_HEIGHT - Math.max(0, barHeight) - BAR_VALUE_GAP - labelHeight);
}
