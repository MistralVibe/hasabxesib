import React, { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { useRouter } from 'expo-router';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { BudgetRing } from '@/components/ui/BudgetRing';
import { PRESSED_OPACITY, TEXT_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { TranslationPath, useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useCountUp } from '@/hooks/useCountUp';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { formatAmount } from '@/domain/money';
import { monthBudgetSummary } from '@/domain/budgets';
import { netInMonth } from '@/domain/transactions';
import { upcomingOccurrences } from '@/domain/recurring';
import { parseISODate, monthKeyOf, startOfDayISO, timeOfDayBucket, TimeOfDay } from '@/domain/dates';
import { Transaction } from '@/domain/types';

const RING_SIZE = 104;
const RING_THICKNESS = 10;
/** The stroke sits 3 inside its box: 98 wide in 104 (prototype r 44, stroke 10). */
const RING_INSET = 3;
/** Category badge diameter (prototype `.cat-dot`). */
const CATEGORY_BADGE = 38;
const COUNT_UP_MS = 900;
const FAB_SIZE = 58;
/**
 * Space between the floating button's bottom edge and the dock card (prototype:
 * bottom 104 − 14 dock margin − 69 dock). The dock sits in flow under the screen
 * with a 14px top margin (theme.spacing.dock), so the button's own bottom offset
 * is this clearance less that margin.
 */
const FAB_DOCK_CLEARANCE = 21;
/**
 * The currency code before the balance is raised so its baseline sits 22 above
 * the figure's (prototype `vertical-align: 22px`). Side by side in a row that is
 * a top margin: the figure's baseline is about 44 below its line top (Space
 * Grotesk 52 on a 52 line) and Inter 16's about 15.5 below its own, so
 * 44 − 22 − 15.5. Check on the phone pass; Android's font padding may shift it.
 */
const HERO_CURRENCY_RAISE = 6.5;

const GREETING_KEYS: Record<TimeOfDay, TranslationPath> = {
  night: 'home.greetingNight',
  morning: 'home.greetingMorning',
  afternoon: 'home.greetingAfternoon',
  evening: 'home.greetingEvening',
};

// Hermes-safe date formatting: Intl.DateTimeFormat is available, Intl.DisplayNames
// and Intl.supportedValuesOf are not — never touch those at runtime.
const dateFmtCache = new Map<string, Intl.DateTimeFormat>();
function dateLabel(iso: string, locale: string, style: 'long' | 'short'): string {
  const key = `${locale}:${style}`;
  let fmt = dateFmtCache.get(key);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: style });
    dateFmtCache.set(key, fmt);
  }
  return fmt.format(parseISODate(iso));
}

