import { useState } from 'react';
import { router } from 'expo-router';
import { Alert } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { ProductPicker } from '../../components/ProductPicker';
import { Button, Chips, Field, Page, ProductRow, Txt } from '../../components/ui';
import { changed, getDb, useQuery } from '../../lib/db';
import { useT } from '../../lib/i18n';
import * as repo from '../../lib/repo';

type Kind = 'IN' | 'OUT' | 'ADJUSTMENT';

export default function NewMovement() {
  const t = useT();
  const [productId, setProductId] = useState<string | null>(null);
  const [kind, setKind] = useState<Kind>('IN');
  const [direction, setDirection] = useState<'up' | 'down'>('up');
  const [quantity, setQuantity] = useState('1');
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const product = (useQuery(repo.listProducts) ?? []).find((p) => p.id === productId);
  const amount = Number(quantity);

  async function save() {
    if (!Number.isInteger(amount) || amount <= 0) return Alert.alert(t('invalidQuantity'));
    const down = kind === 'OUT' || (kind === 'ADJUSTMENT' && direction === 'down');
    setBusy(true);
    try {
      await repo.moveStock(await getDb(), randomUUID, productId!, kind, down ? -amount : amount, note.trim() || null);
      changed();
      router.back();
    } catch (e) {
      Alert.alert(e instanceof repo.StockError ? t('insufficientStock') : String(e));
      setBusy(false);
    }
  }

  return (
    <Page footer={<Button icon="checkmark" title={t('save')} disabled={!product} loading={busy} onPress={() => void save()} />}>
      {product ? <ProductRow product={product} onPress={() => setPicking(true)} /> : (
        <Button kind="soft" icon="search" title={t('selectProduct')} onPress={() => setPicking(true)} />
      )}
      <Txt muted size={13}>{t('movementType')}</Txt>
      <Chips<Kind> value={kind} onChange={setKind}
        options={[['IN', t('movementIn')], ['OUT', t('movementOut')], ['ADJUSTMENT', t('movementAdjustment')]]} />
      {kind === 'ADJUSTMENT' ? (
        <Chips<'up' | 'down'> value={direction} onChange={setDirection} options={[['up', '+'], ['down', '−']]} />
      ) : null}
      <Field label={t('quantity')} value={quantity} onChangeText={setQuantity} keyboardType="number-pad" selectTextOnFocus />
      <Field label={`${t('note')} ${t('optional')}`} value={note} onChangeText={setNote} />
      <ProductPicker visible={picking} onClose={() => setPicking(false)} onPick={(p) => { setProductId(p.id); setPicking(false); }} />
    </Page>
  );
}
