import React, { useRef, useState } from 'react';
import {
  Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n } from '@/i18n';
import { useShallow } from 'zustand/react/shallow';
import { useDataStore } from '@/stores/useDataStore';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useFormatters } from '@/hooks/useFormatters';
import { toMinor, minorToInputString } from '@/domain/money';
import { startOfDayISO } from '@/domain/dates';
import { Account } from '@/domain/types';
import { Button } from '@/components/ui/Button';
import { DateField } from '@/components/ui/DateField';
import { Card } from '@/components/ui/Card';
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
const ACCOUNT_COLORS = ['#4ADE80', '#818CF8', '#F59E0B', '#EC4899', '#14B8A6'];

export default function AccountsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { money } = useFormatters();
  const router = useRouter();
  const currency = useSettingsStore((s) => s.settings.currency);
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

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top', 'bottom']}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: theme.spacing.md, paddingBottom: theme.spacing.md + keyboardInset, gap: 12 }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.headerRow}>
          <Text style={{ color: c.text, fontSize: theme.type.heading, fontWeight: '800' }}>{t('accounts.title')}</Text>
          <Pressable
            onPress={() => router.back()}
            hitSlop={ICON_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
          >
            <Ionicons name="close" size={24} color={c.text} />
          </Pressable>
        </View>

        {mode === 'list' ? (
          <>
            <Card>
              <Text style={{ color: c.textSecondary, fontSize: theme.type.caption }}>{t('accounts.totalBalance')}</Text>
              <Text style={[{ color: c.text, fontSize: theme.type.heading, fontWeight: '800' }, tabularNums]}>{money(totalBalance())}</Text>
            </Card>
            {accounts.length === 0 ? (
              <EmptyState icon="cash-outline" title={t('accounts.emptyTitle')} body={t('accounts.emptyBody')} />
            ) : (
              accounts.map((a) => {
                const hasActivity =
                  transactions.some((tx) => tx.accountId === a.id) ||
                  transfers.some((tr) => tr.fromAccountId === a.id || tr.toAccountId === a.id);
                return (
                  <Pressable
                    key={a.id}
                    onPress={() => openEdit(a)}
                    onLongPress={() => hasActivity && confirmDelete(a)}
                    hitSlop={ROW_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={`${a.name}, ${money(balanceOf(a.id))}`}
                    style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
                  >
                    <Card style={styles.accountRow}>
                      <View style={[styles.badge, { backgroundColor: `${a.color}22`, borderRadius: theme.radii.full , borderCurve: 'continuous'}]}>
                        <Ionicons name={a.icon as never} size={20} color={a.color} />
                      </View>
                      <View style={styles.flex}>
                        <Text style={{ color: c.text, fontWeight: '700', fontSize: theme.type.body }}>{a.name}</Text>
                        <Text style={{ color: c.textSecondary, fontSize: theme.type.caption }}>
                          {t(`accounts.type${a.type[0].toUpperCase()}${a.type.slice(1)}` as never)}
                        </Text>
                      </View>
                      <Text style={[{ color: c.text, fontWeight: '800', fontSize: theme.type.body }, tabularNums]}>{money(balanceOf(a.id))}</Text>
                    </Card>
                  </Pressable>
                );
              })
            )}
            <View style={styles.buttonRow}>
              <Button title={t('accounts.add')} onPress={openAdd} style={styles.flex} />
              <Button
                title={t('accounts.transfer')}
                variant="secondary"
                onPress={() => { setMode('transfer'); setErrors({}); }}
                style={styles.flex}
                disabled={accounts.length < 2}
              />
            </View>
          </>
        ) : mode === 'editor' ? (
          <Card style={styles.editor}>
            <Text style={{ color: c.text, fontWeight: '800', fontSize: theme.type.heading, marginBottom: 8 }}>
              {editing ? t('accounts.edit') : t('accounts.add')}
            </Text>
            <TextInput
              value={name} onChangeText={(v) => { setName(v); clearErrors(); }}
              placeholder={t('accounts.namePlaceholder')} placeholderTextColor={c.textSecondary}
              style={[styles.input, { color: c.text, borderColor: errors.name ? c.danger : c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.background }]}
            />
            {errors.name ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.name}</Text>
            ) : null}
            <Text style={[styles.label, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('accounts.type')}</Text>
            <View style={styles.chips}>
              {ACCOUNT_TYPES.map((opt) => (
                <Pressable
                  key={opt}
                  onPress={() => setType(opt)}
                  hitSlop={CHIP_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={t(`accounts.type${opt[0].toUpperCase()}${opt.slice(1)}` as never)}
                  accessibilityState={{ selected: type === opt }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: type === opt ? c.accent : c.border,
                      backgroundColor: type === opt ? c.accentSoft : c.surface,
                      borderRadius: theme.radii.full,
                      borderCurve: 'continuous',
                      opacity: pressed ? PRESSED_OPACITY : 1,
                    },
                  ]}
                >
                  <Text style={{ color: c.text, fontSize: theme.type.caption }}>{t(`accounts.type${opt[0].toUpperCase()}${opt.slice(1)}` as never)}</Text>
                </Pressable>
              ))}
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
                      borderRadius: theme.radii.full,
                      borderCurve: 'continuous',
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
              style={[styles.input, { color: c.text, borderColor: errors.opening ? c.danger : c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.background }]}
            />
            {errors.opening ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.opening}</Text>
            ) : null}
            {errors.general ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.body }}>{errors.general}</Text>
            ) : null}
            <View style={styles.buttonRow}>
              <Button title={t('common.cancel')} variant="ghost" onPress={() => { resetEditor(); setMode('list'); }} style={styles.flex} />
              <Button title={t('common.save')} onPress={saveAccount} style={styles.flex} />
            </View>
            {editing ? (
              <Button title={t('common.delete')} variant="danger" onPress={() => confirmDelete(editing)} />
            ) : null}
          </Card>
        ) : (
          <Card style={styles.editor}>
            <Text style={{ color: c.text, fontWeight: '800', fontSize: theme.type.heading, marginBottom: 8 }}>{t('accounts.transferTitle')}</Text>
            <Text style={[styles.label, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('accounts.from')}</Text>
            <View style={styles.chips}>
              {accounts.map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => { setFromId(a.id); clearErrors(); }}
                  hitSlop={CHIP_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={a.name}
                  accessibilityState={{ selected: fromId === a.id }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: fromId === a.id ? c.accent : c.border,
                      backgroundColor: fromId === a.id ? c.accentSoft : c.surface,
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
            <Text style={[styles.label, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('accounts.to')}</Text>
            <View style={styles.chips}>
              {accounts.filter((a) => a.id !== fromId).map((a) => (
                <Pressable
                  key={a.id}
                  onPress={() => { setToId(a.id); clearErrors(); }}
                  hitSlop={CHIP_HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={a.name}
                  accessibilityState={{ selected: toId === a.id }}
                  style={({ pressed }) => [
                    styles.chip,
                    {
                      borderColor: toId === a.id ? c.accent : c.border,
                      backgroundColor: toId === a.id ? c.accentSoft : c.surface,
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
            {errors.accounts ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.accounts}</Text>
            ) : null}
            <TextInput
              value={amount} onChangeText={(v) => { setAmount(v); clearErrors(); }}
              placeholder={`${t('common.amount')} (${currency})`} placeholderTextColor={c.textSecondary}
              keyboardType="decimal-pad"
              style={[styles.input, { color: c.text, borderColor: errors.amount ? c.danger : c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.background }]}
            />
            {errors.amount ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.caption }}>{errors.amount}</Text>
            ) : null}
            {amount && toMinor(amount, currency) !== null ? (
              <Text style={[{ color: c.textSecondary, fontSize: theme.type.caption }, tabularNums]}>≈ {money(toMinor(amount, currency) ?? 0)}</Text>
            ) : null}
            <DateField label={t('common.date')} value={tDate} onChange={setTDate} />
            <TextInput
              value={tNote} onChangeText={(v) => { setTNote(v); clearErrors(); }}
              placeholder={t('transactions.notePlaceholder')} placeholderTextColor={c.textSecondary}
              style={[styles.input, { color: c.text, borderColor: c.border, borderRadius: theme.radii.md, borderCurve: 'continuous', backgroundColor: c.background }]}
            />
            {errors.general ? (
              <Text accessibilityLiveRegion="polite" style={{ color: c.danger, fontSize: theme.type.body }}>{errors.general}</Text>
            ) : null}
            <View style={styles.buttonRow}>
              <Button title={t('common.cancel')} variant="ghost" onPress={() => setMode('list')} style={styles.flex} />
              <Button title={t('common.save')} onPress={saveTransfer} style={styles.flex} />
            </View>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8, paddingVertical: 10 },
  badge: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  buttonRow: { flexDirection: 'row', gap: 12, marginTop: 8 },
  editor: { gap: 10 },
  input: { borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, paddingVertical: 10 },
  label: { fontWeight: '600', marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
  colorDot: { width: 28, height: 28, borderWidth: 2 },
});
