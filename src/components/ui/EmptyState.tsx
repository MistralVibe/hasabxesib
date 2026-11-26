import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/theme/ThemeProvider';

export function EmptyState({
  icon = 'wallet-outline',
  title,
  body,
  action,
}: {
  icon?: string;
  title: string;
  body?: string;
  /** Optional next step — always visually subordinate to the screen's own primary CTA. */
  action?: { label: string; onPress: () => void };
}) {
  const { theme } = useTheme();
  return (
    <View style={styles.root}>
      <Ionicons name={icon as never} size={44} color={theme.colors.textSecondary} />
      <Text style={{ color: theme.colors.text, fontSize: theme.type.heading, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      {body ? (
        <Text style={{ color: theme.colors.textSecondary, fontSize: theme.type.body, textAlign: 'center' }}>{body}</Text>
      ) : null}
      {action ? (
        <Button title={action.label} variant="secondary" onPress={action.onPress} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: 8, paddingVertical: 32 },
  action: { marginTop: 8, minWidth: 180 },
});
