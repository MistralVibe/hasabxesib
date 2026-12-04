import React, { useRef, useState } from 'react';
import {
  Alert, Pressable, ScrollView, StyleProp, StyleSheet, Text, TextInput, View, ViewStyle,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useFormatters } from '@/hooks/useFormatters';
import { toMinor, minorToInputString, formatAmount } from '@/domain/money';
import { startOfDayISO } from '@/domain/dates';
import { Account } from '@/domain/types';
import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { EmptyState } from '@/components/ui/EmptyState';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, DOT_HIT_SLOP, ICON_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP } from '@/components/ui/press';
import { useKeyboardInset } from '@/hooks/useKeyboardInset';

type Mode = 'list' | 'editor' | 'transfer';

/** Validation messages, each rendered next to the field it belongs to. */
type FormErrors = {
  name?: string;
  opening?: string;
  accounts?: string;
  amount?: string;
  /** Errors reported by the store that have no single offending field. */
  general?: string;
};

const ACCOUNT_TYPES = ['cash', 'card', 'bank'] as const;
const ACCOUNT_ICONS: Record<string, string> = { cash: 'cash', card: 'card', bank: 'business' };
const ACCOUNT_COLORS = ['#4ADE80', '#818CF8', '#F59E0B', '#EC4879', '#14B8A6'];

/** Primary action pill — accent→accent2 gradient (prototype .pill.grad). */
function GradientPill({
  title, onPress, disabled = false, style,
}: { title: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.flex,
        { opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1 },
        style,
      ]}
    >
      <LinearGradient
        colors={[c.accent, c.accent2]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.pill, { boxShadow: `0px 8px 22px ${c.accent}61` }]}
      >
        <Text style={[styles.pillText, { color: '#FFFFFF' }]}>{title}</Text>
      </LinearGradient>
    </Pressable>
  );
}

/** Quiet secondary pill — surface + hairline (prototype .pill.surf). */
function SurfacePill({
  title, onPress, disabled = false, style,
}: { title: string; onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.pill,
        {
          backgroundColor: c.surface,
          borderColor: c.border,
          borderWidth: StyleSheet.hairlineWidth,
          opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1,
        },
        style,
      ]}
    >
      <Text style={[styles.pillText, { color: c.text }]}>{title}</Text>
    </Pressable>
  );
}

/** Tertiary pill — borderless, muted text (prototype .pill.ghost). */
function GhostPill({
  title, onPress, style,
}: { title: string; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.pill, { opacity: pressed ? PRESSED_OPACITY : 1 }, style]}
    >
      <Text style={[styles.pillText, { color: c.textSecondary }]}>{title}</Text>
    </Pressable>
  );
}

