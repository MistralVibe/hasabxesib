import { circleWidthAt, pieArcs, pieCenterRowWidths, PieCenterRow } from '../pie';

describe('pieArcs', () => {
  it('normalises shares and closes the pie exactly: arcs tile [0, 360] with no gaps', () => {
    const slices = [
      { color: '#a', share: 0.42 },
      { color: '#b', share: 0.33 },
      { color: '#c', share: 0.18 },
      { color: '#d', share: 0.07 },
    ];
    const arcs = pieArcs(slices, 0);
    let covered = 0;
    for (const arc of arcs) {
      expect(arc.start).toBeCloseTo(covered, 6);
      expect(arc.sweep).toBeGreaterThan(0);
      expect(arc.sweep).toBeLessThanOrEqual(180);
      covered += arc.sweep;
    }
    expect(covered).toBeCloseTo(360, 6);
  });

  it('keeps slice order (largest first starts at 12 o’clock) and gives the last slice the remainder', () => {
    const arcs = pieArcs([
      { color: '#a', share: 0.5 },
      { color: '#b', share: 0.3 },
      { color: '#c', share: 0.2 },
    ]);
    expect(arcs.map((a) => [a.color, a.start, a.sweep])).toEqual([
      ['#a', 0, 180.5],
      ['#b', 180, 108.5],
      ['#c', 288, 72], // last slice: 360 - 288, no seam overlap
    ]);
  });

  it('splits a dominant slice into two ≤180° arcs', () => {
    const arcs = pieArcs([{ color: '#a', share: 1 }]);
    expect(arcs.map((a) => [a.start, a.sweep])).toEqual([
      [0, 180.5],
      [180, 180],
    ]);
  });

  it('overlaps every non-closing arc by the seam so no gap can open between slices', () => {
    const arcs = pieArcs([
      { color: '#a', share: 0.25 },
      { color: '#b', share: 0.25 },
      { color: '#c', share: 0.25 },
      { color: '#d', share: 0.25 },
    ]);
    // Each 90° slice keeps its neighbour's start inside its own painted sweep.
    arcs.slice(0, -1).forEach((arc, i) => {
      expect(arc.start + arc.sweep).toBeGreaterThanOrEqual(arcs[i + 1].start);
    });
    // The pie still ends exactly at 360°.
    const last = arcs[arcs.length - 1];
    expect(last.start + last.sweep).toBeCloseTo(360, 6);
  });

  it('skips zero-share slices and returns no arcs when there is nothing to draw', () => {
    expect(pieArcs([{ color: '#a', share: 0 }, { color: '#b', share: 0 }])).toEqual([]);
    expect(pieArcs([])).toEqual([]);
    const arcs = pieArcs([
      { color: '#a', share: 0.5 },
      { color: '#b', share: 0 },
      { color: '#c', share: 0.5 },
    ]);
    expect(arcs.map((a) => a.color)).toEqual(['#a', '#c']);
  });

  it('keys arcs stably by slice index and chunk order', () => {
    const arcs = pieArcs([{ color: '#a', share: 1 }]);
    expect(arcs.map((a) => a.key)).toEqual(['0-0', '0-1']);
  });
});

describe('circleWidthAt', () => {
  it('is the diameter at the centre and shrinks to nothing at the edge', () => {
    expect(circleWidthAt(52, 0)).toBeCloseTo(104, 6);
    expect(circleWidthAt(52, 52)).toBe(0);
    expect(circleWidthAt(52, 60)).toBe(0);
  });

  it('is the chord of the circle at that distance (3-4-5 triangle)', () => {
    expect(circleWidthAt(5, 3)).toBeCloseTo(8, 6);
    expect(circleWidthAt(5, 4)).toBeCloseTo(6, 6);
  });

  it('does not care on which side of the centre the distance lies and narrows monotonically', () => {
    expect(circleWidthAt(52, -33)).toBeCloseTo(circleWidthAt(52, 33), 6);
    expect(circleWidthAt(52, 10)).toBeGreaterThan(circleWidthAt(52, 20));
    expect(circleWidthAt(52, 20)).toBeGreaterThan(circleWidthAt(52, 40));
  });
});

/** The Reports centre stack with the row heights Android lays out (font padding on). */
const HOLE_RADIUS = 52;
const centreStack: PieCenterRow[] = [
  { shape: 'text', fontSize: 26, height: 38, gapAbove: 0 },
  { shape: 'text', fontSize: 12, height: 18, gapAbove: 2 },
  { shape: 'pill', height: 23, gapAbove: 9 },
];
const chord = (distance: number) => circleWidthAt(HOLE_RADIUS, distance);

