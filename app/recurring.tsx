import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, Pressable, StyleSheet, Text, TextInput, View,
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
import { upcomingOccurrences } from '@/domain/recurring';
import { RecurringFrequency, RecurringRule, TransactionType } from '@/domain/types';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';

const FREQUENCIES: RecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

const FREQUENCY_LABEL_KEY = {
  daily: 'recurring.daily',
  weekly: 'recurring.weekly',
  monthly: 'recurring.monthly',
  yearly: 'recurring.yearly',
} as const;

/** Occurrences shown per rule in the scheduled queue. */
const QUEUE_SIZE = 3;

/* Prototype (prototype-recurring-modal.html) radii — not in theme tokens. */
const RULE_RADIUS = 24; // .rulecard
const AMOUNT_RADIUS = 22; // .amount
const SEG_RADIUS = 16; // .seg div
const FIELD_RADIUS = 18; // .field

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

/** A rule's not-yet-posted occurrences, starting from its next due date. */
function queueFor(rule: RecurringRule, today: string): string[] {
  return upcomingOccurrences(rule, today, QUEUE_SIZE);
}

function RuleForm({ existing, onClose }: { existing?: RecurringRule; onClose: () => void }) {
  const { theme } = useTheme();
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

  return (
    <View style={{ gap: 12 }}>
      <Text style={[styles.formTitle, { color: c.text }]}>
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
                style={{
                  color: on ? tint : c.textSecondary,
                  fontSize: theme.type.legacy.caption,
                  fontWeight: on ? '700' : '600',
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View
        style={[
          styles.amountCard,
          {
            backgroundColor: c.surface,
            borderColor: errors.amount ? c.danger : c.border,
            borderRadius: AMOUNT_RADIUS,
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
          style={[styles.bigInput, { color: c.text }]}
        />
        <Text style={[styles.amountCur, { color: c.textSecondary }, tabularNums]}>
          {useSettingsStore.getState().settings.currency}
        </Text>
      </View>
      {errors.amount ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.amount}</Text>
      ) : null}
      {amount !== null ? (
        <Text style={[{ color: c.textSecondary, fontSize: theme.type.legacy.caption }, tabularNums]}>
          ≈ {money(toMinor(amountInput, useSettingsStore.getState().settings.currency) ?? 0)}
        </Text>
      ) : null}

      <Text style={[styles.label, { color: c.textSecondary }]}>{t('common.category')}</Text>
      <View style={styles.chips}>
        {visibleCategories.map((cat) => (
          <Pressable
            key={cat.id}
            onPress={() => { setCategoryId(cat.id); clearErrors(); }}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={cat.nameKey ? t(cat.nameKey as never) : cat.name}
            accessibilityState={{ selected: categoryId === cat.id }}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: categoryId === cat.id ? cat.color : c.border,
                backgroundColor: categoryId === cat.id ? `${cat.color}22` : c.surface,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <CategoryIcon icon={cat.icon} color={cat.color} size={16} bare />
            <Text style={{ color: c.text, fontSize: theme.type.legacy.caption, fontWeight: '600', marginLeft: 7 }}>
              {cat.nameKey ? t(cat.nameKey as never) : cat.name}
            </Text>
          </Pressable>
        ))}
      </View>
      {errors.category ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.category}</Text>
      ) : null}

      <Text style={[styles.label, { color: c.textSecondary }]}>{t('common.account')}</Text>
      <View style={styles.chips}>
        {accounts.map((a) => (
          <Pressable
            key={a.id}
            onPress={() => { setAccountId(a.id); clearErrors(); }}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={a.name}
            accessibilityState={{ selected: accountId === a.id }}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: accountId === a.id ? c.accent : c.border,
                backgroundColor: accountId === a.id ? c.accentSoft : c.surface,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <Text
              style={{
                color: accountId === a.id ? c.accent : c.text,
                fontSize: theme.type.legacy.caption,
                fontWeight: accountId === a.id ? '700' : '600',
              }}
            >
              {a.name}
            </Text>
          </Pressable>
        ))}
      </View>
      {errors.account ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.account}</Text>
      ) : null}

      <Text style={[styles.label, { color: c.textSecondary }]}>{t('recurring.frequency')}</Text>
      <View style={styles.chips}>
        {FREQUENCIES.map((f) => (
          <Pressable
            key={f}
            onPress={() => setFrequency(f)}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t(FREQUENCY_LABEL_KEY[f])}
            accessibilityState={{ selected: frequency === f }}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: frequency === f ? c.accent : c.border,
                backgroundColor: frequency === f ? c.accentSoft : c.surface,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <Text
              style={{
                color: frequency === f ? c.accent : c.text,
                fontSize: theme.type.legacy.caption,
                fontWeight: frequency === f ? '700' : '600',
              }}
            >
              {t(FREQUENCY_LABEL_KEY[f])}
            </Text>
          </Pressable>
        ))}
      </View>

      <DateField label={t('recurring.startDate')} value={startDate} onChange={(v) => { setStartDate(v); clearErrors(); }} />

      {errors.date ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.date}</Text>
      ) : null}

      <TextInput
        value={note}
        onChangeText={(v) => { setNote(v); clearErrors(); }}
        placeholder={t('common.note')}
        placeholderTextColor={c.textSecondary}
        style={[
          styles.input,
          {
            color: c.text,
            borderColor: c.border,
            backgroundColor: c.surface,
            borderRadius: FIELD_RADIUS,
            borderCurve: 'continuous',
          },
        ]}
      />

      <Pressable
        onPress={save}
        accessibilityRole="button"
        style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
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
          <Text style={styles.saveText}>{t('common.save')}</Text>
        </LinearGradient>
      </Pressable>
      {existing ? <Button title={t('common.delete')} variant="danger" onPress={confirmDelete} /> : null}
      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: PRESSED_OPACITY }]}
      >
        <Text style={[styles.cancelText, { color: c.textSecondary }]}>{t('common.cancel')}</Text>
      </Pressable>
    </View>
  );
}