export default function AccountsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { money, currency, locale } = useFormatters();
  const router = useRouter();
  const { accounts, transactions, transfers, balanceOf, totalBalance, addAccount, updateAccount, removeAccount, reassignAndDeleteAccount, addTransfer } = useDataStore(
    useShallow((s) => ({
      accounts: s.accounts, transactions: s.transactions, transfers: s.transfers,
      balanceOf: s.balanceOf, totalBalance: s.totalBalance, addAccount: s.addAccount,
      updateAccount: s.updateAccount, removeAccount: s.removeAccount,
      reassignAndDeleteAccount: s.reassignAndDeleteAccount, addTransfer: s.addTransfer,
    })),
  );

  const c = theme.colors;
  const [mode, setMode] = useState<Mode>('list');
  const [editing, setEditing] = useState<Account | null>(null);
  const [name, setName] = useState('');
  const [type, setType] = useState<(typeof ACCOUNT_TYPES)[number]>('cash');
  const [color, setColor] = useState(ACCOUNT_COLORS[0]);
  const [opening, setOpening] = useState('');
  const [fromId, setFromId] = useState<string | undefined>(accounts[0]?.id);
  const [toId, setToId] = useState<string | undefined>(accounts[1]?.id);
  const [amount, setAmount] = useState('');
  const [tNote, setTNote] = useState('');
  const [tDate, setTDate] = useState(startOfDayISO(new Date()));
  const [errors, setErrors] = useState<FormErrors>({});

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const keyboardInset = useKeyboardInset(scrollRef);

  /** Drop stale messages as soon as the user edits anything. */
  const clearErrors = () => setErrors((prev) => (Object.keys(prev).length === 0 ? prev : {}));

  const resetEditor = () => {
    setEditing(null); setName(''); setType('cash'); setColor(ACCOUNT_COLORS[0]); setOpening(''); setErrors({});
  };

  const openAdd = () => { resetEditor(); setMode('editor'); };
  const openEdit = (a: Account) => {
    setEditing(a); setName(a.name); setType(a.type); setColor(a.color);
    setOpening(a.openingBalance ? minorToInputString(a.openingBalance, useSettingsStore.getState().settings.currency) : '');
    setMode('editor'); setErrors({});
  };

  const saveAccount = () => {
    const trimmed = name.trim();
    const openingMinor = opening.trim() ? toMinor(opening, currency) : 0;
    if (!trimmed || (opening.trim() && openingMinor === null)) {
      setErrors({
        name: trimmed ? undefined : t('errors.required'),
        opening: opening.trim() && openingMinor === null ? t('errors.invalidAmount') : undefined,
      });
      return;
    }
    setErrors({});
    if (editing) {
      updateAccount(editing.id, { name: trimmed, type, color, openingBalance: openingMinor ?? 0 });
    } else {
      addAccount({ name: trimmed, type, icon: ACCOUNT_ICONS[type], color, openingBalance: openingMinor ?? 0, isArchived: false });
    }
    resetEditor();
    setMode('list');
  };

  const confirmDelete = (a: Account) => {
    const others = accounts.filter((x) => x.id !== a.id);
    const buttons: { text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }[] = [
      { text: t('common.cancel'), style: 'cancel' },
    ];
    if (others.length > 0) {
      buttons.push({
        text: t('accounts.reassignDelete'),
        onPress: () => {
          // Reassign everything to the first other account, then delete.
          reassignAndDeleteAccount(a.id, others[0].id);
          if (mode === 'editor' && editing?.id === a.id) { resetEditor(); setMode('list'); }
        },
      });
    }
    buttons.push({
      text: t('common.delete'), style: 'destructive',
      onPress: () => {
        const result = removeAccount(a.id);
        if (!result.ok) Alert.alert(t('common.error'), t(`errors.${result.error}` as never));
      },
    });
    Alert.alert(t('accounts.deleteTitle'), t('accounts.deleteBody'), buttons);
  };

  const saveTransfer = () => {
    const minor = toMinor(amount, currency);
    let accountsError: string | undefined;
    if (!fromId || !toId) accountsError = t('transactions.selectAccount');
    else if (fromId === toId) accountsError = t('accounts.sameAccount');
    setErrors({
      accounts: accountsError,
      amount: minor === null || minor <= 0 ? t('errors.invalidAmount') : undefined,
    });
    if (!fromId || !toId || fromId === toId) return;
    if (minor === null || minor <= 0) return;
    const result = addTransfer({ fromAccountId: fromId, toAccountId: toId, amount: minor, note: tNote, date: tDate });
    if (!result.ok) { setErrors({ general: t(`errors.${result.error}` as never) }); return; }
    setMode('list'); setAmount(''); setTNote(''); setErrors({});
    Alert.alert(t('accounts.transferSavedTitle'), t('accounts.transferSaved'));
  };

  const renderAccountChip = (a: Account, selected: boolean, onSelect: () => void) => (
    <Pressable
      key={a.id}
      onPress={onSelect}
      hitSlop={CHIP_HIT_SLOP}
      accessibilityRole="button"
      accessibilityLabel={a.name}
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        {
          borderColor: selected ? c.accent : c.border,
          backgroundColor: selected ? c.accentSoft : c.surfaceElevated,
          opacity: pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <View style={[styles.chipDot, { backgroundColor: a.color }]} />
      <Text style={{ color: selected ? c.accent : c.text, fontSize: 14, fontWeight: selected ? '700' : '600' }}>{a.name}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 26 + keyboardInset }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: c.text }]}>{t('accounts.title')}</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => [styles.closeBtn, { opacity: pressed ? PRESSED_OPACITY : 1 }]}
          >
            <Ionicons name="close" size={22} color={c.text} />
          </Pressable>
        </View>

        {mode === 'list' ? (
          <>
            <View style={[styles.totalCard, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Text style={[styles.cardCaption, { color: c.textSecondary }]}>{t('accounts.totalBalance')}</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[styles.totalBig, { color: c.text }]}
              >
                <Text style={[styles.totalCur, { color: c.textSecondary }]}>{currency} </Text>
                {formatAmount(totalBalance(), currency, locale)}
              </Text>
            </View>
            {accounts.length === 0 ? (
              <EmptyState icon="cash-outline" title={t('accounts.emptyTitle')} body={t('accounts.emptyBody')} />
            ) : (
              <View style={[styles.group, { backgroundColor: c.surface, borderColor: c.border }]}>
                {accounts.map((a, index) => {
                  const hasActivity =
                    transactions.some((tx) => tx.accountId === a.id) ||
                    transfers.some((tr) => tr.fromAccountId === a.id || tr.toAccountId === a.id);
                  const isLast = index === accounts.length - 1;
                  return (
                    <Pressable
                      key={a.id}
                      onPress={() => openEdit(a)}
                      onLongPress={() => hasActivity && confirmDelete(a)}
                      hitSlop={ROW_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`${a.name}, ${money(balanceOf(a.id))}`}
                      style={({ pressed }) => [
                        styles.row,
                        !isLast && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border },
                        pressed && { opacity: PRESSED_OPACITY },
                      ]}
                    >
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: `${a.color}24`,
                            borderRadius: theme.radii.full,
                            borderCurve: 'continuous',
                          },
                        ]}
                      >
                        <Ionicons name={a.icon as never} size={20} color={a.color} />
                      </View>
                      <View style={styles.flex}>
                        <Text numberOfLines={1} style={[styles.rowName, { color: c.text }]}>{a.name}</Text>
                        <Text style={[styles.rowType, { color: c.textSecondary }]}>
                          {t(`accounts.type${a.type[0].toUpperCase()}${a.type.slice(1)}` as never)}
                        </Text>
                      </View>
                      <Text style={[styles.rowAmount, { color: c.text }]}>
                        {formatAmount(balanceOf(a.id), currency, locale)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <View style={styles.buttonRow}>
              <GradientPill title={t('accounts.add')} onPress={openAdd} />
              <SurfacePill
                title={t('accounts.transfer')}
                onPress={() => { setMode('transfer'); setErrors({}); }}
                disabled={accounts.length < 2}
              />
            </View>
          </>
        ) : mode === 'editor' ? (
          <View style={[styles.formCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.formTitle, { color: c.text }]}>
              {editing ? t('accounts.edit') : t('accounts.add')}
            </Text>
            <TextInput
              value={name} onChangeText={(v) => { setName(v); clearErrors(); }}
              placeholder={t('accounts.namePlaceholder')} placeholderTextColor={c.textSecondary}
              style={[styles.field, {
                color: c.text,
                borderColor: errors.name ? c.danger : c.border,
                backgroundColor: c.surfaceElevated,
              }]}
            />
            {errors.name ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.name}</Text>
            ) : null}
            <Text style={[styles.flabel, { color: c.textSecondary }]}>{t('accounts.type')}</Text>
            <View style={styles.chips}>
              {ACCOUNT_TYPES.map((opt) => {
                const selected = type === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => setType(opt)}
                    hitSlop={CHIP_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={t(`accounts.type${opt[0].toUpperCase()}${opt.slice(1)}` as never)}
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.chip,
                      {
                        borderColor: selected ? c.accent : c.border,
                        backgroundColor: selected ? c.accentSoft : c.surfaceElevated,
                        opacity: pressed ? PRESSED_OPACITY : 1,
                      },
                    ]}
                  >
                    <Text style={{ color: selected ? c.accent : c.text, fontSize: 14, fontWeight: selected ? '700' : '600' }}>
                      {t(`accounts.type${opt[0].toUpperCase()}${opt.slice(1)}` as never)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.chips}>
              {ACCOUNT_COLORS.map((col, index) => (
                <Pressable
                  key={col}
                  onPress={() => setColor(col)}
                  hitSlop={DOT_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={`${t('accounts.color')} ${index + 1}`}
                  accessibilityState={{ selected: color === col }}
                  style={({ pressed }) => [
                    styles.colorDot,
                    {
                      backgroundColor: col,
                      borderColor: color === col ? c.text : 'transparent',
                      opacity: pressed ? PRESSED_OPACITY : 1,
                    },
                  ]}
                />
              ))}
            </View>
            <TextInput
              value={opening} onChangeText={(v) => { setOpening(v); clearErrors(); }}
              placeholder={`${t('accounts.initialBalance')} (${currency})`} placeholderTextColor={c.textSecondary}
              keyboardType="decimal-pad"
              style={[styles.field, {
                color: c.text,
                borderColor: errors.opening ? c.danger : c.border,
                backgroundColor: c.surfaceElevated,
              }]}
            />
            {errors.opening ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.opening}</Text>
            ) : null}
            {errors.general ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.body }}>{errors.general}</Text>
            ) : null}
            <View style={styles.buttonRow}>
              <GhostPill title={t('common.cancel')} onPress={() => { resetEditor(); setMode('list'); }} />
              <GradientPill title={t('common.save')} onPress={saveAccount} />
            </View>
            {editing ? (
              <Button title={t('common.delete')} variant="danger" onPress={() => confirmDelete(editing)} />
            ) : null}
          </View>
        ) : (
          <View style={[styles.formCard, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Text style={[styles.formTitle, { color: c.text }]}>{t('accounts.transferTitle')}</Text>
            <Text style={[styles.flabel, { color: c.textSecondary }]}>{t('accounts.from')}</Text>
            <View style={styles.chips}>
              {accounts.map((a) => renderAccountChip(a, fromId === a.id, () => { setFromId(a.id); clearErrors(); }))}
            </View>
            <Text style={[styles.flabel, { color: c.textSecondary }]}>{t('accounts.to')}</Text>
            <View style={styles.chips}>
              {accounts.filter((a) => a.id !== fromId).map((a) => renderAccountChip(a, toId === a.id, () => { setToId(a.id); clearErrors(); }))}
            </View>
            {errors.accounts ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption }}>{errors.accounts}</Text>
            ) : null}
            <TextInput
              value={amount} onChangeText={(v) => { setAmount(v); clearErrors(); }}
              placeholder={`${t('common.amount')} (${currency})`} placeholderTextColor={c.textSecondary}
              keyboardType="decimal-pad"
              style={[
                styles.amountInput,
                { color: c.text },
                errors.amount
                  ? { borderWidth: 1, borderColor: c.danger, borderRadius: theme.radii.lg, borderCurve: 'continuous', paddingHorizontal: 16 }
                  : null,
              ]}
            />
            <Text style={[styles.amountCur, { color: c.textSecondary }]}>{currency}</Text>
            {errors.amount ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.caption, textAlign: 'center' }}>{errors.amount}</Text>
            ) : null}
            {amount && toMinor(amount, currency) !== null ? (
              <Text style={[styles.hint, { color: c.textSecondary }]}>≈ {money(toMinor(amount, currency) ?? 0)}</Text>
            ) : null}
            <DateField label={t('common.date')} labelPlacement="inline" value={tDate} onChange={setTDate} />
            <View style={[styles.fieldWrap, { backgroundColor: c.surfaceElevated, borderColor: c.border }]}>
              <Ionicons name="document-text-outline" size={19} color={c.textSecondary} />
              <TextInput
                value={tNote} onChangeText={(v) => { setTNote(v); clearErrors(); }}
                placeholder={t('transactions.notePlaceholder')} placeholderTextColor={c.textSecondary}
                style={[styles.fieldInput, { color: c.text }]}
              />
            </View>
            {errors.general ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.legacy.body }}>{errors.general}</Text>
            ) : null}
            <View style={styles.buttonRow}>
              <GhostPill title={t('common.cancel')} onPress={() => setMode('list')} />
              <GradientPill title={t('common.save')} onPress={saveTransfer} />
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitle: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  closeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },

  // — total balance card (prototype .totalcard) —
  totalCard: {
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    borderCurve: 'continuous',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  cardCaption: { fontSize: 13, fontWeight: '600' },
  totalBig: { fontSize: 36, fontWeight: '800', letterSpacing: -1.5, marginTop: 3, ...tabularNums },
  totalCur: { fontSize: 13, fontWeight: '700', letterSpacing: 0.4 },

  // — one grouped surface, hairline rows (prototype .acclist/.acc) —
  group: {
    marginTop: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 22,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  badge: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  rowName: { fontSize: 16, fontWeight: '700' },
  rowType: { fontSize: 13, fontWeight: '600', marginTop: 1 },
  rowAmount: { fontSize: 16, fontWeight: '800', ...tabularNums },

  // — action pills (prototype .btnrow/.pill) —
  buttonRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  pill: {
    flex: 1,
    height: 48,
    borderRadius: 9999,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  pillText: { fontSize: 15, fontWeight: '700' },

  // — quiet form surface (prototype .formcard) —
  formCard: {
    marginTop: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 24,
    borderCurve: 'continuous',
    padding: 18,
    gap: 10,
  },
  formTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, marginBottom: 2 },
  flabel: { fontSize: 13, fontWeight: '600' },

  // — fields (prototype .field) —
  field: {
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    fontSize: 15,
    fontWeight: '600',
  },
  fieldWrap: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
  },
  fieldInput: { flex: 1, fontSize: 15, fontWeight: '600' },

  // — chips (prototype .chip: 44pt, dot, selected = accent) —
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 9999,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chipDot: { width: 8, height: 8, borderRadius: 9999, borderCurve: 'continuous' },
  colorDot: { width: 28, height: 28, borderRadius: 9999, borderCurve: 'continuous', borderWidth: 2 },

  // — borderless amount hero (prototype .amount) —
  amountInput: {
    fontSize: 46,
    fontWeight: '800',
    letterSpacing: -2,
    lineHeight: 52,
    textAlign: 'center',
    paddingVertical: 10,
    marginTop: 10,
    ...tabularNums,
  },
  amountCur: { fontSize: 12, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  hint: { fontSize: 13, textAlign: 'center', ...tabularNums },
});
