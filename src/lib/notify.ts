// 引き落としの前日の通知（スマホの中で予約する通知。サーバーは使わない）。
// iPhone は予約できる通知が 64 件までなので、近い順に 60 件だけ予約し、アプリを開くたびに予約し直す。
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { nextCharge } from './billing';
import { yen } from './format';
import { chargeOf, labelOf } from './pricing';
import type { Catalog, Sub } from './types';

const MAX = 60;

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

/** 前日の通知を予約し直す（予約していた引き落としの通知は全部消してから） */
export async function rescheduleAll(cat: Catalog, subs: Sub[], hour: number, enabled: boolean) {
  if (Platform.OS === 'web') return;
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    scheduled.filter((n) => n.content.data?.kind === 'charge').map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
  if (!enabled || !(await hasPermission())) return;

  const now = new Date();
  const items: { at: Date; sub: Sub }[] = [];
  for (const sub of subs) {
    // 次の 3 回ぶん（月払いなら 3 か月、年払いなら 1 回）
    let from = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    for (let i = 0; i < (sub.cycle === 'month' ? 3 : 1); i++) {
      const d = nextCharge(sub, from);
      const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, hour, 0, 0);
      if (at > now) items.push({ at, sub });
      from = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    }
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());

  // 同じ日に何件もあるときは 1 つの通知にまとめる
  const byDay = new Map<string, { at: Date; subs: Sub[] }>();
  for (const it of items) {
    const k = it.at.toDateString();
    const g = byDay.get(k) ?? { at: it.at, subs: [] };
    g.subs.push(it.sub);
    byDay.set(k, g);
  }
  const groups = [...byDay.values()].slice(0, MAX);
  for (const g of groups) {
    const total = g.subs.reduce((n, s) => n + chargeOf(cat, s), 0);
    const names = g.subs.map((s) => labelOf(cat, s));
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `明日 ${yen(total)} の引き落とし`,
        body: names.length === 1 ? `${names[0]} ${yen(total)} が引き落とされます` : `${names.slice(0, 3).join('・')}${names.length > 3 ? ` ほか${names.length - 3}件` : ''}`,
        data: { kind: 'charge', subId: g.subs[0].id },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: g.at },
    });
  }
}

/** すぐに出すお知らせ（値上げ・期間限定の特典など） */
export async function notifyNow(title: string, body: string, data: Record<string, unknown> = {}) {
  if (Platform.OS === 'web' || !(await hasPermission())) return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
}
