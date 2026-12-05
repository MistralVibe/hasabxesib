import {
  TREND_BASELINE,
  TREND_HEADROOM,
  TREND_HEIGHT,
  TREND_PLOT_HEIGHT,
  Point,
  TrendAreaRect,
  trendAreaRect,
  trendGridValues,
  trendNearestIndex,
  trendPoints,
  trendY,
  withAlpha,
} from '../trendChart';

/** Local coordinates of `q` inside a rotated rect: along its top edge (u) and across it (v). */
function local(rect: TrendAreaRect, q: Point): { u: number; v: number } {
  const rad = (rect.rotate * Math.PI) / 180;
  const dx = q.x - rect.left;
  const dy = q.y - rect.top;
  return { u: dx * Math.cos(rad) + dy * Math.sin(rad), v: -dx * Math.sin(rad) + dy * Math.cos(rad) };
}

function covers(rect: TrendAreaRect, q: Point): boolean {
  const { u, v } = local(rect, q);
  return u >= 0 && u <= rect.width && v >= 0 && v <= rect.height;
}

describe('trend chart box (prototype .trendwrap)', () => {
  it('is 148 tall with the top gridline 28 down and the zero baseline 8 up from the bottom', () => {
    expect(TREND_HEIGHT).toBe(148);
    expect(TREND_HEADROOM).toBe(28);
    expect(TREND_BASELINE).toBe(140);
    expect(TREND_PLOT_HEIGHT).toBe(112);
  });

  it('maps the scale max onto the top gridline and zero onto the baseline', () => {
    expect(trendY(668, 668)).toBe(28);
    expect(trendY(0, 668)).toBe(140);
    // The prototype's middle gridline: 400 of 668 sits at y 72.9.
    expect(trendY(400, 668)).toBeCloseTo(72.93, 1);
  });
});

describe('trendGridValues', () => {
  it('gives the scale max, a round figure near 60% of it and zero (the prototype: 668 / 400 / 150 has its middle line at 60%)', () => {
    expect(trendGridValues(668)).toEqual([668, 400, 0]);
    expect(trendGridValues(66800)).toEqual([66800, 40000, 0]);
    expect(trendGridValues(3000)).toEqual([3000, 2000, 0]);
    expect(trendGridValues(100)).toEqual([100, 60, 0]);
  });

  it('always returns whole minor units, strictly descending, ending at zero and starting at the max', () => {
    for (const max of [1, 2, 3, 7, 15, 99, 1234, 99999, 250000, 123456789]) {
      const values = trendGridValues(max);
      expect(values[0]).toBe(max);
      expect(values[values.length - 1]).toBe(0);
      values.forEach((value) => {
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(max);
      });
      for (let i = 1; i < values.length; i++) {
        expect(values[i]).toBeLessThan(values[i - 1]);
      }
    }
  });

  it('drops the middle line when the maximum is too small for a round figure between it and zero', () => {
    expect(trendGridValues(1)).toEqual([1, 0]);
  });
});

describe('trendPoints', () => {
  it('spreads the months across the plot width, first at x 0 and last at the full width', () => {
    const points = trendPoints([0, 50, 100, 100], 264, 100);
    expect(points.map((p) => p.x)).toEqual([0, 88, 176, 264]);
    expect(points.map((p) => p.y)).toEqual([140, 84, 28, 28]);
  });

  it('centres a single month', () => {
    const [point] = trendPoints([40], 264, 100);
    expect(point.x).toBe(132);
    expect(point.y).toBeCloseTo(95.2, 6);
  });

  it('returns nothing without values', () => {
    expect(trendPoints([], 264, 100)).toEqual([]);
  });
});

