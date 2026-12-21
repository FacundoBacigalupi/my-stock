import { useState } from 'react';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { ProductPicker } from '../../components/ProductPicker';
import { Button, Card, Empty, IconButton, Page, Thumb, Txt, s } from '../../components/ui';
import { changed, getDb, useQuery } from '../../lib/db';
import { money } from '../../lib/format';
import { useT } from '../../lib/i18n';
import * as repo from '../../lib/repo';
import { openScanner } from '../../lib/scan';

export default function NewSale() {
  const t = useT();
  const [lines, setLines] = useState<{ productId: string; quantity: number }[]>([]);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const products = useQuery(repo.listProducts) ?? [];
  const cart = lines.flatMap((l) => {
    const product = products.find((p) => p.id === l.productId);
    return product ? [{ ...l, product }] : [];
  });
  const total = cart.reduce((a, l) => a + l.product.price * l.quantity, 0);

  // Nunca se puede poner en el carrito más de lo que hay.
  function add(product: repo.Product) {
    setLines((current) => {
      const line = current.find((l) => l.productId === product.id);
      if ((line?.quantity ?? 0) >= product.stock) {
        Alert.alert(t('insufficientStock'), product.name);
        return current;
      }
      return line
        ? current.map((l) => (l === line ? { ...l, quantity: l.quantity + 1 } : l))
        : [...current, { productId: product.id, quantity: 1 }];
    });
  }

  const decrease = (id: string) =>
    setLines((current) => current.flatMap((l) => (l.productId !== id ? [l] : l.quantity > 1 ? [{ ...l, quantity: l.quantity - 1 }] : [])));

  const scan = () =>
    openScanner(async (code) => {
      const product = await repo.getByBarcode(await getDb(), code);
      if (product) add(product);
      else Alert.alert(t('productNotFound'), code);
    });

  async function sell() {
    setBusy(true);
    try {
      await repo.completeSale(await getDb(), randomUUID, lines);
      changed();
      router.back();
      Alert.alert(t('saleCompleted'), money(total));
    } catch (e) {
      Alert.alert(e instanceof repo.StockError ? `${t('insufficientStock')}: ${e.productName}` : String(e));
      setBusy(false);
    }
  }

  return (
    <Page footer={
      <>
        <View style={[s.row, { justifyContent: 'space-between' }]}>
          <Txt bold size={20}>{t('total')}</Txt>
          <Txt bold size={26}>{money(total)}</Txt>
        </View>
        <View style={s.row}>
          <Button kind="soft" icon="search" title={t('addItem')} onPress={() => setPicking(true)} style={{ flex: 1 }} />
          <Button kind="soft" icon="barcode-outline" title={t('scanBarcode')} onPress={scan} style={{ flex: 1 }} />
        </View>
        <Button icon="checkmark" title={t('completeSale')} disabled={!cart.length} loading={busy} onPress={() => void sell()} />
      </>
    }>
      {cart.length ? cart.map(({ product, quantity }) => (
        <Card key={product.id} style={s.row}>
          <Thumb name={product.image_path} size={44} />
          <View style={{ flex: 1 }}>
            <Txt bold lines={1}>{product.name}</Txt>
            <Txt muted size={13}>{money(product.price * quantity)}</Txt>
          </View>
          <IconButton icon="remove-circle-outline" label="-" onPress={() => decrease(product.id)} />
          <Txt bold size={17}>{quantity}</Txt>
          <IconButton icon="add-circle-outline" label="+" onPress={() => add(product)} />
        </Card>
      )) : <Empty icon="cart-outline" text={t('emptySaleWarning')} />}
      <ProductPicker visible={picking} onClose={() => setPicking(false)} onPick={(p) => { setPicking(false); add(p); }} />
    </Page>
  );
}
