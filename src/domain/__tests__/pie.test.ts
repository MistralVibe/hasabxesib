import { pieArcs } from '../pie';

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
