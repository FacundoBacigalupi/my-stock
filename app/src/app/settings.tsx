import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, View } from 'react-native';
import Constants from 'expo-constants';
import { Card, Chips, Ionicons, Page, Sheet, Txt, s, type IconName } from '../components/ui';
import { exportBackup, pickBackup, restoreBackup } from '../lib/backup';
import { useT } from '../lib/i18n';
import type { Backup, ImportMode } from '../lib/repo';
import { LANGUAGES, settings, updateSettings, type Language, type ThemeMode } from '../lib/settings';
import { useTheme } from '../lib/theme';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Txt muted bold size={13} style={{ textTransform: 'uppercase', letterSpacing: 0.5, paddingHorizontal: 4 }}>{title}</Txt>
      <Card style={{ paddingVertical: 4, gap: 0 }}>{children}</Card>
    </View>
  );
}

/** A tappable row (icon, label, optional value and chevron) or, without `onPress`, a plain one. */
function Row({ icon, label, value, onPress, disabled, last }: {
  icon: IconName; label: string; value?: string; onPress?: () => void; disabled?: boolean; last?: boolean;
}) {
  const theme = useTheme();
  return (
    <Pressable accessibilityRole={onPress ? 'button' : undefined} onPress={onPress} disabled={!onPress || disabled}
      style={({ pressed }) => [s.row, { minHeight: 52, paddingVertical: 8, opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
        borderBottomWidth: last ? 0 : 1, borderBottomColor: theme.border }]}>
      <Ionicons name={icon} size={22} color={theme.primary} />
      <View style={{ flex: 1 }}><Txt>{label}</Txt></View>
      {value ? <Txt muted lines={1} style={{ maxWidth: '50%' }}>{value}</Txt> : null}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={theme.muted} /> : null}
    </Pressable>
  );
}

export default function Settings() {
  const t = useT();
  const theme = useTheme();
  const { language, theme: mode } = settings.use();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState(false);

  async function run(task: () => Promise<void>, errorTitle: string) {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      Alert.alert(errorTitle, e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const restore = (data: Backup, importMode: ImportMode) =>
    run(async () => {
      await restoreBackup(data, importMode);
      Alert.alert(t('importSuccess'));
    }, t('importError'));

  const importFlow = () =>
    run(async () => {
      const data = await pickBackup();
      if (!data) return;
      Alert.alert(t('importBackup'), `${t('replaceAllData')}: ${t('replaceAllDataDescription')}\n\n${t('mergeNewData')}: ${t('mergeNewDataDescription')}`, [
        { text: t('cancel'), style: 'cancel' },
        { text: t('mergeNewData'), onPress: () => void restore(data, 'merge') },
        { text: t('replaceAllData'), style: 'destructive', onPress: () => void restore(data, 'replace') },
      ]);
    }, t('importError'));

  const languageName = language ? LANGUAGES.find(([c]) => c === language)?.[1] : t('useSystemLanguage');
  const choose = (value: Language | null) => {
    setPicking(false);
    void updateSettings({ language: value });
  };
  const option = (value: Language | null, label: string) => (
    <Pressable key={value ?? 'system'} accessibilityRole="button" accessibilityState={{ selected: value === language }}
      onPress={() => choose(value)}
      style={({ pressed }) => [s.row, { minHeight: 52, opacity: pressed ? 0.6 : 1 }]}>
      <View style={{ flex: 1 }}><Txt bold={value === language}>{label}</Txt></View>
      {value === language ? <Ionicons name="checkmark" size={22} color={theme.primary} /> : null}
    </Pressable>
  );

  return (
    <Page>
      <Section title={t('appearance')}>
        <View style={{ padding: 8 }}>
          <Chips<ThemeMode> value={mode} onChange={(v) => void updateSettings({ theme: v })}
            options={[['system', t('systemTheme')], ['light', t('lightMode')], ['dark', t('darkMode')]]} />
        </View>
      </Section>

      <Section title={t('language')}>
        <Row icon="language-outline" label={t('language')} value={languageName} onPress={() => setPicking(true)} last />
      </Section>

      <Section title={t('dataManagement')}>
        <Row icon="cloud-upload-outline" label={t('exportBackup')} disabled={busy} onPress={() => void run(exportBackup, t('backupError'))} />
        <Row icon="cloud-download-outline" label={t('importBackup')} disabled={busy} onPress={() => void importFlow()} last />
      </Section>

      <Section title={t('about')}>
        <Row icon="information-circle-outline" label={t('version')} value={Constants.expoConfig?.version} last />
      </Section>

      <Sheet visible={picking} onClose={() => setPicking(false)}>
        <Txt bold size={18}>{t('language')}</Txt>
        <ScrollView>
          {option(null, t('useSystemLanguage'))}
          {LANGUAGES.map(([code, name]) => option(code, name))}
        </ScrollView>
      </Sheet>
    </Page>
  );
}