/** Group header for the Home lists — quieter than a page title. */
function GroupHeader({ title, action, onAction, color, accent }: { title: string; action: string; onAction: () => void; color: string; accent: string }) {
  const { theme } = useTheme();
  return (
    <View style={styles.groupHeader}>
      <Text style={[theme.type.body.sectionTitle, { color }]}>{title}</Text>
      <Pressable
        onPress={onAction}
        hitSlop={TEXT_HIT_SLOP}
        accessibilityRole="button"
        accessibilityLabel={action}
        style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
      >
        <Text style={[theme.type.body.label, { color: accent }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const { money, signed, currency, locale } = useFormatters();
  const router = useRouter();
  const { accounts, transactions, budgets, recurringRules, totalBalance } = useDataStore(
    useShallow((s) => ({
      accounts: s.accounts,
      transactions: s.transactions,
      budgets: s.budgets,
      recurringRules: s.recurringRules,
      totalBalance: s.totalBalance,
    })),
  );
  const categories = useDataStore((s) => s.categories);

  // One clock read per mount, so the greeting and the month key stay consistent.
  const [today] = useState(() => startOfDayISO(new Date()));
  const [greetingBucket] = useState<TimeOfDay>(() => timeOfDayBucket(new Date()));
  const monthKey = monthKeyOf(today);

  const summary = useMemo(
    () => monthBudgetSummary(budgets, transactions, monthKey),
    [budgets, transactions, monthKey],
  );
  const net = useMemo(() => netInMonth(transactions, monthKey), [transactions, monthKey]);
  const recent = useMemo(() => transactions.slice(0, 5), [transactions]);
  let nextRecurring: { rule: (typeof recurringRules)[number]; next: string; category: (typeof categories)[number] | undefined } | null = null;
  for (const rule of recurringRules) {
    if (!rule.isActive) continue;
    const next = upcomingOccurrences(rule, today, 1)[0];
    if (next && (!nextRecurring || next < nextRecurring.next)) {
      nextRecurring = { rule, next, category: categories.find((c) => c.id === rule.categoryId) };
    }
  }

  const categoryById = (id: string) => categories.find((c) => c.id === id);
  const accountById = (id: string) => accounts.find((a) => a.id === id);

  const balance = totalBalance();
  const animatedBalance = useCountUp(balance, COUNT_UP_MS);

  const c = theme.colors;
  const { spacing, radii } = theme;
  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the hero owns its own palette.
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.66)' : 'rgba(23,25,53,0.62)';
  const onSkyTrack = isDark ? 'rgba(255,255,255,0.18)' : 'rgba(23,25,53,0.12)';
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.32)' : 'rgba(168,85,247,0.18)';

  const ringRatio = summary.totalBudget > 0 ? Math.min(summary.totalSpent / summary.totalBudget, 1) : 0;
  const percentUsed = summary.totalBudget > 0 ? Math.round((summary.totalSpent / summary.totalBudget) * 100) : 0;
  const remaining = summary.totalBudget - summary.totalSpent;
  const budgetStateColor = summary.totalBudget === 0 ? c.textSecondary : remaining < 0 ? c.danger : c.text;
  const deltaColor = net > 0 ? c.income : net < 0 ? c.expense : onSkyMuted;
  const deltaBackground = net > 0 ? `${c.income}2E` : net < 0 ? `${c.expense}2E` : 'transparent';
  const deltaIcon = net > 0 ? 'caret-up' : net < 0 ? 'caret-down' : 'remove';

  // The button floats over the scroll area's bottom-right corner (7 above the
  // screen's bottom edge, 58 tall). The prototype leaves 24 under its last
  // section; 24 alone would put the last row's amount under the button, so the
  // content clears the button's extent as well.
  const fabBottom = FAB_DOCK_CLEARANCE - spacing.dock;
  const scrollBottomPadding = spacing.lg + FAB_SIZE + fabBottom;
  // List surfaces: the prototype's 22 radius and 1px edge.
  const listSurface: ViewStyle = { backgroundColor: c.surface, borderColor: c.border, borderRadius: radii.lg, borderCurve: 'continuous', borderWidth: 1 };

  return (
    // The status-bar strip sits on the page background; the sky starts below it
    // with a square top, as in the prototype.
    <Screen scroll={false} style={styles.screen} background={c.background}>
      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPadding }]}>
        <LinearGradient
          colors={theme.colors.skyGradient}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={[styles.sky, { borderBottomLeftRadius: radii.band, borderBottomRightRadius: radii.band }]}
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

          <View style={styles.heroTop}>
            <Text numberOfLines={1} style={[theme.type.body.label, styles.greeting, { color: onSky }]}>
              {t(GREETING_KEYS[greetingBucket])} · {dateLabel(today, locale, 'long')}
            </Text>
            <View style={[styles.currencyChip, { borderColor: onSkyMuted, borderRadius: radii.full, borderCurve: 'continuous' }]}>
              <Text style={[theme.type.body.currencyChip, { color: onSky }]}>{currency}</Text>
            </View>
          </View>

          <Text style={[theme.type.body.captionKicker, styles.heroCaption, { color: onSkyMuted }]}>{t('home.totalBalance').toUpperCase()}</Text>
          <View
            accessible
            accessibilityLabel={`${t('home.totalBalance')} ${money(balance)}`}
            style={styles.balanceRow}
          >
            {/* Inter 16 / 600 is the prototype's .cur; the display family has no 600, and rowTitleLg is the Inter role with those values. */}
            <Text style={[theme.type.body.rowTitleLg, styles.heroCurrency, { color: onSkyMuted, marginRight: spacing.sm }]}>{currency}</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[theme.type.display.hero, styles.heroBalance, { color: onSky }]}
            >
              {formatAmount(animatedBalance, currency, locale)}
            </Text>
          </View>

          <View style={[styles.delta, { backgroundColor: deltaBackground, borderRadius: radii.full, borderCurve: 'continuous' }]}>
            <Ionicons name={deltaIcon} size={11} color={deltaColor} />
            <Text style={[theme.type.body.deltaChip, { color: deltaColor }]}>
              {t('home.thisMonth', { amount: signed(net) })}
            </Text>
          </View>

          <View style={styles.heroRow}>
            <View style={styles.flex}>
              <Text numberOfLines={1} style={[theme.type.body.captionKicker, { color: onSkyMuted }]}>
                {t('home.monthSpent').toUpperCase()}
              </Text>
              <Text numberOfLines={1} style={[theme.type.display.figureXs, styles.heroSpent, { color: onSky }]}>
                {money(summary.totalSpent)}
              </Text>
              <Text numberOfLines={1} style={[theme.type.body.small, styles.heroOf, { color: onSkyMuted }]}>
                {summary.totalBudget > 0 ? t('home.ofBudget', { amount: money(summary.totalBudget) }) : t('home.noBudget')}
              </Text>
            </View>
            <BudgetRing
              ratio={ringRatio}
              size={RING_SIZE}
              thickness={RING_THICKNESS}
              inset={RING_INSET}
              from={c.accent}
              to={c.accent2}
              trackColor={onSkyTrack}
              label={`${percentUsed}%`}
              caption={t('home.ofBudgetLabel')}
              labelColor={onSky}
              captionColor={onSkyMuted}
            />
          </View>
        </LinearGradient>

        <View style={{ paddingHorizontal: spacing.inset }}>
          <Card style={[styles.budgetCard, { marginTop: spacing.inset, borderWidth: 1, borderRadius: radii.card, borderCurve: 'continuous' }]}>
            <Text style={[theme.type.body.captionBudget, { color: c.textSecondary }]}>{t('budgets.totalBudget')}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[theme.type.display.figureSm, styles.cardBig, { color: budgetStateColor }]}>
              {summary.totalBudget > 0
                ? remaining >= 0
                  ? t('budgets.remaining', { amount: money(remaining) })
                  : t('budgets.overBy', { amount: money(-remaining) })
                : t('home.noBudget')}
            </Text>
            <View style={[styles.barTrack, { backgroundColor: c.border, borderRadius: radii.full, borderCurve: 'continuous' }]}>
              <LinearGradient
                colors={[c.accent, c.accent2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={[styles.barFill, { width: `${ringRatio * 100}%`, borderRadius: radii.full, borderCurve: 'continuous' }]}
              />
            </View>
            <View style={styles.barMeta}>
              <Text style={[theme.type.body.captionBudget, { color: c.textSecondary }]}>
                {summary.totalBudget > 0
                  ? t('budgets.spentOf', { spent: money(summary.totalSpent), limit: money(summary.totalBudget) })
                  : `${t('budgets.totalSpent')}: ${money(summary.totalSpent)}`}
              </Text>
              {summary.totalBudget > 0 ? (
                <Text style={[theme.type.body.captionBudget, { color: c.textSecondary }]}>{t('budgets.percentUsed', { percent: percentUsed })}</Text>
              ) : null}
            </View>
          </Card>

          {transactions.length === 0 ? (
            <EmptyState
              icon="receipt-outline"
              title={t('home.emptyTitle')}
              body={t('home.emptyBody')}
              action={{ label: t('home.addTransaction'), onPress: () => router.push({ pathname: '/transaction', params: {} }) }}
            />
          ) : (
            <>
              <GroupHeader
                title={t('home.recent')}
                action={t('home.seeAll')}
                onAction={() => router.push('/(tabs)/transactions')}
                color={c.text}
                accent={c.accent}
              />
              <View style={[styles.group, listSurface]}>
                {recent.map((item: Transaction, index) => {
                  const cat = categoryById(item.categoryId);
                  const acc = accountById(item.accountId);
                  const isLast = index === recent.length - 1;
                  return (
                    <Pressable
                      key={item.id}
                      onPress={() => router.push({ pathname: '/transaction', params: { id: item.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={cat?.nameKey ? categoryLabel(cat) : cat?.name ?? ''}
                      style={({ pressed }) => [
                        styles.row,
                        !isLast && { borderBottomWidth: 1, borderBottomColor: c.border },
                        pressed && styles.rowPressed,
                      ]}
                    >
                      {cat ? <CategoryIcon icon={cat.icon} color={cat.color} badgeSize={CATEGORY_BADGE} /> : null}
                      <View style={styles.flex}>
                        <Text numberOfLines={1} style={[theme.type.body.rowTitle, { color: c.text }]}>
                          {cat?.nameKey ? categoryLabel(cat) : cat?.name ?? ''}
                        </Text>
                        <Text numberOfLines={1} style={[theme.type.body.rowSubtitle, { color: c.textSecondary }]}>
                          {acc?.name ?? ''} · {dateLabel(item.date, locale, 'short')}
                        </Text>
                      </View>
                      <Text style={[theme.type.body.rowAmount, { color: item.type === 'income' ? c.income : c.expense }]}>
                        {signed(item.type === 'income' ? item.amount : -item.amount)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <GroupHeader
                title={t('home.upcomingRecurring')}
                action={t('home.seeAll')}
                onAction={() => router.push('/recurring')}
                color={c.text}
                accent={c.accent}
              />
              {nextRecurring ? (
                <Pressable
                  onPress={() => router.push('/recurring')}
                  accessibilityRole="button"
                  accessibilityLabel={nextRecurring.rule.note || t('recurring.title')}
                  style={({ pressed }) => [
                    styles.group,
                    styles.singleRowGroup,
                    listSurface,
                    pressed && styles.rowPressed,
                  ]}
                >
                  {nextRecurring.category ? <CategoryIcon icon={nextRecurring.category.icon} color={nextRecurring.category.color} badgeSize={CATEGORY_BADGE} /> : null}
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[theme.type.body.rowTitle, { color: c.text }]}>
                      {nextRecurring.rule.note || t('recurring.title')}
                    </Text>
                    <Text style={[theme.type.body.rowSubtitle, { color: c.textSecondary }]}>{t('recurring.dueOn', { date: dateLabel(nextRecurring.next, locale, 'long') })}</Text>
                  </View>
                  <Text style={[theme.type.body.rowAmount, { color: nextRecurring.rule.type === 'income' ? c.income : c.expense }]}>
                    {signed(nextRecurring.rule.type === 'income' ? nextRecurring.rule.amount : -nextRecurring.rule.amount)}
                  </Text>
                </Pressable>
              ) : (
                <Text style={[theme.type.body.rowSubtitle, { color: c.textSecondary }]}>{t('home.noUpcoming')}</Text>
              )}
            </>
          )}
        </View>
      </ScrollView>

      <Pressable
        onPress={() => router.push({ pathname: '/transaction', params: {} })}
        style={({ pressed }) => [
          styles.fab,
          theme.shadows.fab,
          {
            right: spacing.inset,
            bottom: fabBottom,
            backgroundColor: c.accent,
            borderRadius: radii.full,
            borderCurve: 'continuous',
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={t('home.addTransaction')}
      >
        <Ionicons name="add" size={30} color={c.accentText} />
      </Pressable>
    </Screen>
  );
}

// Static values only; radii, tokenized spacing and colors come from the theme inline.
const styles = StyleSheet.create({
  screen: { padding: 0 },
  scrollContent: { flexGrow: 1 },
  flex: { flex: 1 },

  // — dusk sky hero —
  sky: {
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 26,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes are wide gradient bands that bleed past the sky's side edges and
  // fade to transparent top and bottom, so no hard boundary is ever visible
  // (a blurred radial glow would need expo-blur, banned by ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 300, top: -70, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 250, bottom: -60, transform: [{ rotate: '9deg' }] },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  greeting: { flex: 1 },
  currencyChip: { borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  heroCaption: { marginTop: 22 },
  balanceRow: { flexDirection: 'row', alignItems: 'flex-start', marginTop: 6 },
  heroCurrency: { flexShrink: 0, marginTop: HERO_CURRENCY_RAISE },
  heroBalance: { flexShrink: 1 },
  delta: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 12, paddingHorizontal: 12, paddingVertical: 6 },
  // The spent column is bottom-aligned to the ring (prototype align-items: flex-end).
  heroRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, marginTop: 26 },
  heroSpent: { marginTop: 5 },
  heroOf: { marginTop: 3 },

  // — quiet content below the sky —
  budgetCard: { paddingHorizontal: 20, paddingVertical: 18 },
  cardBig: { marginTop: 3 },
  barTrack: { height: 8, marginTop: 14, overflow: 'hidden' },
  barFill: { height: '100%' },
  barMeta: { flexDirection: 'row', justifyContent: 'space-between', gap: 10, marginTop: 7 },

  groupHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 },
  group: { overflow: 'hidden' },
  singleRowGroup: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  rowPressed: { opacity: 0.85 },

  // 58px, 18 from the right edge; the bottom offset keeps it FAB_DOCK_CLEARANCE above the dock card.
  fab: {
    position: 'absolute', width: FAB_SIZE, height: FAB_SIZE,
    alignItems: 'center', justifyContent: 'center',
    boxShadow: '0px 4px 8px rgba(0, 0, 0, 0.3)',
  },
});
