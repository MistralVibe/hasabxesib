import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { PRESSED_OPACITY } from './press';

export type SegmentIcon = keyof typeof Ionicons.glyphMap;

/**
 * Pill segmented control, e.g. Expense | Income.
 *
 * The default size is the transaction sheet's type switch
 * (prototype-transaction-modal.html `.segtrack` / `.seg`): a 4px gutter, 46-tall
 * segments, 15px labels and an optional leading glyph. `compact` is the Settings
 * theme control (prototype-settings.html `.seg`): no gutter, 40-tall segments and
 * 14px labels.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  getColor,
  size = 'default',
  trackColor,
  selectedGradient,
}: {
  /** `icon` is a 15px glyph drawn 7px before the label. */
  options: { value: T; label: string; icon?: SegmentIcon }[];
  value: T;
  onChange: (v: T) => void;
  /** Active segment tint (e.g. income/expense color). */
  getColor?: (v: T) => string;
  size?: 'default' | 'compact';
  /** Track fill; the theme's surface when omitted. */
  trackColor?: string;
  /** Fills the selected segment with this gradient instead of the flat tint. */
  selectedGradient?: readonly [string, string];
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const compact = size === 'compact';
  return (
    <View
      style={[
        styles.track,
        {
          gap: compact ? 0 : theme.spacing.xs,
          padding: theme.spacing.xs,
          backgroundColor: trackColor ?? c.surface,
          borderColor: c.border,
          borderRadius: theme.radii.full,
          borderCurve: 'continuous',
        },
      ]}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        const tint = getColor?.(opt.value) ?? c.accent;
        const foreground = active ? '#FFFFFF' : c.textSecondary;
        const labelRole = compact
          ? active ? theme.type.body.segmentLabelSmSelected : theme.type.body.segmentLabelSm
          : active ? theme.type.body.segmentLabelSelected : theme.type.body.segmentLabel;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            hitSlop={{ top: 4, bottom: 4 }}
            style={({ pressed }) => [
              styles.segment,
              compact ? styles.segmentCompact : styles.segmentDefault,
              {
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                backgroundColor: active && !selectedGradient ? tint : 'transparent',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={opt.label}
            accessibilityState={{ selected: active }}
          >
            {active && selectedGradient ? (
              <LinearGradient
                colors={selectedGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.fill, { borderRadius: theme.radii.full, borderCurve: 'continuous' }]}
              />
            ) : null}
            {opt.icon ? <Ionicons name={opt.icon} size={15} color={foreground} /> : null}
            <Text style={[labelRole, { color: foreground }]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    borderWidth: StyleSheet.hairlineWidth,
  },
  segment: {
    flex: 1,
    // glyph, then a 7px gap, then the label
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  segmentDefault: { minHeight: 46 },
  segmentCompact: { minHeight: 40 },
  fill: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
});
