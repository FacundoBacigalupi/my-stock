import { useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Button, Card, Ionicons, MovementRow, Page, ProductRow, Txt, type IconName } from '../../components/ui';
import { useQuery } from '../../lib/db';
import { findByPhoto } from '../../lib/embedder';
import { money, startOfDay } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { pickPhoto } from '../../lib/photos';
import * as repo from '../../lib/repo';
import { openScanner } from '../../lib/scan';
import { useTheme } from '../../lib/theme';

export default function Home() {
  const theme = useTheme();
  const t = useT();
  const [searching, setSearching] = useState(false);
  const data = useQuery(async (db) => ({
    products: await repo.listProducts(db),
    movements: await repo.listMovements(db, { limit: 5 }),
    sales: await repo.listSales(db, { start: startOfDay(Date.now()), end: Number.MAX_SAFE_INTEGER }),
  }));
  if (!data) return <ActivityIndicator style={{ marginTop: 40 }} color={theme.primary} />;

  const low = data.products.filter((p) => repo.isLow(p) || repo.isOut(p));
  const today = data.sales.filter((x) => !x.voided_at).reduce((a, x) => a + x.total, 0);
  const value = data.products.reduce((a, p) => a + p.stock * p.cost, 0);

  async function searchByPhoto() {
    try {
      const uri = await pickPhoto('camera', t);
      if (!uri) return;
      setSearching(true);
      const id = await findByPhoto(uri);
      if (id) router.push(`/product/${id}`);
      else Alert.alert(t('productSearchNoMatch'));
    } catch (e) {
      Alert.alert(t('photoError'), String(e));
    } finally {
      setSearching(false);
    }
  }

  const stat = (label: string, text: string, icon: IconName, color: string, onPress?: () => void) => (
    <Card style={styles.half} onPress={onPress}>
      <Ionicons name={icon} size={20} color={color} />
      <Txt bold size={22} lines={1}>{text}</Txt>
      <Txt muted size={12} lines={1}>{label}</Txt>
    </Card>
  );

  return (
    <Page>
      <Button icon="barcode-outline" title={t('scanBarcode')} onPress={() => openScanner()} style={{ minHeight: 72 }} />
      <View style={styles.actions}>
        <Button kind="soft" icon="cart-outline" title={t('newSale')} onPress={() => router.push('/sale/new')} style={styles.half} />
        <Button kind="soft" icon="add-circle-outline" title={t('addProduct')} onPress={() => router.push('/product/edit')} style={styles.half} />
      </View>
      <Button kind="soft" icon="camera-outline" title={t('searchProduct')} loading={searching} onPress={() => void searchByPhoto()} />
      <View style={styles.actions}>
        {stat(t('todaySales'), money(today), 'cash-outline', theme.good, () => router.push('/sales'))}
        {stat(t('stockValue'), money(value), 'wallet-outline', theme.primary)}
      </View>
      <View style={styles.actions}>
        {stat(t('totalProducts'), String(data.products.length), 'cube-outline', theme.primary, () => router.push('/products'))}
        {stat(t('lowStockAlert'), String(low.length), 'warning-outline', low.length ? theme.warn : theme.muted,
          low.length ? () => router.push({ pathname: '/products', params: { low: '1' } }) : undefined)}
      </View>
      {low.length ? (
        <View style={{ gap: 8 }}>
          <Txt bold>{t('lowStock')}</Txt>
          {low.slice(0, 3).map((p) => <ProductRow key={p.id} product={p} onPress={() => router.push(`/product/${p.id}`)} />)}
        </View>
      ) : null}
      <Txt bold>{t('recentMovements')}</Txt>
      {data.movements.length ? data.movements.map((m) => <MovementRow key={m.id} movement={m} />) : <Txt muted>{t('noMovements')}</Txt>}
    </Page>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
});
