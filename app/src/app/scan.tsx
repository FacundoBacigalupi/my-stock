import { useRef, useState } from 'react';
import { router, Stack, useIsFocused } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { Button, Empty, Field, IconButton, Page, Sheet, Txt } from '../components/ui';
import { getDb } from '../lib/db';
import { useT } from '../lib/i18n';
import { getByBarcode } from '../lib/repo';
import { hasHandler, takeHandler } from '../lib/scan';

export default function Scan() {
  const t = useT();
  const focused = useIsFocused();
  const [permission, request] = useCameraPermissions();
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [manual, setManual] = useState('');
  const [missing, setMissing] = useState<string | null>(null);
  const busy = useRef(false);

  async function use(raw: string) {
    const code = raw.trim();
    if (!code || busy.current) return;
    busy.current = true;
    try {
      if (hasHandler()) {
        const handler = takeHandler()!;
        router.back();
        handler(code);
        return;
      }
      const product = await getByBarcode(await getDb(), code);
      if (product) router.replace(`/product/${product.id}`);
      else setMissing(code);
    } catch (e) {
      busy.current = false;
      Alert.alert(t('error'), String(e));
    }
  }

  const again = () => {
    setMissing(null);
    busy.current = false;
  };

  const manualEntry = (
    <Field placeholder={t('enterCodeManually')} value={manual} onChangeText={setManual} returnKeyType="done"
      onSubmitEditing={() => void use(manual)}
      right={<IconButton icon="arrow-forward-circle" label={t('search')} onPress={() => void use(manual)} />} />
  );

  const notFound = (
    <Sheet visible={missing !== null} onClose={again}>
      <Txt bold size={18}>{t('productNotFound')}</Txt>
      <Txt muted>{missing}</Txt>
      <Button icon="add" title={t('createProductWithBarcode')}
        onPress={() => { const code = missing!; setMissing(null); router.replace({ pathname: '/product/edit', params: { barcode: code } }); }} />
      <Button kind="soft" title={t('scanAgain')} onPress={again} />
    </Sheet>
  );

  if (!permission) return null;

  if (!permission.granted || error) {
    return (
      <Page>
        <Empty icon={error ? 'warning-outline' : 'camera-outline'} text={error ? `${t('cameraError')}\n${error}` : t('cameraPermissionNeeded')}>
          {error ? (
            <Button icon="refresh" title={t('retry')} onPress={() => { setError(null); setAttempt(attempt + 1); }} />
          ) : permission.canAskAgain ? (
            <Button title={t('allowCamera')} onPress={() => void request()} />
          ) : (
            <Button title={t('openSettings')} onPress={() => void Linking.openSettings()} />
          )}
        </Empty>
        {manualEntry}
        {notFound}
      </Page>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: 'black' }}>
      <Stack.Screen options={{ headerRight: () => <IconButton icon={torch ? 'flash' : 'flash-off'} label={t(torch ? 'torchOff' : 'torchOn')} onPress={() => setTorch(!torch)} /> }} />
      {focused ? (
        <CameraView
          key={attempt}
          style={StyleSheet.absoluteFill}
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'codabar', 'itf14', 'qr', 'datamatrix', 'pdf417', 'aztec'] }}
          onBarcodeScanned={missing ? undefined : (r) => void use(r.data)}
          onMountError={(e) => setError(e.message)}
        />
      ) : null}
      <View pointerEvents="none" style={styles.center}>
        <View style={styles.frame} />
        <Txt color="white" style={styles.hint}>{t('pointCameraAtBarcode')}</Txt>
      </View>
      <View style={styles.bottom}>{manualEntry}</View>
      {notFound}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  frame: { width: 270, height: 180, borderWidth: 3, borderColor: 'white', borderRadius: 16 },
  hint: { backgroundColor: '#0009', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, textAlign: 'center' },
  bottom: { position: 'absolute', left: 16, right: 16, bottom: 48 },
});
