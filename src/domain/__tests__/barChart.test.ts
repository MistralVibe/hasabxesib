import {
  BAR_CELLS_VISIBLE,
  BAR_CHART_HEIGHT,
  BAR_LABEL_HEADROOM,
  BAR_PLOT_HEIGHT,
  BAR_VALUE_GAP,
  barCells,
  barChartContentWidth,
  barChartInitialOffset,
  barColumns,
  barHeight,
  barValueLabelTop,
} from '../barChart';

describe('bar chart box (prototype .chart, v2 window)', () => {
  it('keeps the prototype box: 150 tall with 32 of headroom for the value labels', () => {
    expect(BAR_CHART_HEIGHT).toBe(150);
    expect(BAR_LABEL_HEADROOM).toBe(32);
    expect(BAR_PLOT_HEIGHT).toBe(118);
    expect(BAR_VALUE_GAP).toBe(3);
  });

  it('shows four months at a time', () => {
    expect(BAR_CELLS_VISIBLE).toBe(4);
  });
});

describe('barCells', () => {
  it('gives four cells the plot width, so a cell is a quarter of it', () => {
    const cells = barCells(12, 280);
    expect(cells.map((cell) => cell.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(cells.map((cell) => cell.width)).toEqual(Array(12).fill(70));
    expect(cells.slice(0, 4).map((cell) => cell.left)).toEqual([0, 70, 140, 210]);
    // The first four cells end exactly at the plot's right edge.
    expect(cells[3].left + cells[3].width).toBe(280);
    // Twelve cells are three plot widths wide.
    expect(cells[11].left).toBe(770);
    expect(cells[11].left + cells[11].width).toBe(840);
  });

  it('keeps a fractional plot width exact instead of rounding the cells', () => {
    const cells = barCells(3, 278);
    expect(cells.map((cell) => cell.left)).toEqual([0, 69.5, 139]);
    expect(cells[2].left + cells[2].width).toBe(208.5);
  });

  it('draws nothing before the plot has been measured, and nothing for no months', () => {
    expect(barCells(12, 0)).toEqual(Array.from({ length: 12 }, (_, index) => ({ index, left: 0, width: 0 })));
    expect(barCells(12, -10).every((cell) => cell.width === 0)).toBe(true);
    expect(barCells(0, 280)).toEqual([]);
  });
});

describe('barChartContentWidth', () => {
  it('is twelve cells wide, the current month ending at its right edge', () => {
    expect(barChartContentWidth(12, 280)).toBe(840);
    expect(barChartContentWidth(12, 278)).toBe(834);
  });

  it('is empty before the plot has been measured', () => {
    expect(barChartContentWidth(12, 0)).toBe(0);
    expect(barChartContentWidth(0, 280)).toBe(0);
  });
});

describe('barChartInitialOffset', () => {
  it('opens scrolled to its end: the newest four months fill the plot exactly', () => {
    const offset = barChartInitialOffset(12, 280);
    expect(offset).toBe(560); // 840 - 280
    expect(barChartContentWidth(12, 280) - offset).toBe(280); // the current month at the right edge
  });

  it('never scrolls a chart that already fits', () => {
    expect(barChartInitialOffset(4, 280)).toBe(0);
    expect(barChartInitialOffset(3, 280)).toBe(0);
    expect(barChartInitialOffset(0, 280)).toBe(0);
    expect(barChartInitialOffset(12, 0)).toBe(0);
    expect(barChartInitialOffset(12, -100)).toBe(0);
  });

  it('scrolls three plots of content back over two plots, whatever the device width', () => {
    expect(barChartInitialOffset(12, 100)).toBe(200);
    expect(barChartInitialOffset(8, 280)).toBe(280);
    expect(barChartInitialOffset(6, 280)).toBe(140);
  });
});

describe('barColumns', () => {
  it('puts the income bar left of the expenses bar, the pair centred in the cell', () => {
    const [income, expense] = barColumns(70);
    expect(income.series).toBe('income');
    expect(expense.series).toBe('expense');
    expect(income.barWidth).toBeCloseTo(21, 6); // 30% of the cell: v1's 9px bar, now wide
    // 21 + 3 gap + 21 = 45 wide, centred in 70: the bars' centres are 23 and 47.
    expect(income.left + income.width / 2).toBeCloseTo(23, 6);
    expect(expense.left + expense.width / 2).toBeCloseTo(47, 6);
  });

  it('keeps two tap columns inside the cell, apart from each other and a hair wider than their bars', () => {
    const [income, expense] = barColumns(70);
    expect(income.left).toBeGreaterThanOrEqual(0);
    expect(expense.left + expense.width).toBeLessThanOrEqual(70);
    expect(income.left + income.width).toBeLessThanOrEqual(expense.left);
    expect(income.width).toBeCloseTo(22.4, 6);
    expect(income.width).toBeGreaterThan(income.barWidth);
    // The pair is symmetric about the cell's centre.
    expect(income.left).toBeCloseTo(70 - (expense.left + expense.width), 6);
  });

  it('has no geometry before the plot has been measured', () => {
    expect(barColumns(0).map((column) => [column.left, column.width, column.barWidth])).toEqual([
      [0, 0, 0],
      [0, 0, 0],
    ]);
  });
});

describe('barHeight', () => {
  it('maps the tallest figure of the window onto the plot height and nothing onto zero', () => {
    expect(barHeight(668, 668)).toBe(118);
    expect(barHeight(334, 668)).toBe(59);
    expect(barHeight(0, 668)).toBe(0);
  });

  it('keeps a sliver for a tiny positive figure, so the month still shows a mark', () => {
    expect(barHeight(1, 100000)).toBe(2);
  });

  it('draws nothing without a positive scale', () => {
    expect(barHeight(10, 0)).toBe(0);
    expect(barHeight(-5, 100)).toBe(0);
  });
});

describe('barValueLabelTop', () => {
  it('sits one gap above the bar, the tallest bar using the headroom', () => {
    expect(barValueLabelTop(barHeight(668, 668), 9)).toBe(20); // 150 - 118 - 3 - 9
    expect(barValueLabelTop(59, 9)).toBe(79);
  });

  it('shows a zero at the baseline', () => {
    expect(barValueLabelTop(0, 9)).toBe(138); // its bottom settles 3 above the baseline
    expect(barValueLabelTop(0, 9) + 9 + BAR_VALUE_GAP).toBe(BAR_CHART_HEIGHT);
  });

  it('never goes above the top of the plot, whatever the label height', () => {
    expect(barValueLabelTop(118, 40)).toBe(0);
    for (const height of [0, 1, 40, 100, 117, 118]) {
      for (const labelHeight of [9, 20, 40]) {
        const top = barValueLabelTop(height, labelHeight);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(top + labelHeight).toBeLessThanOrEqual(BAR_CHART_HEIGHT);
        if (top > 0) expect(top + labelHeight + BAR_VALUE_GAP).toBeCloseTo(BAR_CHART_HEIGHT - height, 6);
      }
    }
  });
});
