import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { PRESSED_OPACITY } from '@/components/ui/press';

/**
 * The prototype's action pills (.pill): 48 tall, fully rounded, the 15/700
 * button label, filling their share of a row. The same two shapes are used by
 * the Accounts and Categories screens — primary (.pill.grad) and ghost
 * (.pill.ghost) — so they live here once instead of a copy per screen.
 */

type PillProps = {
  title: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
};

/** Primary action pill — accent→accent2 gradient (prototype .pill.grad). */
export function GradientPill({ title, onPress, disabled = false, style }: PillProps & { disabled?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.flex, { opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1 }, style]}
    >
      <LinearGradient
        colors={[c.accent, c.accent2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.pill,
          {
            borderRadius: theme.radii.full,
            borderCurve: 'continuous',
            boxShadow: `0px 8px 22px ${c.accent}61`,
          },
        ]}
      >
        <Text style={[theme.type.body.buttonLabel, { color: '#FFFFFF' }]}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** Tertiary pill — borderless, muted text (prototype .pill.ghost). */
export function GhostPill({ title, onPress, style }: PillProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.pill, styles.flex, { opacity: pressed ? PRESSED_OPACITY : 1 }, style]}
    >
      <Text style={[theme.type.body.buttonLabel, { color: c.textSecondary }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  // the row's height and centring; the corners come from theme.radii.full inline
  pill: { flex: 1, height: 48, alignItems: 'center', justifyContent: 'center' },
});
