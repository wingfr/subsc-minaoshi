// 浮く額と引き落とし日の計算を確かめる。npm test
// データは本物の形（assets/prices.json と、アプリが保存するのと同じ Sub）で作る。
import * as fs from 'fs';
import * as path from 'path';
import { chargesIn, dayIn, monthTotal, nextCharge, upcoming } from '../src/lib/billing';
import { annualOf, chargeOf } from '../src/lib/pricing';
import { review } from '../src/lib/savings';
import type { Catalog, Profile, Sub } from '../src/lib/types';

const cat: Catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../assets/prices.json'), 'utf8'));
const pages: Catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../docs/prices.json'), 'utf8'));

let pass = 0;
let fail = 0;
function eq(name: string, got: unknown, want: unknown) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (ok) pass++;
  else {
    fail++;
    console.log(`NG ${name}\n   got:  ${JSON.stringify(got)}\n   want: ${JSON.stringify(want)}`);
  }
}

let n = 0;
function sub(serviceId: string, planId: string, extra: Partial<Sub> = {}): Sub {
  n++;
  const s: Sub = {
    id: `s${n}`,
    serviceId,
    planId,
    via: 'web',
    cycle: 'month',
    billingDay: 10,
    knownAmount: 0,
    createdAt: `2026-12-0${(n % 9) + 1}T00:00:00.000Z`,
    ...extra,
  };
  s.knownAmount = chargeOf(cat, s);
  return s;
}
const P = (p: Partial<Profile>): Profile => ({ answered: true, student: 'none', family: false, prime: false, ...p });
const TODAY = '2026-12-22';

// --- 料金表 ---
eq('同梱と GitHub Pages の料金表が同じ', JSON.stringify(cat), JSON.stringify(pages));
for (const s of cat.services) for (const p of s.plans) for (const e of p.prices) if (!(e.amount > 0)) eq(`金額 ${s.id}/${p.id}`, e.amount, '>0');
eq('サービス id が重複しない', new Set(cat.services.map((s) => s.id)).size, cat.services.length);

// --- 学割の見落とし（企画書の例：年 6,000 円）---
{
  const sp = sub('spotify', 'individual');
  const r = review(cat, [sp], P({ student: 'univ' }), TODAY);
  // 他社の学生プラン（LINE MUSIC を LINE STORE で 480）が一番大きく、学割（年 6,000）は others に
  eq('学生 Spotify 合計', r.total, 12960 - 5760);
  eq('学割 Spotify は others に', r.others.find((o) => o.kinds[0] === 'student')?.yearly, 6000);
  const r2 = review(cat, [sp], P({ student: 'none' }), TODAY);
  eq('学生でなければ学割は出ない', r2.best.concat(r2.others).some((o) => o.kinds.includes('student')), false);
  eq('学生でなければ LINE MUSIC の年払い（9,600）への乗り換え', r2.total, 12960 - 9600);
}

// --- 払い方（LINE MUSIC アプリ内課金 → LINE STORE：年 1,200 円）---
{
  const lm = sub('line-music', 'individual', { via: 'app' });
  const r = review(cat, [lm], P({}), TODAY);
  // 月払いのまま LINE STORE なら 1,200、年払い（LINE STORE 9,600）なら 12,960 - 9,600 = 3,360 がいちばん大きい
  eq('LINE MUSIC いちばん大きい案', r.best[0]?.yearly, 3360);
  eq('LINE MUSIC 種類', r.best[0]?.kinds, ['annual', 'via']);
  const web = sub('line-music', 'individual', { via: 'web' });
  const r2 = review(cat, [web], P({}), TODAY);
  eq('LINE STORE 払いの人にアプリ内課金はすすめない（年払い 9,600 だけ）', r2.best[0]?.yearly, 11760 - 9600);
}

// --- かぶり（YouTube Premium と Spotify：年 12,960 円）---
{
  const yt = sub('youtube', 'individual');
  const sp = sub('spotify', 'individual');
  const r = review(cat, [yt, sp], P({}), TODAY);
  const s = r.best.find((b) => b.subId === sp.id);
  eq('かぶり Spotify', s?.yearly, 12960);
  eq('かぶり 種類', s?.kinds, ['overlap']);
  eq('YouTube 自体にはかぶりを出さない', r.best.find((b) => b.subId === yt.id), undefined);
  eq('合計は 1 件につき一番大きい案だけ', r.total, 12960);
  eq('Spotify のほかの案（乗り換え）は others に', r.others.some((o) => o.subId === sp.id && o.kinds[0] === 'switch'), true);
}

