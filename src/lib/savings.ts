// 「年にいくら浮くか」を出す。AI は使わず、料金表だけで計算する。同じ登録なら毎回同じ数字になる。
//
// 考え方:
// - 1 件のサブスクごとに、取れる案（学割・払い方・年払い・プライム会員価格・乗り換え・かぶり・期間限定）を全部出す
// - 合計は「1 件につき一番大きい案だけ」を足す。同じサブスクに 2 つの案を足して、多く見せない
// - 家族プランは、家族も同じサービスを払っているかが分からないので、合計に入れず別に出す
// - 「実施した」案があるサブスクは、もう状況が変わったので、そのサブスクの案はすべて合計から外す（浮かせた額は別に数える）
// - 「見送る」案は、その案だけ外す（同じサブスクのほかの案は残る）
// - 音楽が聞けるサブスクが 2 つ以上なら、利用者が「残す」と選んだ 1 つ以外をやめる前提で数える
import { annualOf, chargeOf, eligible, findPlan, perYear, yenOf } from './pricing';
import type { Catalog, Decision, FamilyTip, PriceEntry, Profile, Review, Saving, SavingKind, Sub } from './types';

export type ReviewOpts = {
  /** 見直しの案への答え（id は Saving.id） */
  decisions?: Record<string, Decision>;
  /** 音楽で残すサブスクの id（選んでいなければ、おすすめ） */
  musicKeeper?: string;
};

const yen = (n: number) => `¥${Math.round(n).toLocaleString('ja-JP')}`;

/** 乗り換え先になる組（AI は使い心地がちがうので、乗り換えは出さない） */
const SWAPPABLE = new Set(['music']);

function groupOf(cat: Catalog, sub: Sub): string | undefined {
  const { service, plan } = findPlan(cat, sub);
  return plan?.swapGroup ?? service?.swapGroup;
}

/** 同じ役割のプランか（YouTube Premium と YouTube Music Premium は、同じ個人でも役割がちがう） */
function sameRole(a: { tier: string; swapGroup?: string; includes?: string[] }, b: typeof a) {
  return a.tier === b.tier && (a.swapGroup ?? '') === (b.swapGroup ?? '') && (a.includes ?? []).join() === (b.includes ?? []).join();
}

function entryAnnual(e: PriceEntry, usdJpy: number) {
  return yenOf(e, usdJpy) * perYear(e.cycle);
}

const KIND_WORD: Partial<Record<SavingKind | 'member', string>> = {
  student: '学生プラン',
  annual: '年払い',
};

