import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { tabularNums } from '@/components/ui/tabular';
import { ICON_HIT_SLOP, PRESSED_OPACITY } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { biggestTransactions, monthlyIncomeExpense, spendingByCategory, spendingChangePercent, spendingTrend } from '@/domain/reports';
import { addMonths, monthKeyOf, startOfDayISO } from '@/domain/dates';
import { formatAmount } from '@/domain/money';
import { Transaction } from '@/domain/types';

const WINDOW_MONTHS = 12;
const BAND_RADIUS = 36;
/**
 * Solid spending pie (prototype §donut), drawn with the pure-RN rotated-halves
 * technique per ADR-0005 (no chart/svg libs): each slice becomes one or two
 * contiguous ≤180° arcs — a half-disc clip rotated to the arc's start angle,
 * holding a half-disc of the slice colour rotated by the arc's sweep; the clip
 * intersects it to exactly the sector. Slices and legend both stop at five
 * categories; shares are normalised over the slices the pie receives and the
 * last slice absorbs the remainder, so the pie always closes exactly.
 */
const PIE_SIZE = 168;
const PIE_RADIUS = PIE_SIZE / 2;
/** Inset of the centre hole that carries the total + comparison chip. */
const PIE_HOLE_INSET = 32;
/** Half a degree of overlap per arc so AA never opens a seam between slices. */
const PIE_SEAM_DEG = 0.5;
const DONUT_MAX_SLICES = 5;
const TREND_HEIGHT = 124;
const BAR_CHART_HEIGHT = 150;
/** Headroom above the tallest bar so the dominant month's value labels fit. */
const BAR_LABEL_HEADROOM = 32;

/** "March 2025" in the active language, built from the month key. */
const monthFmtCache = new Map<string, Intl.DateTimeFormat>();
function monthFormatter(locale: string, month: 'long' | 'short'): Intl.DateTimeFormat {
  const key = `${locale}:${month}`;
  let f = monthFmtCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { month });
    monthFmtCache.set(key, f);
  }
  return f;
}

