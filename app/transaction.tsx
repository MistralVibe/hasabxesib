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
import { CHIP_HIT_SLOP, ICON_HIT_SLOP, PRESSED_OPACITY } from '@/components/ui/press';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';
import { useKeepFocusedInputAboveKeyboard } from '@/hooks/useKeepFocusedInputAboveKeyboard';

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

/**
 * The scroll content grows to the full screen so the actions block can be
 * pinned to the bottom (`marginTop: 'auto'`, the prototype's `.actions`)
 * when the form is shorter than the screen; it still scrolls when it is not.
 * The 26 is the prototype's bottom padding under the Cancel button.
 */
const SCROLL_BOTTOM_PADDING = 26;

/**
 * Bottom padding of the scroll content: the prototype's 26 plus whatever the
 * keyboard covers, so a focused field is never hidden behind it.
 */
export function scrollBottomPadding(keyboardInset: number): number {
  return SCROLL_BOTTOM_PADDING + Math.max(0, keyboardInset);
}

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
  const keepInputAboveKeyboard = useKeepFocusedInputAboveKeyboard(scrollRef);
  // The note's bordered row is the field the user has to see; the input inside it is one text line tall.
  const noteFieldRef = useRef<React.ComponentRef<typeof View>>(null);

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
        contentContainerStyle={[styles.scrollContent, { paddingBottom: scrollBottomPadding(keyboardInset) }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* header */}
        <View style={styles.headRow}>
          <Text style={[theme.type.display.sheetTitle, { color: c.text }]}>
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
        <View style={{ marginTop: theme.spacing.inset }}>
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

        {/* amount hero — borderless, centered, large type; the line box is the prototype's 50px (line-height 1) */}
        <View style={styles.hero}>
          <Text style={[theme.type.body.captionKicker, styles.currencyCaption, { color: c.textSecondary }]}>{currency}</Text>
          <TextInput
            value={amountInput}
            onChangeText={(v) => { setAmountInput(v); clearErrors(); }}
            placeholder={t('transactions.amountPlaceholder')}
            placeholderTextColor={c.textSecondary}
            keyboardType="decimal-pad"
            autoFocus={!existing}
            onFocus={() => keepInputAboveKeyboard()}
            cursorColor={typeColor}
            selectionColor={typeColor}
            style={[
              theme.type.display.amountInputLg,
              styles.heroInput,
              { color: c.text },
              errors.amount
                ? { borderWidth: 1, borderColor: c.danger, borderRadius: theme.radii.lg, borderCurve: 'continuous', paddingHorizontal: theme.spacing.inset }
                : null,
            ]}
          />
          {selectedAccount ? (
            <Text accessibilityLiveRegion="polite" style={[theme.type.body.label, styles.avail, { color: c.textSecondary }]}>
              {t('transactions.ofAvailable', { amount: money(balanceOf(selectedAccount.id)) })}
            </Text>
          ) : null}
          {errors.amount ? (
            <Text accessibilityLiveRegion="polite" style={[theme.type.body.label, styles.heroError, { color: c.danger }]}>{errors.amount}</Text>
          ) : null}
          {amount !== null ? (
            <Text style={[theme.type.body.small, styles.heroHint, { color: c.textSecondary }]}>
              ≈ {money(toMinor(amountInput, useSettingsStore.getState().settings.currency) ?? 0)}
            </Text>
          ) : null}
        </View>

        {/* category chips */}
        <View style={styles.section}>
          <Text style={[theme.type.body.label, styles.caption, { color: c.textSecondary }]}>{t('common.category')}</Text>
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
                <Text style={[categoryId === cat.id ? theme.type.body.chipLabelSelected : theme.type.body.chipLabel, styles.chipText, { color: c.text }]}>
                  {cat.nameKey ? categoryLabel(cat) : cat.name}
                </Text>
              </Pressable>
            ))}
          </View>
          {errors.category ? (
            <Text accessibilityLiveRegion="polite" style={[theme.type.body.label, styles.fieldError, { color: c.danger }]}>{errors.category}</Text>
          ) : null}
        </View>

        {/* account chips */}
        <View style={styles.section}>
          <Text style={[theme.type.body.label, styles.caption, { color: c.textSecondary }]}>{t('common.account')}</Text>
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
                <Text style={[theme.type.body.chipLabel, { color: c.text }]}>{a.name}</Text>
              </Pressable>
            ))}
          </View>
          {errors.account ? (
            <Text accessibilityLiveRegion="polite" style={[theme.type.body.label, styles.fieldError, { color: c.danger }]}>{errors.account}</Text>
          ) : null}
        </View>

        {/* note — the prototype's `.field`: a leading icon, a 12 gap, then the text */}
        <View
          ref={noteFieldRef}
          style={[
            styles.fieldRow,
            {
              marginTop: theme.spacing.xxl,
              paddingHorizontal: theme.spacing.md,
              borderRadius: theme.radii.field,
              borderCurve: 'continuous',
              backgroundColor: c.surface,
              borderColor: c.border,
            },
          ]}
        >
          <Ionicons name="reorder-three-outline" size={18} color={c.textSecondary} />
          <TextInput
            value={note}
            onChangeText={(v) => { setNote(v); clearErrors(); }}
            onFocus={() => keepInputAboveKeyboard(noteFieldRef.current)}
            placeholder={t('transactions.notePlaceholder')}
            placeholderTextColor={c.textSecondary}
            accessibilityLabel={t('transactions.notePlaceholder')}
            style={[theme.type.body.fieldInput, styles.fieldInput, { color: c.text }]}
          />
        </View>

        {/* date — the prototype's `.field`: 26 above */}
        <View style={{ marginTop: theme.spacing.xxl }}>
          <DateField value={date} onChange={setDate} />
        </View>

        {errors.general ? (
          <Text accessibilityLiveRegion="polite" style={[theme.type.body.bodyLg, styles.generalError, { color: c.danger }]}>{errors.general}</Text>
        ) : null}

        {/* actions — Save is the modal's only gradient; pinned to the bottom when the form fits (prototype `.actions`) */}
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
              <Text style={[theme.type.body.buttonXl, styles.saveText]}>{t('common.save')}</Text>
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
  // grows to fill the screen so `.actions` (marginTop: 'auto') can pin to the bottom
  scrollContent: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 8 },
  headRow: { marginTop: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  hero: { marginTop: 26, alignItems: 'center' },
  currencyCaption: { textTransform: 'uppercase', letterSpacing: 1.4 },
  heroInput: {
    marginTop: 6,
    textAlign: 'center',
    minWidth: 180,
    // no vertical padding: the role's 50px line box is the prototype's box
    paddingVertical: 0,
  },
  avail: { marginTop: 10 },
  heroError: { marginTop: 8, textAlign: 'center' },
  heroHint: { marginTop: 6, textAlign: 'center' },
  section: { marginTop: 26 },
  caption: { marginBottom: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 44, paddingHorizontal: 16, paddingVertical: 8, borderWidth: 1.5 },
  dot: { width: 9, height: 9 },
  // category chips only: the gap after the colour dot (account chips have no dot, so no margin)
  chipText: { marginLeft: 7 },
  fieldError: { marginTop: 8 },
  // the prototype's `.field` (note): 54 tall, 16 inset, radius 18, 1px edge, icon-to-text gap 12
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingVertical: 14,
    borderWidth: 1,
  },
  fieldInput: { flex: 1, paddingVertical: 0 },
  generalError: { marginTop: 18 },
  // prototype `.actions`: margin-top auto + padding-top 30, 10 between buttons
  actions: { marginTop: 'auto', paddingTop: 30, gap: 10 },
  saveBtn: { overflow: 'hidden' },
  saveGradient: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#FFFFFF' },
});
