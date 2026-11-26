import React, { useState } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { tabularNums } from '@/components/ui/tabular';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP, TEXT_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { Toggle } from '@/components/ui/Toggle';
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

const BAND_RADIUS = 36;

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
  const isDark = theme.scheme === 'dark';
  // The prototype's surface2 — a quiet inset surface for segments/chips inside cards.
  const surface2 = isDark ? '#1B2140' : '#F4F4FE';
  // Sky colors are fixed by the gradient, so the band owns its own palette (as on Home).
  const onSky = isDark ? '#F1F0FF' : '#171935';
  const onSkyMuted = isDark ? 'rgba(241,240,255,0.66)' : 'rgba(23,25,53,0.62)';
  const auroraA = isDark ? 'rgba(129,140,248,0.35)' : 'rgba(99,102,241,0.22)';
  const auroraB = isDark ? 'rgba(192,132,252,0.30)' : 'rgba(168,85,247,0.18)';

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

  // Segmented control with the prototype's live-preview look: the selected
  // segment is filled with the accent gradient.
  const segmented = (options: { value: string; label: string }[], current: string, onChange: (v: string) => void) => (
    <View style={[styles.seg, { backgroundColor: surface2, borderColor: c.border }]}>
      {options.map((o) => {
        const selected = current === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            hitSlop={CHIP_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={o.label}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.segItem,
              { borderRadius: theme.radii.full, borderCurve: 'continuous', opacity: pressed ? PRESSED_OPACITY : 1 },
            ]}
          >
            {selected ? (
              <LinearGradient
                colors={[c.accent, c.accent2]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.segOn, { borderRadius: theme.radii.full, borderCurve: 'continuous' }]}
              >
                <Text style={styles.segTextOn}>{o.label}</Text>
              </LinearGradient>
            ) : (
              <Text style={[styles.segText, { color: c.textSecondary }]}>{o.label}</Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );

  const optionRow = (options: { value: string; label: string }[], current: string, onChange: (v: string) => void) => (
    <View style={styles.chips}>
      {options.map((o) => {
        const selected = current === o.value;
        return (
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
                borderColor: selected ? c.accent : c.border,
                backgroundColor: selected ? c.accentSoft : surface2,
                borderRadius: theme.radii.full,
                borderCurve: 'continuous',
                opacity: pressed ? PRESSED_OPACITY : 1,
              },
            ]}
          >
            <Text
              style={{
                color: selected ? c.accent : c.text,
                fontSize: 14,
                fontWeight: selected ? '700' : '600',
                ...tabularNums,
              }}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const dataButton = (
    label: string,
    icon: React.ComponentProps<typeof Ionicons>['name'],
    onPress: () => void,
    disabled: boolean,
  ) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.dataBtn,
        {
          backgroundColor: c.accentSoft,
          borderRadius: theme.radii.full,
          borderCurve: 'continuous',
          opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={17} color={c.accent} />
      <Text style={[styles.dataBtnText, { color: c.accent }]}>{label}</Text>
    </Pressable>
  );

  return (
    <Screen style={styles.screen} background={c.skyGradient[0]}>
      <LinearGradient
        colors={theme.colors.skyGradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={styles.band}
      >
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', auroraA, 'transparent']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={[styles.aurora, styles.auroraA]}
        />
        <LinearGradient
          pointerEvents="none"
          colors={['transparent', auroraB, 'transparent']}
          start={{ x: 0, y: 1 }}
          end={{ x: 0, y: 0 }}
          style={[styles.aurora, styles.auroraB]}
        />
        <Text accessibilityRole="header" style={[styles.bandTitle, { color: onSky }]}>
          {t('settings.title')}
        </Text>
        <Text style={[styles.bandSub, { color: onSkyMuted }]}>{t('settings.subtitle')}</Text>
      </LinearGradient>

      <View style={styles.content}>
        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.appearance')}</Text>
        <Card style={styles.card}>
          <Text style={[styles.cap, { color: c.textSecondary }]}>{t('settings.theme')}</Text>
          {segmented(
            [
              { value: 'system', label: t('settings.themeSystem') },
              { value: 'light', label: t('settings.themeLight') },
              { value: 'dark', label: t('settings.themeDark') },
            ],
            mode,
            (v) => setMode(v as ThemeMode),
          )}
          <Text style={[styles.cap, styles.capGap, { color: c.textSecondary }]}>{t('settings.language')}</Text>
          {optionRow(
            [
              { value: 'en', label: 'English' },
              { value: 'ru', label: 'Русский' },
            ],
            language,
            (v) => setLanguage(v as Language),
          )}
          <Text style={[styles.currline, { color: c.textSecondary }]}>
            {t('settings.currencyDisplay')}:{' '}
            <Text style={[styles.currlineValue, tabularNums, { color: c.text }]}>
              {currency} ({money(0)})
            </Text>
          </Text>
        </Card>

        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.manage')}</Text>
        <Card style={[styles.card, styles.manageCard]}>
          <Pressable
            style={({ pressed }) => [styles.mrow, pressed && { opacity: PRESSED_OPACITY }]}
            onPress={() => router.push('/accounts')}
            hitSlop={ROW_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('settings.accounts')}
          >
            <Text style={[styles.rowTitle, { color: c.text }]}>{t('settings.accounts')}</Text>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Pressable>
          <View style={[styles.rowDivider, { borderTopColor: c.border }]} />
          <Pressable
            style={({ pressed }) => [styles.mrow, pressed && { opacity: PRESSED_OPACITY }]}
            onPress={() => router.push('/recurring')}
            hitSlop={ROW_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('settings.recurring')}
          >
            <Text style={[styles.rowTitle, { color: c.text }]}>{t('settings.recurring')}</Text>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Pressable>
        </Card>

        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.security')}</Text>
        <Card style={styles.card}>
          <View style={styles.srow}>
            <View style={styles.flex}>
              <Text style={[styles.rowTitle, { color: c.text }]}>{t('settings.appLock')}</Text>
              <Text style={[styles.rowSub, { color: c.textSecondary }]}>{t('settings.appLockBody')}</Text>
            </View>
            <Toggle value={settings.lockEnabled} onValueChange={toggleLock} accessibilityLabel={t('settings.appLock')} />
          </View>
        </Card>

        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.reminders')}</Text>
        <Card style={styles.card}>
          <View style={styles.srow}>
            <View style={styles.flex}>
              <Text style={[styles.rowTitle, { color: c.text }]}>{t('settings.dailyReminder')}</Text>
              <Text style={[styles.rowSub, { color: c.textSecondary }]}>{t('notifications.dailyReminderBody')}</Text>
            </View>
            <Toggle value={settings.reminderEnabled} onValueChange={toggleReminder} accessibilityLabel={t('settings.dailyReminder')} />
          </View>
          {settings.reminderEnabled ? (
            <View style={styles.reminderBlock}>
              <Text style={[styles.fieldLabel, { color: c.textSecondary }]}>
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
                      { color: c.text, borderColor: c.border, borderRadius: theme.radii.sm, borderCurve: 'continuous', backgroundColor: surface2 },
                    ]}
                  />
                  {timeDraft !== '' ? (
                    <Pressable
                      onPress={() => { setTimeDraft(''); }}
                      hitSlop={TEXT_HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={t('common.clear')}
                      style={({ pressed }) => (pressed ? { opacity: PRESSED_OPACITY } : null)}
                    >
                      <Ionicons name="close" size={18} color={c.textSecondary} />
                    </Pressable>
                  ) : null}
                  <Text style={[styles.hint, { color: c.textSecondary }]}>{t('settings.reminderTimeHint')}</Text>
                </>
              ) : null}
            </View>
          ) : null}
        </Card>

        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.data')}</Text>
        <Card style={styles.card}>
          <View style={styles.datacol}>
            {dataButton(busy === 'csv' ? '…' : t('settings.exportCsv'), 'document-text-outline', doExportCsv, busy === 'csv')}
            {dataButton(busy === 'json' ? '…' : t('settings.exportJson'), 'cloud-download-outline', doExportJson, busy === 'json')}
            <View style={[styles.importSep, { borderTopColor: c.border }]} />
            {dataButton(t('settings.importJson'), 'cloud-upload-outline', doImport, false)}
            <Text style={[styles.warn, { color: c.warning }]}>{t('settings.importConfirmBody')}</Text>
          </View>
        </Card>

        <Text style={[styles.sect, { color: c.textSecondary }]}>{t('settings.about')}</Text>
        <Card style={styles.card}>
          <View style={styles.aboutRow}>
            <View style={styles.flex}>
              <Text style={[styles.aboutName, { color: c.text }]}>HasabXesib</Text>
              <Text style={[styles.aboutVersion, tabularNums, { color: c.textSecondary }]}>
                {t('settings.version', { version: Constants.expoConfig?.version ?? '1.0.0' })}
              </Text>
            </View>
            <View
              style={[
                styles.leaf,
                { backgroundColor: c.accentSoft, borderRadius: theme.radii.full, borderCurve: 'continuous' },
              ]}
            >
              <Ionicons name="add-circle-outline" size={20} color={c.accent} />
            </View>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 0 },

  // — dusk header band —
  band: {
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 24,
    borderBottomLeftRadius: BAND_RADIUS,
    borderBottomRightRadius: BAND_RADIUS,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes: wide gradient bands bleeding past the band's edges, fading
  // to transparent at both ends (a radial glow would need blur — banned, ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 280, top: -140, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 240, bottom: -110, transform: [{ rotate: '9deg' }] },
  bandTitle: { fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  bandSub: { fontSize: 13, fontWeight: '600', marginTop: 4 },

  // — sections: caption titles outside the cards —
  content: { paddingHorizontal: 18, paddingBottom: 96 },
  sect: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 10,
  },

  // — cards —
  card: { borderRadius: 24, borderCurve: 'continuous', paddingHorizontal: 18, paddingVertical: 16 },
  manageCard: { paddingHorizontal: 16, paddingVertical: 6 },
  cap: { fontSize: 13, fontWeight: '600' },
  capGap: { marginTop: 16 },
  currline: { fontSize: 13, marginTop: 14 },
  currlineValue: { fontWeight: '700' },

  // — segmented control (live-preview: selected segment filled) —
  seg: {
    flexDirection: 'row',
    marginTop: 8,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 4,
    borderRadius: 9999,
    borderCurve: 'continuous',
  },
  segItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  segOn: { alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  segText: { fontSize: 14, fontWeight: '600', textAlign: 'center' },
  segTextOn: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  // — chips (language + reminder times) —
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: { paddingHorizontal: 16, paddingVertical: 11, minHeight: 44, borderWidth: StyleSheet.hairlineWidth },

  // — manage rows —
  mrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 15,
    minHeight: 52,
  },
  rowDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 3, lineHeight: 18 },

  // — setting rows with a caption + switch —
  srow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },

  // — reminder block (t31) —
  reminderBlock: { marginTop: 12, gap: 10 },
  fieldLabel: { fontSize: 13, fontWeight: '600' },
  timeInput: {
    alignSelf: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontWeight: '700',
    ...tabularNums,
  },
  hint: { fontSize: 13, marginTop: 2 },

  // — data buttons (import visually separated, destructive-replace warning) —
  datacol: { gap: 10 },
  dataBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    paddingVertical: 13,
    paddingHorizontal: 18,
  },
  dataBtnText: { fontSize: 15, fontWeight: '700' },
  importSep: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 4, paddingTop: 14 },
  warn: { fontSize: 12.5, fontWeight: '600', marginTop: 8, marginHorizontal: 4, lineHeight: 17 },

  // — about —
  aboutRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  aboutName: { fontSize: 16, fontWeight: '700' },
  aboutVersion: { fontSize: 13, marginTop: 2 },
  leaf: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
});
