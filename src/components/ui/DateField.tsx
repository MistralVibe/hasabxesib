import React, { useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { addMonths, monthKeyOf, parseISODate, toISODate } from '@/domain/dates';
import { PRESSED_OPACITY } from './press';
import { tabularNums } from './tabular';

/**
 * Date field that opens a real calendar picker modal (no native deps — works
 * in Expo Go). Value is an ISO yyyy-mm-dd string.
 *
 * The box is the transaction sheet's `.field`: radius 18, a 16px horizontal
 * inset, at least 54 tall, a 15px semibold value. The optional label is placed
 * the way each prototype shows it: a small caption above the field (Recurring's
 * START DATE) or inside the row before the value (Accounts' "Date").
 */
export function DateField({
  label,
  labelPlacement = 'above',
  value,
  onChange,
}: {
  label?: string;
  /** `above`: a caption over the field. `inline`: inside the row, before the value. */
  labelPlacement?: 'above' | 'inline';
  value: string;
  onChange: (iso: string) => void;
}) {
  const { theme } = useTheme();
  const { t, language } = useI18n();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState(() => monthKeyOf(value));

  const today = toISODate(new Date());
  const selected = value;

  const weeks = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    const rows: (number | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [viewMonth]);

  const weekdays = t('dates.weekdaysShort').split(' ');
  const monthLabel = useMemo(() => {
    const [y, m] = viewMonth.split('-').map(Number);
    return new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-US', { month: 'long', year: 'numeric' }).format(new Date(y, m - 1, 1));
  }, [viewMonth, language]);

  const pick = (day: number) => {
    const [y, m] = viewMonth.split('-').map(Number);
    onChange(toISODate(new Date(y, m - 1, day)));
    setOpen(false);
  };

  // One formatter for the field and for the day-cell labels ("12 November 2026").
  const longDate = useMemo(
    () => new Intl.DateTimeFormat(language === 'ru' ? 'ru-RU' : 'en-US', { day: 'numeric', month: 'long', year: 'numeric' }),
    [language],
  );

  const display = useMemo(() => {
    try {
      return longDate.format(parseISODate(value));
    } catch {
      return value;
    }
  }, [value, longDate]);

  return (
    <View>
      {label && labelPlacement === 'above' ? (
        <Text style={[styles.labelAbove, theme.type.body.captionDate, { marginTop: theme.spacing.md, color: c.textSecondary }]}>
          {label}
        </Text>
      ) : null}
      <Pressable
        onPress={() => { setViewMonth(monthKeyOf(value)); setOpen(true); }}
        style={({ pressed }) => [
          styles.field,
          {
            paddingHorizontal: theme.spacing.md,
            backgroundColor: c.surface,
            borderColor: c.border,
            borderRadius: theme.radii.field,
            borderCurve: 'continuous',
            opacity: pressed ? PRESSED_OPACITY : 1,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel={label ?? t('common.date')}
      >
        <Ionicons name="calendar-outline" size={18} color={c.accent} />
        {label && labelPlacement === 'inline' ? (
          <Text style={[theme.type.body.label, { color: c.textSecondary }]}>{label}</Text>
        ) : null}
        <Text style={[theme.type.body.fieldValue, tabularNums, styles.fieldText, { color: c.text }]}>{display}</Text>
        <Ionicons name="chevron-down" size={16} color={c.textSecondary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={[styles.overlay, { backgroundColor: c.overlay }]} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: c.surfaceElevated, borderRadius: theme.radii.xl, borderCurve: 'continuous', borderColor: c.border }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={styles.header}>
              <Pressable
                onPress={() => setViewMonth((k) => addMonths(`${k}-01`, -1).slice(0, 7))}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t('dates.prevMonth')}
                style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
              >
                <Ionicons name="chevron-back" size={22} color={c.text} />
              </Pressable>
              <Text style={[theme.type.display.sheetTitle, { color: c.text, textTransform: 'capitalize' }]}>{monthLabel}</Text>
              <Pressable
                onPress={() => setViewMonth((k) => addMonths(`${k}-01`, 1).slice(0, 7))}
                hitSlop={12}
                accessibilityRole="button"
                accessibilityLabel={t('dates.nextMonth')}
                style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
              >
                <Ionicons name="chevron-forward" size={22} color={c.text} />
              </Pressable>
            </View>

            <View style={styles.weekRow}>
              {weekdays.map((w) => (
                <Text key={w} style={[styles.weekDay, theme.type.body.label, { color: c.textSecondary }]}>{w}</Text>
              ))}
            </View>
            {weeks.map((row, ri) => (
              <View key={ri} style={styles.weekRow}>
                {row.map((day, di) => {
                  if (day === null) return <View key={di} style={styles.dayCell} />;
                  const cellDate = new Date(Number(viewMonth.slice(0, 4)), Number(viewMonth.slice(5, 7)) - 1, day);
                  const iso = toISODate(cellDate);
                  const isSelected = iso === selected;
                  const isToday = iso === today;
                  return (
                    <Pressable
                      key={di}
                      onPress={() => pick(day)}
                      style={({ pressed }) => [
                        styles.dayCell,
                        isSelected && { backgroundColor: c.accent, borderRadius: theme.radii.full, borderCurve: 'continuous' },
                        !isSelected && isToday && { borderWidth: 1, borderColor: c.accent, borderRadius: theme.radii.full, borderCurve: 'continuous' },
                        pressed && { opacity: PRESSED_OPACITY },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={longDate.format(cellDate)}
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text
                        style={[
                          isSelected || isToday ? theme.type.body.sectionTitle : theme.type.body.fieldInput,
                          { color: isSelected ? c.accentText : c.text },
                        ]}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ))}

            <View style={styles.footer}>
              <Pressable
                onPress={() => { onChange(today); setOpen(false); }}
                style={({ pressed }) => [
                  styles.todayBtn,
                  { backgroundColor: c.accentSoft, borderRadius: theme.radii.full, borderCurve: 'continuous', opacity: pressed ? PRESSED_OPACITY : 1 },
                ]}
                accessibilityRole="button"
                hitSlop={{ top: 4, bottom: 4 }}
              >
                <Text style={[theme.type.body.buttonLabel, { color: c.accent }]}>{t('dates.today')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // the prototype's form label: 16 above (theme.spacing.md), 9 below, 2 left, uppercase (Recurring's START DATE)
  labelAbove: { marginBottom: 9, marginLeft: 2, textTransform: 'uppercase' },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    borderWidth: 1,
  },
  fieldText: { flex: 1 },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 380, padding: 20, borderWidth: StyleSheet.hairlineWidth },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  weekRow: { flexDirection: 'row' },
  weekDay: { flex: 1, textAlign: 'center', marginBottom: 6 },
  dayCell: { flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  todayBtn: { paddingHorizontal: 20, paddingVertical: 10 },
});
