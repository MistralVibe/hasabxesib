import React, { useMemo, useRef, useState } from 'react';
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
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
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, ICON_HIT_SLOP, PRESSED_OPACITY } from '@/components/ui/press';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';

/**
 * Prototype fidelity (prototype-transaction-modal.html): selected segments use
 * deepened fills (--expFill/--incFill) so the white label keeps contrast in
 * both themes — the semantic type colors are too light for white text in dark.
 */
const SEGMENT_FILL_DARK: Record<TransactionType, string> = {
  expense: '#E11D48',
  income: '#047857',
};

/** Light theme uses the prototype's --expFill/--incFill (one notch deeper). */
const SEGMENT_FILL_LIGHT: Record<TransactionType, string> = {
  expense: '#BE123C',
  income: '#047857',
};

/** Save glow — the modal's only gradient gets the prototype's grad1-based shadow. */
const SAVE_SHADOW = '0px 12px 30px rgba(79, 70, 229, 0.42)';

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
  const { money, currency } = useFormatters();
  const { accounts, categories, transactions, balanceOf, addTransaction, updateTransaction, removeTransaction } = useDataStore(
    useShallow((s) => ({
      accounts: s.accounts,
      categories: s.categories,
      transactions: s.transactions,
      balanceOf: s.balanceOf,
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
  const typeColor = type === 'income' ? c.income : c.expense;
  const selectedAccount = accounts.find((a) => a.id === accountId);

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
    const cur = useSettingsStore.getState().settings.currency;
    const minorUnits = toMinor(amountInput, cur);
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
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 26 + keyboardInset }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* header */}
        <View style={styles.headRow}>
          <Text style={[styles.title, { color: c.text }]}>
            {existing ? t('transactions.edit') : t('transactions.add')}
          </Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [
              styles.closeBtn,
              {
                backgroundColor: c.surface,
                borderColor: c.border,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <Ionicons name="close" size={18} color={c.textSecondary} />
          </Pressable>
        </View>

        {/* type segmented control */}
        <View style={{ marginTop: 18 }}>
          <SegmentedControl
            options={[
              { value: 'expense', label: t('common.expense'), icon: 'arrow-down' },
              { value: 'income', label: t('common.income'), icon: 'arrow-up' },
            ]}
            value={type}
            onChange={(v) => { setType(v); setCategoryId(undefined); clearErrors(); }}
            getColor={(v) => (theme.scheme === 'dark' ? SEGMENT_FILL_DARK[v] : SEGMENT_FILL_LIGHT[v])}
          />
        </View>

        {/* amount hero — borderless, centered, large type */}
        <View style={styles.hero}>
          <Text style={[styles.currencyCaption, { color: c.textSecondary }]}>{currency}</Text>
          <TextInput
            value={amountInput}
            onChangeText={(v) => { setAmountInput(v); clearErrors(); }}
            placeholder={t('transactions.amountPlaceholder')}
            placeholderTextColor={c.textSecondary}
            keyboardType="decimal-pad"
            autoFocus={!existing}
            cursorColor={typeColor}
            selectionColor={typeColor}
            style={[
              styles.heroInput,
              { color: c.text },
              tabularNums,
              errors.amount
                ? { borderWidth: 1, borderColor: c.danger, borderRadius: theme.radii.lg, borderCurve: 'continuous', paddingHorizontal: 18 }
                : null,
            ]}
          />
          {selectedAccount ? (
            <Text accessibilityLiveRegion="polite" style={[styles.avail, { color: c.textSecondary }, tabularNums]}>
              {t('transactions.ofAvailable', { amount: money(balanceOf(selectedAccount.id)) })}
            </Text>
          ) : null}
          {errors.amount ? (
            <Text accessibilityLiveRegion="polite" style={[styles.heroError, { color: c.danger }]}>{errors.amount}</Text>
          ) : null}
          {amount !== null ? (
            <Text style={[styles.heroHint, { color: c.textSecondary }, tabularNums]}>
              ≈ {money(toMinor(amountInput, useSettingsStore.getState().settings.currency) ?? 0)}
            </Text>
          ) : null}
        </View>

        {/* category chips */}
        <View style={styles.section}>
          <Text style={[styles.caption, { color: c.textSecondary }]}>{t('common.category')}</Text>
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
                <View
                  style={[styles.dot, { backgroundColor: cat.color, borderRadius: 4.5, borderCurve: 'continuous' }]}
                />
                <Text style={[styles.chipText, { color: c.text }]}>
                  {cat.nameKey ? categoryLabel(cat) : cat.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {errors.category ? (
            <Text accessibilityLiveRegion="polite" style={[styles.fieldError, { color: c.danger }]}>{errors.category}</Text>
          ) : null}
        </View>

        {/* account chips */}
        <View style={styles.section}>
          <Text style={[styles.caption, { color: c.textSecondary }]}>{t('common.account')}</Text>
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
                <Text style={[styles.chipText, { color: c.text }]}>{a.name}</Text>
              </Pressable>
            ))}
          </View>
          {errors.account ? (
            <Text accessibilityLiveRegion="polite" style={[styles.fieldError, { color: c.danger }]}>{errors.account}</Text>
          ) : null}
        </View>

        {/* note */}
        <TextInput
          value={note}
          onChangeText={(v) => { setNote(v); clearErrors(); }}
          placeholder={t('transactions.notePlaceholder')}
          placeholderTextColor={c.textSecondary}
          style={[styles.input, { color: c.text, backgroundColor: c.surface, borderColor: c.border, borderRadius: 18, borderCurve: 'continuous' }]}
        />

        {/* date */}
        <View style={{ marginTop: 26 }}>
          <DateField value={date} onChange={setDate} />
        </View>

        {errors.general ? (
          <Text accessibilityLiveRegion="polite" style={[styles.generalError, { color: c.danger }]}>{errors.general}</Text>
        ) : null}

        {/* actions — Save is the modal's only gradient */}
        <View style={styles.actions}>
          <Pressable
            onPress={save}
            accessibilityRole="button"
            accessibilityLabel={t('common.save')}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                boxShadow: SAVE_SHADOW,
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <LinearGradient
              colors={[c.accent, c.accent2]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={[styles.saveGradient, { borderRadius: theme.radii.full, borderCurve: 'continuous' }]}
            >
              <Text style={styles.saveText}>{t('common.save')}</Text>
            </LinearGradient>
          </Pressable>
          {existing ? <Button title={t('common.delete')} variant="danger" onPress={confirmDelete} /> : null}
          <Button title={t('common.cancel')} variant="ghost" onPress={() => router.back()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scrollContent: { paddingHorizontal: 22, paddingTop: 8 },
  headRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  hero: { marginTop: 26, alignItems: 'center' },
  currencyCaption: { fontSize: 12, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  heroInput: {
    marginTop: 6,
    fontSize: 50,
    fontWeight: '800',
    letterSpacing: -2,
    textAlign: 'center',
    paddingVertical: 4,
    minWidth: 180,
  },
  avail: { marginTop: 10, fontSize: 13, fontWeight: '600' },
  heroError: { marginTop: 8, fontSize: 13, fontWeight: '600', textAlign: 'center' },
  heroHint: { marginTop: 6, fontSize: 13, textAlign: 'center' },
  section: { marginTop: 26 },
  caption: { fontSize: 13, fontWeight: '600', marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1.5 },
  dot: { width: 9, height: 9 },
  chipText: { fontSize: 14, fontWeight: '600', marginLeft: 7 },
  fieldError: { marginTop: 8, fontSize: 13, fontWeight: '600' },
  input: { marginTop: 26, minHeight: 54, paddingHorizontal: 16, paddingVertical: 14, fontSize: 15, borderWidth: StyleSheet.hairlineWidth },
  generalError: { marginTop: 18, fontSize: 16 },
  actions: { marginTop: 30, gap: 10 },
  saveBtn: { overflow: 'hidden' },
  saveGradient: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', letterSpacing: 0.2 },
});
