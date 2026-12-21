import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { FlatList, View } from 'react-native';
import { matches } from '../../components/ProductPicker';
import { Button, Chips, Empty, Field, IconButton, ProductRow } from '../../components/ui';
import { useQuery } from '../../lib/db';
import { useT } from '../../lib/i18n';
import { isLow, isOut, listProducts } from '../../lib/repo';
import { openScanner } from '../../lib/scan';

export default function Products() {
  const t = useT();
  const { low } = useLocalSearchParams<{ low?: string }>();
  const [query, setQuery] = useState('');
  const products = useQuery(listProducts);
  const onlyLow = low === '1';
  const shown = (products ?? []).filter((p) => matches(p, query) && (!onlyLow || isLow(p) || isOut(p)));

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
        <Field placeholder={t('searchProducts')} value={query} onChangeText={setQuery}
          right={<IconButton icon="barcode-outline" label={t('scanBarcode')} onPress={() => openScanner(setQuery)} />} />
        <Chips value={onlyLow ? '1' : '0'} onChange={(v) => router.setParams({ low: v })}
          options={[['0', t('all')], ['1', t('lowStock')]]} />
      </View>
      <FlatList
        data={shown}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 8 }}
        ListEmptyComponent={products ? <Empty icon="cube-outline" text={t('noProducts')} /> : undefined}
        renderItem={({ item }) => <ProductRow product={item} onPress={() => router.push(`/product/${item.id}`)} />}
      />
      <Button icon="add" title={t('addProduct')} onPress={() => router.push('/product/edit')} style={{ margin: 12 }} />
    </View>
  );
}
