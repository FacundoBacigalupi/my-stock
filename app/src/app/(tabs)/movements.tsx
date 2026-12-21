import { useState } from 'react';
import { router, Tabs } from 'expo-router';
import { FlatList, View } from 'react-native';
import { ReportSheet } from '../../components/ReportSheet';
import { Button, Empty, IconButton, MovementRow } from '../../components/ui';
import { useQuery } from '../../lib/db';
import { useT } from '../../lib/i18n';
import { listMovements } from '../../lib/repo';

export default function Movements() {
  const t = useT();
  const [report, setReport] = useState(false);
  const movements = useQuery((db) => listMovements(db, { limit: 300 }));
  return (
    <View style={{ flex: 1 }}>
      <Tabs.Screen options={{ headerRight: () => <IconButton icon="share-outline" label={t('generateReport')} onPress={() => setReport(true)} /> }} />
      <FlatList
        data={movements ?? []}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ padding: 16, gap: 8 }}
        ListEmptyComponent={movements ? <Empty icon="swap-vertical-outline" text={t('noMovements')} /> : undefined}
        renderItem={({ item }) => <MovementRow movement={item} />}
      />
      <Button icon="add" title={t('addMovement')} onPress={() => router.push('/movement/new')} style={{ margin: 12 }} />
      <ReportSheet kind="movements" visible={report} onClose={() => setReport(false)} />
    </View>
  );
}
