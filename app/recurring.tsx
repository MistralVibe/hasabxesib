import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, Pressable, StyleSheet, Text, TextInput, View, type ScrollViewInstance,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '@/components/ui/Screen';
import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP, TEXT_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useFormatters } from '@/hooks/useFormatters';
import { parseAmountInput, toMinor, minorToInputString } from '@/domain/money';
import { nextDueAfter, parseISODate, startOfDayISO, toISODate } from '@/domain/dates';
import { nextUnskippedDueDate, QueueEntry, upcomingQueue } from '@/domain/recurring';
import { RecurringFrequency, RecurringRule, TransactionType } from '@/domain/types';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useKeepFocusedInputAboveKeyboard, type Measurable } from '@/hooks/useKeepFocusedInputAboveKeyboard';

const FREQUENCIES: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

const FREQUENCY_LABEL_KEY = {
  daily: 'recurring.daily',
  weekly: 'recurring.weekly',
  monthly: 'recurring.monthly',
  yearly: 'recurring.yearly',
} as const;

/** Occurrences shown per rule in the scheduled queue. */
const QUEUE_SIZE = 3;

/* Prototype (prototype-recurring-modal.html) values that no theme token carries. */
const SEG_RADIUS = 16; // .seg div
/** Screen scroll insets (`.scroll`: 14 top, 26 bottom; the 18 sides are theme.spacing.inset). */
const SCROLL_TOP = 14;
const SCROLL_BOTTOM = 26;
/** The rule row's category badge (`.cat-dot`); the shared default is 36. */
const RULE_BADGE_SIZE = 38;
/** The note input inside its bordered row: the prototype's 48px field minus the row's two 1px edges. */
const NOTE_INPUT_MIN_HEIGHT = 46;
/** Added to the header's 12: the prototype's 22 above the form title. */
const FORM_TITLE_TOP = 10;

function isValidISODate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return toISODate(parseISODate(iso)) === iso;
}

/** Validation messages, each rendered next to the field it belongs to. */
type FieldErrors = {
  amount?: string;
  category?: string;
  account?: string;
  date?: string;
};

/** A rule's scheduled queue: its next due dates, with the dates skipped inside that window kept in place. */
function queueFor(rule: RecurringRule, today: string): QueueEntry[] {
  return upcomingQueue(rule, today, QUEUE_SIZE);
}

