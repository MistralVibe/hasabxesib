/**
 * Geometry for the hand-built sky bands (ADR-0005: no svg/skia libs).
 *
 * The prototypes paint their bands with CSS `linear-gradient(165deg, …)`.
 * React Native's LinearGradient has no angle: it takes a start and an end
 * point as fractions of the box's width and height. This turns the CSS line
 * into those two points, so a band shows the same part of the colour ramp a
 * browser would.
 */

export interface GradientPoints {
  start: { x: number; y: number };
  end: { x: number; y: number };
}

/** A plain top-to-bottom line: the first colour at the top edge, as on the bands. */
const TOP_TO_BOTTOM: GradientPoints = { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } };

/**
 * The gradient line of `linear-gradient(<angle>deg, …)` over a `width` x
 * `height` box, as the relative start and end points of expo-linear-gradient.
 * The first colour of the ramp sits at `start`, as in CSS.
 *
 * CSS measures the angle clockwise from "to top" (0deg runs upwards, 90deg
 * runs to the right) and centres the line on the box. Its length is
 * |W·sin a| + |H·cos a|, so the perpendicular from each corner meets the line
 * at one of its ends; the ends can therefore lie outside the box, which the
 * fractions below 0 or above 1 express. A box with no size gets a plain
 * top-to-bottom line.
 */
export function cssGradientPoints(angleDeg: number, width: number, height: number): GradientPoints {
  if (!(width > 0) || !(height > 0)) return TOP_TO_BOTTOM;
  const radians = (angleDeg * Math.PI) / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const half = (Math.abs(width * dx) + Math.abs(height * dy)) / 2;
  return {
    start: { x: (width / 2 - dx * half) / width, y: (height / 2 - dy * half) / height },
    end: { x: (width / 2 + dx * half) / width, y: (height / 2 + dy * half) / height },
  };
}
