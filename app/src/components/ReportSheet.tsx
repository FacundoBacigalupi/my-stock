import { useState } from 'react';
import { Alert } from 'react-native';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { date, endOfDay, startOfDay } from '../lib/format';
import { useT } from '../lib/i18n';
import { shareReport, type ReportKind } from '../lib/reports';
import { Button, Chips, Sheet, Txt } from './ui';

type Preset = 'today' | 'week' | 'month' | 'all' | 'custom';
const DAY = 86400000;

export function ReportSheet({ kind, visible, onClose }: { kind: ReportKind; visible: boolean; onClose: () => void }) {
  const t = useT();
  const [preset, setPreset] = useState<Preset>('week');
  const [format, setFormat] = useState<'pdf' | 'xls'>('pdf');
  const [from, setFrom] = useState(() => startOfDay(Date.now() - 7 * DAY));
  const [to, setTo] = useState(() => endOfDay(Date.now()));
  const [busy, setBusy] = useState(false);

  const pick = (value: number, set: (ms: number) => void) =>
    DateTimePickerAndroid.open({
      mode: 'date',
      value: new Date(value),
      onChange: (event, d) => event.type === 'set' && d && set(d.getTime()),
    });

  async function generate() {
    const now = Date.now();
    const days = { today: 0, week: 6, month: 29 };
    const range =
      preset === 'all' ? { start: 0, end: endOfDay(now) }
      : preset === 'custom' ? { start: startOfDay(Math.min(from, to)), end: endOfDay(Math.max(from, to)) }
      : { start: startOfDay(now - days[preset] * DAY), end: endOfDay(now) };
    setBusy(true);
    try {
      await shareReport(kind, format, range, t);
      onClose();
    } catch (e) {
      Alert.alert(t('reportGenerationError'), String(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Txt bold size={19}>{t('generateReport')}</Txt>
      <Chips<Preset> value={preset} onChange={setPreset}
        options={[['today', t('today')], ['week', t('last7Days')], ['month', t('last30Days')], ['all', t('allTime')], ['custom', t('customRange')]]} />
      {preset === 'custom' ? (
        <>
          <Button kind="soft" icon="calendar-outline" title={`${t('startDate')}: ${date(from)}`} onPress={() => pick(from, setFrom)} />
          <Button kind="soft" icon="calendar-outline" title={`${t('endDate')}: ${date(to)}`} onPress={() => pick(to, setTo)} />
        </>
      ) : null}
      <Chips<'pdf' | 'xls'> value={format} onChange={setFormat} options={[['pdf', 'PDF'], ['xls', 'Excel']]} />
      <Button icon="share-outline" title={t('generate')} onPress={() => void generate()} loading={busy} />
    </Sheet>
  );
}
