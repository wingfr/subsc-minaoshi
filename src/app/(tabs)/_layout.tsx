import { Tabs } from 'expo-router';
import React from 'react';
import { TabBar } from '@/components/TabBar';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function TabsLayout() {
  const { priceChanges } = useStore();
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: C.bg }, animation: 'shift' }}>
      <Tabs.Screen name="index" options={{ title: 'ホーム', tabBarBadge: priceChanges.length || undefined }} />
      <Tabs.Screen name="calendar" options={{ title: 'カレンダー' }} />
      <Tabs.Screen name="review" options={{ title: '見直し' }} />
      <Tabs.Screen name="settings" options={{ title: '設定' }} />
    </Tabs>
  );
}
