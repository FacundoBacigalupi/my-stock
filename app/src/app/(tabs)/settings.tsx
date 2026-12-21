import { useState } from 'react';
import { Alert } from 'react-native';
import Constants from 'expo-constants';
import { Button, Chips, Page, Txt } from '../../components/ui';
import { exportBackup, pickBackup, restoreBackup } from '../../lib/backup';
import { useT } from '../../lib/i18n';
import type { Backup, ImportMode } from '../../lib/repo';
import { LANGUAGES, settings, updateSettings, type Language, type ThemeMode } from '../../lib/settings';

export default function Settings() {
  const t = useT();
  const { language, theme } = settings.use();
  const [busy, setBusy] = useState(false);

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

  const restore = (data: Backup, mode: ImportMode) =>
    run(async () => {
      await restoreBackup(data, mode);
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

  return (
    <Page>
      <Txt bold>{t('language')}</Txt>
      <Chips<Language | 'system'> value={language ?? 'system'}
        onChange={(v) => void updateSettings({ language: v === 'system' ? null : v })}
        options={[['system', t('useSystemLanguage')], ...LANGUAGES]} />
      <Txt bold>{t('appearance')}</Txt>
      <Chips<ThemeMode> value={theme} onChange={(v) => void updateSettings({ theme: v })}
        options={[['system', t('systemTheme')], ['light', t('lightMode')], ['dark', t('darkMode')]]} />
      <Txt bold>{t('dataManagement')}</Txt>
      <Button kind="soft" icon="cloud-upload-outline" title={t('exportBackup')} disabled={busy} onPress={() => void run(exportBackup, t('backupError'))} />
      <Button kind="soft" icon="cloud-download-outline" title={t('importBackup')} disabled={busy} onPress={() => void importFlow()} />
      <Txt muted size={13}>{t('version')} {Constants.expoConfig?.version}</Txt>
    </Page>
  );
}
