import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/** Tick width as a fraction of the arc a tick covers — just over 1 so the ring reads as a stroke. */
const TICK_ARC_FILL = 1.02;

export interface RingTick {
  left: number;
  top: number;
  rotate: string;
}

/**
 * Where each tick of the ring sits. `size` is the box the ring is drawn in and
 * `inset` the gap between the stroke's outer edge and that box: Home draws a
 * 98-wide stroke (centres on r 44, stroke 10) inside its 104 box, so it passes
 * 3 (prototype-home-variants.html:334). With no inset the stroke is flush with
 * the box edge.
 */
export function ringGeometry(size: number, thickness: number, ticks: number, inset = 0) {
  const radius = size / 2 - inset - thickness / 2;
  const center = size / 2;
  const step = (Math.PI * 2) / ticks;
  const tickWidth = Math.max(2, ((Math.PI * 2 * radius) / ticks) * TICK_ARC_FILL);
  const positions: RingTick[] = Array.from({ length: ticks }, (_, i) => {
    const angle = i * step - Math.PI / 2;
    return {
      left: center + radius * Math.cos(angle) - tickWidth / 2,
      top: center + radius * Math.sin(angle) - thickness / 2,
      rotate: `${(i * 360) / ticks}deg`,
    };
  });
  return { radius, tickWidth, positions };
}

/** Mix two #rrggbb colors; `t` runs 0..1. */
function mixHex(from: string, to: string, t: number): string {
  const parse = (hex: string) => {
    const clean = hex.replace('#', '');
    return [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16));
  };
  const [r1, g1, b1] = parse(from);
  const [r2, g2, b2] = parse(to);
  const channel = (a: number, b: number) => Math.round(a + (b - a) * t).toString(16).padStart(2, '0');
  return `#${channel(r1, r2)}${channel(g1, g2)}${channel(b1, b2)}`;
}

/**
 * Compact budget ring, drawn as a ring of tangential ticks — the same
 * hand-built technique as the Reports donut (ADR-0005: no svg/skia).
 * The gradient stroke is approximated by mixing `from` into `to` around the arc.
 */
export function BudgetRing({
  ratio,
  size,
  thickness,
  ticks = 72,
  inset = 0,
  from,
  to,
  trackColor,
  label,
  caption,
  labelColor,
  captionColor,
}: {
  ratio: number;
  size: number;
  thickness: number;
  ticks?: number;
  /** Gap between the stroke's outer edge and the `size` box (see ringGeometry). */
  inset?: number;
  from: string;
  to: string;
  trackColor: string;
  label: string;
  caption: string;
  labelColor: string;
  captionColor: string;
}) {
  const { theme } = useTheme();
  const filled = Math.round(Math.min(Math.max(ratio, 0), 1) * ticks);
  const { tickWidth, positions } = useMemo(() => ringGeometry(size, thickness, ticks, inset), [size, thickness, ticks, inset]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {positions.map((p, i) => (
        <View
          key={i}
          style={[
            styles.tick,
            {
              width: tickWidth,
              height: thickness,
              backgroundColor: i < filled ? mixHex(from, to, ticks > 1 ? i / (ticks - 1) : 0) : trackColor,
              left: p.left,
              top: p.top,
              transform: [{ rotate: p.rotate }],
            },
          ]}
        />
      ))}
      <View style={styles.center} pointerEvents="none">
        <Text numberOfLines={1} adjustsFontSizeToFit style={[theme.type.display.ringLabel, { color: labelColor }]}>
          {label}
        </Text>
        <Text numberOfLines={1} style={[theme.type.body.ringCaption, { color: captionColor }]}>
          {caption}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: { position: 'absolute', borderRadius: 9999, borderCurve: 'continuous' },
  center: { position: 'absolute', alignItems: 'center', paddingHorizontal: 12 },
});
