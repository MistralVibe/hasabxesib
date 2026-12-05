import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type FlatListProps,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewStyle,
} from 'react-native';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { DEFAULT_REMINDER_TIME, HOURS, MINUTES, formatTime, parseTime, wheelIndex, wheelOffset } from '@/domain/timeOfDay';
import { PRESSED_OPACITY } from './press';
import { tabularNums } from './tabular';

/** One wheel row: the snap interval, the offset unit and the row height are all this number. */
export const WHEEL_ITEM_HEIGHT = 40;
/** Rows a wheel shows: the centred value and two fading rows above and below it. */
const WHEEL_ROWS = 5;
export const WHEEL_HEIGHT = WHEEL_ITEM_HEIGHT * WHEEL_ROWS;
/** Padding that lets the first and the last value reach the centre band. */
const WHEEL_EDGE_PADDING = (WHEEL_HEIGHT - WHEEL_ITEM_HEIGHT) / 2;
/** Row opacity by distance from the centre (index 0 is the centred row). */
const ROW_OPACITY = [1, 0.5, 0.22];

type ScrollHandler = (event: NativeSyntheticEvent<NativeScrollEvent>) => void;

/**
 * A vertical wheel of zero-padded values, built from a snapping FlatList (no
 * native picker, no gesture library: it runs in Expo Go). The value resting in
 * the centre band is the selected one; the rows above and below fade with
 * their distance from it. Tapping a row scrolls it to the centre.
 *
 * The centre band is drawn by the parent behind the list; the list itself is
 * transparent so the band shows through. The selection is read from the final
 * content offset on `onMomentumScrollEnd` (a fling) and on `onScrollEndDrag`
 * (a drag that stops without momentum fires only that one).
 */
function WheelColumn({
  values,
  label,
  index,
  onChange,
  style,
}: {
  values: readonly string[];
  /** What the wheel holds ("Hours"), for the accessibility label. */
  label: string;
  /** The index of the centred value. */
  index: number;
  onChange: (index: number) => void;
  style?: ViewStyle;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const listRef = useRef<FlatList<string>>(null);
  // The index the rows are drawn against: it follows the scroll so the fade
  // and the emphasis move with the wheel, and settles on the resting value.
  const [drawnIndex, setDrawnIndex] = useState(index);

  const scrollTo = useCallback((target: number, animated: boolean) => {
    const clamped = Math.min(Math.max(target, 0), values.length - 1);
    listRef.current?.scrollToOffset({ offset: wheelOffset(clamped, WHEEL_ITEM_HEIGHT), animated });
  }, [values.length]);

  // The list positions itself once it has a size. (initialScrollIndex together
  // with content padding can land a row off on the first frame; a measured
  // layout is deterministic on both platforms.)
  const laidOut = useRef(false);
  const handleLayout = () => {
    if (laidOut.current) return;
    laidOut.current = true;
    scrollTo(index, false);
  };

  // A new index from outside (an accessibility action) moves the wheel to
  // it. An index the list itself reported is skipped: it is already there.
  const reportedIndex = useRef(index);
  useEffect(() => {
    if (reportedIndex.current === index) return;
    reportedIndex.current = index;
    scrollTo(index, true);
  }, [index, scrollTo]);

  const readRestingOffset = (offsetY: number) => {
    const next = wheelIndex(offsetY, WHEEL_ITEM_HEIGHT, values.length);
    setDrawnIndex(next);
    reportedIndex.current = next;
    onChange(next);
  };

  const handleScroll: ScrollHandler = (event) => {
    // Only the fade follows the finger; the selection is read where the wheel rests.
    setDrawnIndex(wheelIndex(event.nativeEvent.contentOffset.y, WHEEL_ITEM_HEIGHT, values.length));
  };

  const handleMomentumScrollEnd: ScrollHandler = (event) => {
    readRestingOffset(event.nativeEvent.contentOffset.y);
  };

  const handleScrollEndDrag: ScrollHandler = (event) => {
    // A drag that stops without momentum fires only this. A fling also fires
    // it at release, with an intermediate offset; its onMomentumScrollEnd then
    // reads the resting value, and nothing is committed until OK.
    readRestingOffset(event.nativeEvent.contentOffset.y);
  };

  // Accessibility increment/decrement: the new index arrives as a prop and
  // the effect above moves the wheel to it.
  const step = (delta: number) => {
    const next = Math.min(Math.max(index + delta, 0), values.length - 1);
    if (next !== index) onChange(next);
  };

  const renderRow: FlatListProps<string>['renderItem'] = ({ item, index: row }) => {
    const distance = Math.abs(row - drawnIndex);
    const centred = distance === 0;
    const opacity = ROW_OPACITY[Math.min(distance, ROW_OPACITY.length - 1)];
    return (
      <Pressable onPress={() => scrollTo(row, true)} style={styles.row}>
        <Text
          style={[
            centred ? theme.type.body.rowAmountBold : theme.type.body.fieldValue,
            tabularNums,
            { color: centred ? c.text : c.textSecondary, opacity },
          ]}
        >
          {item}
        </Text>
      </Pressable>
    );
  };

  const getItemLayout = (_data: unknown, row: number) => ({
    length: WHEEL_ITEM_HEIGHT,
    offset: wheelOffset(row, WHEEL_ITEM_HEIGHT),
    index: row,
  });

  return (
    <View
      style={[styles.wheel, style]}
      onLayout={handleLayout}
      // Screen readers get one adjustable control per wheel (the platform's
      // picker model), not sixty row buttons: it names the wheel and its
      // value, increments and decrements by one, and announces the change.
      accessible
      accessibilityLabel={`${label}, ${values[index]}`}
      accessibilityRole="adjustable"
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'increment') step(1);
        if (event.nativeEvent.actionName === 'decrement') step(-1);
      }}
      accessibilityLiveRegion="polite"
    >
      <FlatList
        ref={listRef}
        data={values}
        keyExtractor={(value) => value}
        renderItem={renderRow}
        getItemLayout={getItemLayout}
        snapToInterval={WHEEL_ITEM_HEIGHT}
        snapToAlignment="start"
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        contentContainerStyle={styles.listContent}
        onScroll={handleScroll}
        onScrollEndDrag={handleScrollEndDrag}
        onMomentumScrollEnd={handleMomentumScrollEnd}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </View>
  );
}

