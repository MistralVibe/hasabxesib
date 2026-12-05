import {
  circleWidthAt,
  PIE_OTHER_KEY,
  percentOf,
  pieArcs,
  pieCenterRowWidths,
  pieContainerHeight,
  pieDirection,
  piePillPlacement,
  pieSlices,
  pieSliceAt,
  pieSliceRanges,
  PieCenterRow,
  PieSlice,
  PieSpendSlice,
} from '../pie';

describe('percentOf', () => {
  it('reads a share of the whole as its whole per cent', () => {
    expect(percentOf(0.42)).toBe(42);
    expect(percentOf(0.125)).toBe(13);
    expect(percentOf(1)).toBe(100);
    expect(percentOf(0)).toBe(0);
  });

  it('rounds to the nearest per cent, as the legends and labels show it', () => {
    expect(percentOf(0.004)).toBe(0);
    expect(percentOf(0.005)).toBe(1);
    expect(percentOf(0.3344)).toBe(33);
    expect(percentOf(0.3346)).toBe(33);
    expect(percentOf(0.335)).toBe(34);
  });
});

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

describe('pieSliceRanges', () => {
  it('gives each slice its exact angular range, closed by the last slice', () => {
    const ranges = pieSliceRanges([
      { key: 'a', color: '#a', share: 0.5 },
      { key: 'b', color: '#b', share: 0.3 },
      { key: 'c', color: '#c', share: 0.2 },
    ]);
    expect(ranges).toEqual([
      { key: 'a', color: '#a', start: 0, sweep: 180 },
      { key: 'b', color: '#b', start: 180, sweep: 108 },
      { key: 'c', color: '#c', start: 288, sweep: 72 },
    ]);
    const last = ranges[ranges.length - 1];
    expect(last.start + last.sweep).toBe(360);
  });

  it('names an unkeyed slice by its index, so arcs and ranges always have a key', () => {
    expect(pieSliceRanges([{ color: '#a', share: 1 }]).map((range) => range.key)).toEqual(['0']);
  });

  it('has no ranges when there is nothing to draw', () => {
    expect(pieSliceRanges([])).toEqual([]);
    expect(pieSliceRanges([{ color: '#a', share: 0 }])).toEqual([]);
  });
});

describe('pieArcs slice keys', () => {
  it('copies the slice key onto every arc it draws, both halves of a split slice included', () => {
    const arcs = pieArcs([{ key: 'a', color: '#a', share: 1 }]);
    expect(arcs.map((arc) => arc.sliceKey)).toEqual(['a', 'a']);
    expect(arcs.map((arc) => arc.key)).toEqual(['a-0', 'a-1']);
  });

  it('keeps the arcs of one slice contiguous and inside its range', () => {
    const slices: PieSlice[] = [
      { key: 'a', color: '#a', share: 0.75 },
      { key: 'b', color: '#b', share: 0.25 },
    ];
    const arcs = pieArcs(slices, 0);
    const forA = arcs.filter((arc) => arc.sliceKey === 'a');
    expect(forA.map((arc) => arc.start)).toEqual([0, 180]);
    expect(forA[0].start + forA[0].sweep).toBeCloseTo(forA[1].start, 6);
    expect(arcs[arcs.length - 1].start + arcs[arcs.length - 1].sweep).toBeCloseTo(360, 6);
  });
});

/** A 200-wide pie with a 40-thick ring: radius 100, hole radius 60. */
const TAP_PIE = { size: 200, holeInset: 40 };
/** Four equal quarters, clockwise from 12 o'clock: a, b, c, d. */
const quarters: PieSlice[] = [
  { key: 'a', color: '#a', share: 0.25 },
  { key: 'b', color: '#b', share: 0.25 },
  { key: 'c', color: '#c', share: 0.25 },
  { key: 'd', color: '#d', share: 0.25 },
];
const quarterArcs = pieArcs(quarters);

/** A point in the pie's box (centre 100,100) `distance` from its centre, `angle` degrees from 12 o'clock. */
const at = (angle: number, distance: number) => {
  const direction = pieDirection(angle);
  return { x: 100 + direction.x * distance, y: 100 + direction.y * distance };
};
const tapArcs = { ...TAP_PIE, arcs: quarterArcs };

