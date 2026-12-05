import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Alert, Image, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Screen } from '@/components/ui/Screen';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { CHIP_HIT_SLOP, PRESSED_OPACITY, ROW_HIT_SLOP } from '@/components/ui/press';
import { useTheme } from '@/theme/ThemeProvider';
import { Toggle } from '@/components/ui/Toggle';
import { TimePickerSheet } from '@/components/ui/TimePicker';
import { useI18n, Language } from '@/i18n';
import { useSettingsStore } from '@/stores/useSettingsStore';
import { useDataStore } from '@/stores/useDataStore';
import { useFormatters } from '@/hooks/useFormatters';
import { formatTime, parseTime } from '@/domain/timeOfDay';
import { backupFileName } from '@/domain/backupFiles';
import { ThemeMode } from '@/theme/tokens';
import { isLockAvailable } from '@/services/lock';
import {
  exportCsv, exportJsonBackup, importJsonBackup, canShareFiles, latestBackupFile, shareFileCopy,
  BackupFileInfo,
} from '@/services/backup';
import { scheduleNotification, cancelNotification, ensurePermissions } from '@/services/notifications';
import Constants from 'expo-constants';

/** Preset reminder times (24h "HH:MM"). Anything else is a custom time, picked on the wheel sheet. */
const REMINDER_PRESETS = ['18:00', '20:00', '21:00'];

