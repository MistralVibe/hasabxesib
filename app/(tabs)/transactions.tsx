import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP, TEXT_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { addDays, monthKeyOf, parseISODate, toISODate } from '@/domain/dates';
import { Transaction } from '@/domain/types';

type ListItem = { kind: 'header'; date: string } | { kind: 'tx'; tx: Transaction };

// Hermes-safe: Intl.DateTimeFormat exists, Intl.DisplayNames / supportedValuesOf do not.
const dateFmtCache = new Map<string, Intl.DateTimeFormat>();
function dayFormatter(locale: string): Intl.DateTimeFormat {
  let fmt = dateFmtCache.get(locale);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
    dateFmtCache.set(locale, fmt);
  }
  return fmt;
}

export default function TransactionsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const { signed, locale } = useFormatters();
  const router = useRouter();
  const { transactions, categories, accounts } = useDataStore(
    useShallow((s) => ({ transactions: s.transactions, categories: s.categories, accounts: s.accounts })),
  );

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [accountFilter, setAccountFilter] = useState<string>('all');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const c = theme.colors;

  const months = useMemo(() => {
    const set = new Set(transactions.map((tx) => monthKeyOf(tx.date)));
    return [...set].sort().reverse();
  }, [transactions]);

  /** "Today" / "Yesterday" by local calendar day, localized date otherwise. */
  const dateHeaderLabel = useCallback(
    (iso: string) => {
      const today = toISODate(new Date());
      if (iso === today) return t('dates.today');
      if (iso === addDays(today, -1)) return t('dates.yesterday');
      return dayFormatter(locale).format(parseISODate(iso));
    },
    // `locale` follows the language and `t` is memoized per language.
    [locale, t],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
      if (accountFilter !== 'all' && tx.accountId !== accountFilter) return false;
      if (monthFilter !== 'all' && monthKeyOf(tx.date) !== monthFilter) return false;
      if (q) {
        const cat = categories.find((x) => x.id === tx.categoryId);
        const acc = accounts.find((x) => x.id === tx.accountId);
        const hay = `${tx.note} ${cat?.name ?? ''} ${acc?.name ?? ''} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, query, typeFilter, categoryFilter, accountFilter, monthFilter, categories, accounts]);

  const listData = useMemo<ListItem[]>(() => {
    const out: ListItem[] = [];
    let lastDate = '';
    for (const tx of filtered) {
      if (tx.date !== lastDate) {
        lastDate = tx.date;
        out.push({ kind: 'header', date: tx.date });
      }
      out.push({ kind: 'tx', tx });
    }
    return out;
  }, [filtered]);

  const catById = (id: string) => categories.find((x) => x.id === id);
  const accById = (id: string) => accounts.find((x) => x.id === id);

  const activeAdvanced = (categoryFilter !== 'all' ? 1 : 0) + (accountFilter !== 'all' ? 1 : 0);
  const hasFilters =
    query.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    accountFilter !== 'all' ||
    monthFilter !== 'all';

  const resetFilters = useCallback(() => {
    setQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setAccountFilter('all');
    setMonthFilter('all');
  }, []);

  const openAdd = () => router.push({ pathname: '/transaction', params: {} });

  const chip = (key: string, label: string, active: boolean, onPress: () => void) => (
    <Pressable
      key={key}
      onPress={onPress}
      hitSlop={CHIP_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: active ? c.accent : c.border,
          backgroundColor: active ? c.accentSoft : c.surface,
          borderRadius: theme.radii.full,
          borderCurve: 'continuous',
          opacity: pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? c.accent : c.text, fontSize: theme.type.caption }]}>{label}</Text>
    </Pressable>
  );

  const filterGroup = (labelKey: Parameters<typeof t>[0], chips: React.ReactNode) => (
    <View style={styles.filterGroup}>
      <Text style={[styles.filterLabel, { color: c.textSecondary }]}>{t(labelKey)}</Text>
      <View style={styles.chipRow}>{chips}</View>
    </View>
  );

  return (
    <Screen scroll={false} style={styles.screen}>
      <Text style={[styles.title, { color: c.text, fontSize: theme.type.title }]}>{t('transactions.title')}</Text>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('transactions.searchPlaceholder')}
        placeholderTextColor={c.textSecondary}
        style={[styles.search, { backgroundColor: c.surface, color: c.text, borderColor: c.border, borderRadius: theme.radii.md , borderCurve: 'continuous'}]}
      />
      {filterGroup(
        'transactions.filterType',
        <>
          {chip('type-all', t('common.all'), typeFilter === 'all', () => setTypeFilter('all'))}
          {chip('type-income', t('common.income'), typeFilter === 'income', () => setTypeFilter(typeFilter === 'income' ? 'all' : 'income'))}
          {chip('type-expense', t('common.expense'), typeFilter === 'expense', () => setTypeFilter(typeFilter === 'expense' ? 'all' : 'expense'))}
        </>,
      )}
      {filterGroup(
        'transactions.filterMonth',
        <>
          {chip('month-all', t('transactions.allMonths'), monthFilter === 'all', () => setMonthFilter('all'))}
          {months.slice(0, 6).map((m) => chip(`month-${m}`, m, monthFilter === m, () => setMonthFilter(monthFilter === m ? 'all' : m)))}
        </>,
      )}

      {/* Category + account chips stay behind a disclosure so the list leads the screen. */}
      <Pressable
        onPress={() => setFiltersOpen((open) => !open)}
        hitSlop={TEXT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={t('transactions.filters')}
        accessibilityState={{ expanded: filtersOpen }}
        style={({ pressed }) => [
          styles.disclosure,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            borderRadius: theme.radii.md,
            borderCurve: 'continuous',
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
      >
        <View style={styles.disclosureLabel}>
          <Ionicons name="options-outline" size={16} color={c.textSecondary} />
          <Text style={[styles.disclosureText, { color: c.text, fontSize: theme.type.caption }]}>{t('transactions.filters')}</Text>
          {activeAdvanced > 0 ? (
            <Text style={[styles.badge, { color: c.accent, backgroundColor: c.accentSoft, borderRadius: theme.radii.full, borderCurve: 'continuous', fontSize: theme.type.caption }]}>
              {t('transactions.activeFilters', { count: activeAdvanced })}
            </Text>
          ) : null}
        </View>
        <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.textSecondary} />
      </Pressable>
      {filtersOpen ? (
        <View style={[styles.disclosureBody, { borderColor: c.border, borderRadius: theme.radii.md, borderCurve: 'continuous' }]}>
          <Text style={[styles.filterLabel, { color: c.textSecondary }]}>{t('transactions.filterCategory')}</Text>
          <View style={styles.chipRow}>
            {chip('cat-all', t('transactions.allCategories'), categoryFilter === 'all', () => setCategoryFilter('all'))}
            {categories.slice(0, 8).map((cat) =>
              chip(`cat-${cat.id}`, cat.nameKey ? categoryLabel(cat) : cat.name, categoryFilter === cat.id, () =>
                setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)),
            )}
          </View>
          <Text style={[styles.filterLabel, { color: c.textSecondary }]}>{t('transactions.filterAccount')}</Text>
          <View style={styles.chipRow}>
            {chip('acc-all', t('transactions.allAccounts'), accountFilter === 'all', () => setAccountFilter('all'))}
            {accounts.map((a) => chip(`acc-${a.id}`, a.name, accountFilter === a.id, () => setAccountFilter(accountFilter === a.id ? 'all' : a.id)))}
          </View>
        </View>
      ) : null}

      <FlashList
        data={listData}
        contentContainerStyle={styles.listContent}
        getItemType={(item: ListItem) => item.kind}
        keyExtractor={(item: ListItem) => (item.kind === 'header' ? `h-${item.date}` : item.tx.id)}
        renderItem={({ item }: { item: ListItem }) => {
          if (item.kind === 'header') {
            return (
              <Text style={[styles.header, { color: c.textSecondary, fontSize: theme.type.caption }]}>
                {dateHeaderLabel(item.date)}
              </Text>
            );
          }
          const { tx } = item;
          const cat = catById(tx.categoryId);
          const acc = accById(tx.accountId);
          const catName = cat?.nameKey ? categoryLabel(cat) : cat?.name ?? '';
          return (
            <Pressable
              onPress={() => router.push({ pathname: '/transaction', params: { id: tx.id } })}
              hitSlop={ROW_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={`${catName}${tx.note ? ` · ${tx.note}` : ''}, ${signed(tx.type === 'income' ? tx.amount : -tx.amount)}`}
              style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
            >
              <Card style={styles.txRow}>
                {cat ? <CategoryIcon icon={cat.icon} color={cat.color} /> : null}
                <View style={styles.flex}>
                  <Text style={{ color: c.text, fontSize: theme.type.body, fontWeight: '600' }} numberOfLines={1}>
                    {cat?.nameKey ? categoryLabel(cat) : cat?.name ?? ''}
                    {tx.note ? ` · ${tx.note}` : ''}
                  </Text>
                  <Text style={{ color: c.textSecondary, fontSize: theme.type.caption }}>{acc?.name ?? ''}</Text>
                </View>
                <Text style={[{ color: tx.type === 'income' ? c.income : c.expense, fontWeight: '700', fontSize: theme.type.body }, tabularNums]}>
                  {signed(tx.type === 'income' ? tx.amount : -tx.amount)}
                </Text>
              </Card>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View>
            <EmptyState
              icon={hasFilters ? 'search-outline' : 'receipt-outline'}
              title={hasFilters ? t('transactions.noResultsTitle') : t('transactions.emptyTitle')}
              body={hasFilters ? t('transactions.noResultsBody') : t('transactions.emptyBody')}
              action={hasFilters ? undefined : { label: t('transactions.add'), onPress: openAdd }}
            />
            {hasFilters ? (
              <Button title={t('common.reset')} variant="secondary" onPress={resetFilters} style={styles.resetAction} />
            ) : null}
          </View>
        }
      />

      <Pressable
        onPress={() => router.push({ pathname: '/transaction', params: {} })}
        style={({ pressed }) => [
          styles.fab,
          {
            backgroundColor: c.accent,
            borderRadius: theme.radii.full,
            borderCurve: 'continuous',
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('transactions.add')}
      >
        <Ionicons name="add" size={28} color={c.accentText} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { position: 'relative' },
  title: { fontWeight: '800', marginBottom: 12 },
  search: { paddingHorizontal: 14, paddingVertical: 10, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  filterGroup: { marginBottom: 10 },
  filterLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontWeight: '600' },
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  disclosureLabel: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  disclosureText: { fontWeight: '700' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, fontWeight: '700', overflow: 'hidden' },
  disclosureBody: {
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 2,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 10,
  },
  header: { fontWeight: '700', marginTop: 10, marginBottom: 4, paddingHorizontal: 4 },
  // FAB clearance: 56 FAB + 20 bottom offset + breathing room, matching Home.
  listContent: { paddingBottom: 96 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8, paddingVertical: 10 },
  flex: { flex: 1 },
  resetAction: { alignSelf: 'center', marginBottom: 24 },
  fab: {
    position: 'absolute', right: 20, bottom: 20, width: 56, height: 56,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.3)',
  },
});