describe('pieSliceAt', () => {
  it('names the slice the tap falls in, in every quarter of the pie', () => {
    expect(pieSliceAt(at(45, 90), tapArcs)).toBe('a');
    expect(pieSliceAt(at(135, 90), tapArcs)).toBe('b');
    expect(pieSliceAt(at(225, 90), tapArcs)).toBe('c');
    expect(pieSliceAt(at(315, 90), tapArcs)).toBe('d');
  });

  it('answers nothing in the hole or outside the ring', () => {
    expect(pieSliceAt(at(45, 0), tapArcs)).toBeNull();
    expect(pieSliceAt(at(45, 59), tapArcs)).toBeNull();
    expect(pieSliceAt(at(45, 101), tapArcs)).toBeNull();
    expect(pieSliceAt({ x: 0, y: 0 }, tapArcs)).toBeNull();
    expect(pieSliceAt({ x: 300, y: 100 }, tapArcs)).toBeNull();
  });

  it('takes the ring’s own edges as part of the ring', () => {
    expect(pieSliceAt(at(0, 61), tapArcs)).toBe('a');
    expect(pieSliceAt(at(0, 100), tapArcs)).toBe('a');
  });

  it('always resolves a tap on a boundary between two slices, never to nothing', () => {
    expect(['a', 'b']).toContain(pieSliceAt(at(90, 90), tapArcs));
    expect(['c', 'd']).toContain(pieSliceAt(at(270, 90), tapArcs));
  });

  it('leaves tiny slices out: a slice too thin to draw has no hit area', () => {
    const arcs = pieArcs([
      { key: 'big', color: '#a', share: 1 },
      { key: 'sliver', color: '#b', share: 0.00001 },
    ]);
    expect(pieSliceAt(at(180, 90), { ...TAP_PIE, arcs })).toBe('big');
  });

  it('follows the slice that is drawn pulled out of the pie', () => {
    // b’s middle is 135°; its arcs are drawn 8 points to the right.
    const displaced = { x: 100 + 8 + pieDirection(135).x * 95, y: 100 + pieDirection(135).y * 95 };
    expect(pieSliceAt(displaced, { ...TAP_PIE, arcs: quarterArcs, exploded: { key: 'b', dx: 8, dy: 0 } })).toBe('b');
    // Without the pull-out that point is past the ring.
    expect(pieSliceAt(displaced, tapArcs)).toBeNull();
  });

  it('answers nothing when the pie has no arcs', () => {
    expect(pieSliceAt(at(45, 90), { ...TAP_PIE, arcs: [] })).toBeNull();
  });
});

describe('pieDirection', () => {
  it('points up at 0° and clockwise through right, down and left', () => {
    const expectDirection = (angle: number, x: number, y: number) => {
      expect(pieDirection(angle).x).toBeCloseTo(x, 6);
      expect(pieDirection(angle).y).toBeCloseTo(y, 6);
    };
    expectDirection(0, 0, -1);
    expectDirection(90, 1, 0);
    expectDirection(180, 0, 1);
    expectDirection(270, -1, 0);
    expectDirection(360, 0, -1);
  });

  it('is a unit vector at every angle', () => {
    for (let angle = 0; angle < 360; angle += 15) {
      const direction = pieDirection(angle);
      expect(Math.hypot(direction.x, direction.y)).toBeCloseTo(1, 6);
    }
  });
});

/** The name pill as the Reports screen lays it out: 13px label, one line. */
const PILL = { width: 100, height: 24 };
/** The pie's container: the 224 pie plus a pill's height and 12 above and below. */
const container = (width: number) => ({ width, height: pieContainerHeight(224, PILL.height) });

describe('pieContainerHeight', () => {
  it('is the pie plus a pill’s height and 12 above and below', () => {
    expect(pieContainerHeight(224, 24)).toBe(296);
    expect(pieContainerHeight(224, 24, 0)).toBe(272);
    expect(pieContainerHeight(168, 21)).toBe(234);
  });
});

