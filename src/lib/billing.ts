// 引き落とし日の計算（カレンダー・今月の合計・次の引き落とし・通知）。
import { chargeOf } from './pricing';
import type { Catalog, Sub } from './types';

export const daysInMonth = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

/** その月（m0 は 0 始まり）に引き落とされる日。引き落としが無い月は null */
export function dayIn(sub: Sub, y: number, m0: number): number | null {
  if (sub.cycle === 'year' && (sub.billingMonth ?? 1) !== m0 + 1) return null;
  return Math.min(sub.billingDay, daysInMonth(y, m0));
}

export type Charge = { sub: Sub; day: number; amount: number };

/** その月の引き落としを日ごとに */
export function chargesIn(cat: Catalog, subs: Sub[], y: number, m0: number): Map<number, Charge[]> {
  const map = new Map<number, Charge[]>();
  for (const sub of subs) {
    const day = dayIn(sub, y, m0);
    if (day == null) continue;
    map.set(day, [...(map.get(day) ?? []), { sub, day, amount: chargeOf(cat, sub) }]);
  }
  for (const list of map.values()) list.sort((a, b) => b.amount - a.amount);
  return map;
}

export function monthTotal(cat: Catalog, subs: Sub[], y: number, m0: number): number {
  let n = 0;
  for (const list of chargesIn(cat, subs, y, m0).values()) for (const c of list) n += c.amount;
  return n;
}

/** from の日（その日をふくむ）から見て、次に引き落とされる日 */
export function nextCharge(sub: Sub, from: Date): Date {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let i = 0; i < 13; i++) {
    const y = start.getFullYear();
    const m0 = start.getMonth() + i;
    const yy = y + Math.floor(m0 / 12);
    const mm = ((m0 % 12) + 12) % 12;
    const d = dayIn(sub, yy, mm);
    if (d == null) continue;
    const date = new Date(yy, mm, d);
    if (date >= start) return date;
  }
  return start;
}

/** 近い順の引き落とし（ホームの「次の引き落とし」） */
export function upcoming(cat: Catalog, subs: Sub[], from: Date, count: number): Charge[] {
  return subs
    .map((sub) => {
      const d = nextCharge(sub, from);
      return { sub, day: d.getTime(), amount: chargeOf(cat, sub), date: d };
    })
    .sort((a, b) => a.day - b.day || b.amount - a.amount)
    .slice(0, count)
    .map(({ sub, date, amount }) => ({ sub, day: date.getTime(), amount }));
}

export function daysUntil(from: Date, ts: number): number {
  const a = new Date(from.getFullYear(), from.getMonth(), from.getDate()).getTime();
  return Math.round((ts - a) / 86400000);
}
