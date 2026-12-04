import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { PRESSED_OPACITY } from '@/components/ui/press';

/** Diameter of the floating "+" button (prototype `.fab`: 58px). */
export const FAB_SIZE = 58;
/**
 * Space between the button's bottom edge and the dock card (prototype: bottom
 * 104 − 14 dock margin − 69 dock). The dock sits in flow under the screen with
 * a 14px top margin (theme.spacing.dock), so the button's own bottom offset is
 * this clearance less that margin.
 */
export const FAB_DOCK_CLEARANCE = 21;

/**
 * The floating "add" button shared by Home and Transactions: 58px, 18 from the
 * right edge, FAB_DOCK_CLEARANCE above the dock card, on the accent colour.
 * It is positioned against the screen's content box, so a screen using it must
 * keep its scroll content clear of the button's extent.
 */
export function FloatingAddButton({ onPress, accessibilityLabel }: { onPress: () => void; accessibilityLabel: string }) {
  const { theme } = useTheme();
  const c = theme.colors;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.fab,
        theme.shadows.fab,
        {
          right: theme.spacing.inset,
          bottom: FAB_DOCK_CLEARANCE - theme.spacing.dock,
          backgroundColor: c.accent,
          borderRadius: theme.radii.full,
          borderCurve: 'continuous',
          opacity: pressed ? PRESSED_OPACITY : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Ionicons name="add" size={30} color={c.accentText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fab: { position: 'absolute', width: FAB_SIZE, height: FAB_SIZE, alignItems: 'center', justifyContent: 'center' },
});
