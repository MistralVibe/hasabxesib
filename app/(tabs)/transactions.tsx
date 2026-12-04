import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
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

// Prototype fidelity: sky band bottom corners 28, grouped list surface 22.
const SKY_RADIUS = 28;
const LIST_RADIUS = 22;
const HAIR = StyleSheet.hairlineWidth;
/**
 * Space between the floating button's bottom edge and the dock card (prototype:
 * bottom 104 − 14 dock margin − 69 dock). The dock sits in flow under the screen
 * with a 14px top margin (theme.spacing.dock), so the button's own bottom offset
 * is this clearance less that margin.
 */
const FAB_DOCK_CLEARANCE = 21;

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

const monthFmtCache = new Map<string, Intl.DateTimeFormat>();
function monthFormatter(locale: string, style: 'long' | 'short'): Intl.DateTimeFormat {
  const key = `${locale}:${style}`;
  let fmt = monthFmtCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, { month: style, year: 'numeric' });
    monthFmtCache.set(key, fmt);
  }
  return fmt;
}

/** "Nov 2026" / "November 2026" for a "yyyy-mm" month key. */
function monthLabel(key: string, locale: string, style: 'long' | 'short'): string {
  return monthFormatter(locale, style).format(parseISODate(`${key}-01`));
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
  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the band owns its own palette (as on Home).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.72)' : 'rgba(23,25,53,0.62)';
  const onSkyBorder = isDark ? 'rgba(241,240,255,0.55)' : 'rgba(23,25,53,0.45)';
  // Aurora opacity capped at 0.35 per plan §f.
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.30)' : 'rgba(168,85,247,0.18)';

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
          opacity: pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text style={[styles.chipText, { color: active ? c.accent : c.text }, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );

  const filterGroup = (labelKey: Parameters<typeof t>[0], chips: React.ReactNode) => (
    <View style={styles.filterGroup}>
      <Text style={[styles.filterLabel, { color: c.textSecondary }]}>{t(labelKey)}</Text>
      <View style={styles.chipRow}>{chips}</View>
    </View>
  );

  // Month chip shows the selected month, or the current month when no filter is set.
  const chipMonthKey = monthFilter !== 'all' ? monthFilter : monthKeyOf(toISODate(new Date()));
  const countText =
    filtered.length === 1 ? t('transactions.countOne') : t('transactions.count', { count: filtered.length });

  // The header scrolls with the list like the prototype; element types stay stable
  // across renders so the search input keeps focus while typing.
  const header = (
    <View>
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
        <View style={styles.skyRow}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.skyTitle, { color: onSky }]}>
            {t('transactions.title')}
          </Text>
          <View style={[styles.monthChip, { borderColor: onSkyBorder }]}>
            <Text style={[styles.monthChipText, { color: onSky }]}>{monthLabel(chipMonthKey, locale, 'long')}</Text>
          </View>
        </View>
        <Text style={[styles.skyCount, { color: onSkyMuted }]}>{countText}</Text>
      </LinearGradient>

      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search-outline" size={18} color={c.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('transactions.searchPlaceholder')}
          placeholderTextColor={c.textSecondary}
          style={[styles.searchInput, { color: c.text }]}
        />
        {query !== '' ? (
          <Pressable
            onPress={() => setQuery('')}
            hitSlop={TEXT_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.clear')}
            style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
          >
            <Ionicons name="close" size={18} color={c.textSecondary} />
          </Pressable>
        ) : null}
      </View>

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
          {months.slice(0, 6).map((m) =>
            chip(`month-${m}`, monthLabel(m, locale, 'short'), monthFilter === m, () => setMonthFilter(monthFilter === m ? 'all' : m)),
          )}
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
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
      >
        <View style={styles.disclosureLabel}>
          <Ionicons name="options-outline" size={16} color={c.textSecondary} />
          <Text style={[styles.disclosureText, { color: c.text }]}>{t('transactions.filters')}</Text>
          {activeAdvanced > 0 ? (
            <Text style={[styles.badge, { color: c.accent, backgroundColor: c.accentSoft }]}>
              {t('transactions.activeFilters', { count: activeAdvanced })}
            </Text>
          ) : null}
        </View>
        <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.textSecondary} />
      </Pressable>
      {filtersOpen ? (
        <View style={[styles.disclosureBody, { backgroundColor: c.surface, borderColor: c.border }]}>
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
    </View>
  );

  return (
    <Screen scroll={false} style={styles.screen} background={c.skyGradient[0]}>
      <FlashList
        data={listData}
        style={styles.list}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={header}
        getItemType={(item: ListItem) => item.kind}
        keyExtractor={(item: ListItem) => (item.kind === 'header' ? `h-${item.date}` : item.tx.id)}
        renderItem={({ item, index }: { item: ListItem; index: number }) => {
          const isFirst = index === 0;
          const isLast = index === listData.length - 1;
          if (item.kind === 'header') {
            return (
              <Text
                style={[
                  styles.dhead,
                  {
                    backgroundColor: c.surface,
                    color: c.textSecondary,
                    borderColor: c.border,
                    borderLeftWidth: HAIR,
                    borderRightWidth: HAIR,
                  },
                  isFirst && { borderTopWidth: HAIR, borderTopLeftRadius: LIST_RADIUS, borderTopRightRadius: LIST_RADIUS },
                ]}
              >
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
              style={({ pressed }) => [
                styles.txRow,
                {
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderLeftWidth: HAIR,
                  borderRightWidth: HAIR,
                  borderBottomWidth: HAIR,
                },
                isLast && {
                  borderBottomLeftRadius: LIST_RADIUS,
                  borderBottomRightRadius: LIST_RADIUS,
                },
                pressed ? { opacity: PRESSED_OPACITY } : null,
              ]}
            >
              {cat ? <CategoryIcon icon={cat.icon} color={cat.color} /> : null}
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[styles.txTitle, { color: c.text }]}>
                  {catName}
                  {tx.note ? ` · ${tx.note}` : ''}
                </Text>
                <Text style={[styles.txSub, { color: c.textSecondary }]}>{acc?.name ?? ''}</Text>
              </View>
              <Text style={[styles.txAmount, { color: tx.type === 'income' ? c.income : c.expense }]}>
                {signed(tx.type === 'income' ? tx.amount : -tx.amount)}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View>
            <View style={[styles.emptyCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <EmptyState
                icon={hasFilters ? 'search-outline' : 'receipt-outline'}
                title={hasFilters ? t('transactions.noResultsTitle') : t('transactions.emptyTitle')}
                body={hasFilters ? t('transactions.noResultsBody') : t('transactions.emptyBody')}
                action={hasFilters ? undefined : { label: t('transactions.add'), onPress: openAdd }}
              />
            </View>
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
            right: theme.spacing.inset,
            bottom: FAB_DOCK_CLEARANCE - theme.spacing.dock,
            backgroundColor: c.accent,
            borderRadius: theme.radii.full,
            borderCurve: 'continuous',
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('transactions.add')}
      >
        <Ionicons name="add" size={30} color={c.accentText} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { position: 'relative', padding: 0 },
  list: { flex: 1 },
  // FAB clearance: the 58px FAB floats over the screen's bottom edge; 96 keeps the last rows clear of it, matching Home.
  listContent: { paddingBottom: 96 },

  // — compact dusk band —
  sky: {
    paddingHorizontal: 22,
    paddingTop: 18,
    paddingBottom: 24,
    borderBottomLeftRadius: SKY_RADIUS,
    borderBottomRightRadius: SKY_RADIUS,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes bleed past the sky's edges and fade to transparent, so no hard
  // boundary is visible (a blurred radial glow would need expo-blur, banned by ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 240, top: -90, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 200, bottom: -80, transform: [{ rotate: '9deg' }] },
  skyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  skyTitle: { flex: 1, fontSize: 30, fontWeight: '800', letterSpacing: -1, lineHeight: 32 },
  monthChip: {
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 13,
    paddingVertical: 8,
    flexShrink: 0,
  },
  monthChipText: { fontSize: 12, fontWeight: '700', letterSpacing: 0.3, ...tabularNums },
  skyCount: { marginTop: 7, fontSize: 13, fontWeight: '600', ...tabularNums },

  // — search pill —
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    marginHorizontal: 18,
    marginTop: 14,
    paddingHorizontal: 18,
    borderWidth: HAIR,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },

  // — filter chip groups —
  filterGroup: { marginHorizontal: 18, marginTop: 14 },
  filterLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 7 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingHorizontal: 18,
    borderWidth: HAIR,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  chipTextOn: { fontWeight: '700' },

  // — filters disclosure —
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 18,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: HAIR,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  disclosureLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  disclosureText: { fontWeight: '700', fontSize: 13 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    fontWeight: '700',
    fontSize: 12,
    overflow: 'hidden',
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  disclosureBody: {
    marginHorizontal: 18,
    marginTop: 10,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
    borderWidth: HAIR,
    borderRadius: 16,
    borderCurve: 'continuous',
  },

  // — ONE grouped list surface, assembled across items: every item carries the
  // surface background + side hairlines, the first rounds the top, the last the
  // bottom, and rows are split by hairline separators (prototype .txlist).
  dhead: {
    marginHorizontal: 18,
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 5,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    borderCurve: 'continuous',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderCurve: 'continuous',
  },
  txTitle: { fontSize: 15, fontWeight: '600' },
  txSub: { fontSize: 12, marginTop: 2 },
  txAmount: { fontSize: 15, fontWeight: '700', ...tabularNums },
  flex: { flex: 1 },

  // — empty state —
  emptyCard: {
    marginHorizontal: 18,
    marginTop: 18,
    padding: 12,
    borderWidth: HAIR,
    borderRadius: LIST_RADIUS,
    borderCurve: 'continuous',
  },
  resetAction: { alignSelf: 'center', marginTop: 16, marginBottom: 8 },

  // 58px, 18 from the right edge; the bottom offset keeps it FAB_DOCK_CLEARANCE above the dock card.
  fab: {
    position: 'absolute', width: 58, height: 58,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.3)',
  },
});
