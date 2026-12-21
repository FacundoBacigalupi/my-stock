import { Tabs } from 'expo-router';
import { Ionicons, type IconName } from '../../components/ui';
import { useT } from '../../lib/i18n';
import { useTheme } from '../../lib/theme';

export default function TabsLayout() {
  const theme = useTheme();
  const t = useT();
  const tab = (title: string, icon: IconName, headerTitle = title) => ({
    title,
    headerTitle,
    tabBarIcon: ({ color, size }: { color: unknown; size: number }) => <Ionicons name={icon} color={color as string} size={size} />,
  });
  return (
    <Tabs screenOptions={{
      headerStyle: { backgroundColor: theme.bg },
      headerTintColor: theme.text,
      headerShadowVisible: false,
      sceneStyle: { backgroundColor: theme.bg },
      tabBarActiveTintColor: theme.primary,
      tabBarInactiveTintColor: theme.muted,
      tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
    }}>
      <Tabs.Screen name="index" options={tab(t('navHome'), 'home-outline', t('appTitle'))} />
      <Tabs.Screen name="products" options={tab(t('navProducts'), 'cube-outline')} />
      <Tabs.Screen name="movements" options={tab(t('navMovements'), 'swap-vertical-outline')} />
      <Tabs.Screen name="sales" options={tab(t('navSales'), 'cart-outline')} />
      <Tabs.Screen name="settings" options={tab(t('navSettings'), 'settings-outline')} />
    </Tabs>
  );
}