describe('pieCenterRowWidths', () => {
  it('gives a single centred text row the chord at the top of its glyphs', () => {
    // One 14-tall line of 12px text spans ±7 around the centre; its glyphs are the bottom 12,
    // from 5 above the centre to its bottom edge 7 below it, which is the farther edge.
    expect(pieCenterRowWidths(HOLE_RADIUS, [{ shape: 'text', fontSize: 12, height: 14, gapAbove: 0 }])).toEqual([
      chord(7),
    ]);
  });

  it('limits the top row by its glyphs, not by the leading above them', () => {
    const [figure] = pieCenterRowWidths(HOLE_RADIUS, centreStack);
    // The stack is 90 tall, so the figure's box ends 7 above the centre and its glyphs start 33 above it.
    expect(figure).toBeCloseTo(chord(33), 6);
    // Its box top (45 from the centre) would have allowed only this much.
    expect(figure).toBeGreaterThan(chord(45) + 20);
  });

  it('lets the caption that straddles the centre keep nearly the full diameter', () => {
    const [, caption] = pieCenterRowWidths(HOLE_RADIUS, centreStack);
    expect(caption).toBeGreaterThan(95);
    expect(caption).toBeLessThanOrEqual(104);
  });

  it('fits the chip as a pill: its rounded ends let it be wider than a rectangle of its height at the same place', () => {
    const [, , chip] = pieCenterRowWidths(HOLE_RADIUS, centreStack);
    // 23 tall with its centre 33.5 below the circle's centre: the far end's cap centre must sit
    // within 52 - 11.5 of the centre, which leaves 22.8 for half the straight part.
    expect(chip).toBeCloseTo(2 * (11.5 + Math.sqrt(40.5 ** 2 - 33.5 ** 2)), 6);
    expect(chip).toBeGreaterThan(chord(45) + 15);
  });

  it('keeps every row inside the circle at the width it returns', () => {
    const rows: PieCenterRow[] = [
      { shape: 'text', fontSize: 26, height: 38, gapAbove: 0, minHeight: 22.8 },
      { shape: 'text', fontSize: 12, height: 18, gapAbove: 2 },
      { shape: 'pill', height: 23, gapAbove: 9, minHeight: 17.9 },
    ];
    const widths = pieCenterRowWidths(HOLE_RADIUS, rows);
    const total = rows.reduce((sum, row, i) => sum + row.height + (i > 0 ? row.gapAbove : 0), 0);
    let top = -total / 2;
    rows.forEach((row, i) => {
      top += i > 0 ? row.gapAbove : 0;
      const bottom = top + row.height;
      const half = widths[i] / 2;
      if (row.shape === 'text') {
        // The glyph box: the bottom `fontSize` of the row, as wide as the limit.
        for (const y of [bottom - row.fontSize, bottom]) {
          expect(Math.hypot(half, y)).toBeLessThanOrEqual(HOLE_RADIUS + 1e-9);
        }
      } else {
        // The pill's farthest point lies beyond its lower end's cap centre, away from the circle's centre.
        const capY = (top + bottom) / 2;
        const capX = half - row.height / 2;
        expect(Math.hypot(capX, capY) + row.height / 2).toBeLessThanOrEqual(HOLE_RADIUS + 1e-9);
      }
      top = bottom;
    });
  });

  it('assumes the rows at their natural height even when their text may shrink, except for the row that straddles the centre', () => {
    const natural = pieCenterRowWidths(HOLE_RADIUS, centreStack);
    const shrinking = pieCenterRowWidths(HOLE_RADIUS, [
      { shape: 'text', fontSize: 26, height: 38, gapAbove: 0, minHeight: 22.8 },
      { shape: 'text', fontSize: 12, height: 18, gapAbove: 2 },
      { shape: 'pill', height: 23, gapAbove: 9, minHeight: 17.9 },
    ]);
    // The top and bottom rows only move towards the centre when the stack shrinks.
    expect(shrinking[0]).toBe(natural[0]);
    expect(shrinking[2]).toBe(natural[2]);
    // The caption can move away from the centre by half of what shrinks on its other side.
    expect(shrinking[1]).toBeLessThan(natural[1]);
    expect(shrinking[1]).toBeGreaterThan(90);
  });

  it('narrows the chip as the stack above it grows, and widens the figure without the chip', () => {
    const taller = centreStack.map((row, i) => (i === 2 ? { ...row, gapAbove: 14 } : row));
    expect(pieCenterRowWidths(HOLE_RADIUS, taller)[2]).toBeLessThan(pieCenterRowWidths(HOLE_RADIUS, centreStack)[2]);
    expect(pieCenterRowWidths(HOLE_RADIUS, centreStack.slice(0, 2))[0]).toBeGreaterThan(
      pieCenterRowWidths(HOLE_RADIUS, centreStack)[0],
    );
  });

  it('returns no width for a row that reaches past the circle instead of a negative or NaN value', () => {
    expect(pieCenterRowWidths(HOLE_RADIUS, [{ shape: 'text', fontSize: 12, height: 120, gapAbove: 0 }])).toEqual([0]);
    expect(pieCenterRowWidths(HOLE_RADIUS, [{ shape: 'pill', height: 110, gapAbove: 0 }])).toEqual([0]);
  });
});