export default function SettingsScreen() {
  const { theme, mode, setMode } = useTheme();
  const { t, language, setLanguage } = useI18n();
  const { money, currency, locale } = useFormatters();
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const reload = useDataStore((s) => s.reload);
  const transactionCount = useDataStore((s) => s.transactions.length);
  const transferCount = useDataStore((s) => s.transfers.length);
  const removeAllTransactions = useDataStore((s) => s.removeAllTransactions);
  const restoreLastBackup = useDataStore((s) => s.restoreLastBackup);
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
  // A removal or a restore owns both rows while it runs: they do not answer.
  const activityBusy = busy === 'remove' || busy === 'restore';
  const router = useRouter();
  // The wheel sheet is open; the custom chip is selected while it is, and
  // stays selected afterwards while the stored time is not a preset.
  const [timePickerOpen, setTimePickerOpen] = useState(false);
  const customTimeSelected = timePickerOpen || !REMINDER_PRESETS.includes(settings.reminderTime);
  // The stored time shown on the custom chip when it is a valid time that is
  // not a preset, normalised to "HH:MM" (the old text field could store "7:30").
  const parsedReminderTime = REMINDER_PRESETS.includes(settings.reminderTime) ? null : parseTime(settings.reminderTime);
  const customTimeLabel = parsedReminderTime ? formatTime(parsedReminderTime.hour, parsedReminderTime.minute) : null;

  // The newest backup in the app's documents folder; the restore row is drawn
  // only while one exists. Checked when the screen opens (and comes back into
  // view) and after a removal or a restore.
  const [backupFile, setBackupFile] = useState<BackupFileInfo | null>(null);
  const refreshBackupFile = useCallback(() => {
    setBackupFile(latestBackupFile());
  }, []);
  useFocusEffect(refreshBackupFile);
  // The backup's date and time in the app's locale, as its name encodes them.
  const backupDate = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }),
    [locale],
  );

  // Cards: the Settings prototype's 24 radius, 1px edge and 16/18 padding (the
  // shared Card defaults to 22 and a hairline, so the screen sets its own).
  const cardStyle: StyleProp<ViewStyle> = [
    styles.card,
    { borderRadius: theme.radii.card, borderCurve: 'continuous', paddingHorizontal: theme.spacing.inset, paddingVertical: theme.spacing.md },
  ];
  const manageCardStyle: StyleProp<ViewStyle> = [
    styles.card,
    styles.manageCard,
    { borderRadius: theme.radii.card, borderCurve: 'continuous', paddingHorizontal: theme.spacing.md },
  ];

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
    void applyReminderTime(value);
  };

  const confirmCustomTime = (value: string) => {
    void applyReminderTime(value);
    setTimePickerOpen(false);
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
      await exportJsonBackup(t('settings.backupShareTitle'));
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
            Alert.alert(t('common.error'), t(`errors.${r.error}`));
          }
        },
      },
    ]);
  };

  // "3 transactions" / "1 transaction" and the same for transfers (ticket 00's rows).
  const transactionsText = (count: number) =>
    (count === 1 ? t('transactions.countOne') : t('transactions.count', { count }));
  const transfersText = (count: number) =>
    (count === 1 ? t('settings.transferCountOne') : t('settings.transferCount', { count }));

  // One confirmation names both counts and the file that is about to be saved.
  // The name is fixed here, so the name the user agrees to is the name written.
  const confirmRemoveAll = () => {
    const fileName = backupFileName(new Date());
    Alert.alert(
      t('settings.removeAllTitle'),
      t('settings.removeAllBody', {
        transactions: transactionsText(transactionCount),
        transfers: transfersText(transferCount),
        file: fileName,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.removeAllConfirm'),
          style: 'destructive',
          onPress: () => {
            void runRemoveAll(fileName);
          },
        },
      ],
    );
  };

  const runRemoveAll = async (fileName: string) => {
    setBusy('remove');
    try {
      const outcome = await removeAllTransactions(fileName);
      if (!outcome.ok) {
        Alert.alert(t('common.error'), t('settings.removeAllFailed'));
        return;
      }
      setBackupFile(latestBackupFile());
      // The share sheet is offered only where the device has one.
      const buttons: { text: string; onPress?: () => void }[] = [];
      if (await canShareFiles()) {
        const uri = outcome.uri;
        buttons.push({
          text: t('settings.shareCopy'),
          onPress: () => { void shareFileCopy(uri, t('settings.backupShareTitle')); },
        });
      }
      buttons.push({ text: t('common.ok') });
      Alert.alert(
        t('settings.removeAllDoneTitle'),
        t('settings.removeAllDoneBody', {
          transactions: transactionsText(outcome.transactions),
          transfers: transfersText(outcome.transfers),
          file: outcome.fileName,
        }),
        buttons,
      );
    } finally {
      setBusy('');
    }
  };

  const confirmRestore = () => {
    if (!backupFile) return;
    const date = backupDate.format(backupFile.date);
    Alert.alert(t('settings.restoreConfirmTitle'), t('settings.restoreConfirmBody', { date }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.apply'), onPress: () => { void runRestore(); } },
    ]);
  };

  const runRestore = async () => {
    setBusy('restore');
    try {
      const outcome = await restoreLastBackup();
      if (outcome.ok) {
        setBackupFile(latestBackupFile());
        Alert.alert(t('settings.importDoneTitle'), t('settings.importDoneBody'));
      } else {
        Alert.alert(t('common.error'), t(`errors.${outcome.error}`));
      }
    } finally {
      setBusy('');
    }
  };

  const optionRow = (
    options: { value: string; label: string }[],
    current: string,
    onChange: (v: string) => void,
    style?: StyleProp<ViewStyle>,
  ) => (
    <View style={[styles.chips, style]}>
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
              style={[
                selected ? theme.type.body.chipLabelSelected : theme.type.body.chipLabel,
                { color: selected ? c.accent : c.text },
              ]}
            >
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  // The prototype's data buttons: a centred label only, no leading icon.
  const dataButton = (title: string, onPress: () => void, disabled: boolean) => (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        styles.dataBtn,
        {
          backgroundColor: c.accentSoft,
          borderRadius: theme.radii.full,
          borderCurve: 'continuous',
          paddingHorizontal: theme.spacing.inset,
          opacity: disabled ? 0.5 : pressed ? PRESSED_OPACITY : 1,
        },
      ]}
    >
      <Text style={[theme.type.body.buttonLabel, { color: c.accent }]}>{disabled ? '…' : title}</Text>
    </Pressable>
  );

  return (
    <Screen style={styles.screen} background={c.background}>
      <LinearGradient
        colors={theme.colors.skyGradient}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[
          styles.band,
          {
            paddingBottom: theme.spacing.lg,
            borderBottomLeftRadius: theme.radii.band,
            borderBottomRightRadius: theme.radii.band,
          },
        ]}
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
        <Text accessibilityRole="header" style={[theme.type.display.screenTitle, { color: onSky }]}>
          {t('settings.title')}
        </Text>
        <Text style={[theme.type.body.label, { color: onSkyMuted, marginTop: theme.spacing.xs }]}>{t('settings.subtitle')}</Text>
      </LinearGradient>

      {/* 24 under the last card + the dock's own 14 margin = the prototype's 38 gap (the dock sits in flow). */}
      <View style={{ paddingHorizontal: theme.spacing.inset, paddingBottom: theme.spacing.lg }}>
        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.appearance')}</Text>
        <Card style={cardStyle}>
          <Text style={[theme.type.body.label, { color: c.textSecondary }]}>{t('settings.theme')}</Text>
          {/* Live preview of the theme: the shared segmented control in its compact size, the selected segment filled with the accent gradient. */}
          <View style={{ marginTop: theme.spacing.sm }}>
            <SegmentedControl
              size="compact"
              options={[
                { value: 'system', label: t('settings.themeSystem') },
                { value: 'light', label: t('settings.themeLight') },
                { value: 'dark', label: t('settings.themeDark') },
              ]}
              value={mode}
              onChange={(v) => setMode(v as ThemeMode)}
              trackColor={surface2}
              selectedGradient={[c.accent, c.accent2]}
            />
          </View>
          <Text style={[theme.type.body.label, { color: c.textSecondary, marginTop: theme.spacing.md }]}>
            {t('settings.language')}
          </Text>
          {optionRow(
            [
              { value: 'en', label: 'English' },
              { value: 'ru', label: 'Русский' },
            ],
            language,
            (v) => setLanguage(v as Language),
            { marginTop: theme.spacing.sm },
          )}
          <Text style={[theme.type.body.small, { color: c.textSecondary, marginTop: theme.spacing.dock }]}>
            {t('settings.currencyDisplay')}:{' '}
            <Text style={[theme.type.body.labelBold, { color: c.text }]}>{currency} ({money(0)})</Text>
          </Text>
        </Card>

        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.manage')}</Text>
        <Card style={manageCardStyle}>
          <Pressable
            style={({ pressed }) => [styles.mrow, pressed && { opacity: PRESSED_OPACITY }]}
            onPress={() => router.push('/accounts')}
            hitSlop={ROW_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('settings.accounts')}
          >
            <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{t('settings.accounts')}</Text>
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
            <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{t('settings.recurring')}</Text>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Pressable>
          <View style={[styles.rowDivider, { borderTopColor: c.border }]} />
          <Pressable
            style={({ pressed }) => [styles.mrow, pressed && { opacity: PRESSED_OPACITY }]}
            onPress={() => router.push('/categories')}
            hitSlop={ROW_HIT_SLOP}
            accessibilityRole="button"
            accessibilityLabel={t('settings.categories')}
          >
            <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{t('settings.categories')}</Text>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Pressable>
        </Card>

        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.security')}</Text>
        <Card style={cardStyle}>
          <View style={[styles.srow, { gap: theme.spacing.dock }]}>
            <View style={styles.flex}>
              <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{t('settings.appLock')}</Text>
              <Text style={[theme.type.body.rowSubtitleLg, styles.rowSub, { color: c.textSecondary }]}>{t('settings.appLockBody')}</Text>
            </View>
            <Toggle value={settings.lockEnabled} onValueChange={toggleLock} accessibilityLabel={t('settings.appLock')} />
          </View>
        </Card>

        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.reminders')}</Text>
        <Card style={cardStyle}>
          <View style={[styles.srow, { gap: theme.spacing.dock }]}>
            <View style={styles.flex}>
              <Text style={[theme.type.body.rowTitleLg, { color: c.text }]}>{t('settings.dailyReminder')}</Text>
              <Text style={[theme.type.body.rowSubtitleLg, styles.rowSub, { color: c.textSecondary }]}>{t('notifications.dailyReminderBody')}</Text>
            </View>
            <Toggle value={settings.reminderEnabled} onValueChange={toggleReminder} accessibilityLabel={t('settings.dailyReminder')} />
          </View>
          {settings.reminderEnabled ? (
            <View style={styles.reminderBlock}>
              <Text style={[theme.type.body.label, { color: c.textSecondary }]}>
                {t('settings.reminderTime')}
              </Text>
              {optionRow(
                [
                  ...REMINDER_PRESETS.map((preset) => ({ value: preset, label: preset })),
                  // A set custom time reads "Custom · 07:30" (user decision, 2026-12-05): the word stays
                  // so the chip is not mistaken for a preset and the way to change it stays visible.
                  {
                    value: 'custom',
                    label: customTimeLabel ? `${t('settings.reminderTimeCustom')} · ${customTimeLabel}` : t('settings.reminderTimeCustom'),
                  },
                ],
                customTimeSelected ? 'custom' : settings.reminderTime,
                (v) => {
                  if (v === 'custom') setTimePickerOpen(true);
                  else choosePresetTime(v);
                },
              )}
              <TimePickerSheet
                visible={timePickerOpen}
                value={settings.reminderTime}
                title={t('settings.reminderTimePickerTitle')}
                onCancel={() => setTimePickerOpen(false)}
                onConfirm={confirmCustomTime}
              />
            </View>
          ) : null}
        </Card>

        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.data')}</Text>
        <Card style={cardStyle}>
          <View style={styles.datacol}>
            {dataButton(t('settings.exportCsv'), doExportCsv, busy === 'csv')}
            {dataButton(t('settings.exportJson'), doExportJson, busy === 'json')}
            {/* 14 above the line (plus the 10 gap = the prototype's 24) and 14 below it. */}
            <View style={[styles.importSep, { borderTopColor: c.border, marginTop: theme.spacing.dock, paddingTop: theme.spacing.dock }]} />
            {dataButton(t('settings.importJson'), doImport, false)}
            <Text style={[theme.type.body.warning, { color: c.warning, marginTop: theme.spacing.sm, marginHorizontal: theme.spacing.xs }]}>
              {t('settings.importConfirmBody')}
            </Text>
            {/* The destructive row is set apart like the import and wears the danger colour of the app's other destructive actions. */}
            <View style={[styles.importSep, { borderTopColor: c.border, marginTop: theme.spacing.dock, paddingTop: theme.spacing.dock }]} />
            <Button
              title={busy === 'remove' ? '…' : t('settings.removeAll')}
              variant="danger"
              onPress={confirmRemoveAll}
              disabled={activityBusy}
            />
            {backupFile ? (
              <>
                {dataButton(t('settings.restoreBackup'), confirmRestore, activityBusy)}
                <Text style={[theme.type.body.rowSubtitleLg, { color: c.textSecondary, marginTop: theme.spacing.xs, marginHorizontal: theme.spacing.xs }]}>
                  {t('settings.restoreBackupBody', { date: backupDate.format(backupFile.date) })}
                </Text>
              </>
            ) : null}
          </View>
        </Card>

        <Text style={[theme.type.body.captionSection, styles.sect, { color: c.textSecondary }]}>{t('settings.about')}</Text>
        <Card style={cardStyle}>
          {/* The app's own icon above the name and version, centred: 48 with the iOS rounded-square
              proportion (48 * 0.22 ≈ 10.6; radii.sm is 10, the nearest token). The name beside it
              says what it is, so the image is not its own accessibility element. */}
          <View style={styles.aboutCol}>
            <Image
              source={require('../../assets/icon.png')}
              accessible={false}
              style={[styles.aboutIcon, { borderRadius: theme.radii.sm, borderCurve: 'continuous' }]}
            />
            <Text style={[theme.type.body.rowTitleBold, { color: c.text, marginTop: theme.spacing.sm }]}>
              HasabXesib
            </Text>
            <Text style={[theme.type.body.small, styles.aboutVersion, { color: c.textSecondary }]}>
              {t('settings.version', { version: Constants.expoConfig?.version ?? '2.0.0' })}
            </Text>
          </View>
        </Card>
      </View>
    </Screen>
  );
}