// --- 音楽を 2 つ：安い方を残す ---
{
  const am = sub('apple-music', 'individual');
  const sp = sub('spotify', 'individual');
  const r = review(cat, [am, sp], P({}), TODAY);
  eq('音楽 2 つ：高い Apple Music をやめる', r.best.find((b) => b.subId === am.id)?.yearly, 14160);
  eq('音楽 2 つ：安い Spotify にはかぶりを出さない', r.best.concat(r.others).some((b) => b.subId === sp.id && b.kinds.includes('overlap')), false);
}

// --- 乗り換え（Apple Music 個人 1,180 → 1,080 の Spotify）---
{
  const am = sub('apple-music', 'individual');
  const r = review(cat, [am], P({}), TODAY);
  // LINE MUSIC を LINE STORE の年払い（9,600）にするのが一番安い
  eq('乗り換え Apple Music', r.best[0]?.yearly, 14160 - 9600);
  eq('乗り換え 種類', r.best[0]?.kinds, ['switch']);
  // 学生なら、Apple Music 学生 680 より Spotify・Amazon Music 学生 580 が安いが、まず同じサービスの学割（年 6,000）が一番大きい
  const r2 = review(cat, [am], P({ student: 'univ' }), TODAY);
  eq('学生 Apple Music：一番大きいのは他社の学生プラン', r2.best[0]?.yearly, 14160 - 5760);
  eq('学生 Apple Music：同じサービスの学割は others に', r2.others.find((o) => o.kinds[0] === 'student')?.yearly, 6000);
}

// --- 年払い（プライム 600×12 → 5,900）---
{
  const pr = sub('amazon-prime', 'individual');
  const r = review(cat, [pr], P({}), TODAY);
  eq('プライム年払い', r.best[0]?.yearly, 1300);
  const r2 = review(cat, [pr], P({ student: 'univ' }), TODAY);
  eq('学生はPrime Student 年払い（7,200 - 2,950）', r2.best[0]?.yearly, 4250);
  eq('学割＋年払い', r2.best[0]?.kinds, ['student', 'annual']);
  const y = sub('amazon-prime', 'individual', { cycle: 'year', billingMonth: 4 });
  eq('もう年払いなら何も出ない', review(cat, [y], P({}), TODAY).total, 0);
}

// --- ドル（Claude Pro 年払い）---
{
  const c = sub('claude', 'pro');
  // 実際の請求：$20 ＋ 消費税 10% ＝ $22 → 3,652 円（2026-12 の明細）
  eq('Claude 月額は (20 ドル＋税) × 166 ＝ 明細と同じ', chargeOf(cat, c), 3652);
  const r = review(cat, [c], P({}), TODAY);
  eq('Claude 年払い（$200＋税 ＝ $220 → 36,520 円）', r.best[0]?.yearly, 3652 * 12 - 36520);
  eq('AI は乗り換えを出さない', r.best.concat(r.others).some((s) => s.kinds.includes('switch')), false);
}

// --- U-NEXT（App Store 2,400 → Web 2,189）---
{
  const app = sub('u-next', 'monthly', { via: 'app' });
  eq('U-NEXT App Store 払い', chargeOf(cat, app), 2400);
  const r = review(cat, [app], P({}), TODAY);
  eq('U-NEXT Web 払いにすると', r.best[0]?.yearly, (2400 - 2189) * 12);
  eq('U-NEXT 種類', r.best[0]?.kinds, ['via']);
  const web = sub('u-next', 'monthly', { via: 'web' });
  eq('U-NEXT Web 払いなら何も出ない', review(cat, [web], P({}), TODAY).total, 0);
  const carrier = sub('u-next', 'monthly', { via: 'carrier' });
  eq('U-NEXT 携帯会社払いは Web と同じとみなす', chargeOf(cat, carrier), 2189);
}

