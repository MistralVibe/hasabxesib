import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * iOS-style inset switch: a rounded track with a knob travelling fully inside
 * it (2px insets). Pure RN — no native Switch, no deps — so it looks the same
 * on Android and iOS and matches the Dusk A v2 prototype controls.
 */
export function Toggle({
  value,
  onValueChange,
  accessibilityLabel,
  disabled,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  accessibilityLabel: string;
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const [progress] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    Animated.timing(progress, { toValue: value ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [value, progress]);

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 20] });
  const isDark = theme.scheme === 'dark';

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
    >
      <View
        style={[
          styles.track,
          {
            backgroundColor: value ? theme.colors.accent : isDark ? '#39405A' : '#E2E5EC',
            opacity: disabled ? 0.5 : 1,
          },
        ]}
      >
        <Animated.View style={[styles.knob, { transform: [{ translateX }] }]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 50, height: 30, borderRadius: 9999, borderCurve: 'continuous', padding: 2 },
  knob: { width: 26, height: 26, borderRadius: 9999, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
});
