import { useEffect } from 'react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { Button, Txt } from '../components/ui';
import { useT } from '../lib/i18n';
import { loadSettings } from '../lib/settings';
import { useTheme } from '../lib/theme';

// Cualquier fallo se muestra con su texto, nunca un ícono mudo.
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const theme = useTheme();
  const t = useT();
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: theme.bg }}>
      <Txt bold size={20}>{t('error')}</Txt>
      <Txt muted>{error.message}</Txt>
      <Button title={t('retry')} onPress={() => void retry()} />
    </View>
  );
}

export default function RootLayout() {
  const theme = useTheme();
  const t = useT();
  useEffect(() => {
    loadSettings().catch((e) => console.error(e));
  }, []);
  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{
        headerStyle: { backgroundColor: theme.bg },
        headerTintColor: theme.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: theme.bg },
      }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="scan" options={{ title: t('barcodeScanner') }} />
        <Stack.Screen name="product/[id]" options={{ title: t('productDetail') }} />
        <Stack.Screen name="product/edit" options={{ title: t('addProduct') }} />
        <Stack.Screen name="sale/new" options={{ title: t('newSale') }} />
        <Stack.Screen name="movement/new" options={{ title: t('addMovement') }} />
      </Stack>
    </>
  );
}
