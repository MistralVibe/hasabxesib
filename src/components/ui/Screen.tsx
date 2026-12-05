import React from 'react';
import { ScrollView, type ScrollViewInstance, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';

export function Screen({
  children,
  scroll = true,
  style,
  background,
  scrollRef,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Status-bar strip color, for screens whose hero bleeds into the safe area. */
  background?: string;
  /** Ref to the ScrollView, for a screen that scrolls it itself (e.g. keeps a focused input above the keyboard). */
  scrollRef?: React.RefObject<ScrollViewInstance | null>;
}) {
  const { theme } = useTheme();
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: background ?? theme.colors.background }]} edges={['top']}>
      {scroll ? (
        <ScrollView
          ref={scrollRef}
          style={styles.flex}
          contentContainerStyle={[styles.content, { padding: theme.spacing.md }, style]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, { padding: theme.spacing.md }, style]}>{children}</View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  content: { flexGrow: 1 },
});
