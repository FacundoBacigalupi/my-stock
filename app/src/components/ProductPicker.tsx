import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useQuery } from '../lib/db';
import { useT } from '../lib/i18n';
import { listProducts, type Product } from '../lib/repo';
import { Empty, Field, ProductRow, Sheet } from './ui';

export function matches(p: Product, query: string) {
  const q = query.trim().toLowerCase();
  return !q || [p.name, p.barcode, p.sku].some((v) => v?.toLowerCase().includes(q));
}

export function ProductPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (p: Product) => void }) {
  const t = useT();
  const [query, setQuery] = useState('');
  const products = useQuery(listProducts) ?? [];
  return (
    <Sheet visible={visible} onClose={onClose}>
      <Field placeholder={t('searchProducts')} value={query} onChangeText={setQuery} />
      <FlatList
        style={{ height: 420 }}
        keyboardShouldPersistTaps="handled"
        data={products.filter((p) => matches(p, query))}
        keyExtractor={(p) => p.id}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        ListEmptyComponent={<Empty icon="cube-outline" text={t('noProducts')} />}
        renderItem={({ item }) => <ProductRow product={item} onPress={() => { setQuery(''); onPick(item); }} />}
      />
    </Sheet>
  );
}