function monthLabel(key: string, locale: string): string {
  const [year, month] = key.split('-').map(Number);
  const name = monthFormatter(locale, 'long').format(new Date(year, month - 1, 1));
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function shortMonth(key: string, locale: string): string {
  const [year, month] = key.split('-').map(Number);
  return monthFormatter(locale, 'short').format(new Date(year, month - 1, 1));
}

/** Card heading — the prototype's quiet 15px h3, quieter than a page title. */
function CardTitle({ title, color }: { title: string; color: string }) {
  return <Text style={[styles.cardTitle, { color }]}>{title}</Text>;
}

interface PieArc {
  key: string;
  color: string;
  start: number;
  sweep: number;
}

/**
 * Spending pie drawn as solid contiguous arcs (the rotated-halves technique,
 * per ADR-0005: no chart/svg libs). A base disc in the first slice's colour
 * backs the seams, and a surface-coloured hole carries the centre total,
 * caption and comparison chip.
 */
function Donut({
  slices,
  centerLabel,
  centerCaption,
  centerChip,
  accessibilityLabel,
}: {
  slices: { color: string; share: number }[];
  centerLabel: string;
  centerCaption: string;
  centerChip: { text: string; color: string; background: string } | null;
  accessibilityLabel: string;
}) {
  const { theme } = useTheme();
  const arcs = useMemo<PieArc[]>(() => {
    const total = slices.reduce((sum, s) => sum + s.share, 0);
    if (total <= 0) return [];
    const result: PieArc[] = [];
    let start = 0;
    slices.forEach((slice, sliceIndex) => {
      const isLast = sliceIndex === slices.length - 1;
      // The last slice fills whatever remains so the pie closes exactly.
      const sweep = isLast ? 360 - start : (slice.share / total) * 360;
      let remaining = sweep;
      while (remaining > 0.05) {
        const part = Math.min(remaining, 180);
        const closesPie = isLast && remaining - part <= 0.05;
        result.push({
          key: `${sliceIndex}-${result.length}`,
          color: slice.color,
          start,
          sweep: part + (closesPie ? 0 : PIE_SEAM_DEG),
        });
        start += part;
        remaining -= part;
      }
    });
    return result;
  }, [slices]);

  const isDark = theme.scheme === 'dark';
  return (
    <View
      // The pie is pure Views, so TalkBack needs the summary to describe it.
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.pie}
    >
      {arcs.length > 0 ? (
        <View
          pointerEvents="none"
          style={[
            styles.pieBase,
            {
              backgroundColor: slices[0].color,
              boxShadow: isDark ? '0px 6px 18px rgba(129,140,248,0.25)' : undefined,
            },
          ]}
        />
      ) : null}
      {arcs.map((arc) => (
        <View key={arc.key} style={[styles.pieClip, { transform: [{ rotate: `${arc.start}deg` }] }]}>
          <View
            style={[
              styles.pieHalf,
              { backgroundColor: arc.color, transform: [{ rotate: `${arc.sweep}deg` }] },
            ]}
          />
        </View>
      ))}
      <View style={[styles.pieHole, { backgroundColor: theme.colors.surface }]} pointerEvents="none">
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[styles.pieCenterLabel, { color: theme.colors.text }, tabularNums]}
        >
          {centerLabel}
        </Text>
        <Text numberOfLines={1} style={[styles.pieCenterCaption, { color: theme.colors.textSecondary }]}>
          {centerCaption}
        </Text>
        {centerChip ? (
          <View style={[styles.pieChip, { backgroundColor: centerChip.background }]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.7}
              style={[styles.pieChipText, { color: centerChip.color }, tabularNums]}
            >
              {centerChip.text}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** Income vs expense bars for the report window; the current calendar month is dominant. */
function IncomeExpenseChart({
  series,
  labels,
  incomeColor,
  expenseColor,
  softIncomeColor,
  softExpenseColor,
  height = BAR_CHART_HEIGHT,
  axisColor,
  labelColor,
  textColor,
  format,
  accessibilityLabel,
  nowIndex,
}: {
  series: { income: number; expense: number }[];
  labels: string[];
  incomeColor: string;
  expenseColor: string;
  softIncomeColor: string;
  softExpenseColor: string;
  height?: number;
  axisColor: string;
  labelColor: string;
  textColor: string;
  format: (value: number) => string;
  accessibilityLabel: string;
  /** Index of the current calendar month within `series`; -1 when it is outside the window. */
  nowIndex: number;
}) {
  const max = Math.max(1, ...series.flatMap((m) => [m.income, m.expense]));
  const plotHeight = height - BAR_LABEL_HEADROOM;
  const barHeight = (value: number) => (value > 0 ? Math.max(2, (value / max) * plotHeight) : 0);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View style={[styles.barChart, { height }]}>
        {[max, max / 2].map((value, i) => (
          <React.Fragment key={`grid-${i}`}>
            <View style={[styles.gridLine, { top: height - (value / max) * plotHeight, backgroundColor: axisColor }]} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={[
                styles.gridLabel,
                { top: height - (value / max) * plotHeight - 5, color: labelColor },
              ]}
            >
              {format(value)}
            </Text>
          </React.Fragment>
        ))}
        <View style={styles.barArea}>
          {series.map((m, i) => {
            const isNow = i === nowIndex;
            return (
              <View key={i} style={[styles.barGroup, { opacity: isNow ? 1 : 0.4 }]}>
                <View style={styles.barPair}>
                  <View style={styles.barCol}>
                    {isNow && m.income > 0 ? (
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.5}
                        style={[styles.barValue, { color: incomeColor }]}
                      >
                        {format(m.income)}
                      </Text>
                    ) : null}
                    <LinearGradient
                      colors={[softIncomeColor, incomeColor]}
                      start={{ x: 0, y: 1 }}
                      end={{ x: 0, y: 0 }}
                      style={[styles.bar, { height: barHeight(m.income) }]}
                    />
                  </View>
                  <View style={styles.barCol}>
                    {isNow && m.expense > 0 ? (
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        minimumFontScale={0.5}
                        style={[styles.barValue, { color: expenseColor }]}
                      >
                        {format(m.expense)}
                      </Text>
                    ) : null}
                    <LinearGradient
                      colors={[softExpenseColor, expenseColor]}
                      start={{ x: 0, y: 1 }}
                      end={{ x: 0, y: 0 }}
                      style={[styles.bar, { height: barHeight(m.expense) }]}
                    />
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>
      <View style={[styles.axis, { backgroundColor: axisColor }]} />
      <View style={styles.axisRow}>
        {labels.map((label, i) => (
          <Text
            key={i}
            numberOfLines={1}
            style={[
              styles.axisLabel,
              { color: i === nowIndex ? textColor : labelColor },
              i === nowIndex && styles.axisLabelNow,
            ]}
          >
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Trend line: dots on a measured width, segments as rotated 2px views. */
function TrendChart({
  values,
  color,
  height = TREND_HEIGHT,
  accessibilityLabel,
  scaleMax,
}: {
  values: number[];
  color: string;
  height?: number;
  accessibilityLabel: string;
  /** Caller-known scale max (the axis label value) — keeps label and drawn line in sync. */
  scaleMax?: number;
}) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const pad = 8;
  const max = scaleMax ?? Math.max(1, ...values);
  const points = useMemo(() => {
    if (width === 0 || values.length === 0) return [];
    const innerWidth = Math.max(width - pad * 2, 1);
    const innerHeight = height - pad * 2;
    return values.map((value, i) => ({
      x: pad + (values.length === 1 ? innerWidth / 2 : (innerWidth * i) / (values.length - 1)),
      y: height - pad - (value / max) * innerHeight,
    }));
  }, [values, width, max, height]);

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {points.slice(1).map((point, i) => {
        const prev = points[i];
        const dx = point.x - prev.x;
        const dy = point.y - prev.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        return (
          <View
            key={`seg-${i}`}
            style={[
              styles.lineSegment,
              {
                width: length,
                height: 2,
                left: (prev.x + point.x) / 2 - length / 2,
                top: (prev.y + point.y) / 2 - 1,
                backgroundColor: color,
                transform: [{ rotate: `${angle}deg` }],
              },
            ]}
          />
        );
      })}
      {points.map((point, i) => (
        <View
          key={`dot-${i}`}
          style={[
            styles.lineDot,
            { left: point.x - 3, top: point.y - 3, backgroundColor: color, borderColor: theme.colors.surface },
          ]}
        />
      ))}
    </View>
  );
}

export default function ReportsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { money, signed, currency, locale } = useFormatters();
  const categoryLabel = useCategoryLabel();
  const { transactions, categories } = useDataStore(
    useShallow((s) => ({ transactions: s.transactions, categories: s.categories })),
  );

  const thisMonth = monthKeyOf(startOfDayISO(new Date()));
  const [monthKey, setMonthKey] = useState(thisMonth);

  const byCategory = useMemo(
    () => spendingByCategory(transactions, categories, monthKey),
    [transactions, categories, monthKey],
  );
  const donutRows = useMemo(() => byCategory.slice(0, DONUT_MAX_SLICES), [byCategory]);
  const donutSlices = useMemo(
    () => donutRows.map((row) => ({ color: row.category.color, share: row.share })),
    [donutRows],
  );
  const monthly = useMemo(
    () => monthlyIncomeExpense(transactions, monthKey, WINDOW_MONTHS),
    [transactions, monthKey],
  );
  const trend = useMemo(() => spendingTrend(transactions, monthKey, WINDOW_MONTHS), [transactions, monthKey]);
  const trendValues = useMemo(() => trend.map((p) => p.total), [trend]);
  const biggest = useMemo(() => biggestTransactions(transactions, monthKey, 5), [transactions, monthKey]);
  const changePercent = useMemo(
    () => spendingChangePercent(transactions, monthKey),
    [transactions, monthKey],
  );

  const hasMonthData = byCategory.length > 0;
  const hasWindowData = monthly.some((m) => m.income > 0 || m.expense > 0);
  const monthExpense = byCategory.reduce((sum, row) => sum + row.amount, 0);
  const windowIncome = monthly.reduce((sum, m) => sum + m.income, 0);
  const windowExpense = monthly.reduce((sum, m) => sum + m.expense, 0);
  const trendTop = Math.max(1, ...trendValues);
  // The axis is drawn from a zero baseline, so the spoken summary reports the
  // lowest month that actually has spending rather than the empty months.
  const trendSpendMonths = trendValues.filter((value) => value > 0);
  const trendLow = trendSpendMonths.length > 0 ? Math.min(...trendSpendMonths) : 0;
  const trendHigh = trendSpendMonths.length > 0 ? Math.max(...trendSpendMonths) : 0;

  // Cashflow strip: the window ends at the selected month, so the last slot is it.
  const selected = monthly[monthly.length - 1];
  const selectedNet = selected.income - selected.expense;

  const c = theme.colors;
  const isDark = theme.scheme === 'dark';
  // Sky colors are fixed by the gradient, so the band owns its own palette.
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.66)' : 'rgba(23,25,53,0.62)';
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.32)' : 'rgba(168,85,247,0.18)';
  const hairline = isDark ? 'rgba(255,255,255,0.07)' : 'rgba(20,22,43,0.08)';
  const surface2 = isDark ? '#1B2140' : '#F4F4FE';
  const softIncome = isDark ? 'rgba(52,211,153,0.25)' : 'rgba(4,120,87,0.2)';
  const softExpense = isDark ? 'rgba(251,113,133,0.25)' : 'rgba(190,18,60,0.2)';
  const cardShadow = isDark ? '0px 14px 34px rgba(0,0,0,0.24)' : '0px 14px 34px rgba(31,41,85,0.08)';
  const monthShadow = isDark ? '0px 14px 34px rgba(0,0,0,0.28)' : '0px 14px 34px rgba(31,41,85,0.1)';
  const chartFormat = (value: number) => formatAmount(value, currency, locale);

  // Dominant bar = the current calendar month (the prototype's fixed "now"
  // slot), even when the user navigates the window to an older month.
  const currentMonthIndex = monthly.findIndex((m) => m.month === thisMonth);

  // Prototype .vschip: the selected month's spending vs the previous month.
  // Hidden when the previous month has no spending to compare against.
  const prevMonthKey = monthKeyOf(addMonths(`${monthKey}-01`, -1));
  let centerChip: { text: string; color: string; background: string } | null = null;
  if (changePercent !== null) {
    const rounded = Math.round(Math.abs(changePercent));
    const vsText = t('reports.vsPrevMonth', { percent: rounded, month: shortMonth(prevMonthKey, locale) });
    if (rounded === 0) {
      centerChip = { text: vsText, color: c.textSecondary, background: surface2 };
    } else if (changePercent > 0) {
      centerChip = {
        text: `▲ ${vsText}`,
        color: c.expense,
        background: isDark ? 'rgba(251,113,133,0.16)' : 'rgba(190,18,60,0.1)',
      };
    } else {
      centerChip = {
        text: `▼ ${vsText}`,
        color: c.income,
        background: isDark ? 'rgba(52,211,153,0.16)' : 'rgba(4,120,87,0.1)',
      };
    }
  }

  const canGoNext = monthKey < thisMonth;
  const monthText = t('dates.monthYear', { month: monthLabel(monthKey, locale), year: monthKey.slice(0, 4) });

  const categoryById = (id: string) => categories.find((cat) => cat.id === id);

  // Screen-reader summaries: the charts are pure Views, so each one carries a
  // spoken description of what it draws and the numbers behind it.
  const topRow = donutRows[0];
  const donutSummary = topRow
    ? t('reports.a11yByCategory', {
        total: money(monthExpense),
        category: categoryLabel(topRow.category),
        percent: Math.round(topRow.share * 100),
      })
    : t('reports.a11yByCategoryEmpty');
  const incomeExpenseSummary = t('reports.a11yIncomeExpense', {
    income: money(windowIncome),
    expense: money(windowExpense),
  });
  const trendSummary = hasWindowData
    ? t('reports.a11yTrend', { min: money(trendLow), max: money(trendHigh) })
    : t('reports.a11yTrendEmpty');

  return (
    <Screen scroll={false} style={styles.screen} background={c.skyGradient[0]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* — compact dusk band; the month card straddles its bottom edge — */}
        <LinearGradient
          colors={c.skyGradient}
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
          <View style={styles.bandRow}>
            <Text style={[styles.bandTitle, { color: onSky }]}>{t('reports.title')}</Text>
            <View style={[styles.currencyChip, { borderColor: onSkyMuted }]}>
              <Text style={[styles.currencyChipText, { color: onSky }]}>{currency}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* — month selector card, riding the band's bottom edge — */}
        <Card style={[styles.monthCard, { boxShadow: monthShadow }]}>
          <Pressable
            onPress={() => setMonthKey((key) => monthKeyOf(addMonths(`${key}-01`, -1)))}
            accessibilityRole="button"
            accessibilityLabel={t('reports.prevMonth')}
            hitSlop={ICON_HIT_SLOP}
            style={({ pressed }) => [styles.monthButton, { opacity: pressed ? PRESSED_OPACITY : 1 }]}
          >
            <Ionicons name="chevron-back" size={20} color={c.text} />
          </Pressable>
          <Text style={[styles.monthLabel, { color: c.text }]}>{monthText}</Text>
          <Pressable
            onPress={() => setMonthKey((key) => monthKeyOf(addMonths(`${key}-01`, 1)))}
            disabled={!canGoNext}
            accessibilityRole="button"
            accessibilityLabel={t('reports.nextMonth')}
            accessibilityState={{ disabled: !canGoNext }}
            hitSlop={ICON_HIT_SLOP}
            style={({ pressed }) => [styles.monthButton, { opacity: !canGoNext ? 0.3 : pressed ? PRESSED_OPACITY : 1 }]}
          >
            <Ionicons name="chevron-forward" size={20} color={c.text} />
          </Pressable>
        </Card>

        {/* — cashflow strip for the selected month — */}
        <View style={styles.cash}>
          <View style={[styles.cashChip, { backgroundColor: surface2, borderColor: hairline }]}>
            <Text style={[styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashIn')}</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.cashChipValue, { color: c.income }, tabularNums]}
            >
              {money(selected.income)}
            </Text>
          </View>
          <View style={[styles.cashChip, { backgroundColor: surface2, borderColor: hairline }]}>
            <Text style={[styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashOut')}</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.cashChipValue, { color: c.expense }, tabularNums]}
            >
              {money(selected.expense)}
            </Text>
          </View>
          <View style={[styles.cashChip, { backgroundColor: surface2, borderColor: hairline }]}>
            <Text style={[styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashNet')}</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                styles.cashChipValue,
                { color: selectedNet > 0 ? c.income : selectedNet < 0 ? c.expense : c.text },
                tabularNums,
              ]}
            >
              {signed(selectedNet)}
            </Text>
          </View>
        </View>

        {/* — spending by category: solid pie — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          <CardTitle title={t('reports.byCategory')} color={c.text} />
          {hasMonthData ? (
            <View style={styles.donutWrap}>
              <Donut
                slices={donutSlices}
                centerLabel={money(monthExpense)}
                centerCaption={t('reports.expenseLabel')}
                centerChip={centerChip}
                accessibilityLabel={donutSummary}
              />
            </View>
          ) : (
            <EmptyState icon="pie-chart-outline" title={t('reports.noData')} />
          )}
        </Card>

        {/* — top categories: progress rows double as the donut's legend — */}
        {hasMonthData ? (
          <Card style={[styles.card, { boxShadow: cardShadow }]}>
            <CardTitle title={t('reports.topCategories')} color={c.text} />
            {byCategory.slice(0, 5).map((row) => (
              <View key={row.category.id} style={styles.catRow}>
                <View style={styles.catRowLine}>
                  <View style={[styles.catDot, { backgroundColor: row.category.color }]} />
                  <Text numberOfLines={1} style={[styles.catName, { color: c.text }]}>
                    {categoryLabel(row.category)}
                  </Text>
                  <Text style={[styles.catAmount, { color: c.text }, tabularNums]}>{money(row.amount)}</Text>
                </View>
                <View style={[styles.catTrack, { backgroundColor: hairline }]}>
                  <View
                    style={[
                      styles.catTrackFill,
                      { width: `${Math.round(row.share * 100)}%`, backgroundColor: row.category.color },
                    ]}
                  />
                </View>
                <Text style={[styles.catPct, { color: c.textSecondary }]}>
                  {t('reports.ofTotal', { percent: Math.round(row.share * 100) })}
                </Text>
              </View>
            ))}
          </Card>
        ) : null}

        {/* — income vs expenses: dominant selected month — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          <View style={styles.ieHeader}>
            <CardTitle title={t('reports.incomeVsExpense')} color={c.text} />
            <View style={styles.ieLegend}>
              <View style={styles.ieLegendItem}>
                <View style={[styles.ieDot, { backgroundColor: c.income }]} />
                <Text numberOfLines={1} style={[styles.ieLegendText, { color: c.textSecondary }]}>
                  {t('reports.incomeLabel')}
                </Text>
              </View>
              <View style={styles.ieLegendItem}>
                <View style={[styles.ieDot, { backgroundColor: c.expense }]} />
                <Text numberOfLines={1} style={[styles.ieLegendText, { color: c.textSecondary }]}>
                  {t('reports.expenseLabel')}
                </Text>
              </View>
            </View>
          </View>
          <Text style={[styles.cardCaption, { color: c.textSecondary }]}>{t('reports.lastMonths')}</Text>
          <IncomeExpenseChart
            series={monthly}
            labels={monthly.map((m) => shortMonth(m.month, locale))}
            incomeColor={c.income}
            expenseColor={c.expense}
            softIncomeColor={softIncome}
            softExpenseColor={softExpense}
            axisColor={c.border}
            labelColor={c.textSecondary}
            textColor={c.text}
            format={chartFormat}
            accessibilityLabel={incomeExpenseSummary}
            nowIndex={currentMonthIndex}
          />
        </Card>

        {/* — spending trend — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          <CardTitle title={t('reports.trend')} color={c.text} />
          <Text style={[styles.cardCaption, { color: c.textSecondary }]}>{t('reports.lastMonths')}</Text>
          {hasWindowData ? (
            <View style={styles.trendRow}>
              <View style={[styles.trendAxis, { height: TREND_HEIGHT }]}>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[styles.trendAxisLabel, { color: c.textSecondary }]}
                >
                  {money(trendTop)}
                </Text>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.7}
                  style={[styles.trendAxisLabel, { color: c.textSecondary }]}
                >
                  {money(0)}
                </Text>
              </View>
              <View style={styles.trendChartWrap}>
                <View style={[styles.trendGrid, { top: 8, backgroundColor: c.border }]} />
                <View style={[styles.trendGrid, { bottom: 8, backgroundColor: c.border }]} />
                <TrendChart
                  values={trendValues}
                  color={c.accent}
                  height={TREND_HEIGHT}
                  accessibilityLabel={trendSummary}
                  scaleMax={trendTop}
                />
                <View style={[styles.trendChip, { backgroundColor: surface2, borderColor: hairline }]}>
                  <Text numberOfLines={1} style={[styles.trendChipText, { color: c.text }, tabularNums]}>
                    {money(monthExpense)} · {shortMonth(monthKey, locale)}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <EmptyState icon="trending-down-outline" title={t('reports.noData')} />
          )}
        </Card>

        {/* — biggest transactions: one grouped surface — */}
        {biggest.length > 0 ? (
          <Card style={[styles.card, styles.lastCard, { boxShadow: cardShadow }]}>
            <CardTitle title={t('reports.biggest')} color={c.text} />
            <View style={styles.txs}>
            {biggest.map((tx: Transaction, index) => {
              const category = categoryById(tx.categoryId);
              const isLast = index === biggest.length - 1;
              return (
                <View
                  key={tx.id}
                  style={[
                    styles.tx,
                    !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
                  ]}
                >
                  {category ? <CategoryIcon icon={category.icon} color={category.color} /> : null}
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.txTitle, { color: c.text }]}>
                      {tx.note || (category ? categoryLabel(category) : '')}
                    </Text>
                    <Text style={[styles.txSub, { color: c.textSecondary }]}>
                      {category ? categoryLabel(category) : ''} · {tx.date}
                    </Text>
                  </View>
                  <Text style={[styles.txAmount, { color: c.expense }, tabularNums]}>{signed(-tx.amount)}</Text>
                </View>
              );
            })}
            </View>
          </Card>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },
  scrollContent: { flexGrow: 1, paddingBottom: 96 },
  flex: { flex: 1 },

  // — compact dusk band —
  sky: {
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 46,
    borderBottomLeftRadius: BAND_RADIUS,
    borderBottomRightRadius: BAND_RADIUS,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes bleed past the sky's side edges and fade to transparent
  // top and bottom, so no hard boundary is ever visible (no blur, ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 300, top: -70, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 250, bottom: -60, transform: [{ rotate: '9deg' }] },
  bandRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  bandTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  currencyChip: {
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 11,
    paddingVertical: 4,
  },
  currencyChipText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4 },

  // — month selector card (straddles the band's bottom edge) —
  monthCard: {
    marginTop: -32,
    marginHorizontal: 18,
    borderRadius: 22,
    borderCurve: 'continuous',
    paddingVertical: 4,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { flex: 1, textAlign: 'center', fontSize: 16, fontWeight: '700', letterSpacing: -0.2 },

  // — cashflow strip —
  cash: { flexDirection: 'row', gap: 8, marginHorizontal: 18, marginTop: 10 },
  cashChip: {
    flex: 1,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  cashChipLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  cashChipValue: { fontSize: 15, fontWeight: '800', letterSpacing: -0.3, marginTop: 2 },

  // — cards —
  card: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 24,
    borderCurve: 'continuous',
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  lastCard: { marginBottom: 26 },
  cardTitle: { fontSize: 15, fontWeight: '700', letterSpacing: -0.1 },
  cardCaption: { fontSize: 13, marginTop: 3 },

  // — solid pie (rotated halves) —
  donutWrap: { alignItems: 'center', paddingTop: 20, paddingBottom: 10 },
  pie: {
    width: PIE_SIZE,
    height: PIE_SIZE,
    borderRadius: PIE_RADIUS,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Backs the slice seams and carries the prototype's drop shadow (dark only).
  pieBase: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: PIE_SIZE,
    height: PIE_SIZE,
    borderRadius: PIE_RADIUS,
    borderCurve: 'continuous',
  },
  // Half-disc clip for one ≤180° arc, pivoting on its straight edge's midpoint
  // (transformOrigin '0% 50%'), which is the pie's centre.
  pieClip: {
    position: 'absolute',
    left: PIE_RADIUS,
    top: 0,
    width: PIE_RADIUS,
    height: PIE_SIZE,
    overflow: 'hidden',
    borderTopRightRadius: PIE_RADIUS,
    borderBottomRightRadius: PIE_RADIUS,
    borderCurve: 'continuous',
    transformOrigin: '0% 50%',
  },
  // Half-disc of the slice colour; rotating it by the arc's sweep under the
  // clip paints exactly the [start, start + sweep] sector.
  pieHalf: {
    position: 'absolute',
    left: -PIE_RADIUS,
    top: 0,
    width: PIE_RADIUS,
    height: PIE_SIZE,
    borderTopLeftRadius: PIE_RADIUS,
    borderBottomLeftRadius: PIE_RADIUS,
    borderCurve: 'continuous',
    transformOrigin: '100% 50%',
  },
  pieHole: {
    position: 'absolute',
    left: PIE_HOLE_INSET,
    right: PIE_HOLE_INSET,
    top: PIE_HOLE_INSET,
    bottom: PIE_HOLE_INSET,
    borderRadius: 9999,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pieCenterLabel: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  pieCenterCaption: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  pieChip: {
    marginTop: 9,
    maxWidth: '100%',
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  pieChipText: { fontSize: 11, fontWeight: '700' },

  // — top categories progress rows —
  catRow: { marginTop: 13 },
  catRowLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catDot: { width: 10, height: 10, borderRadius: 9999, borderCurve: 'continuous' },
  catName: { flex: 1, fontSize: 15, fontWeight: '600' },
  catAmount: { fontSize: 15, fontWeight: '700' },
  catTrack: {
    height: 6,
    borderRadius: 9999,
    borderCurve: 'continuous',
    marginTop: 8,
    marginLeft: 20,
    overflow: 'hidden',
  },
  catTrackFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  catPct: { fontSize: 11, fontWeight: '600', marginTop: 5, marginLeft: 20, textAlign: 'right' },

  // — income vs expenses bars —
  ieHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' },
  ieLegend: { flexDirection: 'row', gap: 14 },
  ieLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ieDot: { width: 9, height: 9, borderRadius: 9999, borderCurve: 'continuous' },
  ieLegendText: { fontSize: 13, flexShrink: 1 },
  barChart: { marginTop: 14 },
  gridLine: { position: 'absolute', left: 50, right: 0, height: StyleSheet.hairlineWidth },
  gridLabel: { position: 'absolute', left: 0, width: 46, fontSize: 9, fontWeight: '600', lineHeight: 9 },
  barArea: { position: 'absolute', left: 50, right: 0, top: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barGroup: { flex: 1, alignItems: 'center' },
  barPair: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barCol: { alignItems: 'center' },
  barValue: { fontSize: 9, fontWeight: '700', marginBottom: 3 },
  bar: { width: 9, borderTopLeftRadius: 3, borderTopRightRadius: 3, borderCurve: 'continuous' },
  axis: { height: StyleSheet.hairlineWidth, marginTop: 4 },
  axisRow: { flexDirection: 'row', marginLeft: 50, marginTop: 6 },
  axisLabel: { flex: 1, textAlign: 'center', fontSize: 9, fontWeight: '600' },
  axisLabelNow: { fontWeight: '800' },

  // — spending trend —
  trendRow: { flexDirection: 'row', alignItems: 'flex-start' },
  trendAxis: { width: 58, justifyContent: 'space-between', alignItems: 'flex-end', paddingRight: 6, paddingVertical: 8 },
  trendAxisLabel: { fontSize: 9, fontWeight: '600', ...tabularNums },
  trendChartWrap: { flex: 1, marginTop: 16 },
  trendGrid: { position: 'absolute', left: 0, right: 0, height: StyleSheet.hairlineWidth },
  trendChip: {
    position: 'absolute',
    top: -8,
    right: 36,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  trendChipText: { fontSize: 11, fontWeight: '700' },
  lineSegment: { position: 'absolute' },
  lineDot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, borderCurve: 'continuous', borderWidth: 1 },

  // — biggest transactions (grouped surface) —
  txs: { marginTop: 8 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  txTitle: { fontSize: 15, fontWeight: '600' },
  txSub: { fontSize: 12, marginTop: 1 },
  txAmount: { fontSize: 15, fontWeight: '700' },
});