export default function RecurringScreen() {
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useI18n();
  const { signed } = useFormatters();
  const { recurringRules, categories, accounts, skipRecurringOccurrence } = useDataStore(
    useShallow((s) => ({
      recurringRules: s.recurringRules, categories: s.categories, accounts: s.accounts,
      skipRecurringOccurrence: s.skipRecurringOccurrence,
    })),
  );

  const [formMode, setFormMode] = useState<{ open: boolean; id?: string }>({ open: false });

  // The screen scroll view lives in <Screen>, so measure this full-height
  // wrapper: its bottom edge shrinks with the window under Android's
  // adjustResize, and the hook only pads the part the keyboard actually covers.
  const containerRef = useRef<React.ComponentRef<typeof View>>(null);
  const keyboardInset = useKeyboardInset(containerRef);

  const c = theme.colors;
  const today = startOfDayISO(new Date());

  const categoryById = (id: string) => categories.find((cat) => cat.id === id);
  const accountById = (id: string) => accounts.find((a) => a.id === id);

  const editing = formMode.id ? recurringRules.find((r) => r.id === formMode.id) : undefined;

  const openForm = (id?: string) => setFormMode({ open: true, id });
  const closeForm = () => setFormMode({ open: false });

  return (
    <View ref={containerRef} style={styles.flex}>
      <Screen style={{ paddingBottom: theme.spacing.md + keyboardInset }}>
        <View style={styles.header}>
          <Text style={[styles.headerTitle, { color: c.text, fontSize: theme.type.legacy.title }]}>{t('recurring.title')}</Text>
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
            <Ionicons name={formMode.open ? 'close' : 'add'} size={20} color={c.accent} />
          </Pressable>
        </View>

        {formMode.open ? (
          <RuleForm key={editing?.id ?? 'new'} existing={editing} onClose={closeForm} />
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
                  return (
                    <View
                      key={rule.id}
                      style={[
                        styles.ruleCard,
                        {
                          backgroundColor: c.surface,
                          borderColor: c.border,
                          borderRadius: RULE_RADIUS,
                          borderCurve: 'continuous',
                        },
                      ]}
                    >
                      <Pressable
                        onPress={() => openForm(rule.id)}
                        hitSlop={ROW_HIT_SLOP}
                        accessibilityRole="button"
                        accessibilityLabel={rule.note || (category?.nameKey ? t(category.nameKey as never) : category?.name ?? t('recurring.title'))}
                        style={({ pressed }) => [styles.ruleRow, pressed && { opacity: PRESSED_OPACITY }]}
                      >
                        {category ? <CategoryIcon icon={category.icon} color={category.color} /> : null}
                        <View style={styles.flex}>
                          <Text style={{ color: c.text, fontSize: theme.type.legacy.body, fontWeight: '600' }}>
                            {rule.note || (category?.nameKey ? t(category.nameKey as never) : category?.name ?? t('recurring.title'))}
                          </Text>
                          <Text style={{ color: c.textSecondary, fontSize: theme.type.legacy.caption, fontWeight: '500' }}>
                            {t(FREQUENCY_LABEL_KEY[rule.frequency])}
                            {account ? ` · ${account.name}` : ''}
                            {' · '}
                            {t('recurring.nextOn', { date: rule.nextDueDate })}
                          </Text>
                        </View>
                        <Text
                          style={{
                            color: rule.type === 'income' ? c.income : c.expense,
                            fontSize: theme.type.legacy.body,
                            fontWeight: '700',
                            ...tabularNums,
                          }}
                        >
                          {signed(rule.type === 'income' ? rule.amount : -rule.amount)}
                        </Text>
                      </Pressable>

                      <View style={[styles.queue, { borderTopColor: c.border }]}>
                        <Text style={[styles.queueCaption, { color: c.textSecondary }]}>
                          {t('recurring.upcoming')}
                        </Text>
                        {queue.length === 0 ? (
                          <Text style={{ color: c.textSecondary, fontSize: theme.type.legacy.caption }}>{t('recurring.emptyUpcoming')}</Text>
                        ) : (
                          queue.map((date, i) => (
                            <View
                              key={date}
                              style={[
                                styles.queueRow,
                                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.border },
                              ]}
                            >
                              <Text style={{ color: c.textSecondary, fontSize: theme.type.legacy.caption, fontWeight: '500', ...tabularNums }}>
                                {t('recurring.dueOn', { date })}
                              </Text>
                              <Pressable
                                onPress={() => skipRecurringOccurrence(rule.id, date)}
                                accessibilityRole="button"
                                accessibilityLabel={`${t('recurring.skip')} ${date}`}
                                hitSlop={TEXT_HIT_SLOP}
                                style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
                              >
                                <Text style={{ color: c.accent, fontSize: theme.type.legacy.caption, fontWeight: '700' }}>
                                  {t('recurring.skip')}
                                </Text>
                              </Pressable>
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  headerTitle: { fontWeight: '800', letterSpacing: -1 },
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  ruleCard: { marginBottom: 12, borderWidth: StyleSheet.hairlineWidth },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  queue: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 },
  queueCaption: { fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', marginBottom: 2 },
  queueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  flex: { flex: 1 },
  formTitle: { fontSize: 15, fontWeight: '700', marginLeft: 2 },
  segRow: { flexDirection: 'row', gap: 8 },
  seg: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  amountCard: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingTop: 16, paddingBottom: 12, alignItems: 'center' },
  bigInput: { fontSize: 44, fontWeight: '800', letterSpacing: -2, textAlign: 'center', paddingVertical: 0, width: '100%' },
  amountCur: { fontSize: 11, fontWeight: '700', letterSpacing: 1.2, marginTop: 8 },
  input: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, fontWeight: '600' },
  label: { marginTop: 16, marginBottom: 9, marginLeft: 2, fontSize: 12, fontWeight: '700', letterSpacing: 0.3 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderWidth: StyleSheet.hairlineWidth },
  saveBtn: { height: 54, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.2 },
  cancelBtn: { height: 50, alignItems: 'center', justifyContent: 'center' },
  cancelText: { fontSize: 15, fontWeight: '600' },
  close: { marginTop: 8 },
});