export function review(cat: Catalog, subs: Sub[], profile: Profile, today: string, opts: ReviewOpts = {}): Review {
  const all: Saving[] = [];
  const family: FamilyTip[] = [];

  // かぶり（音楽以外）：ほかのサブスクのプランに含まれているか（Apple One の Apple TV・iCloud+ など）
  const coveredBy = (s: Sub) =>
    subs.find((o) => {
      if (o.id === s.id) return false;
      const inc = findPlan(cat, o).plan?.includes ?? [];
      return inc.includes(s.serviceId) || inc.includes(`${s.serviceId}/${s.planId}`);
    });
  // 音楽：音楽のサブスク（Spotify など）と、音楽も聞けるサブスク（YouTube Premium・Apple One）
  const musicSubs = subs.filter((s) => s.serviceId !== 'custom' && groupOf(cat, s) === 'music');
  const musicCovers = subs.filter((s) => findPlan(cat, s).plan?.includes?.includes('music'));
  const musicCandidates = [...musicCovers, ...musicSubs];
  // おすすめ：音楽も聞けるサブスクがあればそれを残す。なければ一番安い音楽のサブスク（同じ値段なら先に登録したもの）
  const cheapestMusic = [...musicSubs].sort((a, b) => annualOf(cat, a) - annualOf(cat, b) || a.createdAt.localeCompare(b.createdAt))[0];
  const recommended = musicCovers[0] ?? cheapestMusic;
  const keeper = musicCandidates.find((s) => s.id === opts.musicKeeper) ?? recommended;

  for (const sub of subs) {
    if (sub.serviceId === 'custom') continue;
    const { service, plan } = findPlan(cat, sub);
    if (!service || !plan) continue;
    const cur = annualOf(cat, sub);
    const charge = chargeOf(cat, sub);
    const curText = sub.cycle === 'month' ? `今は月${yen(charge)}` : `今は年${yen(charge)}`;

    // 1) 同じサービスの中で：学生プラン・プライム会員価格・年払い・払い方
    if (plan.tier !== 'lite') {
      let best: { e: PriceEntry; planName: string; requires?: string; planId: string; annual: number } | null = null;
      for (const p of service.plans) {
        if (!sameRole(p, plan) || !eligible(p.requires, profile)) continue;
        for (const e of p.prices) {
          // 携帯会社払いの人に別の払い方を出すのはよいが、App Store 払いの値段を「安い払い方」としては出さない
          if (e.via === 'app' && sub.via !== 'app') continue;
          const a = entryAnnual(e, cat.usdJpy);
          if (a < cur && (!best || a < best.annual)) best = { e, planName: p.name, requires: p.requires, planId: p.id, annual: a };
        }
      }
      if (best) {
        const kinds: SavingKind[] = [];
        const words: string[] = [];
        if (best.planId !== plan.id) {
          if (best.requires === 'univ' || best.requires === 'univ_young') {
            kinds.push('student');
            words.push(KIND_WORD.student!);
          } else if (best.requires === 'prime') {
            kinds.push('student'); // 条件つきの割引として学割と同じ並びに置く
            words.push('プライム会員価格');
          } else {
            words.push(best.planName);
          }
        }
        if (best.e.cycle !== sub.cycle) {
          kinds.push('annual');
          words.push(KIND_WORD.annual!);
        }
        if (best.e.via !== 'any' && best.e.via !== sub.via) {
          kinds.push('via');
          words.push(best.e.note ? best.e.note.replace('で払う場合', '払い') : 'Web払い');
        }
        const newText = best.e.cycle === 'month' ? `月${yen(yenOf(best.e, cat.usdJpy))}` : `年${yen(yenOf(best.e, cat.usdJpy))}`;
        all.push({
          id: `${sub.id}:same:${best.planId}:${best.e.cycle}:${best.e.via}`,
          subId: sub.id,
          kinds: kinds.length ? kinds : ['via'],
          yearly: cur - best.annual,
          title: `${service.short}を${words.join('＋')}に`,
          detail: `${curText}。${best.planName}・${newText}にすると、年${yen(cur - best.annual)}浮きます。`,
          before: cur,
          after: best.annual,
          url: service.url,
        });
      }
    }

    const group = groupOf(cat, sub);

    // 2) かぶり：ほかのサブスクに含まれている／音楽を 2 つ以上払っている
    const cover = group === 'music' ? undefined : coveredBy(sub);
    if (cover) {
      const inc = findPlan(cat, cover).service;
      all.push({
        id: `${sub.id}:overlap`,
        subId: sub.id,
        kinds: ['overlap'],
        yearly: cur,
        title: `${service.short}をやめる`,
        detail: `${inc?.short ?? 'ほかのサブスク'}に${service.short}が入っています。${service.short}をやめると年${yen(cur)}浮きます。`,
        before: cur,
        after: 0,
        url: service.url,
      });
    } else if (group === 'music' && keeper && keeper.id !== sub.id && musicCandidates.length >= 2) {
      const keep = findPlan(cat, keeper).service;
      const keepCovers = musicCovers.some((c) => c.id === keeper.id);
      all.push({
        id: `${sub.id}:overlap`,
        subId: sub.id,
        kinds: ['overlap'],
        yearly: cur,
        title: keepCovers ? `${service.short}をやめる` : `音楽を${keep?.short ?? '1つ'}にまとめる`,
        detail: keepCovers
          ? `${keep?.short ?? 'ほかのサブスク'}で音楽も聞けます。${service.short}をやめると年${yen(cur)}浮きます。`
          : `音楽のサブスクを2つ以上払っています。${service.short}をやめて${keep?.short ?? '1つ'}にまとめると、年${yen(cur)}浮きます。`,
        before: cur,
        after: 0,
        url: service.url,
      });
    }

    // 3) 他社への乗り換え（同じ役割のプランで一番安いもの）
    if (group && SWAPPABLE.has(group) && plan.tier !== 'lite') {
      let best: { name: string; planName: string; annual: number; url: string; e: PriceEntry; to: string } | null = null;
      for (const s of cat.services) {
        if (s.id === service.id) continue;
        for (const p of s.plans) {
          if ((p.swapGroup ?? s.swapGroup) !== group || p.tier !== plan.tier || !eligible(p.requires, profile)) continue;
          for (const e of p.prices) {
            if (e.via === 'app' && sub.via !== 'app') continue;
            const a = entryAnnual(e, cat.usdJpy);
            if (a < cur && (!best || a < best.annual)) best = { name: p.swapGroup ? p.name : s.short, planName: p.name, annual: a, url: s.url, e, to: `${s.id}/${p.id}:${e.cycle}:${e.via}` };
          }
        }
      }
      if (best) {
        all.push({
          id: `${sub.id}:switch:${best.to}`,
          subId: sub.id,
          kinds: ['switch'],
          yearly: cur - best.annual,
          title: `${service.short} → ${best.name}`,
          detail: `同じ役割の${best.planName}は${best.e.cycle === 'month' ? '月' : '年'}${yen(yenOf(best.e, cat.usdJpy))}。乗り換えると年${yen(cur - best.annual)}浮きます。`,
          before: cur,
          after: best.annual,
          url: best.url,
        });
      }
    }

    // 4) 期間限定の特典
    for (const pr of cat.promos) {
      if (pr.serviceId !== service.id || pr.planId !== plan.id || today > pr.until || !eligible(pr.requires, profile)) continue;
      const free = Math.round((cur / 12) * Math.min(pr.freeMonths, 12));
      all.push({
        id: `${sub.id}:promo:${pr.id}`,
        subId: sub.id,
        kinds: ['promo'],
        yearly: free,
        title: pr.title,
        detail: `${pr.detail} 今払っている分が年${yen(free)}浮きます。`,
        before: cur,
        after: cur - free,
        url: pr.url,
        until: pr.until,
      });
    }

    // 家族プラン（合計に入れない目安）
    if (profile.family && plan.tier === 'individual') {
      const fam = service.plans
        .filter((p) => (p.tier === 'duo' || p.tier === 'family') && eligible(p.requires, profile))
        .map((p) => ({ p, a: Math.min(...p.prices.map((e) => entryAnnual(e, cat.usdJpy))) }))
        .sort((x, y) => (x.p.seats ?? 6) - (y.p.seats ?? 6) || x.a - y.a)[0];
      const indiv = Math.min(
        ...service.plans.filter((p) => p.tier === 'individual' && !p.requires).flatMap((p) => p.prices.map((e) => entryAnnual(e, cat.usdJpy))),
      );
      if (fam && Number.isFinite(indiv) && indiv * 2 > fam.a) {
        family.push({
          id: `${sub.id}:family`,
          subId: sub.id,
          title: `家族も${service.short}を使っているなら`,
          detail: `2人がそれぞれ個人プランで払うより、${fam.p.name}にまとめると年${yen(indiv * 2 - fam.a)}安くなります（2人で使う場合の目安）。`,
          yearly: indiv * 2 - fam.a,
        });
      }
    }
  }

  // 実施した・見送った案
  const decisions = opts.decisions ?? {};
  const doneSubs = new Set(Object.values(decisions).filter((d) => d.status === 'done').map((d) => d.subId));
  const done = Object.entries(decisions)
    .filter(([, d]) => d.status === 'done')
    .map(([id, d]) => ({ id, ...d }))
    .sort((a, b) => b.at.localeCompare(a.at));
  const dismissed = Object.entries(decisions)
    .filter(([, d]) => d.status === 'dismissed')
    .map(([id, d]) => ({ id, ...d }))
    .sort((a, b) => b.at.localeCompare(a.at));

  // 1 件につき一番大きい案
  const bySub = new Map<string, Saving[]>();
  for (const s of all) {
    if (s.yearly <= 0) continue;
    if (doneSubs.has(s.subId) || decisions[s.id]?.status === 'dismissed') continue;
    bySub.set(s.subId, [...(bySub.get(s.subId) ?? []), s]);
  }
  const best: Saving[] = [];
  const others: Saving[] = [];
  for (const list of bySub.values()) {
    list.sort((a, b) => b.yearly - a.yearly);
    best.push(list[0]);
    others.push(...list.slice(1));
  }
  best.sort((a, b) => b.yearly - a.yearly || a.id.localeCompare(b.id));
  others.sort((a, b) => b.yearly - a.yearly || a.id.localeCompare(b.id));
  family.sort((a, b) => b.yearly - a.yearly);
  return {
    total: best.reduce((n, s) => n + s.yearly, 0),
    best,
    others,
    family,
    done,
    doneTotal: done.reduce((n, d) => n + d.yearly, 0),
    dismissed,
    musicChoice: musicCandidates.length >= 2 && keeper ? { candidates: musicCandidates.map((m) => m.id), keeper: keeper.id } : null,
  };
}

