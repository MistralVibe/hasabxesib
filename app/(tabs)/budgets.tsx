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

const clamp01 = (ratio: number) => Math.min(Math.max(ratio, 0), 1);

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
  const monthKey = monthKeyOf(startOfDayISO(new Date()));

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

  // Hermes-safe month label (Intl.DateTimeFormat is available; never touch
  // DisplayNames / supportedValuesOf).
  const monthLabel = useMemo(
    () => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(new Date()),
    [locale],
  );

  const openEdit = (cat: Category, currentCap?: number) => {
    setEditing(cat);
    setCapInput(currentCap ? minorToInputString(currentCap, useSettingsStore.getState().settings.currency) : '');
  };

  // Empty-state CTA: the editor needs a category, so start with the first
  // expense category — the chips above let the user pick another.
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
    scrollRef.current?.scrollTo({ y: Math.max(0, y - theme.spacing.md), animated: true });
  };

  const isLight = theme.scheme === 'light';
  const summaryShadow = isLight ? '0px 14px 34px rgba(31,41,85,0.1)' : '0px 14px 34px rgba(0,0,0,0.28)';
  const groupShadow = isLight ? '0px 14px 34px rgba(31,41,85,0.08)' : '0px 14px 34px rgba(0,0,0,0.2)';
  const totalLeft = summary.totalBudget - summary.totalSpent;
  const percent = Math.round(summary.ratio * 100);

  return (
    <Screen scroll={false}>
      <ScrollView
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.title, { color: c.text, fontSize: theme.type.title }]}>{t('budgets.title')}</Text>

        {budgets.length > 0 ? (
          <View
            style={[
              styles.summaryCard,
              { backgroundColor: c.surface, borderColor: c.border, boxShadow: summaryShadow },
            ]}
          >
            <Text style={[styles.cap, { color: c.textSecondary }]}>{t('budgets.totalBudget')}</Text>
            <View style={styles.summaryRow}>
              <Text style={[styles.sumbig, { color: c.text }, tabularNums]} numberOfLines={1} adjustsFontSizeToFit>
                {money(summary.totalSpent)}
                <Text style={[styles.sumOf, { color: c.textSecondary }]}>
                  {' '}
                  {t('budgets.sumOf', { limit: money(summary.totalBudget) })}
                </Text>
              </Text>
              <View style={[styles.pctBadge, { backgroundColor: `${c.accent}29` }]}>
                <Text style={[styles.pctText, { color: c.accent }, tabularNums]}>{percent}%</Text>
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
              <Text
                style={[
                  styles.summetaText,
                  { color: totalLeft >= 0 ? c.income : c.danger },
                  tabularNums,
                ]}
              >
                {totalLeft >= 0
                  ? t('budgets.remaining', { amount: money(totalLeft) })
                  : t('budgets.overBy', { amount: money(-totalLeft) })}
              </Text>
              <Text style={[styles.summetaText, { color: c.textSecondary }, tabularNums]}>{currency}</Text>
            </View>
          </View>
        ) : null}

        <View style={styles.sect}>
          <Text style={[styles.sectTitle, { color: c.text }]}>{t('budgets.add')}</Text>
          <Text style={[styles.sectSub, { color: c.textSecondary }]}>{t('budgets.pickCategory')}</Text>
        </View>
        <View style={styles.chips}>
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
                <Text style={[styles.chipText, { color: c.text }]}>
                  {cat.nameKey ? categoryLabel(cat) : cat.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.sect}>
          <Text style={[styles.sectTitle, { color: c.text }]}>{t('budgets.yourBudgets')}</Text>
          <Text style={[styles.sectSub, { color: c.textSecondary }, tabularNums]}>{monthLabel}</Text>
        </View>
        {budgets.length === 0 && unbudgeted.length === 0 ? (
          <EmptyState
            icon="pie-chart-outline"
            title={t('budgets.emptyTitle')}
            body={t('budgets.emptyBody')}
            action={{ label: t('budgets.add'), onPress: openAddBudget }}
          />
        ) : budgets.length > 0 ? (
          <>
            <View
              style={[
                styles.group,
                { backgroundColor: c.surface, borderColor: c.border, boxShadow: groupShadow },
              ]}
            >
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
                          borderBottomWidth: StyleSheet.hairlineWidth,
                          borderBottomColor: c.border,
                        },
                        pressed && { opacity: PRESSED_OPACITY },
                      ]}
                    >
                      <View style={styles.browL1}>
                        <View style={styles.browName}>
                          <View style={[styles.cdot, { backgroundColor: cat.color }]} />
                          <Text style={[styles.browNameText, { color: c.text }]} numberOfLines={1}>
                            {catName}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.bstat,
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
                          styles.bmeta,
                          {
                            color:
                              p.status === 'exceeded'
                                ? c.danger
                                : p.status === 'warning'
                                  ? c.warning
                                  : c.textSecondary,
                          },
                          tabularNums,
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
            <Text style={[styles.hint, { color: c.textSecondary }]}>{t('budgets.tapHint')}</Text>
          </>
        ) : null}

        {unbudgeted.length > 0 ? (
          <>
            <View style={[styles.sect, styles.sectGap]}>
              <Text style={[styles.sectTitle, { color: c.text }]}>{t('common.all')}</Text>
            </View>
            <View
              style={[
                styles.group,
                { backgroundColor: c.surface, borderColor: c.border, boxShadow: groupShadow },
              ]}
            >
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
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: c.border,
                    },
                    pressed && { opacity: PRESSED_OPACITY },
                  ]}
                >
                  <View style={styles.browL1}>
                    <View style={styles.browName}>
                      <View style={[styles.cdot, { backgroundColor: category.color }]} />
                      <Text style={[styles.browNameText, { color: c.text }]} numberOfLines={1}>
                        {category.nameKey ? categoryLabel(category) : category.name}
                      </Text>
                    </View>
                    <Text style={[styles.bstat, { color: c.textSecondary }, tabularNums]}>{money(spent)}</Text>
                  </View>
                  <Text style={[styles.bmeta, { color: c.textSecondary }]}>{t('home.noBudget')}</Text>
                </Pressable>
              ))}
            </View>
          </>
        ) : null}

        {editing ? (
          <View onLayout={(e) => scrollEditorIntoView(e.nativeEvent.layout.y)}>
            <Card style={styles.editor}>
              <Text style={{ color: c.text, fontWeight: '700', fontSize: theme.type.body, marginBottom: 8 }}>
                {editing.nameKey ? categoryLabel(editing) : editing.name}
              </Text>
              <TextInput
                value={capInput}
                onChangeText={setCapInput}
                placeholder={t('budgets.capPlaceholder')}
                placeholderTextColor={c.textSecondary}
                keyboardType="decimal-pad"
                autoFocus
                style={[styles.input, { color: c.text, borderColor: c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.background }]}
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
  content: { flexGrow: 1, paddingBottom: 32 },
  flex: { flex: 1 },
  title: { fontWeight: '800', letterSpacing: -1, marginBottom: 18 },

  // — summary card —
  summaryCard: {
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 20,
    paddingVertical: 18,
    marginBottom: 24,
  },
  cap: { fontSize: 13, fontWeight: '600' },
  summaryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 6 },
  sumbig: { fontSize: 27, fontWeight: '800', letterSpacing: -1, flexShrink: 1 },
  sumOf: { fontSize: 17, fontWeight: '700', letterSpacing: -0.3 },
  pctBadge: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  pctText: { fontSize: 13, fontWeight: '800' },
  bbarTrack: { height: 9, marginTop: 15, borderRadius: 9999, borderCurve: 'continuous', overflow: 'hidden' },
  bbarFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  summeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  summetaText: { fontSize: 12.5, fontWeight: '600' },

  // — section headers —
  sect: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  sectGap: { marginTop: 24 },
  sectTitle: { fontSize: 15, fontWeight: '700' },
  sectSub: { fontSize: 12.5, fontWeight: '600' },

  // — new-budget chips —
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 24 },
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
  chipText: { fontSize: 13, fontWeight: '600' },

  // — grouped budget rows —
  group: {
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  brow: { paddingHorizontal: 18, paddingVertical: 14, minHeight: 44 },
  browL1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  browName: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  cdot: { width: 10, height: 10, borderRadius: 9999, borderCurve: 'continuous' },
  browNameText: { fontSize: 15.5, fontWeight: '600' },
  bstat: { fontSize: 12.5, fontWeight: '700' },
  btrack: { height: 7, marginTop: 10, borderRadius: 9999, borderCurve: 'continuous', overflow: 'hidden' },
  btrackFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  bmeta: { fontSize: 12.5, fontWeight: '600', marginTop: 7 },
  hint: { fontSize: 12, fontWeight: '500', textAlign: 'center', marginTop: 10, opacity: 0.8 },

  // — editor —
  editor: { marginTop: 24, gap: 8, borderRadius: 24, borderCurve: 'continuous' },
  input: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 10 },
  editorButtons: { flexDirection: 'row', gap: 12 },
});
