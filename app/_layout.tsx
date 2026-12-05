import React, { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Animated, AppState, Image, StyleSheet, Text, View, useWindowDimensions,
  type ImageSourcePropType,
} from 'react-native';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { buildTheme } from '@/theme/tokens';
import { useAppFonts } from '@/theme/fonts';
import { I18nProvider, useI18n } from '@/i18n';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDataStore } from '@/stores/useDataStore';
import { androidChannelSetup, ensurePermissions } from '@/services/notifications';
import { refreshBudgetAlerts } from '@/services/budgetAlerts';
import { authenticate, isLockAvailable } from '@/services/lock';
import { Button } from '@/components/ui/Button';
import { ErrorBoundary } from '@/components/ErrorBoundary';

// The native splash would hide itself as soon as the first view mounts; hold it
// until our own splash view has drawn its first frame (see `SplashView`) so no
// frame of another colour shows between the two.
void SplashScreen.preventAutoHideAsync();

/** How long the splash stays up, after its first frame, for the phrase to be read. */
const SPLASH_HOLD_MS = 1200;
/** The phrase's fade-in and the splash's fade-out; the core animated API, no library. */
const SPLASH_FADE_MS = 200;
/**
 * The splash is the icon's own Dusk navy in both app themes (the icon's colour,
 * used once here), so its phrase takes the dark theme's secondary text colour —
 * a token that reads on that navy, unlike the light theme's.
 */
const SPLASH_BACKGROUND = '#0F172A';
const SPLASH_PHRASE_COLOR = buildTheme('dark').colors.textSecondary;
/** The mark of ticket 07 on transparency, drawn here at the screen's width. */
const splashIcon: ImageSourcePropType = require('../assets/splash-icon.png');

/** The font state the splash waits for: `useAppFonts`'s pair, named. */
type FontState = { loaded: boolean; error: Error | null };

/**
 * The splash's hand-over rule: the app's content may render once the fonts are
 * ready — loaded, or failed and falling back to the system font — and the
 * splash has had `holdMs` to be read. Pure, so the rule is checked off-device.
 */
export function splashHandedOver(
  fonts: FontState,
  elapsedMs: number,
  holdMs: number = SPLASH_HOLD_MS,
): boolean {
  return (fonts.loaded || fonts.error !== null) && elapsedMs >= holdMs;
}

/**
 * The splash's face: the icon's navy, the mark as a square the width of the
 * screen, and the phrase above the home indicator. It hides the native splash
 * from an effect, i.e. once this view's first frame is on screen.
 */
function SplashView({ fonts }: { fonts: FontState }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  // The Animated.Value is render-stable state; the fades below own it.
  const [phraseOpacity] = useState(() => new Animated.Value(0));
  const fontsReady = fonts.loaded || fonts.error !== null;

  useEffect(() => {
    // Runs after the first render, so the native splash goes only when this
    // view is already painted underneath it.
    void SplashScreen.hideAsync();
  }, []);

  useEffect(() => {
    // Drawn before the fonts load, the phrase would flash in the system font:
    // it stays transparent until they are ready, then fades in.
    if (!fontsReady) return;
    Animated.timing(phraseOpacity, {
      toValue: 1,
      duration: SPLASH_FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [fontsReady, phraseOpacity]);

  return (
    <View style={[styles.splash, { backgroundColor: SPLASH_BACKGROUND }]}>
      {/* The splash is navy in both app themes, so its status-bar icons are light. */}
      <StatusBar style="light" />
      <Image source={splashIcon} style={{ width, height: width }} resizeMode="contain" />
      <Animated.Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={[
          theme.type.display.qualifier,
          styles.phrase,
          {
            color: SPLASH_PHRASE_COLOR,
            opacity: phraseOpacity,
            bottom: insets.bottom + Math.round(height * 0.1),
            paddingHorizontal: theme.spacing.inset,
          },
        ]}
      >
        {t('splash.phrase')}
      </Animated.Text>
    </View>
  );
}

/**
 * Holds the splash over the app: the wait starts when the splash view mounts,
 * the app's content mounts on the hand-over, and the splash fades out over it.
 */
function SplashSequence({ fonts, children }: { fonts: FontState; children: React.ReactNode }) {
  const { loaded, error } = fonts;
  const [startedAt] = useState(() => Date.now());
  const [handedOver, setHandedOver] = useState(false);
  const [gone, setGone] = useState(false);
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (handedOver) return;
    // Whatever is left of the hold. A late font load re-runs this with no wait
    // left, so the hand-over still happens on the render that brings the fonts.
    const wait = Math.max(0, SPLASH_HOLD_MS - (Date.now() - startedAt));
    const timer = setTimeout(() => {
      if (splashHandedOver({ loaded, error }, Date.now() - startedAt)) setHandedOver(true);
    }, wait);
    return () => clearTimeout(timer);
  }, [loaded, error, handedOver, startedAt]);

  useEffect(() => {
    if (!handedOver) return;
    const fade = Animated.timing(opacity, {
      toValue: 0,
      duration: SPLASH_FADE_MS,
      useNativeDriver: true,
    });
    fade.start(({ finished }) => {
      if (finished) setGone(true);
    });
    return () => fade.stop();
  }, [handedOver, opacity]);

  return (
    <>
      {handedOver && children}
      {!gone && (
        <Animated.View style={[styles.splashOverlay, { opacity }]}>
          <SplashView fonts={fonts} />
        </Animated.View>
      )}
    </>
  );
}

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
  useEffect(() => {
    if (fonts.error) console.warn('App fonts failed to load; falling back to the system font', fonts.error);
  }, [fonts.error]);

  return (
    <View style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          <ThemedStatusBar />
          <I18nProvider>
            <ErrorBoundary>
              <SplashSequence fonts={{ loaded: fonts.loaded, error: fonts.error }}>
                <StartupGate>
                  <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="onboarding" options={{ presentation: 'modal', headerShown: false, gestureEnabled: false }} />
                    <Stack.Screen name="transaction" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="accounts" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="recurring" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="categories" options={{ presentation: 'modal' }} />
                    <Stack.Screen name="+not-found" />
                  </Stack>
                </StartupGate>
              </SplashSequence>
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
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  splashOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  phrase: { position: 'absolute', left: 0, right: 0, textAlign: 'center' },
});
