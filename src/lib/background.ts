// 裏で 1 日に 1 回ほど料金表を取り直し、登録しているサブスクが値上げされていたら知らせる（プレミアム）。
// iPhone が裏の処理を動かす時刻は決められないので、届くのは「だいたい 1 日 1 回」。
// アプリを開いたときにも同じことを確かめる（store.tsx の priceChanges）。
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { PRICES_URL } from './config';
import { yen } from './format';
import { notifyNow } from './notify';
import { PREMIUM_CACHE_KEY } from './premium';
import { chargeOf, labelOf } from './pricing';
import { STORAGE_KEYS, isCatalog } from './store';
import type { Sub } from './types';

const TASK = 'price-check';
const NOTIFIED_KEY = 'price-notified';

TaskManager.defineTask(TASK, async () => {
  try {
    if (!PRICES_URL) return BackgroundTask.BackgroundTaskResult.Success;
    const res = await fetch(`${PRICES_URL}?t=${Date.now()}`);
    if (!res.ok) return BackgroundTask.BackgroundTaskResult.Failed;
    const data = await res.json();
    if (!isCatalog(data)) return BackgroundTask.BackgroundTaskResult.Failed;
    await AsyncStorage.setItem(STORAGE_KEYS.catalog, JSON.stringify({ fetchedAt: Date.now(), data }));

    const premium = (await AsyncStorage.getItem(PREMIUM_CACHE_KEY)) === '1';
    if (!premium) return BackgroundTask.BackgroundTaskResult.Success;
    const subs: Sub[] = JSON.parse((await AsyncStorage.getItem(STORAGE_KEYS.subs)) ?? '[]');
    const notified: Record<string, number> = JSON.parse((await AsyncStorage.getItem(NOTIFIED_KEY)) ?? '{}');
    for (const s of subs) {
      if (s.serviceId === 'custom' || s.actualAmount) continue;
      const now = chargeOf(data, s);
      // 同じ値上げは 1 回だけ知らせる
      if (s.knownAmount > 0 && now !== s.knownAmount && notified[s.id] !== now) {
        notified[s.id] = now;
        await notifyNow(
          now > s.knownAmount ? `${labelOf(data, s)}が値上げされました` : `${labelOf(data, s)}の値段が変わりました`,
          `${yen(s.knownAmount)} → ${yen(now)}。アプリで見直しを確かめましょう`,
          { kind: 'price', subId: s.id },
        );
      }
    }
    await AsyncStorage.setItem(NOTIFIED_KEY, JSON.stringify(notified));
    return BackgroundTask.BackgroundTaskResult.Success;
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed;
  }
});

export async function registerBackground() {
  if (Platform.OS === 'web') return;
  try {
    const status = await BackgroundTask.getStatusAsync();
    if (status !== BackgroundTask.BackgroundTaskStatus.Available) return;
    if (!(await TaskManager.isTaskRegisteredAsync(TASK))) {
      await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 12 * 60 });
    }
  } catch {
    // 裏の処理が使えない端末では、アプリを開いたときだけ確かめる
  }
}
