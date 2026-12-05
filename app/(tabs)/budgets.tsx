import React, { useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useFormatters } from '@/hooks/useFormatters';
import { allBudgetsProgress, monthBudgetSummary, spentForCategory } from '@/domain/budgets';
import { budgetStatusColor, budgetStatusLabel } from '@/components/ui/budgetStatus';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP } from '@/components/ui/press';
import { startOfDayISO, monthKeyOf } from '@/domain/dates';
import { toMinor, minorToInputString } from '@/domain/money';
import { Category } from '@/domain/types';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';

const clamp01 = (ratio: number) => Math.min(Math.max(ratio, 0), 1);

// Prototype fidelity (prototype-budgets.html): the band sits below the
// status-bar strip with 36 bottom corners and 24 bottom padding, the summary
// card follows it in flow (18 below, no overlap), then the budget list and
// last the "New budget" chips. Title, summary figure and percent badge are the
// display roles; every other text is an Inter body role.

export default function BudgetsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const { money, currency, locale } = useFormatters();
  const settingsCurrency = useSettingsStore((s) => s.settings.currency);
  const { categories, transactions, budgets, upsertBudget, removeBudget } = useDataStore(
    useShallow((s) => ({
      categories: s.categories, transactions: s.transactions, budgets: s.budgets,
      upsertBudget: s.upsertBudget, removeBudget: s.removeBudget,
    })),
  );

  const c = theme.colors;
  const { type, spacing, radii } = theme;
  const monthKey = monthKeyOf(startOfDayISO(new Date()));
  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the band owns its own palette (as on Home/Transactions).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.72)' : 'rgba(23,25,53,0.62)';
  const onSkyBorder = isDark ? 'rgba(241,240,255,0.55)' : 'rgba(23,25,53,0.45)';
  // Aurora opacity capped at 0.35 per plan §f.
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.30)' : 'rgba(168,85,247,0.18)';

  const progress = useMemo(
    () => allBudgetsProgress(budgets, transactions, monthKey),
    [budgets, transactions, monthKey],
  );
  const summary = useMemo(() => monthBudgetSummary(budgets, transactions, monthKey), [budgets, transactions, monthKey]);

  const expenseCategories = useMemo(() => categories.filter((cat) => cat.type === 'expense'), [categories]);
  const unbudgeted = useMemo(() => {
    const budgetedIds = new Set(budgets.map((b) => b.categoryId));
    return categories
      .filter((cat) => cat.type === 'expense' && !budgetedIds.has(cat.id))
      .map((cat) => ({ category: cat, spent: spentForCategory(transactions, cat.id, monthKey) }))
      .filter((x) => x.spent > 0);
  }, [categories, budgets, transactions, monthKey]);

  const [editing, setEditing] = useState<Category | null>(null);
  const [capInput, setCapInput] = useState('');
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keyboardInset = useKeyboardInset(scrollRef);
  const keepInputAboveKeyboard = useKeepFocusedInputAboveKeyboard(scrollRef);

  // Hermes-safe month label (Intl.DateTimeFormat is available; never touch
  // DisplayNames / supportedValuesOf).
  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date()),
    [locale],
  );
  // Band month chip shows just the month name (prototype: "November").
  const monthChipLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long' }).format(new Date()),
    [locale],
  );

  const openEdit = (cat: Category, currentCap?: number) => {
    setEditing(cat);
    setCapInput(currentCap ? minorToInputString(currentCap, useSettingsStore.getState().settings.currency) : '');
  };

  // Empty-state CTA: the editor needs a category, so start with the first
  // expense category — the chips below let the user pick another.
  const openAddBudget = () => {
    const cat = expenseCategories[0];
    if (cat) openEdit(cat);
  };

  const saveBudget = () => {
    if (!editing) return;
    const minor = toMinor(capInput, settingsCurrency);
    if (minor === null || minor <= 0) {
      Alert.alert(t('common.error'), t('errors.invalidAmount'));
      return;
    }
    const existing = budgets.find((b) => b.categoryId === editing.id);
    upsertBudget({ id: existing?.id, categoryId: editing.id, amount: minor });
    setEditing(null);
    setCapInput('');
  };

  const confirmDelete = (budgetId: string, afterDelete?: () => void) => {
    Alert.alert(t('budgets.deleteTitle'), t('budgets.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeBudget(budgetId);
          afterDelete?.();
        },
      },
    ]);
  };

  const editingBudget = editing ? budgets.find((b) => b.categoryId === editing.id) : undefined;

  // The editor lives at the bottom of a long list; bring it into view once it
  // has been laid out. `y` is relative to the scroll content, so subtracting the
  // screen padding leaves a small breathing gap above the card.
  const scrollEditorIntoView = (y: number) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, y - spacing.md), animated: true });
  };

  const isLight = theme.scheme === 'light';
  const summaryShadow = isLight ? '0px 14px 34px rgba(31,41,85,0.1)' : '0px 14px 34px rgba(0,0,0,0.28)';
  const groupShadow = isLight ? '0px 14px 34px rgba(31,41,85,0.08)' : '0px 14px 34px rgba(0,0,0,0.2)';
  const totalLeft = summary.totalBudget - summary.totalSpent;
  const percent = Math.round(summary.ratio * 100);
  const hasSummary = budgets.length > 0;
  // The list section needs something under its header: the rows, or the empty
  // state when there is no unbudgeted spending to show either.
  const showListSection = hasSummary || unbudgeted.length === 0;

  // Page-level layout from the tokens: 18 gutters, 24 between sections.
  const sectionLayout = { marginTop: spacing.lg, marginHorizontal: spacing.inset };
  const groupSurface = {
    marginHorizontal: spacing.inset,
    borderRadius: radii.card,
    borderCurve: 'continuous' as const,
    backgroundColor: c.surface,
    borderColor: c.border,
    boxShadow: groupShadow,
  };

  return (
    // Page background behind the status-bar strip; the band starts below it.
    <Screen scroll={false} style={styles.screen}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[styles.content, { paddingBottom: spacing.lg + keyboardInset }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* — compact dusk header band — */}
        <LinearGradient
          colors={c.skyGradient}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[
            styles.sky,
            {
              paddingTop: spacing.inset,
              paddingBottom: spacing.lg,
              borderBottomLeftRadius: radii.band,
              borderBottomRightRadius: radii.band,
            },
          ]}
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
          <View style={styles.skyRow}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[type.display.screenTitle, styles.skyTitle, { color: onSky }]}>
              {t('budgets.title')}
            </Text>
            <View style={[styles.monthChip, { borderColor: onSkyBorder }]}>
              <Text style={[type.body.monthChip, { color: onSky }]}>{monthChipLabel}</Text>
            </View>
          </View>
          <Text style={[type.body.label, styles.skyCount, { color: onSkyMuted }]}>
            {t('budgets.summaryCaption', { count: budgets.length, available: money(totalLeft) })}
          </Text>
        </LinearGradient>

        {/* — summary card, in flow 18 below the band — */}
        {hasSummary ? (
          <View
            style={[
              styles.summaryCard,
              {
                marginTop: spacing.inset,
                marginHorizontal: spacing.inset,
                borderRadius: radii.card,
                borderCurve: 'continuous',
                backgroundColor: c.surface,
                borderColor: c.border,
                boxShadow: summaryShadow,
              },
            ]}
          >
            <Text style={[type.body.label, { color: c.textSecondary }]}>{t('budgets.totalBudget')}</Text>
            <View style={styles.summaryRow}>
              <Text style={[type.display.figureLg, styles.sumbig, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit>
                {money(summary.totalSpent)}
                <Text style={[type.display.qualifier, { color: c.textSecondary }]}>
                  {' '}
                  {t('budgets.sumOf', { limit: money(summary.totalBudget) })}
                </Text>
              </Text>
              <View style={[styles.pctBadge, { backgroundColor: `${c.accent}29` }]}>
                <Text style={[type.display.percentBadge, { color: c.accent }]}>{percent}%</Text>
              </View>
            </View>
            <View style={[styles.bbarTrack, { backgroundColor: `${c.textSecondary}2E` }]}>
              <LinearGradient
                colors={[c.accent, c.accent2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.bbarFill, { width: `${clamp01(summary.ratio) * 100}%` }]}
              />
            </View>
            <View style={styles.summeta}>
              <Text style={[type.body.rowMeta, { color: totalLeft >= 0 ? c.income : c.danger }]}>
                {totalLeft >= 0
                  ? t('budgets.remainingThisMonth', { amount: money(totalLeft) })
                  : t('budgets.overBy', { amount: money(-totalLeft) })}
              </Text>
              <Text style={[type.body.rowMeta, { color: c.textSecondary }]}>{currency}</Text>
            </View>
          </View>
        ) : null}

        {/* — budget list (first, as in the prototype) — */}
        {showListSection ? (
          <>
            <View style={[styles.sect, sectionLayout]}>
              <Text style={[type.body.sectionTitle, { color: c.text }]}>{t('budgets.yourBudgets')}</Text>
              <Text style={[type.body.rowMeta, { color: c.textSecondary }]}>{monthLabel}</Text>
            </View>
            {!hasSummary ? (
              <View style={{ marginHorizontal: spacing.inset }}>
                <EmptyState
                  icon="pie-chart-outline"
                  title={t('budgets.emptyTitle')}
                  body={t('budgets.emptyBody')}
                  action={{ label: t('budgets.add'), onPress: openAddBudget }}
                />
              </View>
            ) : (
              <>
                <View style={[styles.group, groupSurface]}>
                  <FlashList
                    data={progress}
                    keyExtractor={(p) => p.budget.id}
                    scrollEnabled={false}
                    renderItem={({ item: p, index }) => {
                      const cat = categories.find((x) => x.id === p.budget.categoryId);
                      if (!cat) return null;
                      const catName = cat.nameKey ? categoryLabel(cat) : cat.name;
                      return (
                        <Pressable
                          onPress={() => openEdit(cat, p.cap)}
                          onLongPress={() => confirmDelete(p.budget.id)}
                          hitSlop={ROW_HIT_SLOP}
                          accessibilityRole="button"
                          accessibilityLabel={`${catName}, ${budgetStatusLabel(p.status, t)}, ${t('budgets.spentOf', { spent: money(p.spent), limit: money(p.cap) })}`}
                          style={({ pressed }) => [
                            styles.brow,
                            index < progress.length - 1 && {
                              borderBottomWidth: 1,
                              borderBottomColor: c.border,
                            },
                            pressed && { opacity: PRESSED_OPACITY },
                          ]}
                        >
                          <View style={styles.browL1}>
                            <View style={styles.browName}>
                              <View style={[styles.cdot, { backgroundColor: cat.color }]} />
                              <Text style={[type.body.rowTitleMd, { color: c.text }]} numberOfLines={1}>
                                {catName}
                              </Text>
                            </View>
                            <Text
                              numberOfLines={1}
                              style={[
                                type.body.rowStatus,
                                {
                                  color: budgetStatusColor(p.status, {
                                    ok: c.income,
                                    warning: c.warning,
                                    danger: c.danger,
                                  }),
                                },
                              ]}
                            >
                              {budgetStatusLabel(p.status, t)}
                            </Text>
                          </View>
                          <View style={[styles.btrack, { backgroundColor: `${c.textSecondary}29` }]}>
                            <View
                              style={[
                                styles.btrackFill,
                                {
                                  width: `${clamp01(p.ratio) * 100}%`,
                                  backgroundColor: budgetStatusColor(p.status, {
                                    ok: c.accent,
                                    warning: c.warning,
                                    danger: c.danger,
                                  }),
                                },
                              ]}
                            />
                          </View>
                          <Text
                            style={[
                              type.body.rowMeta,
                              styles.bmeta,
                              {
                                color:
                                  p.status === 'exceeded'
                                    ? c.danger
                                    : p.status === 'warning'
                                      ? c.warning
                                      : c.textSecondary,
                              },
                            ]}
                          >
                            {t('budgets.spentOf', { spent: money(p.spent), limit: money(p.cap) })}
                            {p.status === 'exceeded' ? ` · ${t('budgets.overBy', { amount: money(p.spent - p.cap) })}` : p.status === 'warning' ? '' : ` · ${t('budgets.remaining', { amount: money(p.cap - p.spent) })}`}
                          </Text>
                        </Pressable>
                      );
                    }}
                  />
                </View>
                <Text style={[type.body.helper, styles.hint, { marginHorizontal: spacing.inset }, { color: c.textSecondary }]}>
                  {t('budgets.tapHint')}
                </Text>
              </>
            )}
          </>
        ) : null}

        {/* — spending without a budget (kept by user decision; not in the prototype) — */}
        {unbudgeted.length > 0 ? (
          <>
            <View style={[styles.sect, sectionLayout]}>
              <Text style={[type.body.sectionTitle, { color: c.text }]}>{t('common.all')}</Text>
            </View>
            <View style={[styles.group, groupSurface]}>
              {unbudgeted.map(({ category, spent }, index) => (
                <Pressable
                  key={category.id}
                  onPress={() => openEdit(category)}
                  hitSlop={ROW_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={`${category.nameKey ? categoryLabel(category) : category.name}, ${money(spent)}, ${t('home.noBudget')}`}
                  style={({ pressed }) => [
                    styles.brow,
                    index < unbudgeted.length - 1 && {
                      borderBottomWidth: 1,
                      borderBottomColor: c.border,
                    },
                    pressed && { opacity: PRESSED_OPACITY },
                  ]}
                >
                  <View style={styles.browL1}>
                    <View style={styles.browName}>
                      <View style={[styles.cdot, { backgroundColor: category.color }]} />
                      <Text style={[type.body.rowTitleMd, { color: c.text }]} numberOfLines={1}>
                        {category.nameKey ? categoryLabel(category) : category.name}
                      </Text>
                    </View>
                    <Text style={[type.body.rowStatus, { color: c.textSecondary }]}>{money(spent)}</Text>
                  </View>
                  <Text style={[type.body.rowMeta, styles.bmeta, { color: c.textSecondary }]}>{t('home.noBudget')}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {/* — new budget chips (last, as in the prototype) — */}
        <View style={[styles.sect, sectionLayout]}>
          <Text style={[type.body.sectionTitle, { color: c.text }]}>{t('budgets.add')}</Text>
          <Text style={[type.body.rowMeta, { color: c.textSecondary }]}>{t('budgets.pickCategory')}</Text>
        </View>
        <View style={[styles.chips, { marginHorizontal: spacing.inset, marginBottom: spacing.lg }]}>
          {expenseCategories.map((cat) => {
            const selected = editing?.id === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => openEdit(cat, budgets.find((b) => b.categoryId === cat.id)?.amount)}
                hitSlop={CHIP_HIT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={`${t('budgets.add')}: ${cat.nameKey ? categoryLabel(cat) : cat.name}`}
                accessibilityState={{ selected }}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderColor: selected ? c.income : c.border,
                    backgroundColor: selected ? `${c.income}21` : c.surface,
                    opacity: pressed ? PRESSED_OPACITY : 1,
                  },
                ]}
              >
                <View style={[styles.chipDot, { backgroundColor: cat.color }]} />
                <Text style={[type.body.chipLabelSm, { color: c.text }]}>
                  {cat.nameKey ? categoryLabel(cat) : cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* — budget editor (kept by user decision; not in the prototype) — */}
        {editing ? (
          <View style={{ marginHorizontal: spacing.inset }} onLayout={(e) => scrollEditorIntoView(e.nativeEvent.layout.y)}>
            <Card style={{ marginTop: spacing.lg, gap: spacing.sm, borderRadius: radii.card, borderCurve: 'continuous' }}>
              <Text style={[type.body.rowTitleBold, { color: c.text, marginBottom: spacing.sm }]}>
                {editing.nameKey ? categoryLabel(editing) : editing.name}
              </Text>
              <TextInput
                value={capInput}
                onChangeText={setCapInput}
                placeholder={t('budgets.capPlaceholder')}
                placeholderTextColor={c.textSecondary}
                keyboardType="decimal-pad"
                autoFocus
                onFocus={() => keepInputAboveKeyboard()}
                style={[
                  styles.input,
                  type.body.fieldInput,
                  tabularNums,
                  { color: c.text, borderColor: c.border, borderRadius: radii.md, borderCurve: 'continuous', backgroundColor: c.background },
                ]}
              />
              <View style={styles.editorButtons}>
                <Button title={t('common.cancel')} variant="ghost" onPress={() => setEditing(null)} style={styles.flex} />
                <Button title={t('common.save')} onPress={saveBudget} style={styles.flex} />
              </View>
              {editingBudget ? (
                <Button
                  title={t('common.delete')}
                  variant="danger"
                  onPress={() =>
                    confirmDelete(editingBudget.id, () => {
                      setEditing(null);
                      setCapInput('');
                    })
                  }
                />
              ) : null}
            </Card>
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  // Floating TabDock clearance, matching the other full-bleed tabs.
  // The tab dock sits in the page flow under the scroll, so the content ends
  // 24 above it (the prototype's margin under the last section).
  content: { flexGrow: 1 },
  flex: { flex: 1 },

  // — compact dusk band (top padding, bottom padding and the 36 corners come from the theme) —
  sky: {
    paddingHorizontal: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes bleed past the sky's side edges and fade to transparent
  // top and bottom, so no hard boundary is ever visible (no blur, ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 240, top: -90, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 200, bottom: -80, transform: [{ rotate: '9deg' }] },
  skyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  skyTitle: { flex: 1 },
  monthChip: {
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexShrink: 0,
  },
  skyCount: { marginTop: 8 },

  // — summary card —
  summaryCard: { borderWidth: 1, paddingHorizontal: 20, paddingVertical: 18 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6 },
  sumbig: { flexShrink: 1 },
  pctBadge: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  bbarTrack: { height: 9, marginTop: 15, borderRadius: 9999, borderCurve: 'continuous', overflow: 'hidden' },
  bbarFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  summeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 8 },

  // — section headers —
  sect: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 10,
  },

  // — new-budget chips —
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 15,
    paddingVertical: 12,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  chipDot: { width: 9, height: 9, borderRadius: 9999, borderCurve: 'continuous' },

  // — grouped rows (budgets and unbudgeted spending) —
  group: { borderWidth: 1, overflow: 'hidden' },
  brow: { paddingHorizontal: 18, paddingVertical: 14, minHeight: 44 },
  browL1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  browName: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  cdot: { width: 10, height: 10, borderRadius: 9999, borderCurve: 'continuous' },
  btrack: { height: 7, marginTop: 10, borderRadius: 9999, borderCurve: 'continuous', overflow: 'hidden' },
  btrackFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  bmeta: { marginTop: 7 },
  hint: { textAlign: 'center', marginTop: 10, opacity: 0.8 },

  // — editor (its gutters, gap and radius come from the theme) —
  input: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10 },
  editorButtons: { flexDirection: 'row', gap: 12 },
});
