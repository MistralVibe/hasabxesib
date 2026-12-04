import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { useAppFonts } from '@/theme/fonts';
import { I18nProvider, useI18n } from '@/i18n';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDataStore } from '@/stores/useDataStore';
import { androidChannelSetup, ensurePermissions } from '@/services/notifications';
import { refreshBudgetAlerts } from '@/services/budgetAlerts';
import { authenticate, isLockAvailable } from '@/services/lock';
import { Button } from '@/components/ui/Button';
import { ErrorBoundary } from '@/components/ErrorBoundary';

// The native splash hides itself as soon as the first view mounts; hold it
// until the fonts are registered so no text is ever drawn in the system font.
void SplashScreen.preventAutoHideAsync();

function StartupGate({ children }: { children: React.ReactNode }) {
  const { settings, loaded } = useSettingsStore(
    useShallow((s) => ({ settings: s.settings, loaded: s.loaded })),
  );
  const { t } = useI18n();
  const { theme } = useTheme();
  const [locked, setLocked] = useState(false);
  const [lockChecked, setLockChecked] = useState(false);
  const tRef = React.useRef(t);
  const router = useRouter();
  // expo-router's router object gets a new identity after every navigation
  // (transitionMode state) — keep it in a ref so effects never refire because
  // of it, and guard the redirect with a ref so it happens exactly once.
  const routerRef = React.useRef(router);
  useEffect(() => {
    routerRef.current = router;
  });
  const onboardingRedirected = React.useRef(false);
  useEffect(() => {
    tRef.current = t;
  }, [t]);

  // Onboarding redirect via a guarded effect, NOT via <Redirect>: rendering
  // <Redirect> (or an effect depending on `router`) loops router.replace
  // forever ("Maximum update depth exceeded") because every navigation gives
  // the router object a new identity. The Stack below always stays mounted.
  useEffect(() => {
    if (!loaded) return;
    if (!settings.onboarded && !onboardingRedirected.current) {
      onboardingRedirected.current = true;
      routerRef.current.replace('/onboarding');
    }
    if (settings.onboarded) {
      onboardingRedirected.current = false;
    }
  }, [loaded, settings.onboarded]);

  useEffect(() => {
    // Run once on mount: load stores, post overdue recurring rules, set up alerts.
    useSettingsStore.getState().load();
    useDataStore.getState().load();
    useDataStore.getState().materializeRecurring();
    androidChannelSetup();
    void ensurePermissions();
    // Re-evaluate budget alerts whenever transactions or budgets change.
    const unsub = useDataStore.subscribe((state, prev) => {
      if (state.transactions !== prev.transactions || state.budgets !== prev.budgets) {
        void refreshBudgetAlerts((path, params) => tRef.current(path, params));
      }
    });
    void refreshBudgetAlerts((path, params) => tRef.current(path, params));
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!loaded) return;
    let mounted = true;
    const checkLock = async () => {
      if (!settings.lockEnabled) {
        setLocked(false);
        setLockChecked(true);
        return;
      }
      const available = await isLockAvailable();
      if (!mounted) return;
      if (!available) {
        setLocked(false);
      } else {
        const ok = await authenticate(tRef.current('settings.appLock'));
        if (mounted) setLocked(!ok);
      }
      if (mounted) setLockChecked(true);
    };
    void checkLock();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        // Daily check: re-evaluate budget alerts whenever the app comes to foreground.
        void refreshBudgetAlerts((path, params) => tRef.current(path, params));
        if (settings.lockEnabled) {
          setLockChecked(false);
          void checkLock();
        }
      }
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, [loaded, settings.lockEnabled]);

  if (!loaded || (settings.lockEnabled && !lockChecked)) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.type.display.sheetTitle, { color: theme.colors.text }]}>HasabXesib</Text>
      </View>
    );
  }

  if (locked) {
    return (
      <View style={[styles.center, { backgroundColor: theme.colors.background }]}>
        <Text style={[theme.type.display.sheetTitle, styles.lockTitle, { color: theme.colors.text }]}>
          {t('settings.appLock')}
        </Text>
        <Button
          title={t('common.unlock')}
          onPress={async () => {
            const ok = await authenticate(t('settings.appLock'));
            setLocked(!ok);
          }}
        />
      </View>
    );
  }

  return <>{children}</>;
}

/** Status-bar icons follow the app's resolved theme, not the OS scheme: the Dusk
 * hero paints the safe-area strip, so a light-theme app on a dark OS would
 * otherwise render white icons on a pale sky. */
function ThemedStatusBar() {
  const { theme } = useTheme();
  return <StatusBar style={theme.scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  const fonts = useAppFonts();
  // A failed load falls back to the system font instead of holding the splash.
  const ready = fonts.loaded || fonts.error !== null;
  useEffect(() => {
    if (!ready) return;
    if (fonts.error) console.warn('App fonts failed to load; falling back to the system font', fonts.error);
    void SplashScreen.hideAsync();
  }, [ready, fonts.error]);
  if (!ready) return null;

  return (
    <View style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStatusBar />
          <I18nProvider>
            <ErrorBoundary>
            <StartupGate>
              <Stack screenOptions={{ headerShown: false }}>
                <Stack.Screen name="(tabs)" />
                <Stack.Screen name="onboarding" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
                <Stack.Screen name="transaction" options={{ presentation: 'modal' }} />
                <Stack.Screen name="accounts" options={{ presentation: 'modal' }} />
                <Stack.Screen name="recurring" options={{ presentation: 'modal' }} />
                <Stack.Screen name="+not-found" />
              </Stack>
            </StartupGate>
            </ErrorBoundary>
          </I18nProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  lockTitle: { marginBottom: 16 },
});