// Type sizes, weights and families come from theme.type.* (spread first, then
// colour); the static entries below hold only layout and values without a token.
const styles = StyleSheet.create({
  screen: { padding: 0 },

  // — dusk header band —
  band: {
    paddingHorizontal: 22,
    paddingTop: 10,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  // Aurora washes: wide gradient bands bleeding past the band's edges, fading
  // to transparent at both ends (a radial glow would need blur — banned, ADR-0005).
  aurora: { position: 'absolute', left: -70, right: -70 },
  auroraA: { height: 280, top: -140, transform: [{ rotate: '-12deg' }] },
  auroraB: { height: 240, bottom: -110, transform: [{ rotate: '9deg' }] },

  // — sections: caption titles outside the cards —
  sect: {
    textTransform: 'uppercase',
    marginTop: 20,
    marginBottom: 10,
  },

  // — cards: 1px edge; radius, curve and padding come from the theme (see cardStyle) —
  card: { borderWidth: 1 },
  manageCard: { paddingVertical: 6 },
  rowSub: { marginTop: 3 },

  // — chips (language + reminder times): 12 x 20 padding, the label centred in the 44 minimum —
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    minHeight: 44,
    borderWidth: 1,
  },

  // — manage rows: 2 inside the card's 16, so the text sits 18 from the card edge —
  mrow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 15,
    paddingHorizontal: 2,
    minHeight: 52,
  },
  rowDivider: { borderTopWidth: 1 },

  // — setting rows with a caption + switch —
  srow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },

  // — reminder block (t31) —
  reminderBlock: { marginTop: 12, gap: 10 },

  // — data buttons (import visually separated, destructive-replace warning) —
  datacol: { gap: 10 },
  dataBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    paddingVertical: 13,
  },
  importSep: { borderTopWidth: 1 },

  // — about: the icon centred above the name and version —
  aboutCol: { alignItems: 'center' },
  aboutIcon: { width: 48, height: 48 },
  aboutVersion: { marginTop: 2 },
});
