import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { listCurrencies, CurrencyInfo } from '@/domain/currencies';
import { toMinor } from '@/domain/money';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PRESSED_OPACITY } from '@/components/ui/press';
import { tabularNums } from '@/components/ui/tabular';

type Step = 'currency' | 'budgets';

/** Hero CTA per prototype: full pill, 135° accent→accent2 gradient, deep shadow. */
function GradientCta({ title, onPress, style }: { title: string; onPress: () => void; style?: ViewStyle }) {
  const { theme } = useTheme();
  const isDark = theme.scheme === 'dark';
  const ctaShadow = isDark ? '0px 10px 28px rgba(0,0,0,0.35)' : '0px 10px 26px rgba(79,70,229,0.35)';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={({ pressed }) => [styles.cta, { boxShadow: ctaShadow, opacity: pressed ? PRESSED_OPACITY : 1 }, style]}
    >
      <LinearGradient
        colors={[theme.colors.accent, theme.colors.accent2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.ctaGradient}
      >
        <Text style={styles.ctaText}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

export default function OnboardingScreen() {
  const { theme } = useTheme();
  const { t, language } = useI18n();
  const categoryLabel = useCategoryLabel();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const updateSettings = useSettingsStore((s) => s.update);
  const { categories, upsertBudget } = useDataStore(
    useShallow((s) => ({ categories: s.categories, upsertBudget: s.upsertBudget })),
  );

  const [step, setStep] = useState<Step>('currency');
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [caps, setCaps] = useState<Record<string, string>>({});

  const currencies = useMemo(() => listCurrencies(language), [language]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  }, [currencies, query]);

  const expenseCategories = useMemo(() => categories.filter((c) => c.type === 'expense'), [categories]);

  const finish = () => {
    updateSettings('currency', currency);
    updateSettings('language', language);
    for (const [categoryId, cap] of Object.entries(caps)) {
      const minor = toMinor(cap, currency);
      if (minor && minor > 0) upsertBudget({ categoryId, amount: minor });
    }
    updateSettings('onboarded', true);
    router.replace('/(tabs)/home');
  };

  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the hero owns its own palette
  // (same local values as the Home dusk hero for a shared visual language).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.66)' : 'rgba(23,25,53,0.62)';
  const onSkyBody = isDark ? 'rgba(241,240,255,0.8)' : 'rgba(23,25,53,0.78)';
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.32)' : 'rgba(168,85,247,0.18)';
  // Prototype-only values (tokens frozen): the cap input's surface2 fill and
  // the ghost button's slightly stronger outline than the hairline border.
  const capSurface = isDark ? '#1B2140' : '#F4F4FE';
  const ghostLine = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(20,22,43,0.14)';

  const currencySeparator = () => <View style={[styles.hairline, { backgroundColor: theme.colors.border }]} />;
  const budgetSeparator = currencySeparator;

  return (
    <SafeAreaView
      // The dusk hero paints the safe-area strip on the welcome step (like Home);
      // step 2 is a plain background band.
      edges={['top']}
      style={[styles.root, { backgroundColor: step === 'currency' ? theme.colors.skyGradient[0] : theme.colors.background }]}
    >
      <View style={[styles.step, { backgroundColor: theme.colors.background, paddingBottom: insets.bottom }]}>
        {step === 'currency' ? (
          <>
            <LinearGradient
              colors={theme.colors.skyGradient}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={styles.sky}
            >
              <LinearGradient
                pointerEvents="none"
                colors={['transparent', auroraA, 'transparent']}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={[styles.aurora, styles.auroraA]}
              />
              <LinearGradient
                pointerEvents="none"
                colors={['transparent', auroraB, 'transparent']}
                start={{ x: 0, y: 1 }}
                end={{ x: 0, y: 0 }}
                style={[styles.aurora, styles.auroraB]}
              />
              <Text style={[styles.kicker, { color: onSkyMuted }]}>
                {t('onboarding.step', { current: 1, total: 2 }).toUpperCase()}
              </Text>
              <Text style={[styles.skyTitle, { color: onSky }]}>{t('onboarding.welcomeTitle')}</Text>
              <Text style={[styles.skyBody, { color: onSkyBody }]}>{t('onboarding.welcomeBody')}</Text>
            </LinearGradient>

            <View style={styles.pickerWrap}>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('onboarding.currencySearch')}
                placeholderTextColor={theme.colors.textSecondary}
                style={[
                  styles.search,
                  { backgroundColor: theme.colors.surface, color: theme.colors.text, borderColor: theme.colors.border },
                ]}
              />
              <View style={[styles.surface, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <FlashList
                  data={filtered}
                  keyExtractor={(c: CurrencyInfo) => c.code}
                  style={styles.flex}
                  keyboardShouldPersistTaps="handled"
                  ItemSeparatorComponent={currencySeparator}
                  renderItem={({ item }) => (
                    <Pressable
                      onPress={() => setCurrency(item.code)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.code}, ${item.name}`}
                      accessibilityState={{ selected: currency === item.code }}
                      style={({ pressed }) => [styles.row, { opacity: pressed ? PRESSED_OPACITY : 1 }]}
                    >
                      <Text
                        style={[
                          styles.currencyCode,
                          { color: currency === item.code ? theme.colors.accent : theme.colors.text },
                        ]}
                      >
                        {item.code}
                      </Text>
                      <Text style={[styles.currencyName, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <View style={[styles.radio, { borderColor: theme.colors.accent }]}>
                        {currency === item.code ? (
                          <View style={[styles.radioDot, { backgroundColor: theme.colors.accent }]} />
                        ) : null}
                      </View>
                    </Pressable>
                  )}
                  ListEmptyComponent={
                    <Text style={[styles.empty, { color: theme.colors.textSecondary }]}>
                      {t('onboarding.currencyEmpty')}
                    </Text>
                  }
                />
              </View>
            </View>

            <View style={styles.footer}>
              <GradientCta title={t('common.next')} onPress={() => setStep('budgets')} />
            </View>
          </>
        ) : (
          <>
            <View style={[styles.band, { borderBottomColor: theme.colors.border }]}>
              <Text style={[styles.bandTitle, { color: theme.colors.text }]}>{t('onboarding.budgetsTitle')}</Text>
              <Text style={[styles.bandCap, { color: theme.colors.textSecondary }]}>{t('onboarding.budgetsBody')}</Text>
              <View style={styles.stepsRow}>
                <View style={[styles.pill, { backgroundColor: theme.colors.border }]} />
                <LinearGradient
                  colors={[theme.colors.accent, theme.colors.accent2]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.pillFill}
                />
                <Text style={[styles.stepsLabel, { color: theme.colors.textSecondary }]}>
                  {t('onboarding.step', { current: 2, total: 2 })}
                </Text>
              </View>
            </View>

            <View style={styles.budWrap}>
              <View style={[styles.surface, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <FlashList
                  data={expenseCategories}
                  keyExtractor={(c) => c.id}
                  style={styles.flex}
                  keyboardShouldPersistTaps="handled"
                  ItemSeparatorComponent={budgetSeparator}
                  renderItem={({ item }) => (
                    <View style={styles.budRow}>
                      <CategoryIcon icon={item.icon} color={item.color} />
                      <Text style={[styles.budName, { color: theme.colors.text }]} numberOfLines={1}>
                        {item.nameKey ? categoryLabel(item) : item.name}
                      </Text>
                      <TextInput
                        value={caps[item.id] ?? ''}
                        onChangeText={(v) => setCaps((s) => ({ ...s, [item.id]: v }))}
                        placeholder={t('budgets.capPlaceholder')}
                        placeholderTextColor={theme.colors.textSecondary}
                        keyboardType="decimal-pad"
                        style={[
                          styles.capInput,
                          {
                            backgroundColor: capSurface,
                            color: theme.colors.text,
                            borderColor: theme.colors.border,
                          },
                        ]}
                      />
                    </View>
                  )}
                />
              </View>
              <Text style={[styles.budNote, { color: theme.colors.textSecondary }]}>
                {t('onboarding.budgetsNote')}
              </Text>
            </View>

            <View style={styles.footerPair}>
              <Pressable
                onPress={() => setStep('currency')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                style={({ pressed }) => [styles.ghostButton, { borderColor: ghostLine, opacity: pressed ? 0.6 : 1 }]}
              >
                <Text style={[styles.ghostLabel, { color: theme.colors.text }]}>{t('common.back')}</Text>
              </Pressable>
              <GradientCta title={t('onboarding.finish')} onPress={finish} style={styles.ctaWide} />
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  step: { flex: 1 },
  flex: { flex: 1 },

  // — dusk sky hero (welcome step) —
  sky: {
    paddingHorizontal: 24,
    paddingTop: 30,
    paddingBottom: 30,
    borderBottomLeftRadius: 36,
    borderBottomRightRadius: 36,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes bleed past the sky's side edges and fade to transparent top
  // and bottom, so no hard boundary is visible (a blurred radial glow would
  // need expo-blur, banned by ADR-0005) — same technique as the Home hero.
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 300, top: -70, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 250, bottom: -60, transform: [{ rotate: '9deg' }] },
  kicker: { fontSize: 12, fontWeight: '700', letterSpacing: 1.2 },
  skyTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -1, lineHeight: 35, marginTop: 10 },
  skyBody: { fontSize: 16, lineHeight: 23, marginTop: 10, maxWidth: 300 },

  // — currency picker on a quiet surface —
  pickerWrap: { flex: 1, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 12 },
  search: {
    height: 48,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    fontSize: 15,
  },
  surface: {
    flex: 1,
    marginTop: 14,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 50,
  },
  currencyCode: { minWidth: 44, fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  currencyName: { flex: 1, fontSize: 13, fontWeight: '500' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderCurve: 'continuous',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 12, height: 12, borderRadius: 6, borderCurve: 'continuous' },
  hairline: { height: StyleSheet.hairlineWidth },
  empty: { fontSize: 13, textAlign: 'center', marginTop: 24 },

  // — footer + CTA —
  footer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  footerPair: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 12 },
  cta: { height: 54, borderRadius: 9999, borderCurve: 'continuous', overflow: 'hidden' },
  ctaGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.1 },
  ctaWide: { flex: 1.5 },
  ghostButton: {
    flex: 1,
    height: 54,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostLabel: { fontSize: 16, fontWeight: '700', letterSpacing: 0.1 },

  // — budgets step: header band + grouped surface —
  band: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bandTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  bandCap: { fontSize: 13, fontWeight: '500', marginTop: 5 },
  stepsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  pill: { flex: 1, height: 6, borderRadius: 9999, borderCurve: 'continuous' },
  pillFill: { flex: 1, height: 6, borderRadius: 9999, borderCurve: 'continuous' },
  stepsLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  budWrap: { flex: 1, padding: 18 },
  budRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 14,
    paddingVertical: 12,
    minHeight: 66,
  },
  budName: { flex: 1, fontSize: 15, fontWeight: '600' },
  capInput: {
    width: 128,
    height: 46,
    borderRadius: 14,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    textAlign: 'right',
    fontSize: 15,
    fontWeight: '700',
    ...tabularNums,
  },
  budNote: { fontSize: 12, lineHeight: 18, paddingTop: 14, paddingHorizontal: 4 },
});