/** A queue row's text link: "Skip" on a due date, "Undo" on a skipped one. */
function QueueLink({ label, date, onPress }: { label: string; date: string; onPress: () => void }) {
  const { theme } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${date}`}
      hitSlop={TEXT_HIT_SLOP}
      style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
    >
      {/* 13 / 700, the weight the prototype gives its selected small chips */}
      <Text style={[theme.type.body.labelBold, { color: theme.colors.accent }]}>{label}</Text>
    </Pressable>
  );
}

function RuleForm({ existing, onClose, onInputFocus }: {
  existing?: RecurringRule;
  onClose: () => void;
  /** Scrolls the form so the focused input, or the field around it, stays above the keyboard (see useKeepFocusedInputAboveKeyboard). */
  onInputFocus: (field?: Measurable | null) => void;
}) {
  const { theme } = useTheme();
  // The amount card and the note row are the fields the user has to see; the inputs inside them are text lines.
  const amountFieldRef = useRef<React.ComponentRef<typeof View>>(null);
  const noteFieldRef = useRef<React.ComponentRef<typeof View>>(null);
  const { t } = useI18n();
  const { money } = useFormatters();
  const { accounts, categories, addRecurringRule, updateRecurringRule, removeRecurringRule } = useDataStore(
    useShallow((s) => ({
      accounts: s.accounts, categories: s.categories, addRecurringRule: s.addRecurringRule,
      updateRecurringRule: s.updateRecurringRule, removeRecurringRule: s.removeRecurringRule,
    })),
  );

  const [type, setType] = useState<TransactionType>(existing?.type ?? 'expense');
  const [amountInput, setAmountInput] = useState(existing ? minorToInputString(existing.amount, useSettingsStore.getState().settings.currency) : '');
  const [categoryId, setCategoryId] = useState<string | undefined>(existing?.categoryId);
  const [accountId, setAccountId] = useState<string | undefined>(existing?.accountId ?? accounts[0]?.id);
  const [note, setNote] = useState(existing?.note ?? '');
  const [frequency, setFrequency] = useState<RecurringFrequency>(existing?.frequency ?? 'monthly');
  const [startDate, setStartDate] = useState(existing?.startDate ?? startOfDayISO(new Date()));
  const [errors, setErrors] = useState<FieldErrors>({});

  const c = theme.colors;
  const visibleCategories = useMemo(() => categories.filter((cat) => cat.type === type), [categories, type]);
  const amount = parseAmountInput(amountInput);

  /** Drop stale messages as soon as the user edits anything. */
  const clearErrors = () => setErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));

  const save = () => {
    if (!accountId || !categoryId) {
      setErrors({
        account: accountId ? undefined : t(accounts.length === 0 ? 'errors.noAccounts' : 'transactions.selectAccount'),
        category: categoryId ? undefined : t('transactions.selectCategory'),
      });
      return;
    }
    const currency = useSettingsStore.getState().settings.currency;
    const amountMinor = toMinor(amountInput, currency);
    if (amountMinor === null || amountMinor <= 0) { setErrors({ amount: t('errors.invalidAmount') }); return; }
    if (!isValidISODate(startDate)) { setErrors({ date: t('errors.invalidDate') }); return; }
    setErrors({});
    if (existing) {
      const patch: Partial<RecurringRule> = { accountId, categoryId, type, amount: amountMinor, note, frequency, startDate };
      // A shifted schedule restarts the queue; skipped dates belonged to the old one.
      if (startDate !== existing.startDate || frequency !== existing.frequency) {
        patch.nextDueDate = nextDueAfter(startDate, frequency, startOfDayISO(new Date())) ?? startDate;
        patch.skippedDates = [];
      }
      updateRecurringRule(existing.id, patch);
    } else {
      addRecurringRule({
        accountId,
        categoryId,
        type,
        amount: amountMinor,
        note,
        frequency,
        startDate,
        nextDueDate: startDate,
        skippedDates: [],
        isActive: true,
      });
    }
    onClose();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('recurring.deleteTitle'), t('recurring.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeRecurringRule(existing.id);
          onClose();
        },
      },
    ]);
  };

  // The form has no container gap: each block carries the prototype's own margin.
  return (
    <View>
      <Text style={[theme.type.body.sectionTitle, styles.formTitle, { color: c.text }]}>
        {existing ? t('recurring.edit') : t('recurring.add')}
      </Text>

      <View style={styles.segRow}>
        {(['expense', 'income'] as TransactionType[]).map((v) => {
          const on = type === v;
          const tint = v === 'income' ? c.income : c.expense;
          const label = v === 'income' ? t('common.income') : t('common.expense');
          return (
            <Pressable
              key={v}
              onPress={() => { setType(v); setCategoryId(undefined); clearErrors(); }}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [
                styles.seg,
                {
                  borderColor: on ? `${tint}73` : c.border,
                  backgroundColor: on ? `${tint}22` : c.surface,
                  borderRadius: SEG_RADIUS,
                  borderCurve: 'continuous',
                  opacity: pressed ? PRESSED_OPACITY : 1,
                },
              ]}
            >
              <Text
                style={[
                  on ? theme.type.body.segmentLabelSmSelected : theme.type.body.segmentLabelSm,
                  { color: on ? tint : c.textSecondary },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View
        ref={amountFieldRef}
        style={[
          styles.amountCard,
          {
            backgroundColor: c.surface,
            borderColor: errors.amount ? c.danger : c.border,
            borderRadius: theme.radii.lg,
            borderCurve: 'continuous',
          },
        ]}
      >
        <TextInput
          value={amountInput}
          onChangeText={(v) => { setAmountInput(v); clearErrors(); }}
          placeholder={t('common.amount')}
          placeholderTextColor={c.textSecondary}
          keyboardType="decimal-pad"
          onFocus={() => onInputFocus(amountFieldRef.current)}
          accessibilityLabel={t('common.amount')}
          style={[theme.type.display.amountInputSm, styles.bigInput, { color: c.text }]}
        />
        <Text style={[theme.type.body.amountCurrency, styles.amountCur, { color: c.textSecondary }]}>
          {useSettingsStore.getState().settings.currency}
        </Text>
      </View>
      {errors.amount ? (
        <Text accessibilityLiveRegion="polite" style={[theme.type.body.small, styles.fieldError, { color: c.danger }]}>{errors.amount}</Text>
      ) : null}
      {amount !== null ? (
        <Text style={[theme.type.body.small, styles.fieldError, { color: c.textSecondary }]}>
          ≈ {money(toMinor(amountInput, useSettingsStore.getState().settings.currency) ?? 0)}
        </Text>
      ) : null}

      <Text style={[theme.type.body.captionDate, styles.label, { color: c.textSecondary }]}>{t('common.category')}</Text>
      <View style={styles.chips}>
        {visibleCategories.map((cat) => {
          const on = categoryId === cat.id;
          const name = cat.nameKey ? t(cat.nameKey as never) : cat.name;
          return (
            <Pressable
              key={cat.id}
              onPress={() => { setCategoryId(cat.id); clearErrors(); }}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: on ? cat.color : c.border,
                  backgroundColor: on ? `${cat.color}22` : c.surface,
                  borderRadius: theme.radii.full,
                  borderCurve: 'continuous',
                  opacity: pressed ? PRESSED_OPACITY : 1,
                },
              ]}
            >
              <CategoryIcon icon={cat.icon} color={cat.color} size={16} bare />
              <Text style={[theme.type.body.chipLabelSm, { color: c.text }]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>
      {errors.category ? (
        <Text accessibilityLiveRegion="polite" style={[theme.type.body.small, styles.fieldError, { color: c.danger }]}>{errors.category}</Text>
      ) : null}

      <Text style={[theme.type.body.captionDate, styles.label, { color: c.textSecondary }]}>{t('common.account')}</Text>
      <View style={styles.chips}>
        {accounts.map((a) => {
          const on = accountId === a.id;
          return (
            <Pressable
              key={a.id}
              onPress={() => { setAccountId(a.id); clearErrors(); }}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={a.name}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: on ? c.accent : c.border,
                  backgroundColor: on ? c.accentSoft : c.surface,
                  borderRadius: theme.radii.full,
                  borderCurve: 'continuous',
                  opacity: pressed ? PRESSED_OPACITY : 1,
                },
              ]}
            >
              <Text style={[on ? theme.type.body.labelBold : theme.type.body.chipLabelSm, { color: on ? c.accent : c.text }]}>
                {a.name}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {errors.account ? (
        <Text accessibilityLiveRegion="polite" style={[theme.type.body.small, styles.fieldError, { color: c.danger }]}>{errors.account}</Text>
      ) : null}

      <Text style={[theme.type.body.captionDate, styles.label, { color: c.textSecondary }]}>{t('recurring.frequency')}</Text>
      <View style={styles.chips}>
        {FREQUENCIES.map((f) => {
          const on = frequency === f;
          return (
            <Pressable
              key={f}
              onPress={() => setFrequency(f)}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={t(FREQUENCY_LABEL_KEY[f])}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [
                styles.chip,
                {
                  borderColor: on ? c.accent : c.border,
                  backgroundColor: on ? c.accentSoft : c.surface,
                  borderRadius: theme.radii.full,
                  borderCurve: 'continuous',
                  opacity: pressed ? PRESSED_OPACITY : 1,
                },
              ]}
            >
              <Text style={[on ? theme.type.body.labelBold : theme.type.body.chipLabelSm, { color: on ? c.accent : c.text }]}>
                {t(FREQUENCY_LABEL_KEY[f])}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <DateField label={t('recurring.startDate')} value={startDate} onChange={(v) => { setStartDate(v); clearErrors(); }} />

      {errors.date ? (
        <Text accessibilityLiveRegion="polite" style={[theme.type.body.small, styles.fieldError, { color: c.danger }]}>{errors.date}</Text>
      ) : null}

      {/* the prototype's note `.field`: an 18px leading icon, a 10 gap, then the text */}
      <View
        ref={noteFieldRef}
        style={[
          styles.field,
          {
            backgroundColor: c.surface,
            borderColor: c.border,
            borderRadius: theme.radii.field,
            borderCurve: 'continuous',
          },
        ]}
      >
        <Ionicons name="reorder-three-outline" size={18} color={c.textSecondary} />
        <TextInput
          value={note}
          onChangeText={(v) => { setNote(v); clearErrors(); }}
          onFocus={() => onInputFocus(noteFieldRef.current)}
          placeholder={t('common.note')}
          placeholderTextColor={c.textSecondary}
          accessibilityLabel={t('common.note')}
          style={[theme.type.body.fieldValue, styles.noteInput, { color: c.text }]}
        />
      </View>

      <Pressable
        onPress={save}
        accessibilityRole="button"
        style={({ pressed }) => [styles.saveWrap, pressed && { opacity: PRESSED_OPACITY }]}
      >
        <LinearGradient
          colors={[c.accent, c.accent2]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[
            styles.saveBtn,
            {
              borderRadius: theme.radii.full,
              borderCurve: 'continuous',
              boxShadow: theme.scheme === 'light'
                ? '0px 10px 28px rgba(99, 102, 241, 0.40)'
                : '0px 10px 28px rgba(129, 140, 248, 0.40)',
            },
          ]}
        >
          <Text style={[theme.type.body.buttonLg, styles.saveText]}>{t('common.save')}</Text>
        </LinearGradient>
      </Pressable>
      {existing ? <Button title={t('common.delete')} variant="danger" onPress={confirmDelete} style={styles.deleteBtn} /> : null}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: PRESSED_OPACITY }]}
      >
        <Text style={[theme.type.body.buttonGhost, { color: c.textSecondary }]}>{t('common.cancel')}</Text>
      </Pressable>
    </View>
  );
}

export default function RecurringScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useI18n();
  const { signed } = useFormatters();
  const { recurringRules, categories, accounts, skipRecurringOccurrence, unskipRecurringOccurrence } = useDataStore(
    useShallow((s) => ({
      recurringRules: s.recurringRules, categories: s.categories, accounts: s.accounts,
      skipRecurringOccurrence: s.skipRecurringOccurrence, unskipRecurringOccurrence: s.unskipRecurringOccurrence,
    })),
  );

  const [formMode, setFormMode] = useState<{ open: boolean; id?: string }>({ open: false });

  // The screen scroll view lives in <Screen>, so measure this full-height
  // wrapper: its bottom edge shrinks with the window under Android's
  // adjustResize, and the hook only pads the part the keyboard actually covers.
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const keyboardInset = useKeyboardInset(containerRef);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const keepInputAboveKeyboard = useKeepFocusedInputAboveKeyboard(scrollRef);

  const c = theme.colors;
  const today = startOfDayISO(new Date());

  const categoryById = (id: string) => categories.find((cat) => cat.id === id);
  const accountById = (id: string) => accounts.find((a) => a.id === id);

  const editing = formMode.id ? recurringRules.find((r) => r.id === formMode.id) : undefined;

  const openForm = (id?: string) => setFormMode({ open: true, id });
  const closeForm = () => setFormMode({ open: false });

  return (
    <View ref={containerRef} style={styles.flex}>
      <Screen
        scrollRef={scrollRef}
        style={{ paddingTop: SCROLL_TOP, paddingHorizontal: theme.spacing.inset, paddingBottom: SCROLL_BOTTOM + keyboardInset }}
      >
        <View style={styles.header}>
          <Text style={[theme.type.display.screenTitle, { color: c.text }]}>{t('recurring.title')}</Text>
          <Pressable
            onPress={() => (formMode.open ? closeForm() : openForm())}
            accessibilityRole="button"
            accessibilityLabel={formMode.open ? t('common.close') : t('recurring.add')}
            style={({ pressed }) => [
              styles.headerAction,
              {
                borderColor: c.border,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                backgroundColor: c.surface,
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <Ionicons name={formMode.open ? 'close' : 'add'} size={22} color={c.accent} />
          </Pressable>
        </View>

        {formMode.open ? (
          <RuleForm key={editing?.id ?? 'new'} existing={editing} onClose={closeForm} onInputFocus={keepInputAboveKeyboard} />
        ) : (
          <>
            {recurringRules.length === 0 ? (
              <EmptyState
                icon="repeat-outline"
                title={t('recurring.emptyTitle')}
                body={t('recurring.emptyBody')}
                action={{ label: t('recurring.add'), onPress: () => openForm() }}
              />
            ) : (
              <>
                <SectionTitle title={t('recurring.rules')} action={t('recurring.add')} onAction={() => openForm()} />
                {recurringRules.map((rule) => {
                  const category = categoryById(rule.categoryId);
                  const account = accountById(rule.accountId);
                  const queue = rule.isActive ? queueFor(rule, today) : [];
                  const title = rule.note || (category?.nameKey ? t(category.nameKey as never) : category?.name ?? t('recurring.title'));
                  return (
                    <View
                      key={rule.id}
                      style={[
                        styles.ruleCard,
                        {
                          backgroundColor: c.surface,
                          borderColor: c.border,
                          borderRadius: theme.radii.card,
                          borderCurve: 'continuous',
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => openForm(rule.id)}
                        hitSlop={ROW_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityLabel={title}
                        style={({ pressed }) => [styles.ruleRow, pressed && { opacity: PRESSED_OPACITY }]}
                      >
                        {category ? <CategoryIcon icon={category.icon} color={category.color} badgeSize={RULE_BADGE_SIZE} /> : null}
                        <View style={styles.flex}>
                          <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{title}</Text>
                          <Text style={[theme.type.body.rowSubtitleMd, styles.ruleSubtitle, { color: c.textSecondary }]}>
                            {t(FREQUENCY_LABEL_KEY[rule.frequency])}
                            {account ? ` · ${account.name}` : ''}
                            {' · '}
                            {t('recurring.nextOn', { date: nextUnskippedDueDate(rule) })}
                          </Text>
                        </View>
                        <Text style={[theme.type.body.rowAmountLg, { color: rule.type === 'income' ? c.income : c.expense }]}>
                          {signed(rule.type === 'income' ? rule.amount : -rule.amount)}
                        </Text>
                      </Pressable>

                      <View style={[styles.queue, { borderTopColor: c.border }]}>
                        <Text style={[theme.type.body.captionQueue, styles.queueCaption, { color: c.textSecondary }]}>
                          {t('recurring.upcoming')}
                        </Text>
                        {queue.length === 0 ? (
                          <Text style={[theme.type.body.small, { color: c.textSecondary }]}>{t('recurring.emptyUpcoming')}</Text>
                        ) : (
                          queue.map(({ date, skipped }, i) => (
                            <View
                              key={date}
                              style={[
                                styles.queueRow,
                                i > 0 && { borderTopWidth: 1, borderTopColor: c.border },
                              ]}
                            >
                              {/* Announced when a row turns to "Skipped" and back, so the skip is heard as well as seen. */}
                              <Text
                                accessibilityLiveRegion="polite"
                                style={[theme.type.body.rowSubtitleMd, tabularNums, { color: c.textSecondary }]}
                              >
                                {t('recurring.dueOn', { date })}
                                {skipped ? ` · ${t('recurring.skipped')}` : ''}
                              </Text>
                              {skipped ? (
                                <QueueLink
                                  label={t('recurring.undo')}
                                  date={date}
                                  onPress={() => unskipRecurringOccurrence(rule.id, date)}
                                />
                              ) : (
                                <QueueLink
                                  label={t('recurring.skip')}
                                  date={date}
                                  onPress={() => skipRecurringOccurrence(rule.id, date)}
                                />
                              )}
                            </View>
                          ))
                        )}
                      </View>
                    </View>
                  );
                })}
              </>
            )}
            <Button title={t('common.close')} variant="ghost" onPress={() => router.back()} style={styles.close} />
          </>
        )}
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  // list
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  /** The queue's 4 below plus the card's 6 = the prototype's 10 bottom inset. */
  ruleCard: { marginBottom: 12, paddingBottom: 6, borderWidth: 1 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  ruleSubtitle: { marginTop: 1 },
  queue: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  queueCaption: { marginBottom: 2, textTransform: 'uppercase' },
  queueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  flex: { flex: 1 },
  close: { marginTop: 8 },
  // form (the prototype's own margins; the form has no container gap)
  formTitle: { marginTop: FORM_TITLE_TOP, marginBottom: 12, marginLeft: 2 },
  segRow: { flexDirection: 'row', gap: 8 },
  seg: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  amountCard: { marginTop: 12, borderWidth: 1, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 12, alignItems: 'center' },
  bigInput: { width: '100%', paddingVertical: 0, textAlign: 'center' },
  amountCur: { marginTop: 8 },
  fieldError: { marginTop: 4 },
  /** 16 above, 9 below, 2 left (`.label`); the role supplies 12 / 700 / 0.3. */
  label: { marginTop: 16, marginBottom: 9, marginLeft: 2, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1 },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, paddingLeft: 14, borderWidth: 1 },
  noteInput: { flex: 1, minHeight: NOTE_INPUT_MIN_HEIGHT, paddingRight: 14, paddingVertical: 12 },
  saveWrap: { marginTop: 20 },
  saveBtn: { height: 54, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF' },
  deleteBtn: { marginTop: 12 },
  cancelBtn: { marginTop: 8, height: 50, alignItems: 'center', justifyContent: 'center' },
});
