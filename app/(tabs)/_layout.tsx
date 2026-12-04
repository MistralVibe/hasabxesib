import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';

type TabRoute = { key: string; name: string };

/** Subset of @react-navigation's BottomTabBarProps that the dock actually needs. */
type TabDockProps = {
  state: { index: number; routes: TabRoute[] };
  descriptors: Record<string, { options: { title?: string } }>;
  navigateToTab: (routeKey: string) => void;
  insets: { bottom: number };
};

type IconPair = [outline: keyof typeof Ionicons.glyphMap, filled: keyof typeof Ionicons.glyphMap];

const TAB_ICONS: Record<string, IconPair> = {
  home: ['home-outline', 'home'],
  transactions: ['swap-vertical-outline', 'swap-vertical'],
  budgets: ['pie-chart-outline', 'pie-chart'],
  reports: ['bar-chart-outline', 'bar-chart'],
  settings: ['settings-outline', 'settings'],
};

function TabDock({ state, descriptors, navigateToTab, insets }: TabDockProps) {
  const { theme } = useTheme();
  const c = theme.colors;

  return (
    // The dock sits in flow under the screens, with the prototype's 14px margin
    // on every side (14 above the home-indicator inset at the bottom).
    <View
      style={[
        {
          paddingHorizontal: theme.spacing.dock,
          paddingTop: theme.spacing.dock,
          paddingBottom: insets.bottom + theme.spacing.dock,
          backgroundColor: c.background,
        },
      ]}
    >
      <View
        style={[
          styles.dock,
          theme.shadows.dock ? { boxShadow: theme.shadows.dock } : theme.shadows.card,
          { backgroundColor: c.surface, borderColor: c.border, borderRadius: theme.radii.dock, borderCurve: 'continuous' },
        ]}
      >
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const icons = TAB_ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          const label = descriptors[route.key]?.options.title ?? route.name;
          const color = focused ? c.tabBarActive : c.tabBarInactive;
          return (
            <Pressable
              key={route.key}
              onPress={() => navigateToTab(route.key)}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: focused }}
              style={({ pressed }) => [
                styles.item,
                {
                  backgroundColor: focused ? c.accentSoft : 'transparent',
                  borderRadius: theme.radii.field,
                  borderCurve: 'continuous',
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Ionicons name={focused ? icons[1] : icons[0]} size={22} color={color} />
              <Text
                numberOfLines={1}
                style={[styles.itemLabel, focused ? theme.type.body.tabLabelActive : theme.type.body.tabLabel, { color }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const { t } = useI18n();

  return (
    <Tabs
      tabBar={(props) => <TabDock {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="home" options={{ title: t('tabs.home') }} />
      <Tabs.Screen name="transactions" options={{ title: t('tabs.transactions') }} />
      <Tabs.Screen name="budgets" options={{ title: t('tabs.budgets') }} />
      <Tabs.Screen name="reports" options={{ title: t('tabs.reports') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  dock: {
    flexDirection: 'row',
    padding: 8,
    // the prototypes' 1px edge (a hairline renders thinner than 1dp on every scale)
    borderWidth: 1,
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 7 },
  itemLabel: { marginTop: 3 },
});