/**
 * The reminder time sheet: two wheels side by side with a ":" between them,
 * in the calendar sheet's style (see DateField). It opens on `value`, or on
 * 20:00 when that is not a valid time. Cancel and the Android back button
 * close it without changes; OK hands the picked time to `onConfirm` as "HH:MM".
 *
 * The sheet keeps no pick of its own: its body is mounted only while it is
 * open, so every opening starts the wheels from the time that is set now.
 */
export function TimePickerSheet({
  visible,
  value,
  onCancel,
  onConfirm,
  title,
}: {
  visible: boolean;
  /** The stored "H:MM"/"HH:MM" time the sheet opens on. */
  value: string;
  onCancel: () => void;
  /** Receives the picked time as "HH:MM". */
  onConfirm: (hhmm: string) => void;
  title: string;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      {/* Mounted only while open, so every opening starts its wheels from the
          time that is set now (useState reads `value` on mount) and a Cancel
          leaves nothing behind. */}
      {visible ? (
        <TimePickerBody value={value} title={title} onCancel={onCancel} onConfirm={onConfirm} />
      ) : null}
    </Modal>
  );
}

function TimePickerBody({
  value,
  title,
  onCancel,
  onConfirm,
}: {
  value: string;
  title: string;
  onCancel: () => void;
  onConfirm: (hhmm: string) => void;
}) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const c = theme.colors;
  const start = parseTime(value) ?? DEFAULT_REMINDER_TIME;
  const [hour, setHour] = useState(start.hour);
  const [minute, setMinute] = useState(start.minute);

  const confirm = () => {
    const formatted = formatTime(hour, minute);
    if (formatted) onConfirm(formatted);
  };

  return (
    <Pressable style={[styles.overlay, { backgroundColor: c.overlay }]} onPress={onCancel}>
      <Pressable
        style={[styles.sheet, { backgroundColor: c.surfaceElevated, borderRadius: theme.radii.xl, borderCurve: 'continuous', borderColor: c.border }]}
        onPress={(e) => e.stopPropagation()}
      >
        <Text style={[theme.type.display.sheetTitle, styles.title, { color: c.text }]}>{title}</Text>

        <View style={styles.wheels}>
          {/* The centre band sits behind the lists; the lists are transparent. */}
          <View
            pointerEvents="none"
            style={[styles.band, { top: WHEEL_EDGE_PADDING, backgroundColor: c.accentSoft, borderRadius: theme.radii.field, borderCurve: 'continuous' }]}
          />
          <WheelColumn values={HOURS} label={t('settings.reminderHours')} index={hour} onChange={setHour} />
          <Text style={[theme.type.display.sheetTitle, styles.colon, { color: c.text }]}>:</Text>
          <WheelColumn values={MINUTES} label={t('settings.reminderMinutes')} index={minute} onChange={setMinute} />
        </View>

        <View style={styles.footer}>
          <Pressable
            onPress={onCancel}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: c.surface, borderColor: c.border, borderRadius: theme.radii.full, borderCurve: 'continuous', opacity: pressed ? PRESSED_OPACITY : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('common.cancel')}
          >
            <Text style={[theme.type.body.buttonGhost, { color: c.text }]}>{t('common.cancel')}</Text>
          </Pressable>
          <Pressable
            onPress={confirm}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: c.accentSoft, borderRadius: theme.radii.full, borderCurve: 'continuous', opacity: pressed ? PRESSED_OPACITY : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('common.ok')}
          >
            <Text style={[theme.type.body.buttonLabel, { color: c.accent }]}>{t('common.ok')}</Text>
          </Pressable>
        </View>
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  sheet: { width: '100%', maxWidth: 380, padding: 20, borderWidth: 1 },
  title: { textAlign: 'center', marginBottom: 16 },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  // The band spans both wheels and the colon, like the iOS picker's selection bar.
  band: { position: 'absolute', left: 0, right: 0, height: WHEEL_ITEM_HEIGHT },
  colon: { paddingHorizontal: 2 },
  wheel: { width: 72, height: WHEEL_HEIGHT },
  listContent: { paddingVertical: WHEEL_EDGE_PADDING },
  row: { height: WHEEL_ITEM_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', gap: 10, marginTop: 16 },
  button: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46, borderWidth: 1 },
});
