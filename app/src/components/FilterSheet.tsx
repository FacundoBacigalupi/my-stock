import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { toNumber } from '../lib/format';
import { useT } from '../lib/i18n';
import { NO_FILTERS, type Filters, type Sort, type StockFilter } from '../lib/repo';
import { Button, Chips, Field, Pill, Sheet, Txt, s } from './ui';

const price = (n: number | null) => (n === null ? '' : String(n));
const parse = (text: string) => {
  const n = toNumber(text);
  return text.trim() && n >= 0 ? n : null;
};

/** PedidosYa-style filter sheet: sort, categories, stock and price, applied together with "Show N results". */
export function FilterSheet({ visible, filters, categories, count, onApply, onClose }: {
  visible: boolean;
  filters: Filters;
  categories: string[];
  /** How many products the draft filters would show. */
  count: (draft: Filters) => number;
  onApply: (f: Filters) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(filters);
  const [min, setMin] = useState('');
  const [max, setMax] = useState('');

  // Start from the applied filters every time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setDraft(filters);
    setMin(price(filters.min));
    setMax(price(filters.max));
  }, [visible]);

  const current: Filters = { ...draft, min: parse(min), max: parse(max) };
  const toggle = (c: string) =>
    setDraft((d) => ({ ...d, categories: d.categories.includes(c) ? d.categories.filter((x) => x !== c) : [...d.categories, c] }));

  return (
    <Sheet visible={visible} onClose={onClose}>
      <Txt bold size={18}>{t('filters')}</Txt>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>
        <View style={{ gap: 8 }}>
          <Txt bold>{t('sortBy')}</Txt>
          <Chips<Sort> value={draft.sort} onChange={(sort) => setDraft((d) => ({ ...d, sort }))}
            options={[['name', t('sortName')], ['priceAsc', t('sortPriceLow')], ['priceDesc', t('sortPriceHigh')], ['stockDesc', t('sortStockHigh')], ['newest', t('sortNewest')]]} />
        </View>
        {categories.length ? (
          <View style={{ gap: 8 }}>
            <Txt bold>{t('categories')}</Txt>
            <View style={s.chips}>
              {categories.map((c) => (
                <Pill key={c} label={c} selected={draft.categories.includes(c)} onPress={() => toggle(c)} />
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ gap: 8 }}>
          <Txt bold>{t('stockStatus')}</Txt>
          <Chips<StockFilter> value={draft.stock} onChange={(stock) => setDraft((d) => ({ ...d, stock }))}
            options={[['all', t('all')], ['in', t('inStock')], ['low', t('lowStock')], ['out', t('outOfStock')]]} />
        </View>
        <View style={{ gap: 8 }}>
          <Txt bold>{t('priceRange')}</Txt>
          <View style={s.row}>
            <View style={{ flex: 1 }}><Field placeholder={t('minPrice')} value={min} onChangeText={setMin} keyboardType="decimal-pad" /></View>
            <View style={{ flex: 1 }}><Field placeholder={t('maxPrice')} value={max} onChangeText={setMax} keyboardType="decimal-pad" /></View>
          </View>
        </View>
      </ScrollView>
      <View style={s.row}>
        <Button kind="soft" title={t('clearFilters')} style={{ flex: 1 }}
          onPress={() => { setDraft({ ...NO_FILTERS, query: filters.query }); setMin(''); setMax(''); }} />
        <Button title={`${t('showResults')} (${count(current)})`} style={{ flex: 2 }}
          onPress={() => { onApply(current); onClose(); }} />
      </View>
    </Sheet>
  );
}
