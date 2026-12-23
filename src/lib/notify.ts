// 引き落としのお知らせ（スマホの中で予約する通知。サーバーは使わない）。
// いつ・何を知らせるかは billing.ts の planReminders で決める（毎月は前日、年払いの更新と無料体験の終了は 7 日前と 3 日前）。
// iPhone は予約できる通知が 64 件までなので、近い順に 60 件だけ予約する。
// 登録の追加・変更・削除、見直しの「実施した」、料金表・設定が変わるたびに、全部消して予約し直す（_layout.tsx）。
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { planReminders } from './billing';
import type { Catalog, Sub } from './types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export async function askPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  const res = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowSound: true, allowBadge: false } });
  return res.granted;
}

export async function hasPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  return (await Notifications.getPermissionsAsync()).granted;
}

// 予約し直しは時間がかかる（最大 60 件を 1 件ずつ）。続けて呼ばれたときに、消す処理と予約する処理が入りまじって
// 同じ通知が二重に予約されないよう、前の予約し直しが終わってから次を始める
let queue: Promise<void> = Promise.resolve();
// いま予約してある中身（アプリを開きなおしたら空。そのときは必ず予約し直す）
let lastKey = '';

/** 引き落としのお知らせを予約し直す（予約していた引き落としの通知は全部消してから） */
export function rescheduleAll(cat: Catalog, subs: Sub[], hour: number, enabled: boolean): Promise<void> {
  queue = queue.then(() => doReschedule(cat, subs, hour, enabled)).catch(() => {});
  return queue;
}

async function doReschedule(cat: Catalog, subs: Sub[], hour: number, enabled: boolean) {
  if (Platform.OS === 'web') return;
  const granted = enabled && (await hasPermission());
  const plan = granted ? planReminders(cat, subs, new Date(), hour, 60) : [];
  const key = JSON.stringify(plan.map((r) => [r.at.getTime(), r.title, r.body]));
  if (key === lastKey) return; // 予定が前と同じ（見直しの答えだけが変わった、など）

  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.data?.kind === 'charge').map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  lastKey = '';
  for (const r of plan) {
    await Notifications.scheduleNotificationAsync({
      content: { title: r.title, body: r.body, data: { kind: 'charge', subId: r.subId } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at },
    });
  }
  // 全部予約できてから「済んだ」と覚える（途中で失敗したら、次の呼び出しでやり直す）
  lastKey = key;
}

/** すぐに出すお知らせ（値上げ・期間限定の特典など） */
export async function notifyNow(title: string, body: string, data: Record<string, unknown> = {}) {
  if (Platform.OS === 'web' || !(await hasPermission())) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
}

/** 設定の画面に出す、どの通知がいつ来るかの説明 */
export const REMINDER_RULE_TEXT = '月払いは引き落としの前日、年払いの更新と無料体験の終了は7日前と3日前に、選んだ時刻に届きます。日付未設定のものには届きません。';
