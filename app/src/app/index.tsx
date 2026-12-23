import { useMemo, useState } from 'react';
import { router, Stack } from 'expo-router';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Chips, Empty, Field, IconButton, ProductRow } from '../components/ui';
import { useQuery } from '../lib/db';
import { useT } from '../lib/i18n';
import { categoriesOf, listProducts, matchesQuery, matchesStock, type StockFilter } from '../lib/repo';
import { openScanner } from '../lib/scan';

export default function Catalog() {
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [stock, setStock] = useState<StockFilter>('all');
  const products = useQuery(listProducts);

  const categories = useMemo(() => categoriesOf(products ?? []), [products]);
  // A category that no longer exists (its last product was edited) must not leave the list empty.
  const activeCategory = category !== null && categories.includes(category) ? category : null;
  const shown = useMemo(
    () =>
      (products ?? []).filter(
        (p) => (activeCategory === null || p.category === activeCategory) && matchesStock(p, stock) && matchesQuery(p, query),
      ),
    [products, activeCategory, stock, query],
  );

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: t('appTitle'),
          headerRight: () => <IconButton icon="settings-outline" label={t('navSettings')} onPress={() => router.push('/settings')} />,
        }}
      />
      <View style={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
        <Field
          placeholder={t('searchProducts')}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
          right={
            <>
              {query ? <IconButton icon="close-circle" label={t('clear')} onPress={() => setQuery('')} /> : null}
              <IconButton icon="barcode-outline" label={t('scanBarcode')} onPress={() => openScanner()} />
            </>
          }
        />
        {categories.length ? (
          <Chips<string>
            scroll
            value={activeCategory ?? ''}
            onChange={(v) => setCategory(v || null)}
            options={[['', t('allCategories')], ...categories.map((c) => [c, c] as const)]}
          />
        ) : null}
        <Chips<StockFilter>
          scroll
          value={stock}
          onChange={setStock}
          options={[['all', t('all')], ['in', t('inStock')], ['low', t('lowStock')], ['out', t('outOfStock')]]}
        />
      </View>
      <FlatList
        data={shown}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 8 }}
        ListEmptyComponent={products ? <Empty icon="cube-outline" text={t('noProducts')} /> : undefined}
        renderItem={({ item }) => <ProductRow product={item} onPress={() => router.push(`/product/${item.id}`)} />}
      />
      <Button icon="add" title={t('addProduct')} onPress={() => router.push('/product/edit')} style={{ margin: 12, marginBottom: 12 + bottom }} />
    </View>
  );
}
