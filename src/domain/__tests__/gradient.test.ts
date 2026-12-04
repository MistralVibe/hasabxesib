import { cssGradientPoints, GradientPoints } from '../gradient';

/** Corner cases land on 0.5 or 0 only up to floating-point noise. */
function expectPoints(points: GradientPoints, start: [number, number], end: [number, number]) {
  expect(points.start.x).toBeCloseTo(start[0], 10);
  expect(points.start.y).toBeCloseTo(start[1], 10);
  expect(points.end.x).toBeCloseTo(end[0], 10);
  expect(points.end.y).toBeCloseTo(end[1], 10);
}

describe('cssGradientPoints', () => {
  // 390 x 97 is the Transactions sky band on the prototype's phone.
  const BAND = { width: 390, height: 97 } as const;

  // CSS angles are clockwise from "to top", and the first colour sits at the
  // start of the line: 0deg is "to top", so the ramp begins at the bottom edge.
  it('0deg is "to top": the line spans the height, from the bottom edge to the top edge', () => {
    expectPoints(cssGradientPoints(0, BAND.width, BAND.height), [0.5, 1], [0.5, 0]);
  });

  it('90deg is "to right" and 180deg is "to bottom"', () => {
    expectPoints(cssGradientPoints(90, BAND.width, BAND.height), [0, 0.5], [1, 0.5]);
    expectPoints(cssGradientPoints(180, BAND.width, BAND.height), [0.5, 0], [0.5, 1]);
  });

  it('on a square, 45deg joins the bottom-left and top-right corners and 135deg the other two', () => {
    expectPoints(cssGradientPoints(45, 100, 100), [0, 1], [1, 0]);
    expectPoints(cssGradientPoints(135, 100, 100), [0, 0], [1, 1]);
  });

  it('165deg on the band leans 15 degrees off vertical and is centred on the box', () => {
    const { start, end } = cssGradientPoints(165, BAND.width, BAND.height);
    const dx = (end.x - start.x) * BAND.width;
    const dy = (end.y - start.y) * BAND.height;
    // Clockwise from "to top": the line runs downwards and slightly to the right.
    expect(dy).toBeGreaterThan(0);
    expect(Math.atan2(dx, dy) * (180 / Math.PI)).toBeCloseTo(15, 6);
    // CSS centres the gradient line on the box.
    expect((start.x + end.x) / 2).toBeCloseTo(0.5, 6);
    expect((start.y + end.y) / 2).toBeCloseTo(0.5, 6);
  });

  it('165deg on the band stretches the line past the box, so the band shows the middle of the ramp', () => {
    const { start, end } = cssGradientPoints(165, BAND.width, BAND.height);
    const length = Math.hypot((end.x - start.x) * BAND.width, (end.y - start.y) * BAND.height);
    // |W sin a| + |H cos a|
    expect(length).toBeCloseTo(390 * Math.sin((165 * Math.PI) / 180) + 97 * Math.cos((15 * Math.PI) / 180), 6);
    // Both ends sit outside the band.
    expect(start.y).toBeLessThan(0);
    expect(end.y).toBeGreaterThan(1);
    // The top edge of the band is about a quarter along the ramp, the bottom edge three quarters.
    const atTopEdge = (0 - start.y) / (end.y - start.y);
    const atBottomEdge = (1 - start.y) / (end.y - start.y);
    expect(atTopEdge).toBeCloseTo(0.242, 3);
    expect(atBottomEdge).toBeCloseTo(0.758, 3);
  });

  it('keeps the 165deg line near vertical on other phone widths', () => {
    for (const width of [320, 360, 430]) {
      const { start, end } = cssGradientPoints(165, width, BAND.height);
      const lean = (Math.atan2((end.x - start.x) * width, (end.y - start.y) * BAND.height) * 180) / Math.PI;
      expect(lean).toBeCloseTo(15, 6);
    }
  });

  it('falls back to a plain top-to-bottom line for an empty box', () => {
    expectPoints(cssGradientPoints(165, 0, 0), [0.5, 0], [0.5, 1]);
    expectPoints(cssGradientPoints(165, 390, -1), [0.5, 0], [0.5, 1]);
  });
});
