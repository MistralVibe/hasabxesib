import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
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
import { groupCurrencies } from '@/domain/currencyGroups';
import { toMinor } from '@/domain/money';
import { Category } from '@/domain/types';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useFlashListScrollRef, useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PRESSED_OPACITY } from '@/components/ui/press';

type Step = 'currency' | 'budgets';

/** The footer's bottom padding (prototype `.footer`); no shared spacing token carries 26. */
const FOOTER_BOTTOM = 26;

/** One row of the step-1 list: a group head, or a currency inside its group's card. */
type CurrencyListItem =
  | { kind: 'head'; key: string; title: string }
  | { kind: 'option'; key: string; currency: CurrencyInfo; first: boolean; last: boolean };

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
      style={({ pressed }) => [
        styles.cta,
        { borderRadius: theme.radii.full, borderCurve: 'continuous', boxShadow: ctaShadow, opacity: pressed ? PRESSED_OPACITY : 1 },
        style,
      ]}
    >
      <LinearGradient
        colors={[theme.colors.accent, theme.colors.accent2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.ctaGradient}
      >
        <Text style={[theme.type.body.buttonLg, styles.labelTracking, styles.ctaLabel]}>{title}</Text>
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
  // The budget caps sit in a list, so the list's native scroll view is what keeps them above the keyboard.
  const budgetListRef = useRef<FlashListRef<Category>>(null);
  const budgetScrollRef = useFlashListScrollRef(budgetListRef);
  const keyboardInset = useKeyboardInset(budgetScrollRef);
  const keepInputAboveKeyboard = useKeepFocusedInputAboveKeyboard(budgetScrollRef);

  const currencies = useMemo(() => listCurrencies(language), [language]);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q));
  }, [currencies, query]);

  // "Popular" first, then every other currency. A group with no match for the
  // search shows neither its head nor an empty card.
  const currencyItems = useMemo(() => {
    const groups = groupCurrencies(filtered);
    const items: CurrencyListItem[] = [];
    const addGroup = (id: string, title: string, list: CurrencyInfo[]) => {
      if (list.length === 0) return;
      items.push({ kind: 'head', key: `head-${id}`, title });
      list.forEach((item, index) => {
        items.push({ kind: 'option', key: item.code, currency: item, first: index === 0, last: index === list.length - 1 });
      });
    };
    addGroup('popular', t('onboarding.currencyPopular'), groups.popular);
    addGroup('all', t('onboarding.currencyAll'), groups.rest);
    return items;
  }, [filtered, t]);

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
  const { spacing, radii, type } = theme;
  // Sky colors are fixed by the gradient, so the hero owns its own palette
  // (same local values as the Home dusk hero for a shared visual language).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.66)' : 'rgba(23,25,53,0.62)';
  const onSkyBody = isDark ? 'rgba(241,240,255,0.8)' : 'rgba(23,25,53,0.78)';
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.32)' : 'rgba(168,85,247,0.18)';
  // Prototype-only values (tokens frozen): the cap input's surface2 fill and
  // the ghost button's slightly stronger outline than the card border.
  const capSurface = isDark ? '#1B2140' : '#F4F4FE';
  const ghostLine = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(20,22,43,0.14)';

  // Each currency group is drawn as one card: every row carries the card's
  // side and bottom edges, the first row its top edge, the end rows its corners.
  const rowFirst: ViewStyle = { borderTopWidth: 1, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg, borderCurve: 'continuous' };
  const rowLast: ViewStyle = { borderBottomLeftRadius: radii.lg, borderBottomRightRadius: radii.lg, borderCurve: 'continuous' };
  const footerBottom = Math.max(FOOTER_BOTTOM, insets.bottom);

  return (
    <SafeAreaView
      // The status-bar strip sits on the page background in the prototype; the
      // dusk hero starts below it with square top corners (like Home).
      edges={['top']}
      style={[styles.root, { backgroundColor: theme.colors.background }]}
    >
      <View style={[styles.step, { backgroundColor: theme.colors.background }]}>
        {step === 'currency' ? (
          <>
            <LinearGradient
              colors={theme.colors.skyGradient}
              start={{ x: 0.1, y: 0 }}
              end={{ x: 0.9, y: 1 }}
              style={[
                styles.sky,
                { paddingHorizontal: spacing.lg, borderBottomLeftRadius: radii.band, borderBottomRightRadius: radii.band },
              ]}
            >
              {/* Corner-anchored glows (.a1 top right, .a2 bottom left): a circle-clipped
                  diagonal gradient, brightest at the corner the blob sits on. */}
              <View pointerEvents="none" style={[styles.aurora, styles.auroraA, { borderRadius: radii.full, borderCurve: 'continuous' }]}>
                <LinearGradient
                  colors={[auroraA, 'transparent']}
                  start={{ x: 1, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.fill}
                />
              </View>
              <View pointerEvents="none" style={[styles.aurora, styles.auroraB, { borderRadius: radii.full, borderCurve: 'continuous' }]}>
                <LinearGradient
                  colors={[auroraB, 'transparent']}
                  start={{ x: 0, y: 1 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.fill}
                />
              </View>
              <Text style={[type.body.captionKicker, { color: onSkyMuted }]}>
                {t('onboarding.step', { current: 1, total: 2 }).toUpperCase()}
              </Text>
              <Text style={[type.display.headline, styles.skyTitle, { color: onSky }]}>{t('onboarding.welcomeTitle')}</Text>
              <Text style={[type.body.welcome, styles.skyBody, { color: onSkyBody }]}>{t('onboarding.welcomeBody')}</Text>
            </LinearGradient>

            <View style={[styles.pickerWrap, { paddingHorizontal: spacing.inset }]}>
              <View
                style={[
                  styles.searchField,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: radii.full, borderCurve: 'continuous' },
                ]}
              >
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Ionicons name="search-outline" size={17} color={theme.colors.textSecondary} />
                </View>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={t('onboarding.currencySearch')}
                  placeholderTextColor={theme.colors.textSecondary}
                  accessibilityLabel={t('onboarding.currencySearch')}
                  style={[type.body.fieldInput, styles.searchInput, { color: theme.colors.text }]}
                />
              </View>

              <FlashList
                data={currencyItems}
                keyExtractor={(item: CurrencyListItem) => item.key}
                style={styles.flex}
                keyboardShouldPersistTaps="handled"
                renderItem={({ item }) =>
                  item.kind === 'head' ? (
                    <Text
                      accessibilityRole="header"
                      style={[styles.groupHead, type.body.groupTitle, { color: theme.colors.textSecondary }]}
                    >
                      {item.title}
                    </Text>
                  ) : (
                    <Pressable
                      onPress={() => setCurrency(item.currency.code)}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.currency.code}, ${item.currency.name}`}
                      accessibilityState={{ selected: currency === item.currency.code }}
                      style={({ pressed }) => [
                        styles.row,
                        item.first && rowFirst,
                        item.last && rowLast,
                        { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                        { opacity: pressed ? PRESSED_OPACITY : 1 },
                      ]}
                    >
                      <Text
                        style={[
                          type.body.fieldCurrency,
                          styles.currencyCode,
                          { color: currency === item.currency.code ? theme.colors.accent : theme.colors.text },
                        ]}
                      >
                        {item.currency.code}
                      </Text>
                      <Text style={[type.body.rowSubtitleMd, styles.currencyName, { color: theme.colors.textSecondary }]} numberOfLines={1}>
                        {item.currency.name}
                      </Text>
                      <View style={[styles.radio, { borderColor: theme.colors.accent, borderRadius: radii.full, borderCurve: 'continuous' }]}>
                        {currency === item.currency.code ? (
                          <View style={[styles.radioDot, { backgroundColor: theme.colors.accent, borderRadius: radii.full, borderCurve: 'continuous' }]} />
                        ) : null}
                      </View>
                    </Pressable>
                  )
                }
                ListEmptyComponent={
                  <Text style={[styles.empty, type.body.emptyBody, { color: theme.colors.textSecondary }]}>
                    {t('onboarding.currencyEmpty')}
                  </Text>
                }
              />
            </View>

            <View style={[styles.footer, { paddingHorizontal: spacing.inset, paddingBottom: footerBottom }]}>
              <GradientCta title={t('common.next')} onPress={() => setStep('budgets')} />
            </View>
          </>
        ) : (
          <>
            <View style={[styles.band, { borderBottomColor: theme.colors.border }]}>
              <Text style={[type.display.sheetTitle, { color: theme.colors.text }]}>{t('onboarding.budgetsTitle')}</Text>
              <Text style={[type.body.rowSubtitleMd, styles.bandCap, { color: theme.colors.textSecondary }]}>
                {t('onboarding.budgetsBody')}
              </Text>
              <View style={styles.stepsRow}>
                <View style={[styles.pill, { backgroundColor: theme.colors.border, borderRadius: radii.full, borderCurve: 'continuous' }]} />
                <LinearGradient
                  colors={[theme.colors.accent, theme.colors.accent2]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.pillFill, { borderRadius: radii.full, borderCurve: 'continuous' }]}
                />
                <Text style={[type.body.captionDate, { color: theme.colors.textSecondary }]}>
                  {t('onboarding.step', { current: 2, total: 2 })}
                </Text>
              </View>
            </View>

            <View style={[styles.budWrap, { padding: spacing.inset }]}>
              <View
                style={[
                  styles.surface,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderRadius: radii.lg, borderCurve: 'continuous' },
                ]}
              >
                <FlashList
                  ref={budgetListRef}
                  data={expenseCategories}
                  keyExtractor={(c) => c.id}
                  style={styles.flex}
                  contentContainerStyle={{ paddingBottom: keyboardInset }}
                  keyboardShouldPersistTaps="handled"
                  ItemSeparatorComponent={() => <View style={[styles.separator, { backgroundColor: theme.colors.border }]} />}
                  renderItem={({ item }) => (
                    <View style={styles.budRow}>
                      <CategoryIcon icon={item.icon} color={item.color} size={19} badgeSize={38} />
                      <Text style={[type.body.rowTitle, styles.budName, { color: theme.colors.text }]} numberOfLines={1}>
                        {item.nameKey ? categoryLabel(item) : item.name}
                      </Text>
                      <TextInput
                        value={caps[item.id] ?? ''}
                        onChangeText={(v) => setCaps((s) => ({ ...s, [item.id]: v }))}
                        placeholder={t('budgets.capPlaceholder')}
                        placeholderTextColor={theme.colors.textSecondary}
                        keyboardType="decimal-pad"
                        onFocus={() => keepInputAboveKeyboard()}
                        style={[
                          type.display.input,
                          styles.capInput,
                          {
                            backgroundColor: capSurface,
                            color: theme.colors.text,
                            borderColor: theme.colors.border,
                            borderRadius: radii.md,
                            borderCurve: 'continuous',
                          },
                        ]}
                      />
                    </View>
                  )}
                />
              </View>
              <Text style={[type.body.note, styles.budNote, { color: theme.colors.textSecondary }]}>
                {t('onboarding.budgetsNote')}
              </Text>
            </View>

            <View style={[styles.footerPair, { paddingHorizontal: spacing.inset, paddingBottom: footerBottom }]}>
              <Pressable
                onPress={() => setStep('currency')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                style={({ pressed }) => [
                  styles.ghostButton,
                  { borderRadius: radii.full, borderCurve: 'continuous', borderColor: ghostLine, opacity: pressed ? 0.6 : 1 },
                ]}
              >
                <Text style={[type.body.buttonLg, styles.labelTracking, { color: theme.colors.text }]}>{t('common.back')}</Text>
              </Pressable>
              <GradientCta title={t('onboarding.finish')} onPress={finish} style={styles.ctaWide} />
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

// Layout only: sizes, families and weights come from the type tokens, radii and
// insets from the theme, colours from the scheme (inline in the JSX above).
const styles = StyleSheet.create({
  root: { flex: 1 },
  step: { flex: 1 },
  flex: { flex: 1 },

  // — dusk sky hero (welcome step) —
  sky: {
    paddingTop: 30,
    paddingBottom: 30,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  aurora: { position: 'absolute', overflow: 'hidden' },
  // Prototype .a1 / .a2: a 320 circle bleeding off the top right corner, a 280
  // circle off the bottom left.
  auroraA: { width: 320, height: 320, top: -150, right: -90 },
  auroraB: { width: 280, height: 280, bottom: -160, left: -80 },
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  skyTitle: { marginTop: 10 },
  skyBody: { marginTop: 10, maxWidth: 300 },

  // — currency picker: search field, then one card per group —
  pickerWrap: { flex: 1, paddingTop: 20, paddingBottom: 12 },
  searchField: {
    height: 48,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 0 },
  groupHead: { marginTop: 20, marginBottom: 10, marginHorizontal: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
    minHeight: 50,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
  currencyCode: { minWidth: 44 },
  currencyName: { flex: 1 },
  radio: {
    width: 22,
    height: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioDot: { width: 12, height: 12 },
  empty: { textAlign: 'center', marginTop: 24 },

  // — footer + CTA —
  footer: { paddingTop: 12 },
  footerPair: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 },
  cta: { height: 54, overflow: 'hidden' },
  ctaGradient: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // The prototype's button label tracks 0.1 where the shared role tracks 0.2.
  labelTracking: { letterSpacing: 0.1 },
  ctaLabel: { color: '#FFFFFF' },
  ctaWide: { flex: 1.5 },
  ghostButton: {
    flex: 1,
    height: 54,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // — budgets step: header band + grouped surface —
  band: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 18,
    borderBottomWidth: 1,
  },
  bandCap: { marginTop: 5 },
  stepsRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  pill: { flex: 1, height: 6 },
  pillFill: { flex: 1, height: 6 },
  budWrap: { flex: 1 },
  surface: { borderWidth: 1, overflow: 'hidden' },
  // The prototype's 1px row edge (not a platform hairline).
  separator: { height: 1 },
  budRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 16,
    paddingRight: 14,
    paddingVertical: 12,
    minHeight: 66,
  },
  budName: { flex: 1 },
  capInput: {
    width: 128,
    height: 46,
    borderWidth: 1,
    paddingHorizontal: 14,
    textAlign: 'right',
  },
  budNote: { paddingTop: 14, paddingHorizontal: 4 },
});
