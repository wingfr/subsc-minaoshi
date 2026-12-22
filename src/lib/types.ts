// 料金表（GitHub Pages の JSON と、アプリに同梱した assets/prices.json）と、利用者の登録の形。

export type Category = 'music' | 'video' | 'ai' | 'shopping' | 'game' | 'cloud' | 'books' | 'other';
/** 払い方。any は「どこで払っても同じ値段」 */
export type Via = 'app' | 'web' | 'carrier';
export type PriceVia = Via | 'any';
export type Cycle = 'month' | 'year';
/** 条件。univ＝大学生など、univ_young＝18〜24歳の大学生など、prime＝プライム会員 */
export type Requirement = 'univ' | 'univ_young' | 'prime';

export type PriceEntry = {
  via: PriceVia;
  cycle: Cycle;
  amount: number;
  currency?: 'JPY' | 'USD';
  /** 表の値段が税抜き（海外のサービスのドル表示）。日本の消費税 10% を足して計算する */
  taxExcluded?: boolean;
  note?: string;
};

export type Plan = {
  id: string;
  name: string;
  /** 同じ役割かを見分ける印。学生プランは個人プランと同じ individual。lite は機能が少ないので、乗り換え先にしない */
  tier: string;
  seats?: number;
  requires?: Requirement;
  /** このプランに含まれるもの（YouTube Premium は音楽も聞ける） */
  includes?: string[];
  /** サービスとちがう置きかえ先の組（YouTube Music Premium は音楽） */
  swapGroup?: string;
  category?: Category;
  prices: PriceEntry[];
};

export type Service = {
  id: string;
  name: string;
  short: string;
  category: Category;
  /** 同じ組のサービスは、乗り換え先・かぶりの相手になる（music など） */
  swapGroup?: string;
  color: string;
  url: string;
  checkedAt: string;
  source: 'official' | 'news';
  /** 週 1 の料金チェックで自動で取りにいかない（manual）。理由は checkNote */
  check?: 'manual';
  checkNote?: string;
  plans: Plan[];
};

export type Promo = {
  id: string;
  serviceId: string;
  planId: string;
  requires: Requirement;
  until: string;
  freeMonths: number;
  title: string;
  detail: string;
  url: string;
};

export type Catalog = {
  version: number;
  updatedAt: string;
  /** 1ドルが何円か。カード会社の手数料込みの、実際の請求に近いレート */
  usdJpy: number;
  services: Service[];
  promos: Promo[];
};

/** 利用者が登録したサブスク（スマホの中だけ） */
export type Sub = {
  id: string;
  /** 料金表のサービス。自分で入力したものは 'custom' */
  serviceId: string;
  planId: string;
  via: Via;
  cycle: Cycle;
  /** 引き落とし日（1〜31。その月に無い日は月末） */
  billingDay: number;
  /** 年払いの引き落とし月（1〜12） */
  billingMonth?: number;
  customName?: string;
  customAmount?: number;
  customCategory?: Category;
  /** メモ（チャンネル名・だれの分など。同じサービスを何件も登録したときの見分け） */
  memo?: string;
  /** 実際の引き落とし額（自分で入力。料金表の値段より優先する。ドル払い・携帯会社払いなどでずれるとき） */
  actualAmount?: number;
  /** 登録したときの値段（値上げに気づくため） */
  knownAmount: number;
  createdAt: string;
};

export type StudentAnswer = 'univ_young' | 'univ' | 'none';

export type Profile = {
  answered: boolean;
  student: StudentAnswer;
  family: boolean;
  prime: boolean;
};

export const DEFAULT_PROFILE: Profile = { answered: false, student: 'none', family: false, prime: false };

export type SavingKind = 'student' | 'via' | 'annual' | 'overlap' | 'switch' | 'promo';

/** 見直しの案。1 件のサブスクに対する 1 つの提案 */
export type Saving = {
  id: string;
  subId: string;
  kinds: SavingKind[];
  /** 年に浮く額（円） */
  yearly: number;
  title: string;
  detail: string;
  /** 今の年額と、変えたあとの年額 */
  before: number;
  after: number;
  /** 案内先（公式ページ） */
  url?: string;
  /** 締め切り（期間限定） */
  until?: string;
};

export type FamilyTip = {
  id: string;
  subId: string;
  title: string;
  detail: string;
  yearly: number;
};

export type Review = {
  /** 年に最大いくら浮くか（1 件のサブスクにつき一番大きい案だけを足す） */
  total: number;
  /** 一番大きい案を、浮く額の大きい順に */
  best: Saving[];
  /** 同じサブスクへのほかの案 */
  others: Saving[];
  family: FamilyTip[];
};
