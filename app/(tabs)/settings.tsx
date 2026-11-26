import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { SectionTitle } from '@/components/ui/SectionTitle';
import { Button } from '@/components/ui/Button';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { useI18n, Language } from '@/i18n';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { ThemeMode } from '@/theme/tokens';
import { isLockAvailable } from '@/services/lock';
import { exportCsv, exportJsonBackup, importJsonBackup } from '@/services/backup';
import { scheduleNotification, cancelNotification, ensurePermissions } from '@/services/notifications';
import Constants from 'expo-constants';

/** Preset reminder times (24h "HH:MM"). Anything else is a custom time. */
const REMINDER_PRESETS = ['18:00', '20:00', '21:00'];

/** Parses "H:MM"/"HH:MM" into a 24h time, or null when it is not a real time. */
function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return { hour, minute };
}

export default function SettingsScreen() {
  const { theme, mode, setMode } = useTheme();
  const { t, language, setLanguage } = useI18n();
  const { money, currency } = useFormatters();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const reload = useDataStore((s) => s.reload);
  const c = theme.colors;

  const [busy, setBusy] = useState('');
  const router = useRouter();
  // Settings are loaded before the tabs mount (StartupGate), so the store is a
  // safe initial value for the editable draft.
  const [timeDraft, setTimeDraft] = useState(settings.reminderTime);
  const [customTimeOpen, setCustomTimeOpen] = useState(!REMINDER_PRESETS.includes(settings.reminderTime));
  const customTimeSelected = customTimeOpen || !REMINDER_PRESETS.includes(settings.reminderTime);

  const toggleLock = async (value: boolean) => {
    if (value) {
      const available = await isLockAvailable();
      if (!available) {
        Alert.alert(t('common.error'), t('errors.biometricUnavailable'));
        return;
      }
    }
    update('lockEnabled', value);
  };

  const toggleReminder = async (value: boolean) => {
    update('reminderEnabled', value);
    if (value) {
      const granted = await ensurePermissions();
      if (!granted) {
        Alert.alert(t('common.error'), t('errors.notificationsBlocked'));
        update('reminderEnabled', false);
        return;
      }
      const time = parseTime(settings.reminderTime) ?? { hour: 20, minute: 0 };
      await scheduleNotification({
        id: 'daily-reminder',
        title: t('notifications.dailyReminderTitle'),
        body: t('notifications.dailyReminderBody'),
        trigger: time,
      });
    } else {
      await cancelNotification('daily-reminder');
    }
  };

  const applyReminderTime = async (value: string) => {
    update('reminderTime', value);
    const time = parseTime(value);
    if (settings.reminderEnabled && time) {
      await scheduleNotification({
        id: 'daily-reminder',
        title: t('notifications.dailyReminderTitle'),
        body: t('notifications.dailyReminderBody'),
        trigger: time,
      });
    }
  };

  const choosePresetTime = (value: string) => {
    setTimeDraft(value);
    setCustomTimeOpen(false);
    void applyReminderTime(value);
  };

  const changeCustomTime = (text: string) => {
    setTimeDraft(text);
    // Only valid times are committed: the schedule must never be built from a
    // half-typed value, and the stored setting should stay schedulable.
    if (parseTime(text)) void applyReminderTime(text);
  };

  const doExportCsv = async () => {
    setBusy('csv');
    try {
      await exportCsv(currency);
    } catch {
      Alert.alert(t('common.error'), t('errors.exportFailed'));
    } finally {
      setBusy('');
    }
  };

  const doExportJson = async () => {
    setBusy('json');
    try {
      await exportJsonBackup();
    } catch {
      Alert.alert(t('common.error'), t('errors.exportFailed'));
    } finally {
      setBusy('');
    }
  };

  const doImport = async () => {
    // copyToCacheDirectory: false keeps the SAF content:// uri on Android — Expo Go's
    // file-permission service blocks reads of the picker's cache copy (on-device bug).
    // base64: true lets the web picker return content inline (ignored on native).
    const result = await DocumentPicker.getDocumentAsync({
      type: 'application/json',
      base64: true,
      copyToCacheDirectory: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    Alert.alert(t('settings.importConfirmTitle'), t('settings.importConfirmBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.apply'),
        onPress: async () => {
          const r = await importJsonBackup(asset);
          if (r.ok) {
            reload();
            Alert.alert(t('settings.importDoneTitle'), t('settings.importDoneBody'));
          } else {
            Alert.alert(t('common.error'), `${t('errors.importFailed')}: ${r.error}`);
          }
        },
      },
    ]);
  };

  const optionRow = (options: { value: string; label: string }[], current: string, onChange: (v: string) => void) => (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable
          key={o.value}
          onPress={() => onChange(o.value)}
          hitSlop={CHIP_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={o.label}
          accessibilityState={{ selected: current === o.value }}
          style={({ pressed }) => [
            styles.chip,
            {
              borderColor: current === o.value ? c.accent : c.border,
              backgroundColor: current === o.value ? c.accentSoft : c.surface,
              borderRadius: theme.radii.full,
              borderCurve: 'continuous',
              opacity: pressed ? PRESSED_OPACITY : 1,
            },
          ]}
        >
          <Text style={{ color: current === o.value ? c.accent : c.text, fontSize: theme.type.caption, fontWeight: '600' }}>{o.label}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <Screen>
      <Text style={[styles.title, { color: c.text, fontSize: theme.type.title }]}>{t('settings.title')}</Text>

      <SectionTitle title={t('settings.appearance')} />
      <Card style={styles.card}>
        <Text style={{ color: c.textSecondary, fontSize: theme.type.caption, marginBottom: 6 }}>{t('settings.theme')}</Text>
        {optionRow([
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ], mode, (v) => setMode(v as ThemeMode))}
        <Text style={{ color: c.textSecondary, fontSize: theme.type.caption, marginTop: 8, marginBottom: 8 }}>{t('settings.language')}</Text>
        {optionRow([
          { value: 'en', label: 'English' },
          { value: 'ru', label: 'Русский' },
        ], language, (v) => setLanguage(v as Language))}
        <Text style={[{ color: c.textSecondary, fontSize: theme.type.caption, marginTop: 8 }, tabularNums]}>
          {t('settings.currencyDisplay')}: {currency} ({money(0)})
        </Text>
      </Card>

      <SectionTitle title={t('settings.manage')} style={styles.gap} />
      <Card style={styles.card}>
        <Pressable
          style={({ pressed }) => [styles.rowBetween, styles.manageRow, pressed && { opacity: PRESSED_OPACITY }]}
          onPress={() => router.push('/accounts')}
          hitSlop={ROW_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('settings.accounts')}
        >
          <Text style={{ color: c.text, fontWeight: '600', fontSize: theme.type.body }}>{t('settings.accounts')}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
        </Pressable>
        <Pressable
          style={({ pressed }) => [styles.rowBetween, pressed && { opacity: PRESSED_OPACITY }]}
          onPress={() => router.push('/recurring')}
          hitSlop={ROW_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel={t('settings.recurring')}
        >
          <Text style={{ color: c.text, fontWeight: '600', fontSize: theme.type.body }}>{t('settings.recurring')}</Text>
          <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
        </Pressable>
      </Card>

      <SectionTitle title={t('settings.security')} style={styles.gap} />
      <Card style={[styles.card, styles.rowBetween]}>
        <View style={styles.flex}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: theme.type.body }}>{t('settings.appLock')}</Text>
          <Text style={{ color: c.textSecondary, fontSize: theme.type.caption }}>{t('settings.appLockBody')}</Text>
        </View>
        <Switch value={settings.lockEnabled} onValueChange={toggleLock} trackColor={{ true: c.accent }} />
      </Card>

      <SectionTitle title={t('settings.reminders')} style={styles.gap} />
      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={{ color: c.text, fontWeight: '600', fontSize: theme.type.body }}>{t('settings.dailyReminder')}</Text>
          <Switch value={settings.reminderEnabled} onValueChange={toggleReminder} trackColor={{ true: c.accent }} />
        </View>
        {settings.reminderEnabled ? (
          <View style={styles.reminderBlock}>
            <Text style={[styles.fieldLabel, { color: c.textSecondary, fontSize: theme.type.caption }]}>
              {t('settings.reminderTime')}
            </Text>
            {optionRow(
              [...REMINDER_PRESETS.map((preset) => ({ value: preset, label: preset })), { value: 'custom', label: t('settings.reminderTimeCustom') }],
              customTimeSelected ? 'custom' : settings.reminderTime,
              (v) => {
                if (v === 'custom') setCustomTimeOpen(true);
                else choosePresetTime(v);
              },
            )}
            {customTimeSelected ? (
              <>
                <TextInput
                  value={timeDraft}
                  onChangeText={changeCustomTime}
                  placeholder="HH:MM"
                  maxLength={5}
                  placeholderTextColor={c.textSecondary}
                  keyboardType="numbers-and-punctuation"
                  accessibilityLabel={t('settings.reminderTime')}
                  accessibilityHint={t('settings.reminderTimeHint')}
                  style={[
                    styles.timeInput,
                    { color: c.text, borderColor: c.border, borderRadius: theme.radii.sm, borderCurve: 'continuous', backgroundColor: c.background },
                  ]}
                />
                <Text style={[styles.hint, { color: c.textSecondary, fontSize: theme.type.caption }]}>{t('settings.reminderTimeHint')}</Text>
              </>
            ) : null}
          </View>
        ) : null}
      </Card>

      <SectionTitle title={t('settings.data')} style={styles.gap} />
      <Card style={styles.card}>
        <Button title={busy === 'csv' ? '…' : t('settings.exportCsv')} variant="secondary" onPress={doExportCsv} disabled={busy === 'csv'} style={styles.dataBtn} />
        <Button title={busy === 'json' ? '…' : t('settings.exportJson')} variant="secondary" onPress={doExportJson} disabled={busy === 'json'} style={styles.dataBtn} />
        <Button title={t('settings.importJson')} variant="secondary" onPress={doImport} style={styles.dataBtn} />
      </Card>

      <SectionTitle title={t('settings.about')} style={styles.gap} />
      <Card style={styles.card}>
        <Text style={{ color: c.text, fontWeight: '600', fontSize: theme.type.body }}>HasabXesib</Text>
        <Text style={{ color: c.textSecondary, fontSize: theme.type.caption }}>
          {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  manageRow: { marginBottom: 12 },
  title: { fontWeight: '800', marginBottom: 12 },
  card: { marginBottom: 8, gap: 4 },
  gap: { marginTop: 16 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: StyleSheet.hairlineWidth },
  timeInput: { alignSelf: 'flex-start', borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 6, fontWeight: '700' },
  reminderBlock: { marginTop: 8, gap: 8 },
  fieldLabel: { fontWeight: '600' },
  hint: { marginTop: 2 },
  dataBtn: { marginBottom: 8 },
});
