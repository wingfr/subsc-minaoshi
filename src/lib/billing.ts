// 引き落とし日の計算（カレンダー・今月や来月の合計・今後 12 か月・次の引き落とし・通知の予定）。
// React Native を読まない（tools/sim-savings.ts でも動く）。
//
// 日付の持ち方（Sub.date）:
// - 「次の引き落とし日」を 1 つだけ持つ。毎月ならその「日」、毎年ならその「月と日」でくり返す
// - その月に無い日（29〜31 日）は、その月の月末に寄せる
// - 無料体験中（Sub.trial）は、date が体験の終了日＝最初に払う日。それより前には引き落としが無い
// - date が無いもの（日付未設定）は、カレンダー・通知・月の合計に入れない（うその日付で数えない）
import { ymdOf } from './format';
import { chargeOf, labelOf, perYear } from './pricing';
import type { Catalog, Sub } from './types';

export const daysInMonth = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();

/** YYYY-MM-DD → 年・月（0 始まり）・日 */
export function parseYmd(s: string | undefined): { y: number; m0: number; d: number } | null {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  return { y: Number(m[1]), m0: Number(m[2]) - 1, d: Number(m[3]) };
}

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** 日付が決まっているか */
export const hasDate = (sub: Sub) => !!parseYmd(sub.date);

/** いま無料体験中か（終了日がまだ来ていない） */
export function inTrial(sub: Sub, today: Date): boolean {
  if (!sub.trial) return false;
  const p = parseYmd(sub.date);
  if (!p) return true; // 終了日が分からない無料体験は、体験中として扱う
  return startOfDay(today) < new Date(p.y, p.m0, p.d);
}

/**
 * 古い形（billingDay・billingMonth）を、新しい形（date）に変える。もう新しい形なら何もしない。
 * 読みこみ（端末に保存したもの・バックアップ）のたびに通す。
 *
 * 毎月・毎年払いでは、date は「何日に（毎年なら何月何日に）落ちるか」を示すだけで、くり返しは前後どちらにも続く。
 * なので、その日がちゃんとある月（31 日払いなら 31 日がある月）の、今日以降でいちばん近い日を date にする。
 * 2 月など、その日が無い月は月末に寄せて数えられる（dayIn）。
 */
export function migrateSub(sub: Sub, today: Date): Sub {
  const { billingDay, billingMonth, ...rest } = sub;
  if (rest.date !== undefined || typeof billingDay !== 'number') return rest;
  const day = Math.min(31, Math.max(1, Math.round(billingDay)));
  const t = startOfDay(today);
  for (let i = 0; i < 60; i++) {
    const y = t.getFullYear() + Math.floor((t.getMonth() + i) / 12);
    const m0 = (t.getMonth() + i) % 12;
    if (sub.cycle === 'year' && (billingMonth ?? 1) !== m0 + 1) continue;
    if (day > daysInMonth(y, m0)) continue;
    const d = new Date(y, m0, day);
    if (d >= t || i > 0) return { ...rest, date: ymdOf(d) };
  }
  return rest;
}

/** その月（m0 は 0 始まり）に引き落とされる日。引き落としが無い月・日付未設定は null */
export function dayIn(sub: Sub, y: number, m0: number): number | null {
  const p = parseYmd(sub.date);
  if (!p) return null;
  if (sub.cycle === 'year' && p.m0 !== m0) return null;
  const day = Math.min(p.d, daysInMonth(y, m0));
  // 無料体験は、終了日より前には引き落としが無い
  if (sub.trial && new Date(y, m0, day) < new Date(p.y, p.m0, p.d)) return null;
  return day;
}

export type Charge = { sub: Sub; day: number; amount: number };

/** その月の引き落としを日ごとに（日付未設定は入らない） */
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

/** その月に実際に引き落とされる額（年払いは落ちる月に全額。日付未設定は入らない） */
export function monthTotal(cat: Catalog, subs: Sub[], y: number, m0: number): number {
  let n = 0;
  for (const list of chargesIn(cat, subs, y, m0).values()) for (const c of list) n += c.amount;
  return n;
}

/** 日付未設定の件数（合計の注記に使う） */
export const undatedCount = (subs: Sub[]) => subs.filter((s) => !hasDate(s)).length;

/** from の日（その日をふくむ）から見て、次に引き落とされる日。日付未設定は null */
export function nextCharge(sub: Sub, from: Date): Date | null {
  if (!hasDate(sub)) return null;
  const start = startOfDay(from);
  for (let i = 0; i < 26; i++) {
    const m0 = start.getMonth() + i;
    const yy = start.getFullYear() + Math.floor(m0 / 12);
    const mm = ((m0 % 12) + 12) % 12;
    const d = dayIn(sub, yy, mm);
    if (d == null) continue;
    const date = new Date(yy, mm, d);
    if (date >= start) return date;
  }
  return null;
}

/** from から数えて n 回ぶんの引き落とし日 */
export function nextCharges(sub: Sub, from: Date, n: number): Date[] {
  const out: Date[] = [];
  let cur: Date | null = startOfDay(from);
  while (out.length < n && cur) {
    const d = nextCharge(sub, cur);
    if (!d) break;
    out.push(d);
    cur = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
  }
  return out;
}

