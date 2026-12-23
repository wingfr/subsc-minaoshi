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
  /** 短い名前（「学生¥580〜」のように値段に添える。無ければ name） */
  short?: string;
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
  /** 払う周期（無料体験中なら、体験が終わったあとの周期） */
  cycle: Cycle;
  /**
   * 次の引き落とし日（YYYY-MM-DD）。無料体験中なら体験の終了日（＝最初に払う日）。
   * 毎月ならこの日の「日」、毎年ならこの日の「月と日」でくり返す（その月に無い日は月末）。
   * 分からないときは入れない（＝日付未設定。カレンダー・通知・月の合計から外す）
   */
  date?: string;
  /** 無料体験中（date が体験の終了日） */
  trial?: boolean;
  /** 古い形（2026-12-23 より前）：引き落とし日 1〜31。読みこむときに date へ変える */
  billingDay?: number;
  /** 古い形：年払いの引き落とし月 1〜12 */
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

/** 見直しの案への答え。id は Saving.id */
export type Decision = {
  status: 'done' | 'dismissed';
  subId: string;
  title: string;
  /** そのときの年に浮く額 */
  yearly: number;
  at: string;
};

export type Review = {
  /** 年に最大いくら浮くか（1 件のサブスクにつき一番大きい案だけを足す。実施した・見送った案は入れない） */
  total: number;
  /** 一番大きい案を、浮く額の大きい順に */
  best: Saving[];
  /** 同じサブスクへのほかの案 */
  others: Saving[];
  family: FamilyTip[];
  /** 実施した案（保存したときの額で数える） */
  done: (Decision & { id: string })[];
  /** これまでに浮かせた額（年あたり） */
  doneTotal: number;
  /** 見送った案 */
  dismissed: (Decision & { id: string })[];
  /** 音楽が聞けるサブスクが 2 つ以上あるとき、どれを残すか */
  musicChoice: { candidates: string[]; keeper: string } | null;
};
