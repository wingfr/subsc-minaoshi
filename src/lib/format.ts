export const yen = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;

export const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

/** 2026-12-21 → 12月21日 */
export function mdOf(iso: string) {
  const [, m, d] = iso.split('-').map(Number);
  return `${m}月${d}日`;
}

export function ymdOf(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function whenText(days: number) {
  if (days <= 0) return '今日';
  if (days === 1) return '明日';
  return `${days}日後`;
}

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
