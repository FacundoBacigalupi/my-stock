import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { money } from '../lib/format';
import { useT } from '../lib/i18n';
import type { Sale } from '../lib/repo';
import { useTheme } from '../lib/theme';
import { Card, Chips, Txt } from './ui';

type Period = 'day' | 'week' | 'month';
const HEIGHT = 120;
const two = (n: number) => String(n).padStart(2, '0');

/** Los últimos N períodos, del más antiguo al actual. */
function buckets(sales: Sale[], period: Period) {
  const count = period === 'month' ? 6 : 7;
  const now = new Date();
  const start = (back: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period === 'day') d.setDate(d.getDate() - back);
    // La semana empieza el lunes.
    if (period === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - 7 * back);
    if (period === 'month') d.setMonth(d.getMonth() - back, 1);
    return d;
  };
  return Array.from({ length: count }, (_, i) => {
    const back = count - 1 - i;
    const d = start(back);
    const from = d.getTime();
    const to = back === 0 ? Infinity : start(back - 1).getTime();
    return {
      label: period === 'month' ? `${two(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}` : `${d.getDate()}/${d.getMonth() + 1}`,
      total: sales.filter((s) => !s.voided_at && s.created_at >= from && s.created_at < to).reduce((a, s) => a + s.total, 0),
    };
  });
}

export function SalesChart({ sales }: { sales: Sale[] }) {
  const theme = useTheme();
  const t = useT();
  const [period, setPeriod] = useState<Period>('day');
  const [selected, setSelected] = useState<number | null>(null);
  const data = buckets(sales, period);
  const max = Math.max(...data.map((d) => d.total), 0);
  const active = selected ?? data.length - 1;

  return (
    <Card>
      <Txt bold>{t('salesChart')}</Txt>
      <Chips<Period> value={period} onChange={(p) => { setPeriod(p); setSelected(null); }}
        options={[['day', t('periodDay')], ['week', t('periodWeek')], ['month', t('periodMonth')]]} />
      <View>
        <Txt bold size={24}>{money(data[active].total)}</Txt>
        <Txt muted size={12}>{data[active].label}</Txt>
      </View>
      <View style={[s.plot, { borderColor: theme.border }]}>
        {data.map((d, i) => (
          // Toda la columna es tocable, no solo la barra.
          <Pressable key={i} accessibilityLabel={`${d.label}: ${money(d.total)}`} onPress={() => setSelected(i)} style={s.column}>
            <View style={[s.bar, {
              height: d.total ? Math.max((d.total / max) * HEIGHT, 3) : 0,
              backgroundColor: theme.chart,
              opacity: i === active ? 1 : 0.55,
            }]} />
          </Pressable>
        ))}
      </View>
      <View style={s.labels}>
        {data.map((d, i) => (
          <Txt key={i} muted={i !== active} bold={i === active} size={10} lines={1} style={s.label}>{d.label}</Txt>
        ))}
      </View>
    </Card>
  );
}

const s = StyleSheet.create({
  plot: { height: HEIGHT, flexDirection: 'row', gap: 2, borderBottomWidth: 1 },
  column: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  bar: { width: '60%', maxWidth: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  labels: { flexDirection: 'row', gap: 2 },
  label: { flex: 1, textAlign: 'center' },
});