/** 近い順の引き落とし（ホームの「次の引き落とし」。日付未設定は入らない） */
export function upcoming(cat: Catalog, subs: Sub[], from: Date, count: number): Charge[] {
  return subs
    .map((sub) => ({ sub, date: nextCharge(sub, from), amount: chargeOf(cat, sub) }))
    .filter((x): x is { sub: Sub; date: Date; amount: number } => !!x.date)
    .sort((a, b) => a.date.getTime() - b.date.getTime() || b.amount - a.amount)
    .slice(0, count)
    .map(({ sub, date, amount }) => ({ sub, day: date.getTime(), amount }));
}

/**
 * 今後 12 か月に実際に引き落とされる額（今日から、1 年後の前日まで）。
 * 日付未設定でも、毎月・毎年払いなら 12 か月の額は日付によらないので入れる（毎月×12、毎年×1）。
 * 日付未設定の無料体験は、いつから払うか分からないので入れない。
 */
export function next12Total(cat: Catalog, subs: Sub[], from: Date): number {
  const start = startOfDay(from);
  const end = new Date(start.getFullYear() + 1, start.getMonth(), start.getDate());
  let n = 0;
  for (const sub of subs) {
    if (!hasDate(sub)) {
      if (!sub.trial) n += chargeOf(cat, sub) * perYear(sub.cycle);
      continue;
    }
    for (const d of nextCharges(sub, start, 13)) if (d < end) n += chargeOf(cat, sub);
  }
  return n;
}

export function daysUntil(from: Date, ts: number): number {
  const a = startOfDay(from).getTime();
  return Math.round((ts - a) / 86400000);
}

export type Reminder = { at: Date; title: string; body: string; subId: string };

const yenText = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;
const md = (d: Date) => `${d.getMonth() + 1}月${d.getDate()}日`;

/**
 * 通知の予定（スマホの中で予約する通知）。
 * - 毎月払い：引き落としの前日（選んだ時刻）。次の 3 回ぶん
 * - 毎年払いの更新：7 日前と 3 日前
 * - 無料体験の終了：7 日前と 3 日前（終わったあとは、その周期の決まりに従う）
 * - 日付未設定は通知しない。過ぎた時刻は入れない。同じ時刻のものは 1 つにまとめる。多くても max 件
 */
export function planReminders(cat: Catalog, subs: Sub[], now: Date, hour: number, max = 60): Reminder[] {
  type Item = { at: Date; sub: Sub; kind: 'month' | 'year' | 'trial'; charge: Date };
  const items: Item[] = [];
  const at = (d: Date, before: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - before, hour, 0, 0);
  for (const sub of subs) {
    if (!hasDate(sub)) continue;
    const p = parseYmd(sub.date)!;
    const trialEnd = sub.trial ? new Date(p.y, p.m0, p.d) : null;
    const charges = nextCharges(sub, now, sub.cycle === 'month' ? 3 : 2);
    for (const c of charges) {
      const isTrialEnd = !!trialEnd && c.getTime() === trialEnd.getTime();
      const kind: Item['kind'] = isTrialEnd ? 'trial' : sub.cycle;
      const befores = kind === 'month' ? [1] : [7, 3];
      for (const b of befores) {
        const t = at(c, b);
        if (t > now) items.push({ at: t, sub, kind, charge: c });
      }
    }
  }
  items.sort((a, b) => a.at.getTime() - b.at.getTime());

  // 同じ時刻・同じ種類のものは 1 つにまとめる
  const groups = new Map<string, Item[]>();
  for (const it of items) {
    const k = `${it.at.getTime()}:${it.kind}:${it.kind === 'month' ? '' : it.sub.id}`;
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }
  const out: Reminder[] = [];
  for (const list of groups.values()) {
    const first = list[0];
    const days = Math.round((startOfDay(first.charge).getTime() - startOfDay(first.at).getTime()) / 86400000);
    const name = labelOf(cat, first.sub);
    const price = `${yenText(chargeOf(cat, first.sub))}/${first.sub.cycle === 'month' ? '月' : '年'}`;
    if (first.kind === 'month') {
      const total = list.reduce((n, it) => n + chargeOf(cat, it.sub), 0);
      const names = list.map((it) => labelOf(cat, it.sub));
      out.push({
        at: first.at,
        title: `明日 ${yenText(total)} の引き落とし`,
        body: names.length === 1 ? `${names[0]} ${yenText(total)} が引き落とされます` : `${names.slice(0, 3).join('・')}${names.length > 3 ? ` ほか${names.length - 3}件` : ''}`,
        subId: first.sub.id,
      });
    } else if (first.kind === 'trial') {
      out.push({
        at: first.at,
        title: `${name}の無料体験は、あと${days}日で終わります`,
        body: `${md(first.charge)}から ${price} の支払いが始まります。続けないなら、それまでに解約を。`,
        subId: first.sub.id,
      });
    } else {
      out.push({
        at: first.at,
        title: `${name}の年払いの更新まで、あと${days}日`,
        body: `${md(first.charge)}に ${yenText(chargeOf(cat, first.sub))} が引き落とされます。`,
        subId: first.sub.id,
      });
    }
  }
  out.sort((a, b) => a.at.getTime() - b.at.getTime());
  return out.slice(0, max);
}
