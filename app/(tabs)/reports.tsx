import React, { useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  LayoutChangeEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
  type ScrollViewInstance,
} from 'react-native';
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
import { biggestTransactions, monthlyIncomeExpense, spendingByCategory, spendingChangeRatio, spendingTrend } from '@/domain/reports';
import {
  PIE_OTHER_KEY, percentOf, pieArcs, pieCenterRowWidths, pieContainerHeight, pieDirection, piePillPlacement,
  pieSlices, pieSliceAt, pieSliceRanges,
} from '@/domain/pie';
import type { PieBox, PieCenterRow, PieChip, PieSpendSlice } from '@/domain/pie';
import { TREND_BASELINE, TREND_HEADROOM, TREND_HEIGHT, TREND_PLOT_HEIGHT, trendAreaRect, trendGridValues, trendNearestIndex, trendPoints, trendY, withAlpha } from '@/domain/trendChart';
import type { TrendAreaRect } from '@/domain/trendChart';
import { BAR_CHART_HEIGHT, BAR_PLOT_HEIGHT, barCells, barChartContentWidth, barChartInitialOffset, barColumns, barHeight, barValueLabelTop } from '@/domain/barChart';
import type { BarSeries } from '@/domain/barChart';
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
 * intersects it to exactly the sector. The pie shows the five biggest
 * categories plus an "Other" slice for the rest (ticket 06); shares are
 * normalised over the slices the pie receives and the last slice absorbs the
 * remainder, so the pie always closes exactly.
 */
const PIE_SIZE = 224;
const PIE_RADIUS = PIE_SIZE / 2;
/**
 * Inset of the centre hole that carries the total + comparison chip: the ring is
 * 26 thick and the hole 172 wide (ticket 06 grew the pie from 168: at 20 the
 * hole was too narrow where the chip sits, see ticket 58).
 */
const PIE_HOLE_INSET = 26;
/** The hole is a circle of this radius: every centre row must stay inside it. */
const PIE_HOLE_RADIUS = PIE_RADIUS - PIE_HOLE_INSET;
/** The picked slice pulls this far out of the pie, along the middle of the angle its arcs cover. */
const PIE_EXPLODE = 8;
/** Every other slice is drawn at this opacity while one is picked (the prototype's fade). */
const PIE_FADED_OPACITY = 0.45;
/**
 * The name pill: the air between the ring as drawn and the pill's near edge, the
 * height the pie's container keeps above and below the pie (the pull-out plus the
 * gap, so a pill pointing straight up still fits), and the pill's height before
 * it has laid out — a 13px label, 4 + 4 padding, 1 + 1 border: 26 where the line
 * keeps no font padding (iOS), 28 with it (Android). The container is reserved
 * for the taller one, so the pill never overlaps the ring at 12 or 6 o'clock.
 */
const PIE_PILL_GAP = 4;
const PIE_PILL_MARGIN = 12;
const PIE_PILL_HEIGHT = 28;
/** The colour dot in the pill (the prototype's legend dot, one step smaller than the list's). */
const PIE_PILL_DOT = 8;
/** The box the pie and its name pill are drawn in: the pie's square plus the pill's room above and below. */
const PIE_CONTAINER: PieBox = { width: PIE_SIZE, height: pieContainerHeight(PIE_SIZE, PIE_PILL_HEIGHT, PIE_PILL_MARGIN) };
/** Gaps and padding of the centre stack (the styles below use the same numbers). */
const PIE_CAPTION_GAP = 2;
const PIE_CHIP_GAP = 9;
const PIE_CHIP_PAD_X = 9;
const PIE_CHIP_PAD_Y = 3;
/** The centre texts shrink to these scales at most (adjustsFontSizeToFit); the stack may get that much shorter. */
const PIE_FIGURE_MIN_SCALE = 0.6;
const PIE_CHIP_MIN_SCALE = 0.7;
const PIE_MAX_SLICES = 5;
/** Every month but the current one keeps v1's 40% bars; the month in progress is drawn in the chart's soft shades instead. */
const BAR_PAST_OPACITY = 0.4;
/** Both charts start their plot this far from the left: a 32 label column plus a 4 gap (prototype .gline / .trendwrap). */
const CHART_PLOT_INSET = 36;
const CHART_LABEL_WIDTH = 32;
/** The trend's last point stops this far short of the card edge so the marker's halo clears it (prototype: 302 - 284). */
const TREND_POINT_INSET_RIGHT = 18;
/** The marker: a 9px accent dot inside a 2px surface ring (prototype r=4.5, stroke-width 2). */
const TREND_DOT_SIZE = 13;
/** How much of the accent the area fill shows at the top gridline; it fades to nothing at the baseline (prototype: .18 -> 0). */
const TREND_FILL_OPACITY = 0.18;
/** The prototype's radial glow around the marker, stepped into three discs since RN has no radial gradient (ADR-0005). */
const TREND_HALO = [
  { size: 34, alpha: 0.05 },
  { size: 26, alpha: 0.05 },
  { size: 18, alpha: 0.07 },
];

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
  const { theme } = useTheme();
  return <Text style={[theme.type.body.sectionTitle, styles.cardTitle, { color }]}>{title}</Text>;
}

/** The centre texts whose natural line height the hidden probes measure. */
type CenterTextRole = 'figure' | 'caption' | 'chip';

/**
 * A hidden single line of one centre text role. It is laid out without a width
 * limit, so its height is the role's natural line height on this device (Android
 * pads lines to the font's full extents, iOS does not). The visible centre rows
 * cannot be measured for this: their font scales down to the width limit, so
 * their height would feed back into the limit it comes from.
 */
function LineHeightProbe({ role, style, onHeight }: { role: CenterTextRole; style: TextStyle; onHeight: (role: CenterTextRole, height: number) => void }) {
  return (
    <Text
      numberOfLines={1}
      onLayout={(e: LayoutChangeEvent) => onHeight(role, e.nativeEvent.layout.height)}
      style={style}
    >
      0
    </Text>
  );
}

/**
 * Spending pie drawn as solid contiguous arcs (the rotated-halves technique,
 * per ADR-0005: no chart/svg libs). Arc geometry comes from the tested
 * `pieArcs` helper. A base disc in the first slice's colour backs the seams,
 * and a surface-coloured hole carries the centre total, caption and
 * comparison chip, each kept inside the hole's circle by `pieCenterRowWidths`.
 *
 * The pie answers a press (ticket 06): `pieSliceAt` turns a tap into the slice
 * under it, the picked slice's arcs move `PIE_EXPLODE` out along the middle of
 * its angle while the others fade, the hole reads that slice's amount and
 * share instead of the total and the comparison chip, and its name rides in a
 * pill just beyond the ring — kept inside the container above and below the
 * pie, so a long name overlaps the faded pie rather than leaving the card.
 */
