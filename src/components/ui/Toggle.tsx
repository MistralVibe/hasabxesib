import React, { useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';

/**
 * iOS-style inset switch, sized as the Settings prototype's `.sw`: a 52 x 32
 * track with a 1px border, a 24px knob held 3px inside the border, so the knob
 * travels 20px from edge to edge. Pure RN — no native Switch, no deps — so it
 * looks the same on Android and iOS and matches the Dusk A v2 prototype controls.
 */
const TRACK_WIDTH = 52;
const TRACK_HEIGHT = 32;
const TRACK_BORDER = 1;
const KNOB = 24;
const KNOB_INSET = 3;
const TRAVEL = TRACK_WIDTH - 2 * TRACK_BORDER - 2 * KNOB_INSET - KNOB;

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

  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [0, TRAVEL] });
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
            // the prototype drops the border into the fill when the switch is on
            borderColor: value ? 'transparent' : theme.colors.border,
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
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: TRACK_BORDER,
    padding: KNOB_INSET,
  },
  knob: { width: KNOB, height: KNOB, borderRadius: 9999, borderCurve: 'continuous', backgroundColor: '#FFFFFF' },
});
