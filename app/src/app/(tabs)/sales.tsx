import { useState } from 'react';
import { router, Tabs } from 'expo-router';
import { Alert, FlatList, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { ReportSheet } from '../../components/ReportSheet';
import { SalesChart } from '../../components/SalesChart';
import { Button, Card, Empty, IconButton, Ionicons, Txt, s } from '../../components/ui';
import { changed, getDb, useQuery } from '../../lib/db';
import { dateTime, money } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { listSales, voidSale, type Sale } from '../../lib/repo';
import { useTheme } from '../../lib/theme';

function SaleCard({ sale }: { sale: Sale }) {
  const theme = useTheme();
  const t = useT();
  const [open, setOpen] = useState(false);
  const voided = !!sale.voided_at;

  const confirmVoid = () =>
    Alert.alert(t('voidSale'), t('voidSaleConfirm'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('voidSale'),
        style: 'destructive',
        onPress: async () => {
          try {
            await voidSale(await getDb(), randomUUID, sale.id);
            changed();
          } catch (e) {
            Alert.alert(t('error'), String(e));
          }
        },
      },
    ]);

  return (
    <Card onPress={() => setOpen(!open)}>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Txt bold size={18} muted={voided} style={voided ? { textDecorationLine: 'line-through' } : undefined}>{money(sale.total)}</Txt>
          <Txt muted size={12}>{dateTime(sale.created_at)} · {sale.items.length} {t('saleItems')}</Txt>
        </View>
        {voided ? <Txt bold size={12} color={theme.danger}>{t('voided')}</Txt> : null}
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={theme.muted} />
      </View>
      {open ? (
        <>
          {sale.items.map((i) => (
            <View key={i.id} style={s.row}>
              <Txt style={{ flex: 1 }} size={14}>{i.quantity} × {i.product_name}</Txt>
              <Txt size={14}>{money(i.quantity * i.unit_price)}</Txt>
            </View>
          ))}
          {voided ? null : <Button kind="danger" icon="arrow-undo-outline" title={t('voidSale')} onPress={confirmVoid} />}
        </>
      ) : null}
    </Card>
  );
}

export default function Sales() {
  const t = useT();
  const [report, setReport] = useState(false);
  const sales = useQuery((db) => listSales(db));
  return (
    <View style={{ flex: 1 }}>
      <Tabs.Screen options={{ headerRight: () => <IconButton icon="share-outline" label={t('generateReport')} onPress={() => setReport(true)} /> }} />
      <FlatList
        data={sales ?? []}
        keyExtractor={(x) => x.id}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        ListHeaderComponent={sales?.length ? <SalesChart sales={sales} /> : undefined}
        ListEmptyComponent={sales ? <Empty icon="cart-outline" text={t('noSales')} /> : undefined}
        renderItem={({ item }) => <SaleCard sale={item} />}
      />
      <Button icon="add" title={t('newSale')} onPress={() => router.push('/sale/new')} style={{ margin: 12 }} />
      <ReportSheet kind="sales" visible={report} onClose={() => setReport(false)} />
    </View>
  );
}
