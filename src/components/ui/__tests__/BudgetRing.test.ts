import { ringGeometry } from '../BudgetRing';

/*
 * Home ring, from prototype-home-variants.html:334-337: a 104 box with the
 * stroke centres on r 44 and a 10 stroke, so the stroke is 98 wide and sits 3
 * inside the box; its circumference is the prototype's dasharray, 276.5.
 */
describe('BudgetRing geometry', () => {
  it('puts the stroke centres on the prototype radius, 3 inside the 104 box', () => {
    const g = ringGeometry(104, 10, 72, 3);
    expect(g.radius).toBe(44);
    expect(g.radius + 10 / 2).toBe(49);
    expect(g.radius * 2 * Math.PI).toBeCloseTo(276.5, 0);
  });

  it('keeps the outermost stroke edges on the inset, inside the box', () => {
    const g = ringGeometry(104, 10, 72, 3);
    const tops = g.positions.map((p) => p.top);
    expect(Math.min(...tops)).toBeCloseTo(3, 10);
    expect(Math.max(...tops) + 10).toBeCloseTo(101, 10);
  });

  it('starts at 12 o\'clock and turns clockwise', () => {
    const g = ringGeometry(104, 10, 72, 3);
    expect(g.positions[0].left + g.tickWidth / 2).toBeCloseTo(52, 10);
    expect(g.positions[0].top).toBeCloseTo(3, 10);
    expect(g.positions[18].left + g.tickWidth / 2).toBeCloseTo(96, 10);
    expect(g.positions[18].rotate).toBe('90deg');
  });

  it('defaults to a stroke flush with the box edge (the geometry before the inset)', () => {
    const g = ringGeometry(104, 10, 72);
    expect(g.radius).toBe(47);
    expect(g.tickWidth).toBeCloseTo((Math.PI * 94 * 1.02) / 72, 10);
  });
});
