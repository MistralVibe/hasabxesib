import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useCategoryLabel } from '@/hooks/useCategoryLabel';
import { useDataStore } from '@/stores/useDataStore';
import { useShallow } from 'zustand/react/shallow';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useFormatters } from '@/hooks/useFormatters';
import { parseAmountInput, toMinor, minorToInputString } from '@/domain/money';
import { startOfDayISO } from '@/domain/dates';
import { TransactionType } from '@/domain/types';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { DateField } from '@/components/ui/DateField';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY } from '@/components/ui/press';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';

/** Validation messages, each rendered next to the field it belongs to. */
type FieldErrors = {
  amount?: string;
  category?: string;
  account?: string;
  /** Errors reported by the store that have no single offending field. */
  general?: string;
};

export default function TransactionModal() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const { theme } = useTheme();
  const { t } = useI18n();
  const categoryLabel = useCategoryLabel();
  const { money } = useFormatters();
  const { accounts, categories, transactions, addTransaction, updateTransaction, removeTransaction } = useDataStore(
    useShallow((s) => ({
      accounts: s.accounts,
      categories: s.categories,
      transactions: s.transactions,
      addTransaction: s.addTransaction,
      updateTransaction: s.updateTransaction,
      removeTransaction: s.removeTransaction,
    })),
  );

  const existing = id ? transactions.find((tx) => tx.id === id) : undefined;

  const [type, setType] = useState<TransactionType>(existing?.type ?? 'expense');
  const [amountInput, setAmountInput] = useState(existing ? minorToInputString(existing.amount, useSettingsStore.getState().settings.currency) : '');
  const [categoryId, setCategoryId] = useState<string | undefined>(existing?.categoryId);
  const [accountId, setAccountId] = useState<string | undefined>(existing?.accountId ?? accounts[0]?.id);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing?.date ?? startOfDayISO(new Date()));
  const [errors, setErrors] = useState<FieldErrors>({});

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keyboardInset = useKeyboardInset(scrollRef);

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
    const minorUnits = toMinor(amountInput, currency);
    if (minorUnits === null || minorUnits <= 0) { setErrors({ amount: t('errors.invalidAmount') }); return; }
    setErrors({});
    const input = { accountId, categoryId, type, amount: minorUnits, note, date };
    const result = existing ? updateTransaction(existing.id, input) : addTransaction(input);
    if (!result.ok) { setErrors({ general: t(`errors.${result.error}` as never) }); return; }
    router.back();
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert(t('transactions.deleteTitle'), t('transactions.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          removeTransaction(existing.id);
          router.back();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: theme.spacing.md, paddingBottom: theme.spacing.md + keyboardInset, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={{ color: c.text, fontSize: theme.type.heading, fontWeight: '800' }}>
          {existing ? t('transactions.edit') : t('transactions.add')}
        </Text>

        <SegmentedControl
          options={[
            { value: 'expense', label: t('common.expense') },
            { value: 'income', label: t('common.income') },
          ]}
          value={type}
          onChange={(v) => { setType(v); setCategoryId(undefined); clearErrors(); }}
          getColor={(v) => (v === 'income' ? c.income : c.expense)}
        />

        <TextInput
          value={amountInput}
          onChangeText={(v) => { setAmountInput(v); clearErrors(); }}
          placeholder={t('transactions.amountPlaceholder')}
          placeholderTextColor={c.textSecondary}
          keyboardType="decimal-pad"
          autoFocus={!existing}
          style={[styles.bigInput, { color: c.text, borderColor: errors.amount ? c.danger : c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', fontSize: theme.type.title }]}
        />
        {errors.amount ? (
          <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.amount}</Text>
        ) : null}
        {amount !== null ? (
          <Text style={[{ color: c.textSecondary, fontSize: theme.type.caption }, tabularNums]}>
            ≈ {money(toMinor(amountInput, useSettingsStore.getState().settings.currency) ?? 0)}
          </Text>
        ) : null}

        <Text style={[styles.label, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('common.category')}</Text>
        <View style={styles.chips}>
          {visibleCategories.map((cat) => (
            <Pressable
              key={cat.id}
              onPress={() => { setCategoryId(cat.id); clearErrors(); }}
              hitSlop={CHIP_HIT_SLOP}
              accessibilityRole="button"
              accessibilityLabel={cat.nameKey ? categoryLabel(cat) : cat.name}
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
              <CategoryIcon icon={cat.icon} color={cat.color} size={16} />
              <Text style={{ color: c.text, fontSize: theme.type.caption, marginLeft: 6 }}>
                {cat.nameKey ? categoryLabel(cat) : cat.name}
              </Text>
            </Pressable>
          ))}
        </View>
        {errors.category ? (
          <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.category}</Text>
        ) : null}

        <Text style={[styles.label, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('common.account')}</Text>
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
              <Text style={{ color: c.text, fontSize: theme.type.caption }}>{a.name}</Text>
            </Pressable>
          ))}
        </View>
        {errors.account ? (
          <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.account}</Text>
        ) : null}

        <TextInput
          value={note}
          onChangeText={(v) => { setNote(v); clearErrors(); }}
          placeholder={t('transactions.notePlaceholder')}
          placeholderTextColor={c.textSecondary}
          style={[styles.input, { color: c.text, borderColor: c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.surface }]}
        />
        <DateField label={t('common.date')} value={date} onChange={setDate} />

        {errors.general ? (
          <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.body }}>{errors.general}</Text>
        ) : null}

        <Button title={t('common.save')} onPress={save} />
        {existing ? <Button title={t('common.delete')} variant="danger" onPress={confirmDelete} /> : null}
        <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: { flex: 1, paddingVertical: 12, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth },
  bigInput: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingVertical: 14, fontWeight: '800', textAlign: 'center' },
  input: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 10 },
  label: { marginTop: 4, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
});