describe('piePillPlacement', () => {
  it('puts the pill’s centre just beyond the ring along the slice’s middle angle', () => {
    // At 3 o'clock the pill's near edge sits the gap beyond the pulled-out edge of the ring.
    const box = piePillPlacement({ angle: 90, size: 224, explode: 8, gap: 4, pill: PILL, container: container(500) });
    expect(box.left).toBeCloseTo(250 + 112 + 8 + 4, 6);
    expect(box.top).toBeCloseTo(148 - PILL.height / 2, 6);
  });

  it('leaves the pill exactly inside the taller container at 12 o’clock', () => {
    const taller = container(224);
    const box = piePillPlacement({ angle: 0, size: 224, explode: 8, gap: 4, pill: PILL, container: taller });
    expect(box.top).toBeCloseTo(0, 6);
    expect(box.left).toBeCloseTo(112 - PILL.width / 2, 6);
    // Its near edge is the ring's radius plus the pull-out and the gap away, its centre half a pill beyond.
    expect(taller.height / 2 - (box.top + PILL.height)).toBeCloseTo(112 + 8 + 4, 6);
    expect(taller.height / 2 - (box.top + PILL.height / 2)).toBeCloseTo(112 + 8 + 4 + PILL.height / 2, 6);
  });

  it('moves the pill back inside the container at the bottom and left edges too', () => {
    const taller = container(224);
    const six = piePillPlacement({ angle: 180, size: 224, explode: 8, gap: 4, pill: PILL, container: taller });
    expect(six.top).toBeCloseTo(taller.height - PILL.height, 6);
    const nine = piePillPlacement({ angle: 270, size: 224, explode: 8, gap: 4, pill: PILL, container: container(224) });
    expect(nine.left).toBe(0);
  });

  it('keeps a long pill inside the container at every angle, even though it overlaps the faded pie', () => {
    const taller = container(224);
    const long = { width: 190, height: 30 };
    for (let angle = 0; angle < 360; angle += 10) {
      const box = piePillPlacement({ angle, size: 224, explode: 8, gap: 4, pill: long, container: taller });
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.left + long.width).toBeLessThanOrEqual(taller.width);
      expect(box.top + long.height).toBeLessThanOrEqual(taller.height);
    }
  });

  it('keeps a pill taller than the container’s margin inside the container and not off its top', () => {
    const taller = container(224);
    const tall = { width: 60, height: 40 };
    for (const angle of [0, 20, 340]) {
      const box = piePillPlacement({ angle, size: 224, explode: 8, gap: 4, pill: tall, container: taller });
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.top + tall.height).toBeLessThanOrEqual(taller.height);
    }
  });
});

describe('pieSlices', () => {
  const row = (key: string, amount: number, share: number): PieSpendSlice => ({ key, color: `#${key}`, amount, share });

  it('leaves the month as it is when five or fewer categories spent: no "Other" slice', () => {
    const rows = [row('a', 50, 0.5), row('b', 30, 0.3), row('c', 20, 0.2)];
    expect(pieSlices(rows, 5, '#8b93a7')).toEqual(rows);
    expect(pieSlices([row('a', 100, 1)], 5, '#8b93a7')).toEqual([row('a', 100, 1)]);
  });

  it('keeps the five biggest and adds one "Other" slice for the rest, in the neutral colour', () => {
    const rows = [
      row('a', 60, 0.3),
      row('b', 40, 0.2),
      row('c', 30, 0.15),
      row('d', 25, 0.125),
      row('e', 20, 0.1),
      row('f', 15, 0.075),
      row('g', 10, 0.05),
    ];
    const slices = pieSlices(rows, 5, '#8b93a7');
    expect(slices.map((slice) => slice.key)).toEqual(['a', 'b', 'c', 'd', 'e', PIE_OTHER_KEY]);
    expect(slices[5]).toEqual({ key: PIE_OTHER_KEY, color: '#8b93a7', amount: 25, share: 0.125 });
    expect(slices.slice(0, 5)).toEqual(rows.slice(0, 5));
  });

  it('holds the month: the slices’ amounts and shares add up to the whole', () => {
    const rows = [row('a', 60, 0.6), row('b', 20, 0.2), row('c', 10, 0.1), row('d', 5, 0.05), row('e', 3, 0.03), row('f', 2, 0.02)];
    const slices = pieSlices(rows, 5, '#8b93a7');
    expect(slices.reduce((sum, slice) => sum + slice.amount, 0)).toBe(100);
    expect(slices.reduce((sum, slice) => sum + slice.share, 0)).toBeCloseTo(1, 6);
  });

  it('takes the five biggest even when the rows arrive in another order', () => {
    const rows = [row('tiny', 1, 0.01), row('big', 70, 0.7), row('mid', 20, 0.2), row('small', 4, 0.04), row('micro', 2, 0.02), row('nano', 3, 0.03)];
    const slices = pieSlices(rows, 5, '#8b93a7');
    expect(slices.map((slice) => slice.key)).toEqual(['big', 'mid', 'small', 'nano', 'micro', PIE_OTHER_KEY]);
    expect(slices[5].amount).toBe(1);
  });

  it('gives one "Other" slice however many categories are folded into it', () => {
    const rows = [...Array.from({ length: 12 }, (_, i) => row(`c${i}`, 12 - i, (12 - i) / 78))];
    const slices = pieSlices(rows, 5, '#8b93a7');
    expect(slices).toHaveLength(6);
    expect(slices.filter((slice) => slice.key === PIE_OTHER_KEY)).toHaveLength(1);
  });
});