// --- Hulu（App Store 1,450 → Web 1,320）---
{
  const app = sub('hulu', 'monthly', { via: 'app' });
  eq('Hulu App Store 払い', chargeOf(cat, app), 1450);
  eq('Hulu Web 払いにすると', review(cat, [app], P({}), TODAY).best[0]?.yearly, (1450 - 1320) * 12);
  eq('Hulu Web 払いなら何も出ない', review(cat, [sub('hulu', 'monthly', { via: 'web' })], P({}), TODAY).total, 0);
}

// --- 2026-12-22 に足したサービス ---
{
  const dazn = sub('dazn', 'standard');
  eq('DAZN 月額更新 → 年額前払い', review(cat, [dazn], P({}), TODAY).best[0]?.yearly, 4200 * 12 - 32000);
  const ns = sub('nintendo-online', 'individual');
  eq('Switch Online 1か月 → 12か月', review(cat, [ns], P({}), TODAY).best[0]?.yearly, 400 * 12 - 3000);
  const arc = sub('apple-arcade', 'monthly');
  eq('Apple Arcade 年払い', review(cat, [arc], P({}), TODAY).best[0]?.yearly, 900 * 12 - 6000);
  const ms = sub('microsoft-365', 'personal');
  eq('Microsoft 365 年払い', review(cat, [ms], P({}), TODAY).best[0]?.yearly, 2130 * 12 - 21300);
  const st = sub('line-stamp', 'basic');
  eq('LINEスタンプ 学割', review(cat, [st], P({ student: 'univ' }), TODAY).best[0]?.yearly, (290 - 150) * 12);
  eq('LINEスタンプ 学生でなければ年払い', review(cat, [st], P({}), TODAY).best[0]?.yearly, 290 * 12 - 2900);
  const ic = sub('icloud', '2tb');
  eq('iCloud+ は容量ちがいをすすめない', review(cat, [ic], P({}), TODAY).total, 0);
}

// --- Twitch（アプリ 900 → Web 700）---
{
  const app = sub('twitch', 'tier1', { via: 'app' });
  eq('Twitch Tier 1 アプリ払い', chargeOf(cat, app), 900);
  eq('Twitch Web 払いにすると', review(cat, [app], P({}), TODAY).best[0]?.yearly, (900 - 700) * 12);
  eq('Twitch Tier 2 はすすめない', review(cat, [sub('twitch', 'tier2')], P({}), TODAY).total, 0);
}

// --- Apple One のかぶり ---
{
  const one = sub('apple-one', 'individual');
  const am = sub('apple-music', 'individual');
  const tv = sub('apple-tv', 'monthly');
  const ic50 = sub('icloud', '50gb');
  const ic2 = sub('icloud', '2tb');
  const sp = sub('spotify', 'individual');
  const r = review(cat, [one, am, tv, ic50, ic2, sp], P({}), TODAY);
  const ov = (s: Sub) => r.best.find((b) => b.subId === s.id)?.kinds;
  eq('Apple One に Apple Music が入っている', ov(am), ['overlap']);
  eq('Apple One に Apple TV が入っている', ov(tv), ['overlap']);
  eq('Apple One に iCloud+ 50GB が入っている', ov(ic50), ['overlap']);
  eq('iCloud+ 2TB は Apple One 個人に入っていない', ov(ic2), undefined);
  eq('Apple One があれば Spotify もかぶり', ov(sp), ['overlap']);
  eq('Apple One 自体にはかぶりを出さない', ov(one), undefined);
  const fam = sub('apple-one', 'family');
  const ic200 = sub('icloud', '200gb');
  eq('Apple One ファミリーには iCloud+ 200GB も入っている', review(cat, [fam, ic200], P({}), TODAY).best[0]?.kinds, ['overlap']);
}

// --- 実際の引き落とし額（自分で入力）---
{
  const c = sub('claude', 'pro', { actualAmount: 3700 });
  eq('実際の額を優先', chargeOf(cat, c), 3700);
  eq('実際の額で年払いの差を出す', review(cat, [c], P({}), TODAY).best[0]?.yearly, 3700 * 12 - 36520);
  const sp = sub('spotify', 'individual', { actualAmount: 1080 });
  eq('円のサービスにも入れられる', annualOf(cat, sp), 12960);
}

