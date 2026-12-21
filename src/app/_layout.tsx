import * as Notifications from 'expo-notifications';
import { router, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FxProvider } from '@/components/Fx';
import { registerBackground } from '@/lib/background';
import { rescheduleAll } from '@/lib/notify';
import { PremiumProvider } from '@/lib/premium';
import { StoreProvider, useStore } from '@/lib/store';
import { C } from '@/lib/theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Gate() {
  const { loaded, profile, subs, catalog, settings } = useStore();

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {});
  }, [loaded]);

  // 登録・料金表・通知の設定が変わったら、前日の通知を予約し直す
  const sig = JSON.stringify([subs, catalog.updatedAt, settings]);
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => rescheduleAll(catalog, subs, settings.notifyHour, settings.notify).catch(() => {}), 400);
    return () => clearTimeout(t);
    // sig だけを見る（中身が同じなら予約し直さない）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, sig]);

  useEffect(() => {
    registerBackground();
  }, []);

  // 通知を押したら、そのサブスクの画面を開く
  const lastResponse = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const id = lastResponse?.notification.request.content.data?.subId;
    if (loaded && profile.answered && typeof id === 'string' && subs.some((s) => s.id === id)) {
      router.push({ pathname: '/sub/[id]', params: { id } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastResponse, loaded]);

  if (!loaded) return null;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}>
      <Stack.Protected guard={!profile.answered}>
        <Stack.Screen name="onboarding" options={{ animation: 'fade' }} />
      </Stack.Protected>
      <Stack.Protected guard={profile.answered}>
        <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
        <Stack.Screen name="add/index" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add/form" />
        <Stack.Screen name="sub/[id]" />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile" options={{ presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StoreProvider>
          <PremiumProvider>
            <FxProvider>
              <StatusBar style="dark" />
              <Gate />
            </FxProvider>
          </PremiumProvider>
        </StoreProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
