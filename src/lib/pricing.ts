// 料金表から値段を引く。画面にも計算にも使う（React Native を読まない。tools/sim-savings.ts でも動く）。
import type { Catalog, Category, Cycle, Plan, PriceEntry, Profile, Requirement, Service, Sub, Via } from './types';

export function findService(cat: Catalog, id: string): Service | undefined {
  return cat.services.find((s) => s.id === id);
}

export function findPlan(cat: Catalog, sub: Pick<Sub, 'serviceId' | 'planId'>): { service?: Service; plan?: Plan } {
  const service = findService(cat, sub.serviceId);
  return { service, plan: service?.plans.find((p) => p.id === sub.planId) };
}

export const TAX = 0.1;

/** 円にする。税抜きの値段には消費税を足し、ドルは料金表のレートで目安にする（$20 → $22 → ¥3,652） */
export function yenOf(e: Pick<PriceEntry, 'amount' | 'currency' | 'taxExcluded'>, usdJpy: number): number {
  const withTax = e.taxExcluded ? Math.round(e.amount * (1 + TAX) * 100) / 100 : e.amount;
  return Math.round(e.currency === 'USD' ? withTax * usdJpy : withTax);
}

export const perYear = (cycle: Cycle) => (cycle === 'month' ? 12 : 1);

/** その払い方・周期の値段。払い方が一致するものを先に、なければ any */
export function entryFor(plan: Plan, via: Via, cycle: Cycle): PriceEntry | undefined {
  const same = plan.prices.filter((p) => p.cycle === cycle);
  return same.find((p) => p.via === via) ?? same.find((p) => p.via === 'any') ?? same[0];
}

/** プランで選べる周期（月払い・年払い） */
export function cyclesOf(plan: Plan): Cycle[] {
  const s = new Set(plan.prices.map((p) => p.cycle));
  return (['month', 'year'] as Cycle[]).filter((c) => s.has(c));
}

/** プランで払い方によって値段が変わるか（変わるなら、どの払い方か選んでもらう） */
export function viaMatters(plan: Plan): boolean {
  return plan.prices.some((p) => p.via !== 'any');
}

export function isUsd(plan: Plan | undefined): boolean {
  return !!plan?.prices.some((p) => p.currency === 'USD');
}

/** 1 回の引き落とし額（円） */
export function chargeOf(cat: Catalog, sub: Sub): number {
  if (sub.serviceId === 'custom') return sub.customAmount ?? 0;
  if (sub.actualAmount && sub.actualAmount > 0) return sub.actualAmount;
  const { plan } = findPlan(cat, sub);
  const e = plan ? entryFor(plan, sub.via, sub.cycle) : undefined;
  return e ? yenOf(e, cat.usdJpy) : sub.knownAmount;
}

/** 年額（円） */
export function annualOf(cat: Catalog, sub: Sub): number {
  return chargeOf(cat, sub) * perYear(sub.cycle);
}

/** 月あたり（円・目安） */
export function monthlyOf(cat: Catalog, sub: Sub): number {
  return Math.round(annualOf(cat, sub) / 12);
}

export function categoryOf(cat: Catalog, sub: Sub): Category {
  if (sub.serviceId === 'custom') return sub.customCategory ?? 'other';
  const { service, plan } = findPlan(cat, sub);
  return plan?.category ?? service?.category ?? 'other';
}

export function nameOf(cat: Catalog, sub: Sub): string {
  if (sub.serviceId === 'custom') return sub.customName || '自分で入力';
  return findService(cat, sub.serviceId)?.short ?? '（料金表にないサービス）';
}

/** メモがあれば名前に添える（通知・トースト・見出しなど、1 行で見分けたいところ） */
export function labelOf(cat: Catalog, sub: Sub): string {
  return sub.memo ? `${nameOf(cat, sub)}（${sub.memo}）` : nameOf(cat, sub);
}

export function planNameOf(cat: Catalog, sub: Sub): string {
  if (sub.serviceId === 'custom') return sub.cycle === 'month' ? '月払い' : '年払い';
  return findPlan(cat, sub).plan?.name ?? '';
}

export function colorOf(cat: Catalog, sub: Sub): string | undefined {
  return sub.serviceId === 'custom' ? undefined : findService(cat, sub.serviceId)?.color;
}

export function eligible(req: Requirement | undefined, profile: Profile): boolean {
  if (!req) return true;
  if (req === 'univ') return profile.student !== 'none';
  if (req === 'univ_young') return profile.student === 'univ_young';
  return profile.prime;
}

export const CATEGORY_LABEL: Record<Category, string> = {
  music: '音楽',
  video: '動画',
  ai: 'AI',
  shopping: '買い物',
  game: 'ゲーム',
  cloud: 'クラウド・仕事',
  books: '本・学び',
  other: 'その他',
};

export const CATEGORY_ORDER: Category[] = ['music', 'video', 'ai', 'shopping', 'game', 'cloud', 'books', 'other'];

export const VIA_LABEL: Record<Via, string> = {
  app: 'App Store',
  web: 'Web・カード',
  carrier: '携帯会社',
};

/** YYYY-MM-DD → 12月21日 */
const mdText = (iso: string) => {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}月${d}日`;
};

/**
 * 料金表全体の確認日の表示。全画面がここを読む（サービスごとの確認日は service.checkedAt）。
 * サービスによって確認日がちがうときは「12月21日〜22日」のように幅で出す
 */
export function catalogCheckedLabel(cat: Catalog): string {
  const dates = cat.services.map((s) => s.checkedAt).filter(Boolean).sort();
  if (dates.length === 0) return mdText(cat.updatedAt);
  const lo = dates[0];
  const hi = dates[dates.length - 1];
  if (lo === hi) return mdText(lo);
  const [, lm] = lo.split('-').map(Number);
  const [, hm, hd] = hi.split('-').map(Number);
  return lm === hm ? `${mdText(lo)}〜${hd}日` : `${mdText(lo)}〜${hm}月${hd}日`;
}

/** サービスの確認日の表示（「12月21日確認」） */
export const serviceCheckedLabel = (s: Pick<Service, 'checkedAt'>) => `${mdText(s.checkedAt)}確認`;

/**
 * いちばん安い入口（「学生 ¥580〜」）。月払いで一番安いプランと、その短い名前。
 * 月払いが無いサービスだけ、年額を 12 で割る
 */
export function cheapestOf(s: Service, usdJpy: number): { amount: number; label: string; perMonthOfYear: boolean } {
  let best: { amount: number; plan: Plan; perMonthOfYear: boolean } | null = null;
  const hasMonthly = s.plans.some((p) => p.prices.some((e) => e.cycle === 'month'));
  for (const p of s.plans)
    for (const e of p.prices) {
      if (hasMonthly && e.cycle !== 'month') continue;
      const a = Math.round((yenOf(e, usdJpy) * perYear(e.cycle)) / 12);
      if (!best || a < best.amount) best = { amount: a, plan: p, perMonthOfYear: e.cycle === 'year' };
    }
  if (!best) return { amount: 0, label: '', perMonthOfYear: false };
  return { amount: best.amount, label: best.plan.short ?? best.plan.name, perMonthOfYear: best.perMonthOfYear };
}
