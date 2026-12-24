import { useMemo, useState } from 'react';
import { router, Stack } from 'expo-router';
import { FlatList, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FilterSheet } from '../components/FilterSheet';
import { Button, Empty, Field, IconButton, Pill, ProductRow, Txt } from '../components/ui';
import { useQuery } from '../lib/db';
import { useT } from '../lib/i18n';
import { activeFilters, applyFilters, categoriesOf, listProducts, NO_FILTERS, type Filters } from '../lib/repo';
import { openScanner } from '../lib/scan';

export default function Catalog() {
  const t = useT();
  const { bottom } = useSafeAreaInsets();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const products = useQuery(listProducts);

  const categories = useMemo(() => categoriesOf(products ?? []), [products]);
  // Categories that no longer exist (their last product was edited) must not hide everything.
  const effective = useMemo(
    () => ({ ...filters, categories: filters.categories.filter((c) => categories.includes(c)) }),
    [filters, categories],
  );
  const shown = useMemo(() => applyFilters(products ?? [], effective), [products, effective]);
  const count = activeFilters(effective);

  const toggleCategory = (c: string) =>
    setFilters({
      ...effective,
      categories: effective.categories.includes(c) ? effective.categories.filter((x) => x !== c) : [...effective.categories, c],
    });

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: t('appTitle'),
          headerRight: () => <IconButton icon="settings-outline" label={t('navSettings')} onPress={() => router.push('/settings')} />,
        }}
      />
      <View style={{ paddingHorizontal: 16, gap: 10, paddingBottom: 8 }}>
        <Field
          placeholder={t('searchProducts')}
          value={filters.query}
          onChangeText={(query) => setFilters({ ...effective, query })}
          autoCorrect={false}
          returnKeyType="search"
          right={
            <>
              {filters.query ? <IconButton icon="close-circle" label={t('clear')} onPress={() => setFilters({ ...effective, query: '' })} /> : null}
              <IconButton icon="barcode-outline" label={t('scanBarcode')} onPress={() => openScanner()} />
            </>
          }
        />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
          <Pill icon="options-outline" label={t('filters')} badge={count} selected={count > 0} onPress={() => setOpen(true)} />
          {categories.map((c) => (
            <Pill key={c} label={c} selected={effective.categories.includes(c)} onPress={() => toggleCategory(c)} />
          ))}
        </ScrollView>
        {products ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Txt muted size={13}>{shown.length} {t('products')}</Txt>
            {count > 0 ? <Button kind="soft" title={t('clearFilters')} onPress={() => setFilters({ ...NO_FILTERS, query: filters.query })} style={{ minHeight: 32, paddingVertical: 0 }} /> : null}
          </View>
        ) : null}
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
      <FilterSheet
        visible={open}
        filters={effective}
        categories={categories}
        count={(draft) => applyFilters(products ?? [], draft).length}
        onApply={setFilters}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}
