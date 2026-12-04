import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';

export function CategoryIcon({
  icon,
  color,
  size = 20,
  badgeSize = 36,
  bare = false,
}: {
  icon: string;
  color: string;
  size?: number;
  /** Diameter of the tinted badge (the shared default is 36). */
  badgeSize?: number;
  /** Draw the glyph alone in its category color, with no tinted badge (the Recurring category chips). */
  bare?: boolean;
}) {
  const { theme } = useTheme();
  if (bare) return <Ionicons name={icon as never} size={size} color={color} />;
  return (
    <View style={[styles.badge, { width: badgeSize, height: badgeSize, backgroundColor: `${color}22`, borderRadius: theme.radii.full , borderCurve: 'continuous'}]}>
      <Ionicons name={icon as never} size={size} color={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
});
