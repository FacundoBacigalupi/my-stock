import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';
import { Card, Empty, IconButton, Page, Thumb, Txt, s, stockState } from '../../components/ui';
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
  const data = useQuery(async (db) => ({
    product: await repo.getProduct(db, id),
    images: await repo.listImages(db, id),
  }), [id]);
  if (!data) return null;
  const p = data.product;
  if (!p) return <Empty icon="cube-outline" text={t('productDeleted')} />;

  const state = stockState(p, theme);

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
        {p.category ? line(t('category'), p.category) : null}
        {line(t('price'), money(p.price))}
        {line(t('cost'), money(p.cost))}
        {line(t('minimumStock'), String(p.min_stock))}
        {p.barcode ? line(t('barcode'), p.barcode) : null}
        {p.sku ? line(t('sku'), p.sku) : null}
      </Card>
    </Page>
  );
}
