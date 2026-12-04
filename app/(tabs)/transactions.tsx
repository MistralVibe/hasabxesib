import React, { useCallback, useMemo, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { FlashList } from '@shopify/flash-list';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP, TEXT_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { addDays, monthKeyOf, parseISODate, toISODate } from '@/domain/dates';
import { cssGradientPoints } from '@/domain/gradient';
import { Transaction } from '@/domain/types';

type ListItem = { kind: 'header'; date: string } | { kind: 'tx'; tx: Transaction };

const HAIR = StyleSheet.hairlineWidth;
/** The prototype paints the band `linear-gradient(165deg, …)`: near-vertical, leaning right. */
const SKY_GRADIENT_ANGLE = 165;
/** Category badge on a list row (prototype .cat-dot: a 38 circle with an 18 glyph). */
const ROW_BADGE_SIZE = 38;
const ROW_BADGE_GLYPH = 18;
/** Empty-state ring around the glyph (prototype .ering: a 56 circle with a 26 glyph). */
const EMPTY_RING_SIZE = 56;
const EMPTY_RING_GLYPH = 26;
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
  const { spacing, radii } = theme;
  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the band owns its own palette (as on Home).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.72)' : 'rgba(23,25,53,0.62)';
  const onSkyBorder = isDark ? 'rgba(241,240,255,0.55)' : 'rgba(23,25,53,0.45)';
  // Aurora opacity capped at 0.35 per plan §f.
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.30)' : 'rgba(168,85,247,0.18)';

  // The prototype's 165deg line is laid out from the band's own size (see
  // cssGradientPoints), so the band is measured once it is on screen; until
  // then the ramp runs plain top to bottom.
  const [skySize, setSkySize] = useState<{ width: number; height: number } | null>(null);
  const onSkyLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSkySize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  }, []);
  const skyPoints = useMemo(
    () => (skySize ? cssGradientPoints(SKY_GRADIENT_ANGLE, skySize.width, skySize.height) : undefined),
    [skySize],
  );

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
      <Text style={[active ? theme.type.body.chipLabelSelected : theme.type.body.chipLabel, { color: active ? c.accent : c.text }]}>
        {label}
      </Text>
    </Pressable>
  );

  const filterGroup = (labelKey: Parameters<typeof t>[0], chips: React.ReactNode) => (
    <View style={[styles.filterGroup, { marginHorizontal: spacing.inset }]}>
      <Text style={[styles.filterLabel, theme.type.body.captionFilter, { color: c.textSecondary }]}>{t(labelKey)}</Text>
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
        start={skyPoints?.start}
        end={skyPoints?.end}
        onLayout={onSkyLayout}
        style={[styles.sky, { borderBottomLeftRadius: radii.bandSm, borderBottomRightRadius: radii.bandSm }]}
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
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.skyTitle, theme.type.display.screenTitle, { color: onSky }]}>
            {t('transactions.title')}
          </Text>
          <View style={[styles.monthChip, { borderColor: onSkyBorder }]}>
            <Text style={[theme.type.body.monthChip, { color: onSky }]}>{monthLabel(chipMonthKey, locale, 'long')}</Text>
          </View>
        </View>
        <Text style={[styles.skyCount, theme.type.body.label, { color: onSkyMuted }]}>{countText}</Text>
      </LinearGradient>

      <View style={[styles.search, { marginHorizontal: spacing.inset, backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search-outline" size={18} color={c.textSecondary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('transactions.searchPlaceholder')}
          placeholderTextColor={c.textSecondary}
          style={[styles.searchInput, theme.type.body.fieldInput, { color: c.text }]}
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
            marginHorizontal: spacing.inset,
            backgroundColor: c.surface,
            borderColor: c.border,
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
      >
        <View style={styles.disclosureLabel}>
          <Ionicons name="options-outline" size={16} color={c.textSecondary} />
          <Text style={[theme.type.body.groupTitle, { color: c.text }]}>{t('transactions.filters')}</Text>
          {activeAdvanced > 0 ? (
            <Text style={[styles.badge, theme.type.body.captionDate, { color: c.accent, backgroundColor: c.accentSoft }]}>
              {t('transactions.activeFilters', { count: activeAdvanced })}
            </Text>
          ) : null}
        </View>
        <Ionicons name={filtersOpen ? 'chevron-up' : 'chevron-down'} size={16} color={c.textSecondary} />
      </Pressable>
      {filtersOpen ? (
        <View style={[styles.disclosureBody, { marginHorizontal: spacing.inset, backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.filterLabel, theme.type.body.captionFilter, { color: c.textSecondary }]}>{t('transactions.filterCategory')}</Text>
          <View style={styles.chipRow}>
            {chip('cat-all', t('transactions.allCategories'), categoryFilter === 'all', () => setCategoryFilter('all'))}
            {categories.slice(0, 8).map((cat) =>
              chip(`cat-${cat.id}`, cat.nameKey ? categoryLabel(cat) : cat.name, categoryFilter === cat.id, () =>
                setCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)),
            )}
          </View>
          <Text style={[styles.filterLabel, theme.type.body.captionFilter, { color: c.textSecondary }]}>{t('transactions.filterAccount')}</Text>
          <View style={styles.chipRow}>
            {chip('acc-all', t('transactions.allAccounts'), accountFilter === 'all', () => setAccountFilter('all'))}
            {accounts.map((a) => chip(`acc-${a.id}`, a.name, accountFilter === a.id, () => setAccountFilter(accountFilter === a.id ? 'all' : a.id)))}
          </View>
        </View>
      ) : null}
    </View>
  );

  return (
    // The band starts below the status bar with square top corners, so the
    // safe-area strip and the page behind the list take the page background.
    <Screen scroll={false} style={styles.screen} background={c.background}>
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
                  theme.type.body.captionDate,
                  {
                    marginHorizontal: spacing.inset,
                    backgroundColor: c.surface,
                    color: c.textSecondary,
                    borderColor: c.border,
                    borderLeftWidth: HAIR,
                    borderRightWidth: HAIR,
                  },
                  isFirst && { borderTopWidth: HAIR, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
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
                  marginHorizontal: spacing.inset,
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderLeftWidth: HAIR,
                  borderRightWidth: HAIR,
                  borderBottomWidth: HAIR,
                },
                // The last row closes the surface: no separator under it.
                isLast && { borderBottomWidth: 0, borderBottomLeftRadius: radii.lg, borderBottomRightRadius: radii.lg },
                pressed ? { opacity: PRESSED_OPACITY } : null,
              ]}
            >
              {cat ? <CategoryIcon icon={cat.icon} color={cat.color} size={ROW_BADGE_GLYPH} badgeSize={ROW_BADGE_SIZE} /> : null}
              <View style={styles.flex}>
                <Text numberOfLines={1} style={[theme.type.body.rowTitle, { color: c.text }]}>
                  {catName}
                  {tx.note ? ` · ${tx.note}` : ''}
                </Text>
                <Text style={[styles.txSub, theme.type.body.rowSubtitle, { color: c.textSecondary }]}>{acc?.name ?? ''}</Text>
              </View>
              <Text style={[theme.type.body.rowAmount, { color: tx.type === 'income' ? c.income : c.expense }]}>
                {signed(tx.type === 'income' ? tx.amount : -tx.amount)}
              </Text>
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <View>
            {/* Prototype .empty: a bordered ring around the glyph, then the title and the body. */}
            <View
              style={[
                styles.emptyCard,
                {
                  marginTop: spacing.inset,
                  marginHorizontal: spacing.inset,
                  paddingHorizontal: spacing.lg,
                  backgroundColor: c.surface,
                  borderColor: c.border,
                  borderRadius: radii.lg,
                  borderCurve: 'continuous',
                },
              ]}
            >
              <View
                accessible={false}
                style={[
                  styles.emptyRing,
                  { backgroundColor: c.surfaceElevated, borderColor: c.border, borderRadius: radii.full, borderCurve: 'continuous' },
                ]}
              >
                <Ionicons name={hasFilters ? 'search-outline' : 'receipt-outline'} size={EMPTY_RING_GLYPH} color={c.textSecondary} />
              </View>
              <Text style={[theme.type.body.sectionTitle, styles.emptyCentered, { color: c.text }]}>
                {hasFilters ? t('transactions.noResultsTitle') : t('transactions.emptyTitle')}
              </Text>
              <Text style={[styles.emptyBody, theme.type.body.emptyBody, styles.emptyCentered, { color: c.textSecondary }]}>
                {hasFilters ? t('transactions.noResultsBody') : t('transactions.emptyBody')}
              </Text>
              {hasFilters ? null : (
                <Button title={t('transactions.add')} variant="secondary" onPress={openAdd} style={styles.emptyAction} />
              )}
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
            right: spacing.inset,
            bottom: FAB_DOCK_CLEARANCE - spacing.dock,
            backgroundColor: c.accent,
            borderRadius: radii.full,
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
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes bleed past the sky's edges and fade to transparent, so no hard
  // boundary is visible (a blurred radial glow would need expo-blur, banned by ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 240, top: -90, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 200, bottom: -80, transform: [{ rotate: '9deg' }] },
  skyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  skyTitle: { flex: 1 },
  monthChip: {
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 13,
    paddingVertical: 8,
    flexShrink: 0,
  },
  skyCount: { marginTop: 7 },

  // — search pill —
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    marginTop: 14,
    paddingHorizontal: 18,
    borderWidth: HAIR,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  searchInput: { flex: 1, paddingVertical: 0 },

  // — filter chip groups —
  filterGroup: { marginTop: 14 },
  filterLabel: { textTransform: 'uppercase', marginBottom: 7 },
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

  // — filters disclosure —
  disclosure: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: HAIR,
    borderRadius: 16,
    borderCurve: 'continuous',
  },
  disclosureLabel: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    overflow: 'hidden',
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  disclosureBody: {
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
  // bottom (with no separator under it, prototype .tx:last-child), and rows are
  // split by hairline separators (prototype .txlist).
  dhead: {
    paddingHorizontal: 16,
    paddingTop: 13,
    paddingBottom: 5,
    borderCurve: 'continuous',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderCurve: 'continuous',
  },
  txSub: { marginTop: 2 },
  flex: { flex: 1 },

  // — empty state (prototype .empty: 44 / 24 padding, a 56 ring, 14 to the title, 5 to the body) —
  emptyCard: { paddingVertical: 44, borderWidth: HAIR, alignItems: 'center' },
  emptyRing: {
    width: EMPTY_RING_SIZE,
    height: EMPTY_RING_SIZE,
    borderWidth: 1,
    marginBottom: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCentered: { textAlign: 'center' },
  emptyBody: { marginTop: 5 },
  emptyAction: { marginTop: 8, minWidth: 180 },
  resetAction: { alignSelf: 'center', marginTop: 16, marginBottom: 8 },

  // 58px, 18 from the right edge; the bottom offset keeps it FAB_DOCK_CLEARANCE above the dock card.
  fab: {
    position: 'absolute', width: 58, height: 58,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.3)',
  },
});
