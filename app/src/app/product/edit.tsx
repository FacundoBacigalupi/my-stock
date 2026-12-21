import { useEffect, useRef, useState } from 'react';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Alert, ScrollView, View } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { Button, Field, IconButton, Page, Thumb, Txt, s } from '../../components/ui';
import { changed, getDb } from '../../lib/db';
import { embeddingJson } from '../../lib/embedder';
import { toNumber } from '../../lib/format';
import { useT } from '../../lib/i18n';
import { pickPhoto, removePhotos, savePhoto } from '../../lib/photos';
import * as repo from '../../lib/repo';
import { openScanner } from '../../lib/scan';

const MAX_PHOTOS = 5;

export default function ProductEdit() {
  const t = useT();
  const { id, barcode } = useLocalSearchParams<{ id?: string; barcode?: string }>();
  const [form, setForm] = useState({ name: '', barcode: barcode ?? '', sku: '', price: '', cost: '', stock: '0', min: '0' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [ready, setReady] = useState(!id);
  const [busy, setBusy] = useState(false);
  // Fotos nuevas que todavía no están guardadas en la base: se borran al salir.
  const unsaved = useRef(new Set<string>());
  // El stock con el que se abrió el formulario, para no pisar ventas hechas mientras tanto.
  const openedStock = useRef(0);
  useEffect(() => () => removePhotos([...unsaved.current]), []);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const db = await getDb();
      const p = await repo.getProduct(db, id);
      if (!p) return router.back();
      openedStock.current = p.stock;
      setForm({ name: p.name, barcode: p.barcode ?? '', sku: p.sku ?? '', price: String(p.price), cost: String(p.cost), stock: String(p.stock), min: String(p.min_stock) });
      setPhotos((await repo.listImages(db, id)).map((i) => i.path));
      setReady(true);
    })().catch((e) => Alert.alert(t('error'), String(e)));
  }, [id]);

  const set = (key: keyof typeof form) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  async function addPhoto(source: 'camera' | 'library') {
    try {
      const uri = await pickPhoto(source, t);
      if (!uri) return;
      const name = await savePhoto(uri);
      unsaved.current.add(name);
      setPhotos((list) => [...list, name]);
    } catch (e) {
      Alert.alert(t('photoError'), String(e));
    }
  }

  async function save() {
    const price = toNumber(form.price);
    const cost = toNumber(form.cost || '0');
    let stock = toNumber(form.stock);
    const min = toNumber(form.min || '0');
    if (!form.name.trim()) return Alert.alert(`${t('productName')}: ${t('fieldRequired')}`);
    if (!form.price.trim() || !(price >= 0) || !(cost >= 0)) return Alert.alert(t('invalidPrice'));
    if (![stock, min].every((n) => Number.isInteger(n) && n >= 0)) return Alert.alert(t('invalidQuantity'));

    setBusy(true);
    try {
      const withVectors = [];
      for (const path of photos)
        withVectors.push({ path, embedding_json: unsaved.current.has(path) ? await embeddingJson(path) : null });
      const db = await getDb();
      // Si el stock no se tocó en el formulario, se conserva el actual.
      if (id && stock === openedStock.current) stock = (await repo.getProduct(db, id))?.stock ?? stock;
      const { removed } = await repo.saveProduct(
        db, randomUUID,
        { name: form.name.trim(), barcode: form.barcode.trim() || null, sku: form.sku.trim() || null, price, cost, stock, min_stock: min },
        withVectors, id,
      );
      for (const path of photos) unsaved.current.delete(path);
      removePhotos(removed);
      changed();
      router.back();
    } catch (e) {
      Alert.alert(e instanceof repo.DuplicateBarcodeError ? t('duplicateBarcode') : String(e));
      setBusy(false);
    }
  }

  return (
    <Page footer={<Button icon="checkmark" title={t('save')} onPress={() => void save()} loading={busy} disabled={!ready} />}>
      {id ? <Stack.Screen options={{ title: t('editProduct') }} /> : null}
      <ScrollView horizontal contentContainerStyle={{ gap: 12 }}>
        {photos.map((name, i) => (
          <View key={name} style={{ alignItems: 'center' }}>
            <Thumb name={name} size={96} />
            <View style={{ flexDirection: 'row' }}>
              <IconButton icon={i === 0 ? 'star' : 'star-outline'} label="★" onPress={() => setPhotos([name, ...photos.filter((p) => p !== name)])} />
              <IconButton icon="trash-outline" label={t('removeImage')} onPress={() => setPhotos(photos.filter((p) => p !== name))} />
            </View>
          </View>
        ))}
      </ScrollView>
      {photos.length < MAX_PHOTOS ? (
        <View style={s.row}>
          <Button kind="soft" icon="camera-outline" title={t('takePhoto')} onPress={() => void addPhoto('camera')} style={{ flex: 1 }} />
          <Button kind="soft" icon="images-outline" title={t('chooseFromGallery')} onPress={() => void addPhoto('library')} style={{ flex: 1 }} />
        </View>
      ) : null}
      <Field label={t('productName')} value={form.name} onChangeText={set('name')} autoCapitalize="sentences" />
      <Field label={`${t('barcode')} ${t('optional')}`} value={form.barcode} onChangeText={set('barcode')} autoCapitalize="none"
        right={<IconButton icon="barcode-outline" label={t('scanBarcode')} onPress={() => openScanner(set('barcode'))} />} />
      <Field label={`${t('sku')} ${t('optional')}`} value={form.sku} onChangeText={set('sku')} autoCapitalize="characters" />
      <Field label={t('price')} value={form.price} onChangeText={set('price')} keyboardType="decimal-pad" />
      <Field label={`${t('cost')} ${t('optional')}`} value={form.cost} onChangeText={set('cost')} keyboardType="decimal-pad" />
      <Field label={t('currentStock')} value={form.stock} onChangeText={set('stock')} keyboardType="number-pad" selectTextOnFocus />
      <Field label={t('minimumStock')} value={form.min} onChangeText={set('min')} keyboardType="number-pad" selectTextOnFocus />
      {photos.length ? <Txt muted size={12}>★ = {t('image')}</Txt> : null}
    </Page>
  );
}