function SpendingPie({
  slices,
  selectedKey,
  selectedName,
  centerLabel,
  centerCaption,
  centerChip,
  accessibilityLabel,
  onSelect,
}: {
  slices: PieSpendSlice[];
  /** The picked slice: its arcs pull out and the hole reads it instead of the month's total. */
  selectedKey: string | null;
  /** The picked slice's name for the pill (the "Other" label for the "Other" slice). */
  selectedName: string | null;
  centerLabel: string;
  centerCaption: string;
  centerChip: PieChip | null;
  accessibilityLabel: string;
  /** A tap on a slice picks it; a tap on the picked one or in the hole clears the pick. */
  onSelect: (key: string | null) => void;
}) {
  const { theme } = useTheme();
  const arcs = useMemo(() => pieArcs(slices), [slices]);
  const ranges = useMemo(() => pieSliceRanges(slices), [slices]);
  const [lineHeights, setLineHeights] = useState<Partial<Record<CenterTextRole, number>>>({});
  const onLineHeight = (role: CenterTextRole, height: number) =>
    setLineHeights((prev) => (prev[role] === height ? prev : { ...prev, [role]: height }));

  // The picked slice and the middle of the angle its arcs cover: the direction
  // it is pulled out in, and the direction its name pill sits in.
  const selected = selectedKey === null ? null : slices.find((slice) => slice.key === selectedKey) ?? null;
  const selectedRange = selected ? ranges.find((range) => range.key === selected.key) : undefined;
  const middle = selectedRange ? selectedRange.start + selectedRange.sweep / 2 : null;
  const offset = useMemo(() => {
    if (middle === null) return null;
    const direction = pieDirection(middle);
    return { x: direction.x * PIE_EXPLODE, y: direction.y * PIE_EXPLODE };
  }, [middle]);

  // The pill is measured before it is placed: its width follows the name, so
  // only the laid-out box can be kept inside the pie's container.
  const [pillBox, setPillBox] = useState<PieBox | null>(null);
  const onPillLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setPillBox((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  };
  const pill =
    middle === null || pillBox === null
      ? null
      : piePillPlacement({
          angle: middle,
          size: PIE_SIZE,
          explode: PIE_EXPLODE,
          gap: PIE_PILL_GAP,
          pill: pillBox,
          container: PIE_CONTAINER,
        });

  // Each centre row's widest width inside the hole, from the rows' natural line
  // heights; null until the probes have laid out (the rows are not drawn before).
  const hasChip = centerChip !== null;
  const limits = useMemo(() => {
    const { figure, caption, chip } = lineHeights;
    if (figure === undefined || caption === undefined || chip === undefined) return null;
    const rows: PieCenterRow[] = [
      {
        shape: 'text',
        fontSize: theme.type.display.figureMd.fontSize,
        height: figure,
        gapAbove: 0,
        minHeight: figure * PIE_FIGURE_MIN_SCALE,
      },
      { shape: 'text', fontSize: theme.type.body.captionBudget.fontSize, height: caption, gapAbove: PIE_CAPTION_GAP },
    ];
    if (hasChip) {
      rows.push({
        shape: 'pill',
        height: chip + 2 * PIE_CHIP_PAD_Y,
        gapAbove: PIE_CHIP_GAP,
        minHeight: chip * PIE_CHIP_MIN_SCALE + 2 * PIE_CHIP_PAD_Y,
      });
    }
    return pieCenterRowWidths(PIE_HOLE_RADIUS, rows);
  }, [lineHeights, hasChip, theme]);
  const [figureLimit, captionLimit, chipLimit] = limits ?? [];

  const isDark = theme.scheme === 'dark';
  // `locationX/Y` are points inside the pie's own box: everything drawn in it
  // is pointer-transparent, so the pie's Pressable is the view the tap lands on.
  const press = (event: GestureResponderEvent) => {
    const { locationX, locationY } = event.nativeEvent;
    const key = pieSliceAt(
      { x: locationX, y: locationY },
      {
        size: PIE_SIZE,
        holeInset: PIE_HOLE_INSET,
        arcs,
        exploded: selected && offset ? { key: selected.key, dx: offset.x, dy: offset.y } : undefined,
      },
    );
    // A tap on a slice picks it; the picked slice again or the hole clears.
    onSelect(key !== null && key !== selectedKey ? key : null);
  };

  return (
    <View
      // The pie is pure Views, so TalkBack needs the summary to describe it.
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.pieFrame, { height: PIE_CONTAINER.height }]}
    >
      <Pressable onPress={press} accessible={false} style={styles.pie}>
        {/* The base disc only backs the seams at full opacity: behind faded
            slices its colour would tint them all, so it leaves with the total. */}
        {arcs.length > 0 && selected === null ? (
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
        {arcs.map((arc) => {
          const isPicked = selected !== null && arc.sliceKey === selected.key;
          const transform: ViewStyle['transform'] =
            isPicked && offset
              ? [{ translateX: offset.x }, { translateY: offset.y }, { rotate: `${arc.start}deg` }]
              : [{ rotate: `${arc.start}deg` }];
          return (
            <View
              key={arc.key}
              pointerEvents="none"
              style={[
                styles.pieClip,
                {
                  // The picked slice pulls out along its middle angle; the rest fade behind it.
                  opacity: selected !== null && !isPicked ? PIE_FADED_OPACITY : 1,
                  transform,
                },
              ]}
            >
              <View
                style={[
                  styles.pieHalf,
                  { backgroundColor: arc.color, transform: [{ rotate: `${arc.sweep}deg` }] },
                ]}
              />
            </View>
          );
        })}
        <View style={[styles.pieHole, { backgroundColor: theme.colors.surface }]} pointerEvents="none">
          {limits ? (
            <>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={PIE_FIGURE_MIN_SCALE}
                style={[theme.type.display.figureMd, { color: theme.colors.text, maxWidth: figureLimit }]}
              >
                {centerLabel}
              </Text>
              <Text
                numberOfLines={1}
                style={[theme.type.body.captionBudget, styles.pieCenterCaption, { color: theme.colors.textSecondary, maxWidth: captionLimit }]}
              >
                {centerCaption}
              </Text>
              {centerChip ? (
                <View style={[styles.pieChip, { backgroundColor: centerChip.background, maxWidth: chipLimit }]}>
                  <Text
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={PIE_CHIP_MIN_SCALE}
                    // The prototype's .vschip is the same 11/700 chip role as the trend chip.
                    style={[theme.type.body.trendChip, tabularNums, { color: centerChip.color }]}
                  >
                    {centerChip.text}
                  </Text>
                </View>
              ) : null}
            </>
          ) : null}
        </View>
      </Pressable>
      {selected ? (
        <View
          pointerEvents="none"
          onLayout={onPillLayout}
          style={[
            styles.piePill,
            {
              // The first frame is the pill's measurement; it shows once it is placed.
              left: pill?.left ?? 0,
              top: pill?.top ?? 0,
              opacity: pill ? 1 : 0,
              maxWidth: PIE_SIZE,
              backgroundColor: theme.colors.surface,
              borderColor: selected.color,
              borderRadius: theme.radii.full,
              borderCurve: 'continuous',
              paddingHorizontal: theme.spacing.sm,
              paddingVertical: theme.spacing.xs,
            },
          ]}
        >
          <View
            style={[
              styles.piePillDot,
              { backgroundColor: selected.color, borderRadius: theme.radii.full, borderCurve: 'continuous' },
            ]}
          />
          <Text numberOfLines={1} style={[theme.type.body.label, styles.piePillText, { color: theme.colors.text }]}>
            {selectedName}
          </Text>
        </View>
      ) : null}
      <View style={styles.lineProbes} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <LineHeightProbe role="figure" style={theme.type.display.figureMd} onHeight={onLineHeight} />
        <LineHeightProbe role="caption" style={theme.type.body.captionBudget} onHeight={onLineHeight} />
        <LineHeightProbe role="chip" style={theme.type.body.trendChip} onHeight={onLineHeight} />
      </View>
    </View>
  );
}

/**
 * Income vs expenses for the twelve months ending at the current calendar
 * month. The plot is a horizontal scroll view over twelve month cells, four of
 * which fill its width, and it opens scrolled to its end so the current month
 * sits at the right edge; the gridlines and their figures stay put on the left
 * while the cells slide past. Each cell holds an income bar left of an expenses
 * bar with the month's short name under it; the month in progress wears the
 * chart's soft shades and the text colour on its label. Each bar's column
 * answers a tap over the whole plot height — so a month with nothing in it
 * answers too — and the tapped bar's value is drawn above it, never above the
 * plot. All geometry comes from the tested `barChart` helpers.
 */
function IncomeExpenseChart({
  series,
  labels,
  monthNames,
  incomeColor,
  expenseColor,
  softIncomeColor,
  softExpenseColor,
  axisColor,
  labelColor,
  textColor,
  format,
  nowIndex,
}: {
  series: { income: number; expense: number }[];
  /** The short month names drawn under the cells. */
  labels: string[];
  /** The full month names the bars announce to a screen reader. */
  monthNames: string[];
  incomeColor: string;
  expenseColor: string;
  softIncomeColor: string;
  softExpenseColor: string;
  axisColor: string;
  labelColor: string;
  textColor: string;
  format: (value: number) => string;
  /** Index of the current calendar month within `series`; -1 when it is outside the window. */
  nowIndex: number;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [plotWidth, setPlotWidth] = useState(0);
  const [selected, setSelected] = useState<{ index: number; series: BarSeries } | null>(null);
  // The chart opens at its newest month; the scroll after that is the user's.
  const openedAtEnd = useRef(false);

  const max = Math.max(1, ...series.flatMap((m) => [m.income, m.expense]));
  const cells = barCells(series.length, plotWidth);
  const contentWidth = barChartContentWidth(series.length, plotWidth);
  const initialOffset = barChartInitialOffset(series.length, plotWidth);
  const labelHeight = theme.type.body.chartLabel.lineHeight ?? theme.type.body.chartLabel.fontSize;

  // A tap on a bar selects it; the same bar again clears the value it shows.
  const toggle = (index: number, bar: BarSeries) =>
    setSelected((prev) => (prev && prev.index === index && prev.series === bar ? null : { index, series: bar }));

  return (
    <View style={styles.barChart}>
      {/* Gridlines and their figures stay fixed while the cells scroll past. */}
      <View pointerEvents="none" style={styles.barGridLayer}>
        {[max, max / 2].map((value, i) => (
          <React.Fragment key={`grid-${i}`}>
            <View style={[styles.gridLine, { top: BAR_CHART_HEIGHT - (value / max) * BAR_PLOT_HEIGHT, backgroundColor: axisColor }]} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={[
                theme.type.body.chartLabel,
                tabularNums,
                styles.gridLabel,
                // Line-height 9 over a 1px line: 4 above centres the figure on it.
                { top: BAR_CHART_HEIGHT - (value / max) * BAR_PLOT_HEIGHT - 4, color: labelColor },
              ]}
            >
              {format(value)}
            </Text>
          </React.Fragment>
        ))}
      </View>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.barScroll}
        onLayout={(e) => setPlotWidth(e.nativeEvent.layout.width)}
        // It does not animate on opening: the current month lands at the right edge at once.
        onContentSizeChange={(width) => {
          if (openedAtEnd.current || width <= 0) return;
          openedAtEnd.current = true;
          scrollRef.current?.scrollTo({ x: initialOffset, animated: false });
        }}
      >
        {/* The plot's background: a tap outside every bar's column clears the value. */}
        <Pressable accessible={false} onPress={() => setSelected(null)} style={{ width: contentWidth }}>
          <View style={{ height: BAR_CHART_HEIGHT }}>
            {cells.map((cell, i) => {
              const totals = series[i];
              const isCurrent = i === nowIndex;
              return (
                <View key={cell.index} style={[styles.barCell, { left: cell.left, width: cell.width }]}>
                  {barColumns(cell.width).map((column) => {
                    const value = totals[column.series];
                    const isSelected = selected?.index === i && selected.series === column.series;
                    const color = column.series === 'income' ? incomeColor : expenseColor;
                    const soft = column.series === 'income' ? softIncomeColor : softExpenseColor;
                    const height = barHeight(value, max);
                    return (
                      <Pressable
                        key={column.series}
                        onPress={() => toggle(i, column.series)}
                        accessibilityRole="button"
                        accessibilityLabel={t('reports.a11yBar', {
                          month: monthNames[i],
                          series: column.series === 'income' ? t('common.income') : t('reports.expenseLabel'),
                          amount: format(value),
                        })}
                        accessibilityState={{ selected: isSelected }}
                        style={[styles.barColumn, { left: column.left, width: column.width }]}
                      >
                        {isCurrent ? (
                          // The month in progress stays pale, so it never reads as a drop in spending.
                          <View style={[styles.bar, { width: column.barWidth, height, backgroundColor: soft }]} />
                        ) : (
                          <LinearGradient
                            colors={[soft, color]}
                            start={{ x: 0, y: 1 }}
                            end={{ x: 0, y: 0 }}
                            style={[styles.bar, { width: column.barWidth, height, opacity: BAR_PAST_OPACITY }]}
                          />
                        )}
                        {isSelected ? (
                          <View
                            pointerEvents="none"
                            style={[
                              styles.barValue,
                              // The label is centred on its bar's column and may run past the cell.
                              { top: barValueLabelTop(height, labelHeight), left: (column.width - cell.width) / 2, width: cell.width },
                            ]}
                          >
                            <Text
                              numberOfLines={1}
                              adjustsFontSizeToFit
                              minimumFontScale={0.5}
                              style={[theme.type.body.chartLabel, tabularNums, styles.barValueText, { color }]}
                            >
                              {format(value)}
                            </Text>
                          </View>
                        ) : null}
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
          <View style={[styles.axis, { backgroundColor: axisColor }]} />
          <View style={styles.axisRow}>
            {labels.map((label, i) => (
              <Text
                key={i}
                numberOfLines={1}
                style={[
                  i === nowIndex ? theme.type.body.chartLabelBold : theme.type.body.chartLabel,
                  styles.axisLabel,
                  { width: cells[i]?.width ?? 0, color: i === nowIndex ? textColor : labelColor },
                ]}
              >
                {label}
              </Text>
            ))}
          </View>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/**
 * Spending trend (prototype .trendwrap, 148 tall): the scale max sits on the
 * top gridline 28 down, zero on the baseline 8 up from the bottom. Three
 * gridlines carry their own labels in the 32 column at the left; the area
 * under the line is painted by rotated views clipped to the plot box and
 * faded to the surface towards the baseline; the line is 2px rotated segments.
 * Exactly one marker sits on the line, at the selected month (a 9px dot in a
 * surface ring, with a stepped halo standing in for the prototype's radial
 * glow) and a 1px guide line in the axis colour runs through it from the top
 * of the plot to the baseline. A finger on the plot selects the month nearest
 * to it and the marker follows it; the page's scroll is paused while the finger
 * is on the plot, so a sideways scrub never drags the page (ticket 04). All
 * geometry comes from the tested `trendChart` helpers.
 */
function TrendChart({
  values,
  color,
  format,
  accessibilityLabel,
  scaleMax,
  selectedIndex,
  onSelect,
  onScrubStart,
  onScrubEnd,
}: {
  values: number[];
  color: string;
  /** Bare figure formatter for the axis labels (the same one the bar chart uses). */
  format: (value: number) => string;
  accessibilityLabel: string;
  /** Caller-known scale max (the axis label value) — keeps label and drawn line in sync. */
  scaleMax?: number;
  /** The month the marker and the guide line sit on. */
  selectedIndex: number;
  /** A finger on the plot selects the month nearest to it. */
  onSelect: (index: number) => void;
  /** A finger lands on the plot: the screen pauses its scroll for the gesture. */
  onScrubStart: () => void;
  /** The finger left the plot (lifted or cancelled): the screen scrolls again. */
  onScrubEnd: () => void;
}) {
  const { theme } = useTheme();
  const [width, setWidth] = useState(0);
  const max = scaleMax ?? Math.max(1, ...values);
  const plotWidth = Math.max(width - CHART_PLOT_INSET - TREND_POINT_INSET_RIGHT, 0);
  // Nothing is drawn until the box has been measured.
  const points = useMemo(() => (width > 0 ? trendPoints(values, plotWidth, max) : []), [values, plotWidth, max, width]);
  const gridValues = useMemo(() => trendGridValues(max), [max]);
  const selected = points[selectedIndex] ?? null;
  const surface = theme.colors.surface;

  // `locationX` is the finger's place inside the plot layer: 0 at the first
  // month's point, the plot's width at the last one's.
  const selectAt = (x: number) => {
    const index = trendNearestIndex(x, plotWidth, values.length);
    if (index >= 0) onSelect(index);
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={{ height: TREND_HEIGHT }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      {gridValues.map((value) => {
        const y = trendY(value, max);
        return (
          <React.Fragment key={`grid-${value}`}>
            <View style={[styles.trendGrid, { top: y, left: CHART_PLOT_INSET, right: 4, backgroundColor: theme.colors.border }]} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.55}
              style={[
                theme.type.body.chartLabel,
                tabularNums,
                styles.trendAxisLabel,
                // Line-height 9 over a 1px line: 4 above centres the figure on it.
                { top: y - 4, color: theme.colors.textSecondary },
              ]}
            >
              {format(value)}
            </Text>
          </React.Fragment>
        );
      })}
      {points.length > 1 ? (
        <View
          pointerEvents="none"
          style={[styles.trendFillClip, { left: CHART_PLOT_INSET, top: TREND_HEADROOM, width: plotWidth, height: TREND_PLOT_HEIGHT }]}
        >
          {points.slice(1).map((point, i) => {
            const start = points[i];
            const rect: TrendAreaRect = trendAreaRect(start, point);
            // Each rect reaches past its segment along the segment's line, so
            // every one is clipped to its own column (one pixel wide on the
            // right, so no sub-pixel seam opens between neighbours). The fills
            // are opaque: the fade below carries all the transparency, so
            // where columns overlap nothing doubles up.
            const columnTop = Math.min(start.y, point.y);
            return (
              <View
                key={`area-${i}`}
                style={[
                  styles.trendAreaClip,
                  {
                    left: start.x,
                    top: columnTop - TREND_HEADROOM,
                    width: point.x - start.x + 1,
                    height: TREND_BASELINE - columnTop,
                  },
                ]}
              >
                <View
                  style={[
                    styles.trendArea,
                    {
                      left: rect.left - start.x,
                      top: rect.top - columnTop,
                      width: rect.width,
                      height: rect.height,
                      backgroundColor: color,
                      transform: [{ rotate: `${rect.rotate}deg` }],
                    },
                  ]}
                />
              </View>
            );
          })}
          {/* The prototype's 18% -> 0 ramp: the surface washes the fill out towards the baseline. */}
          <LinearGradient colors={[withAlpha(surface, 1 - TREND_FILL_OPACITY), surface]} style={styles.trendFillFade} />
        </View>
      ) : null}
      {/* The guide line through the selected month, under the line and its marker. */}
      {selected ? (
        <View
          pointerEvents="none"
          style={[
            styles.trendGuide,
            {
              left: CHART_PLOT_INSET + selected.x,
              top: TREND_HEADROOM,
              height: TREND_PLOT_HEIGHT,
              backgroundColor: theme.colors.border,
            },
          ]}
        />
      ) : null}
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
                left: CHART_PLOT_INSET + (prev.x + point.x) / 2 - length / 2,
                top: (prev.y + point.y) / 2 - 1,
                backgroundColor: color,
                transform: [{ rotate: `${angle}deg` }],
              },
            ]}
          />
        );
      })}
      {/* The prototype's radial glow around the marker, not a marker of its own. */}
      {selected
        ? TREND_HALO.map(({ size, alpha }, i) => (
            <View
              key={`halo-${i}`}
              pointerEvents="none"
              style={[
                styles.lineHalo,
                {
                  left: CHART_PLOT_INSET + selected.x - size / 2,
                  top: selected.y - size / 2,
                  width: size,
                  height: size,
                  backgroundColor: withAlpha(color, alpha),
                },
              ]}
            />
          ))
        : null}
      {/* The one marker: a 9px accent dot inside a 2px surface ring, on the selected month. */}
      {selected ? (
        <View
          pointerEvents="none"
          style={[
            styles.lineDot,
            {
              left: CHART_PLOT_INSET + selected.x - TREND_DOT_SIZE / 2,
              top: selected.y - TREND_DOT_SIZE / 2,
              backgroundColor: color,
              borderColor: surface,
            },
          ]}
        />
      ) : null}
      {/* The plot answers a finger: it claims the touch on contact, so the page
          under it cannot start scrolling while a month is being read. */}
      {plotWidth > 0 && values.length > 0 ? (
        <View
          style={[styles.trendTouch, { left: CHART_PLOT_INSET, width: plotWidth }]}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            onScrubStart();
            selectAt(e.nativeEvent.locationX);
          }}
          onResponderMove={(e) => selectAt(e.nativeEvent.locationX)}
          // A scroll view that starts dragging must not take the gesture back.
          onResponderTerminationRequest={() => false}
          onResponderRelease={onScrubEnd}
          onResponderTerminate={onScrubEnd}
        />
      ) : null}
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
  // The trend's own selection: null until the user touches the chart, which
  // reads as the current (last) month of the window (ticket 04).
  const [trendIndex, setTrendIndex] = useState<number | null>(null);
  // A finger on the plot pauses the page's scroll for the gesture.
  const [scrubbing, setScrubbing] = useState(false);
  // The pie's picked slice — a category id, or the "Other" key (ticket 06). A
  // tap on a slice or on a row of the top-categories list picks it; a tap on the
  // picked one, on the card's empty area, or another month clears it.
  const [selectedSlice, setSelectedSlice] = useState<string | null>(null);
  const changeMonth = (delta: number) => {
    setSelectedSlice(null);
    setMonthKey((key) => monthKeyOf(addMonths(`${key}-01`, delta)));
  };

  const byCategory = useMemo(
    () => spendingByCategory(transactions, categories, monthKey),
    [transactions, categories, monthKey],
  );
  const pieRows = useMemo(() => byCategory.slice(0, PIE_MAX_SLICES), [byCategory]);
  // The slices the pie draws: its five biggest categories, plus one "Other" slice
  // for the rest in the theme's secondary text colour, so the pie adds up to the
  // month. The top-categories list keeps one row per category and none for "Other".
  const slices = useMemo(
    () =>
      pieSlices(
        byCategory.map((row) => ({ key: row.category.id, color: row.category.color, amount: row.amount, share: row.share })),
        PIE_MAX_SLICES,
        theme.colors.textSecondary,
      ),
    [byCategory, theme],
  );
  // Both charts always end at the current calendar month; the selector above
  // them keeps driving the pie, the lists and the comparison chip (ticket 02).
  const monthly = useMemo(
    () => monthlyIncomeExpense(transactions, thisMonth, WINDOW_MONTHS),
    [transactions, thisMonth],
  );
  const trend = useMemo(() => spendingTrend(transactions, thisMonth, WINDOW_MONTHS), [transactions, thisMonth]);
  const trendValues = useMemo(() => trend.map((p) => p.total), [trend]);
  const biggest = useMemo(() => biggestTransactions(transactions, monthKey, 5), [transactions, monthKey]);
  const changeRatio = useMemo(
    () => spendingChangeRatio(transactions, monthKey),
    [transactions, monthKey],
  );

  const hasMonthData = byCategory.length > 0;
  const hasWindowData = monthly.some((m) => m.income > 0 || m.expense > 0);
  const monthExpense = byCategory.reduce((sum, row) => sum + row.amount, 0);
  const trendTop = Math.max(1, ...trendValues);
  // The axis is drawn from a zero baseline, so the spoken summary reports the
  // lowest month that actually has spending rather than the empty months.
  const trendSpendMonths = trendValues.filter((value) => value > 0);
  const trendLow = trendSpendMonths.length > 0 ? Math.min(...trendSpendMonths) : 0;
  const trendHigh = trendSpendMonths.length > 0 ? Math.max(...trendSpendMonths) : 0;
  // The marker's month: the current (last) month until a touch moves it, and
  // never past the window's end when the window itself has shifted under it.
  const lastTrendIndex = Math.max(0, trend.length - 1);
  const trendSelection = Math.min(trendIndex ?? lastTrendIndex, lastTrendIndex);
  const trendSelected = trend[trendSelection];

  // Cashflow strip: the selector's own month, which the charts' window (ending
  // at the current month) may no longer hold once the user walks into the past.
  const selected = useMemo(() => monthlyIncomeExpense(transactions, monthKey, 1)[0], [transactions, monthKey]);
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

  // The current calendar month is the window's last cell (the prototype's fixed
  // "now" slot): it is drawn pale and named in the text colour.
  const currentMonthIndex = monthly.findIndex((m) => m.month === thisMonth);

  // Prototype .vschip: the selected month's spending vs the previous month.
  // Hidden when the previous month has no spending to compare against.
  const prevMonthKey = monthKeyOf(addMonths(`${monthKey}-01`, -1));
  let centerChip: PieChip | null = null;
  if (changeRatio !== null) {
    const rounded = Math.round(Math.abs(changeRatio) * 100);
    const vsText = t('reports.vsPrevMonth', {
      direction: rounded === 0 ? '' : changeRatio > 0 ? '▲ ' : '▼ ',
      percent: rounded,
      month: shortMonth(prevMonthKey, locale),
    });
    centerChip =
      rounded === 0
        ? { text: vsText, color: c.textSecondary, background: surface2 }
        : changeRatio > 0
          ? {
              text: vsText,
              color: c.expense,
              background: isDark ? 'rgba(251,113,133,0.16)' : 'rgba(190,18,60,0.1)',
            }
          : {
              text: vsText,
              color: c.income,
              background: isDark ? 'rgba(52,211,153,0.16)' : 'rgba(4,120,87,0.1)',
            };
  }

  const canGoNext = monthKey < thisMonth;
  const monthText = t('dates.monthYear', { month: monthLabel(monthKey, locale), year: monthKey.slice(0, 4) });

  const categoryById = (id: string) => categories.find((cat) => cat.id === id);

  // The picked slice, looked up in the slices of the month on show: a key left
  // over from another month (or from a row that stopped existing) reads as none.
  const selectedSliceData = slices.find((slice) => slice.key === selectedSlice) ?? null;
  const selectedCategory =
    selectedSliceData && selectedSliceData.key !== PIE_OTHER_KEY ? categoryById(selectedSliceData.key) ?? null : null;
  const selectedName = selectedSliceData
    ? selectedCategory
      ? categoryLabel(selectedCategory)
      : t('reports.other')
    : null;
  const selectedPercent = selectedSliceData ? percentOf(selectedSliceData.share) : 0;

  // Screen-reader summaries: the pie and the trend are pure Views, so each one
  // carries a spoken description of what it draws and the numbers behind it.
  // The bars announce themselves one button at a time instead (ticket 02); the
  // pie names its picked slice, and its list rows are the way to pick one.
  const topRow = pieRows[0];
  const pieSummary =
    selectedSliceData && selectedName
      ? t('reports.a11ySlice', {
          category: selectedName,
          amount: money(selectedSliceData.amount),
          percent: selectedPercent,
        })
      : topRow
        ? t('reports.a11yByCategory', {
            total: money(monthExpense),
            category: categoryLabel(topRow.category),
            percent: percentOf(topRow.share),
          })
        : t('reports.a11yByCategoryEmpty');
  const trendSummary = hasWindowData
    ? t('reports.a11yTrend', { min: money(trendLow), max: money(trendHigh) })
    : t('reports.a11yTrendEmpty');
  // The chip in the trend card's title row: the month the marker reads and its
  // amount in the axis formatter, e.g. "Nov · 1,234.56".
  const trendChipText = trendSelected
    ? `${shortMonth(trendSelected.month, locale)} · ${chartFormat(trendSelected.total)}`
    : '';
  // The chart still describes the whole window; the marker's month is appended.
  const trendSelectedText = trendSelected
    ? t('reports.a11yTrendSelected', {
        month: monthLabel(trendSelected.month, locale),
        amount: money(trendSelected.total),
      })
    : '';
  const trendChartSummary =
    hasWindowData && trendSelectedText ? `${trendSummary}. ${trendSelectedText}` : trendSummary;

  return (
    <Screen scroll={false} style={styles.screen} background={c.background}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: theme.spacing.xxl }]}
        scrollEnabled={!scrubbing}
      >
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
            <Text style={[theme.type.display.screenTitle, { color: onSky }]}>{t('reports.title')}</Text>
            <View style={[styles.currencyChip, { borderColor: onSkyMuted }]}>
              <Text style={[theme.type.body.currencyChip, { color: onSky }]}>{currency}</Text>
            </View>
          </View>
        </LinearGradient>

        {/* — month selector card, riding the band's bottom edge — */}
        <Card style={[styles.monthCard, { boxShadow: monthShadow }]}>
          <Pressable
            onPress={() => changeMonth(-1)}
            accessibilityRole="button"
            accessibilityLabel={t('reports.prevMonth')}
            hitSlop={ICON_HIT_SLOP}
            style={({ pressed }) => [styles.monthButton, { opacity: pressed ? PRESSED_OPACITY : 1 }]}
          >
            <Ionicons name="chevron-back" size={20} color={c.text} />
          </Pressable>
          <Text style={[theme.type.body.monthLabel, styles.monthLabel, { color: c.text }]}>{monthText}</Text>
          <Pressable
            onPress={() => changeMonth(1)}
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
            <Text style={[theme.type.body.cashLabel, styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashIn')}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[theme.type.display.chipValue, styles.cashChipValue, { color: c.income }]}>
              {money(selected.income)}
            </Text>
          </View>
          <View style={[styles.cashChip, { backgroundColor: surface2, borderColor: hairline }]}>
            <Text style={[theme.type.body.cashLabel, styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashOut')}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[theme.type.display.chipValue, styles.cashChipValue, { color: c.expense }]}>
              {money(selected.expense)}
            </Text>
          </View>
          <View style={[styles.cashChip, { backgroundColor: surface2, borderColor: hairline }]}>
            <Text style={[theme.type.body.cashLabel, styles.cashChipLabel, { color: c.textSecondary }]}>{t('reports.cashNet')}</Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                theme.type.display.chipValue,
                styles.cashChipValue,
                { color: selectedNet > 0 ? c.income : selectedNet < 0 ? c.expense : c.text },
              ]}
            >
              {signed(selectedNet)}
            </Text>
          </View>
        </View>

        {/* — spending by category: a solid pie that answers a tap — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          {/* The card's empty area clears the pick; the pie's own slices answer first. */}
          <Pressable accessible={false} onPress={() => setSelectedSlice(null)}>
            <CardTitle title={t('reports.byCategory')} color={c.text} />
            {hasMonthData ? (
              <View style={styles.pieWrap}>
                <SpendingPie
                  slices={slices}
                  selectedKey={selectedSliceData?.key ?? null}
                  selectedName={selectedName}
                  centerLabel={
                    selectedSliceData
                      ? formatAmount(selectedSliceData.amount, currency, locale)
                      : formatAmount(monthExpense, currency, locale)
                  }
                  centerCaption={
                    selectedSliceData
                      ? t('reports.ofTotal', { percent: selectedPercent })
                      : t('reports.expenseLabel')
                  }
                  // The comparison is about the month, so it leaves while a slice is read.
                  centerChip={selectedSliceData ? null : centerChip}
                  accessibilityLabel={pieSummary}
                  onSelect={setSelectedSlice}
                />
              </View>
            ) : (
              <EmptyState icon="pie-chart-outline" title={t('reports.noData')} />
            )}
          </Pressable>
        </Card>

        {/* — top categories: progress rows double as the pie's legend — */}
        {hasMonthData ? (
          <Card style={[styles.card, { boxShadow: cardShadow }]}>
            <CardTitle title={t('reports.topCategories')} color={c.text} />
            {byCategory.slice(0, 5).map((row, index) => {
              const isSelected = selectedSliceData?.key === row.category.id;
              const percent = percentOf(row.share);
              return (
                // The prototype's first row sits 14 under the heading, the rest 13 apart.
                // Each row is the screen reader's way into its slice, and picks it on a tap.
                <Pressable
                  key={row.category.id}
                  onPress={() => setSelectedSlice((key) => (key === row.category.id ? null : row.category.id))}
                  accessibilityRole="button"
                  accessibilityLabel={t('reports.a11ySlice', {
                    category: categoryLabel(row.category),
                    amount: money(row.amount),
                    percent,
                  })}
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.catRow,
                    index === 0 && styles.catRowFirst,
                    {
                      // The picked row wears its category's tint while its slice is out.
                      backgroundColor: isSelected ? `${row.category.color}22` : 'transparent',
                      borderRadius: theme.radii.md,
                      borderCurve: 'continuous',
                      opacity: pressed ? PRESSED_OPACITY : 1,
                    },
                  ]}
                >
                  <View style={styles.catRowLine}>
                    <View style={[styles.catDot, { backgroundColor: row.category.color }]} />
                    <Text numberOfLines={1} style={[theme.type.body.rowTitle, styles.catName, { color: c.text }]}>
                      {categoryLabel(row.category)}
                    </Text>
                    <Text style={[theme.type.body.rowAmount, { color: c.text }]}>{money(row.amount)}</Text>
                  </View>
                  <View style={[styles.catTrack, { backgroundColor: hairline }]}>
                    <View
                      style={[
                        styles.catTrackFill,
                        { width: `${percent}%`, backgroundColor: row.category.color },
                      ]}
                    />
                  </View>
                  <Text style={[theme.type.body.percentChip, tabularNums, styles.catPct, { color: c.textSecondary }]}>
                    {t('reports.ofTotal', { percent })}
                  </Text>
                </Pressable>
              );
            })}
          </Card>
        ) : null}

        {/* — income vs expenses: scrollable bars ending at the current month — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          <View style={styles.ieHeader}>
            <CardTitle title={t('reports.incomeVsExpense')} color={c.text} />
            <View style={styles.ieLegend}>
              <View style={styles.ieLegendItem}>
                <View style={[styles.ieDot, { backgroundColor: c.income }]} />
                <Text numberOfLines={1} style={[theme.type.body.small, styles.ieLegendText, { color: c.textSecondary }]}>
                  {t('reports.incomeLabel')}
                </Text>
              </View>
              <View style={styles.ieLegendItem}>
                <View style={[styles.ieDot, { backgroundColor: c.expense }]} />
                <Text numberOfLines={1} style={[theme.type.body.small, styles.ieLegendText, { color: c.textSecondary }]}>
                  {t('reports.expenseLabel')}
                </Text>
              </View>
            </View>
          </View>
          <Text style={[theme.type.body.small, styles.cardCaption, { color: c.textSecondary }]}>{t('reports.lastMonths')}</Text>
          <IncomeExpenseChart
            series={monthly}
            labels={monthly.map((m) => shortMonth(m.month, locale))}
            monthNames={monthly.map((m) => monthLabel(m.month, locale))}
            incomeColor={c.income}
            expenseColor={c.expense}
            softIncomeColor={softIncome}
            softExpenseColor={softExpense}
            axisColor={c.border}
            labelColor={c.textSecondary}
            textColor={c.text}
            format={chartFormat}
            nowIndex={currentMonthIndex}
          />
        </Card>

        {/* — spending trend: a finger on the plot reads a month — */}
        <Card style={[styles.card, { boxShadow: cardShadow }]}>
          <View style={styles.trendHeader}>
            <View style={styles.flex}>
              <CardTitle title={t('reports.trend')} color={c.text} />
            </View>
            {hasWindowData ? (
              <View style={[styles.trendChip, { backgroundColor: surface2, borderColor: hairline }]}>
                <Text numberOfLines={1} style={[theme.type.body.trendChip, tabularNums, { color: c.text }]}>
                  {trendChipText}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={[theme.type.body.small, styles.cardCaption, { color: c.textSecondary }]}>{t('reports.lastMonths')}</Text>
          {hasWindowData ? (
            <View style={styles.trendChartWrap}>
              <TrendChart
                values={trendValues}
                color={c.accent}
                format={chartFormat}
                accessibilityLabel={trendChartSummary}
                scaleMax={trendTop}
                selectedIndex={trendSelection}
                onSelect={setTrendIndex}
                onScrubStart={() => setScrubbing(true)}
                onScrubEnd={() => setScrubbing(false)}
              />
            </View>
          ) : (
            <EmptyState icon="trending-down-outline" title={t('reports.noData')} />
          )}
        </Card>

        {/* — biggest transactions: one grouped surface — */}
        {biggest.length > 0 ? (
          <Card style={[styles.card, { boxShadow: cardShadow }]}>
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
                    !isLast && { borderBottomWidth: 1, borderBottomColor: c.border },
                  ]}
                >
                  {category ? <CategoryIcon icon={category.icon} color={category.color} badgeSize={38} /> : null}
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[theme.type.body.rowTitle, { color: c.text }]}>
                      {tx.note || (category ? categoryLabel(category) : '')}
                    </Text>
                    <Text style={[theme.type.body.rowSubtitle, styles.txSub, { color: c.textSecondary }]}>
                      {category ? categoryLabel(category) : ''} · {tx.date}
                    </Text>
                  </View>
                  <Text style={[theme.type.body.rowAmount, { color: c.expense }]}>{signed(-tx.amount)}</Text>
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
  // The tab dock sits in the page flow under the scroll (not over it), so the
  // scroll ends 26 below its last card, as in the prototype.
  scrollContent: { flexGrow: 1 },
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
  currencyChip: {
    borderWidth: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: 11,
    paddingVertical: 4,
  },

  // — month selector card (straddles the band's bottom edge) —
  monthCard: {
    marginTop: -32,
    marginHorizontal: 18,
    borderRadius: 22,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingVertical: 4,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  monthButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  monthLabel: { flex: 1, textAlign: 'center' },

  // — cashflow strip —
  cash: { flexDirection: 'row', gap: 8, marginHorizontal: 18, marginTop: 10 },
  cashChip: {
    flex: 1,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  // The dictionary strings are "In" / "Out" / "Net"; the prototype sets them in caps.
  cashChipLabel: { textTransform: 'uppercase' },
  cashChipValue: { marginTop: 2 },

  // — cards —
  card: {
    marginHorizontal: 18,
    marginTop: 14,
    borderRadius: 24,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingVertical: 18,
    paddingHorizontal: 20,
  },
  // The shared sectionTitle role; only Reports tracks its heading by -0.1.
  cardTitle: { letterSpacing: -0.1 },
  cardCaption: { marginTop: 3 },

  // — solid pie (rotated halves) —
  pieWrap: { alignItems: 'center', paddingTop: 20, paddingBottom: 10 },
  // The pie's container: the pie's square plus the name pill's room above and
  // below (the height is PIE_CONTAINER's), so the pie stays centred in it.
  pieFrame: {
    width: PIE_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The pie's own box: it is the view a tap lands on (its drawing is
  // pointer-transparent). The picked slice is drawn past it by PIE_EXPLODE, so
  // the box must not clip its children.
  pie: {
    width: PIE_SIZE,
    height: PIE_SIZE,
    borderRadius: PIE_RADIUS,
    borderCurve: 'continuous',
    overflow: 'visible',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The picked slice's name, just beyond the ring: its box is measured and then
  // placed by piePillPlacement, so a long name stays inside the container.
  piePill: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
  },
  piePillDot: { width: PIE_PILL_DOT, height: PIE_PILL_DOT },
  piePillText: { flexShrink: 1 },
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
  pieCenterCaption: { marginTop: PIE_CAPTION_GAP },
  // No maxWidth here: the chip's limit is the hole's width at its own place, set inline from pieCenterRowWidths.
  pieChip: {
    marginTop: PIE_CHIP_GAP,
    borderRadius: 9999,
    borderCurve: 'continuous',
    paddingHorizontal: PIE_CHIP_PAD_X,
    paddingVertical: PIE_CHIP_PAD_Y,
  },
  // Hidden single lines that report each centre text role's natural line height.
  lineProbes: { position: 'absolute', opacity: 0 },

  // — top categories progress rows —
  // The row's inset lets the picked row's tint reach past the text into the
  // card's padding without moving anything when the row is not picked.
  catRow: { marginTop: 13, marginHorizontal: -10, paddingHorizontal: 10 },
  catRowFirst: { marginTop: 14 },
  catRowLine: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  catDot: { width: 10, height: 10, borderRadius: 9999, borderCurve: 'continuous' },
  catName: { flex: 1 },
  catTrack: {
    height: 6,
    borderRadius: 9999,
    borderCurve: 'continuous',
    marginTop: 8,
    marginLeft: 20,
    overflow: 'hidden',
  },
  catTrackFill: { height: '100%', borderRadius: 9999, borderCurve: 'continuous' },
  catPct: { marginTop: 5, marginLeft: 20, textAlign: 'right' },

  // — income vs expenses bars —
  ieHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 14 },
  ieLegend: { flexDirection: 'row', gap: 14 },
  ieLegendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ieDot: { width: 9, height: 9, borderRadius: 9999, borderCurve: 'continuous' },
  ieLegendText: { flexShrink: 1 },
  barChart: { marginTop: 14 },
  // The fixed scale: the gridlines and their figures, behind the scrolling cells.
  barGridLayer: { position: 'absolute', left: 0, right: 0, top: 0, height: BAR_CHART_HEIGHT },
  gridLine: { position: 'absolute', left: CHART_PLOT_INSET, right: 0, height: 1 },
  gridLabel: { position: 'absolute', left: 0, width: CHART_LABEL_WIDTH },
  // The twelve month cells scroll inside the plot; four of them fill its width.
  barScroll: { marginLeft: CHART_PLOT_INSET },
  barCell: { position: 'absolute', top: 0, height: BAR_CHART_HEIGHT },
  // A bar's column answers a tap over the whole plot height, so an empty month answers too.
  barColumn: { position: 'absolute', top: 0, height: BAR_CHART_HEIGHT, justifyContent: 'flex-end', alignItems: 'center' },
  // The tapped bar's value, centred on its column and free to run past the cell.
  barValue: { position: 'absolute' },
  barValueText: { textAlign: 'center' },
  bar: { borderTopLeftRadius: 3, borderTopRightRadius: 3, borderCurve: 'continuous' },
  axis: { height: 1, marginTop: 4 },
  axisRow: { flexDirection: 'row', marginTop: 6 },
  axisLabel: { textAlign: 'center' },

  // — spending trend —
  trendHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  trendChartWrap: { marginTop: 16, marginBottom: 6 },
  trendAxisLabel: { position: 'absolute', left: 0, width: CHART_LABEL_WIDTH },
  trendGrid: { position: 'absolute', height: 1 },
  // The 1px guide line through the selected month, from the top gridline to the baseline.
  trendGuide: { position: 'absolute', width: 1 },
  // The plot's finger layer: a transparent strip over the drawn line only, so the axis labels stay out of it.
  trendTouch: { position: 'absolute', top: 0, height: TREND_HEIGHT },
  // Clip box for the area fill: from the top gridline down to the baseline.
  trendFillClip: { position: 'absolute', overflow: 'hidden' },
  // One segment's column of that box, so a fill rect never reaches under its neighbour's line.
  trendAreaClip: { position: 'absolute', overflow: 'hidden' },
  trendArea: { position: 'absolute', transformOrigin: '0% 0%' },
  trendFillFade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  // The title row's readout: the selected month and its amount (prototype .tchip).
  trendChip: {
    flexShrink: 1,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  lineSegment: { position: 'absolute' },
  lineHalo: { position: 'absolute', borderRadius: 9999, borderCurve: 'continuous' },
  lineDot: {
    position: 'absolute',
    width: TREND_DOT_SIZE,
    height: TREND_DOT_SIZE,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: 2,
  },

  // — biggest transactions (grouped surface) —
  txs: { marginTop: 8 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11 },
  txSub: { marginTop: 1 },
});