export const KIND_LABEL: Record<SavingKind, string> = {
  student: '割引',
  via: '払い方',
  annual: '年払い',
  overlap: 'かぶり',
  switch: '乗り換え',
  promo: '期間限定',
};

/**
 * 無料で中身を見られる案は「1 件きり」。
 * - freeSlot：はじめて見せた案の id（保存しておく）。まだ無い（null）ときだけ、いま一番大きい案を無料枠にする
 * - 無料枠の案が「実施した」「見送る」・登録の削除や変更で消えても、代わりの案は開かない（usedUp）
 * - 案が 1 件も無いうちは、無料枠を使わない
 * - プレミアムなら全部見える
 */
export type Visible = {
  /** 中身を見せてよい案 */
  open: Saving[];
  /** ロックしている案（中身は見せない。件数と種類だけ） */
  locked: Saving[];
  /** 無料枠をもう使い切った（見せた案が無くなった） */
  usedUp: boolean;
};

/** 無料枠の id を決める（まだ無ければ、いま一番大きい案。案が無ければ null のまま） */
export function nextFreeSlot(r: Review, current: string | null): string | null {
  if (current) return current;
  return r.best[0]?.id ?? null;
}

export function visibleSavings(r: Review, premium: boolean, freeSlot: string | null): Visible {
  if (premium) return { open: r.best, locked: [], usedUp: false };
  const slot = nextFreeSlot(r, freeSlot);
  const free = slot ? r.best.find((x) => x.id === slot) ?? r.others.find((x) => x.id === slot) ?? null : null;
  const locked = r.best.filter((x) => x !== free && (!free || x.subId !== free.subId));
  return { open: free ? [free] : [], locked, usedUp: !!slot && !free };
}

/** ロック中の案の種類と件数（「かぶり 2件・割引 1件」） */
export function lockedKinds(locked: Saving[]): [string, number][] {
  const m = new Map<string, number>();
  for (const x of locked) m.set(KIND_LABEL[x.kinds[0]], (m.get(KIND_LABEL[x.kinds[0]]) ?? 0) + 1);
  return [...m.entries()];
}