// --- 期間限定（Google AI Plus 1 年無料）---
{
  const g = sub('google-ai', 'plus');
  eq('18〜24 歳の大学生', review(cat, [g], P({ student: 'univ_young' }), TODAY).total, 8700);
  eq('25 歳以上の大学生は対象外', review(cat, [g], P({ student: 'univ' }), TODAY).total, 0);
  eq('締め切りを過ぎたら出ない', review(cat, [g], P({ student: 'univ_young' }), '2027-01-01').total, 0);
  const gp = sub('google-ai', 'pro');
  eq('AI Pro の学生 75% オフ', review(cat, [gp], P({ student: 'univ' }), TODAY).total, (2900 - 725) * 12);
}

// --- プライム会員価格（Amazon Music）---
{
  const amz = sub('amazon-music', 'individual');
  // 乗り換え（Spotify 1,080）と会員価格（1,080）は同じ。年払い 10,800 が一番安い
  const rp = review(cat, [amz], P({ prime: true }), TODAY);
  eq('プライム会員の Amazon Music：会員価格の年払いは others に', rp.others.find((o) => o.kinds.includes('annual'))?.yearly, 14160 - 10800);
  eq('会員でなければ会員価格は出ない', review(cat, [amz], P({ prime: false }), TODAY).others.some((o) => o.title.includes('プライム')), false);
}

// --- 家族（合計に入らない）---
{
  const sp = sub('spotify', 'individual');
  const r = review(cat, [sp], P({ family: true }), TODAY);
  eq('家族：Duo の目安', r.family[0]?.yearly, 12960 * 2 - 17760);
  eq('家族は合計に入れない', r.total, review(cat, [sp], P({ family: false }), TODAY).total);
}

// --- 自分で入力したものは計算に入れない（落ちない）---
{
  const c = sub('custom', '', { customName: 'ジム', customAmount: 7700, customCategory: 'other' });
  eq('自分で入力 年額', annualOf(cat, c), 92400);
  eq('自分で入力 見直しなし', review(cat, [c], P({ student: 'univ' }), TODAY).total, 0);
  const gone = sub('spotify', 'individual');
  const lost: Sub = { ...gone, serviceId: 'gone-service', knownAmount: 999 };
  eq('料金表から消えたサービスは登録時の値段', chargeOf(cat, lost), 999);
  eq('料金表から消えたサービスでも落ちない', review(cat, [lost], P({}), TODAY).total, 0);
}

// --- 引き落とし日 ---
{
  const m31 = sub('netflix', 'standard', { billingDay: 31 });
  eq('31日払いは 2 月なら 28 日', dayIn(m31, 2027, 1), 28);
  eq('31日払いは うるう年 2 月なら 29 日', dayIn(m31, 2028, 1), 29);
  const y = sub('amazon-prime', 'individual', { cycle: 'year', billingMonth: 4, billingDay: 15 });
  eq('年払いは決まった月だけ', [dayIn(y, 2027, 3), dayIn(y, 2027, 4)], [15, null]);
  eq('次の引き落とし（年払い）', nextCharge(y, new Date(2026, 11, 22)).toDateString(), new Date(2027, 3, 15).toDateString());
  const today = sub('spotify', 'individual', { billingDay: 22 });
  eq('今日が引き落とし日なら今日', nextCharge(today, new Date(2026, 11, 22, 18)).toDateString(), new Date(2026, 11, 22).toDateString());
  eq('過ぎていたら来月', nextCharge(today, new Date(2026, 11, 23)).toDateString(), new Date(2027, 0, 22).toDateString());
  const map = chargesIn(cat, [m31, today, y], 2027, 3);
  eq('4 月の引き落とし日', [...map.keys()].sort((a, b) => a - b), [15, 22, 30]);
  eq('4 月の合計', monthTotal(cat, [m31, today, y], 2027, 3), 1790 + 1080 + 5900);
  eq('近い順', upcoming(cat, [m31, today, y], new Date(2026, 11, 23), 2).map((c) => c.sub.id), [m31.id, today.id]);
}

console.log(`\n${pass} ok / ${fail} ng`);
if (fail) process.exit(1);