describe('trendNearestIndex', () => {
  // Twelve months over a 264 wide plot: the points sit 24 apart, the last at 264.

  it('snaps a position to the point nearest to it, never between two months', () => {
    expect(trendNearestIndex(0, 264, 12)).toBe(0);
    expect(trendNearestIndex(11.9, 264, 12)).toBe(0);
    expect(trendNearestIndex(12, 264, 12)).toBe(1); // exactly between two months: the later one
    expect(trendNearestIndex(23.9, 264, 12)).toBe(1);
    expect(trendNearestIndex(24, 264, 12)).toBe(1);
    expect(trendNearestIndex(60, 264, 12)).toBe(3); // 12 past the 3rd point, 12 short of the 4th
    expect(trendNearestIndex(252, 264, 12)).toBe(11);
    expect(trendNearestIndex(264, 264, 12)).toBe(11); // the current month
  });

  it('never leaves the chart: a position past either end is clamped onto that end', () => {
    expect(trendNearestIndex(-40, 264, 12)).toBe(0);
    expect(trendNearestIndex(300, 264, 12)).toBe(11);
    expect(trendNearestIndex(1e9, 264, 12)).toBe(11);
  });

  it('answers with the month the finger is drawn over: it agrees with trendPoints', () => {
    const points = trendPoints([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], 264, 12);
    points.forEach((point, index) => {
      expect(trendNearestIndex(point.x, 264, points.length)).toBe(index);
    });
    // ... and with the point whose x is genuinely the closest, position by position.
    for (const x of [-5, 0, 3, 17, 25, 63.5, 100, 131, 260, 400]) {
      const closest = points.reduce(
        (best, point, index) => (Math.abs(point.x - x) < Math.abs(points[best].x - x) ? index : best),
        0,
      );
      expect(trendNearestIndex(x, 264, points.length)).toBe(closest);
    }
  });

  it('selects the only month of a one-month chart wherever the finger is', () => {
    expect(trendNearestIndex(0, 264, 1)).toBe(0);
    expect(trendNearestIndex(132, 264, 1)).toBe(0); // a single point is centred on the plot
    expect(trendNearestIndex(264, 264, 1)).toBe(0);
  });

  it('has nothing to select without a month to select', () => {
    expect(trendNearestIndex(0, 264, 0)).toBe(-1);
    expect(trendNearestIndex(120, 264, -3)).toBe(-1);
  });

  it('keeps the first month before the plot has been measured, or for a broken position', () => {
    expect(trendNearestIndex(120, 0, 12)).toBe(0);
    expect(trendNearestIndex(120, -5, 12)).toBe(0);
    expect(trendNearestIndex(Number.NaN, 264, 12)).toBe(0);
  });
});

describe('trendAreaRect', () => {
  // The prototype's last segment: (260, 91.4) -> (284, 28), rising steeply.
  const rising = trendAreaRect({ x: 260, y: 91.4 }, { x: 284, y: 28 });
  const falling = trendAreaRect({ x: 140, y: 86.3 }, { x: 164, y: 114.9 });

  it('lays its top edge on the segment, from the first point along the segment direction', () => {
    expect(local(rising, { x: 260, y: 91.4 }).v).toBeCloseTo(0, 6);
    expect(local(rising, { x: 284, y: 28 }).v).toBeCloseTo(0, 6);
    expect(rising.rotate).toBeCloseTo(-69.27, 1);
  });

  it('covers every point under the segment down to the baseline, whichever way the segment slopes', () => {
    for (const rect of [rising, falling]) {
      const [a, b] = rect === rising ? [{ x: 260, y: 91.4 }, { x: 284, y: 28 }] : [{ x: 140, y: 86.3 }, { x: 164, y: 114.9 }];
      const yAt = (x: number) => a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
      for (const x of [a.x, a.x + 6, a.x + 12, a.x + 18, b.x]) {
        const top = yAt(x);
        for (const y of [top + 0.5, top + 10, top + 40, 139.5, 140]) {
          expect(covers(rect, { x, y })).toBe(true);
        }
      }
    }
  });

  it('does not reach above the segment', () => {
    expect(covers(rising, { x: 272, y: 50 })).toBe(false); // the line is at y 59.7 here
    expect(covers(falling, { x: 152, y: 90 })).toBe(false); // the line is at y 100.6 here
  });

  it('stays a bounded box (the segment plus a fixed margin on each side) so the clipped column never allocates unbounded views', () => {
    for (const [rect, a, b] of [
      [rising, { x: 260, y: 91.4 }, { x: 284, y: 28 }],
      [falling, { x: 140, y: 86.3 }, { x: 164, y: 114.9 }],
    ] as const) {
      expect(rect.width).toBeCloseTo(Math.hypot(b.x - a.x, b.y - a.y) + TREND_HEIGHT * 2, 6);
      expect(rect.height).toBe(TREND_HEIGHT * 2);
    }
  });
});

describe('withAlpha', () => {
  it('turns a theme hex into an rgba string at the given alpha', () => {
    expect(withAlpha('#818CF8', 0.18)).toBe('rgba(129, 140, 248, 0.18)');
    expect(withAlpha('#121828', 0)).toBe('rgba(18, 24, 40, 0)');
    expect(withAlpha('#FFF', 1)).toBe('rgba(255, 255, 255, 1)');
  });

  it('clamps alpha into [0, 1]', () => {
    expect(withAlpha('#000000', 1.5)).toBe('rgba(0, 0, 0, 1)');
    expect(withAlpha('#000000', -0.2)).toBe('rgba(0, 0, 0, 0)');
  });

  it('refuses anything that is not a hex colour', () => {
    expect(() => withAlpha('rgba(0,0,0,0)', 0.5)).toThrow();
    expect(() => withAlpha('#12345', 0.5)).toThrow();
  });
});
