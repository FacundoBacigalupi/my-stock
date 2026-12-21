import { useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Button, Card, Empty, Field, IconButton, MovementRow, Page, Thumb, Txt, s, stockState } from '../../components/ui';
import { changed, getDb, useQuery } from '../../lib/db';
import { money } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { removePhotos } from '../../lib/photos';
import * as repo from '../../lib/repo';
import { useTheme } from '../../lib/theme';

export default function ProductDetail() {
  const theme = useTheme();
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [quantity, setQuantity] = useState('1');
  const [busy, setBusy] = useState(false);
  const data = useQuery(async (db) => ({
    product: await repo.getProduct(db, id),
    images: await repo.listImages(db, id),
    movements: await repo.listMovements(db, { productId: id, limit: 100 }),
  }), [id]);
  if (!data) return null;
  const p = data.product;
  if (!p) return <Empty icon="cube-outline" text={t('productDeleted')} />;

  const state = stockState(p, theme);
  const amount = Number(quantity);
  const valid = Number.isInteger(amount) && amount > 0;

  async function move(sign: 1 | -1) {
    setBusy(true);
    try {
      await repo.moveStock(await getDb(), randomUUID, id, sign > 0 ? 'IN' : 'OUT', sign * amount);
      setQuantity('1');
      changed();
    } catch (e) {
      Alert.alert(e instanceof repo.StockError ? t('insufficientStock') : String(e));
    } finally {
      setBusy(false);
    }
  }

  const confirmDelete = () =>
    Alert.alert(t('deleteProduct'), t('areYouSure'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            removePhotos(await repo.deleteProduct(await getDb(), id));
            router.back();
            changed();
          } catch (e) {
            Alert.alert(t('error'), String(e));
          }
        },
      },
    ]);

  const line = (label: string, value: string) => (
    <View style={[s.row, { justifyContent: 'space-between' }]}>
      <Txt muted>{label}</Txt>
      <Txt bold>{value}</Txt>
    </View>
  );

  return (
    <Page>
      <Stack.Screen options={{ title: p.name, headerRight: () => (
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="create-outline" label={t('edit')} onPress={() => router.push({ pathname: '/product/edit', params: { id } })} />
          <IconButton icon="trash-outline" label={t('delete')} color={theme.danger} onPress={confirmDelete} />
        </View>
      ) }} />
      {data.images.length ? (
        <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
          {data.images.map((i) => <Thumb key={i.id} name={i.path} size={data.images.length === 1 ? 200 : 140} />)}
        </ScrollView>
      ) : null}
      <Card>
        <Txt muted size={13}>{t('currentStock')}</Txt>
        <Txt bold size={40} color={state.color}>{p.stock}</Txt>
        <Txt bold size={13} color={state.color}>{t(state.key)}</Txt>
      </Card>
      <Card>
        <Txt bold>{t('adjustStock')}</Txt>
        <Field label={t('quantity')} keyboardType="number-pad" value={quantity} onChangeText={setQuantity} selectTextOnFocus />
        <View style={s.row}>
          <Button kind="danger" icon="remove" title={t('movementOut')} disabled={busy || !valid || amount > p.stock} onPress={() => void move(-1)} style={{ flex: 1 }} />
          <Button icon="add" title={t('movementIn')} disabled={busy || !valid} onPress={() => void move(1)} style={{ flex: 1 }} />
        </View>
      </Card>
      <Card>
        {line(t('price'), money(p.price))}
        {line(t('cost'), money(p.cost))}
        {line(t('minimumStock'), String(p.min_stock))}
        {p.barcode ? line(t('barcode'), p.barcode) : null}
        {p.sku ? line(t('sku'), p.sku) : null}
      </Card>
      <Txt bold>{t('stockHistory')}</Txt>
      {data.movements.length ? data.movements.map((m) => <MovementRow key={m.id} movement={m} hideName />) : <Txt muted>{t('noMovements')}</Txt>}
    </Page>
  );
}
