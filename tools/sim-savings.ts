// 浮く額と引き落とし日の計算を確かめる。npm test
// データは本物の形（assets/prices.json と、アプリが保存するのと同じ Sub）で作る。
import * as fs from 'fs';
import * as path from 'path';
import { chargesIn, dayIn, hasDate, inTrial, migrateSub, monthTotal, next12Total, nextCharge, planReminders, undatedCount, upcoming } from '../src/lib/billing';
import { parseBackup } from '../src/lib/backupFormat';
import { annualOf, catalogCheckedLabel, chargeOf, cheapestOf, findService } from '../src/lib/pricing';
import { nextFreeSlot, review, visibleSavings } from '../src/lib/savings';
import type { Catalog, Decision, Profile, Sub } from '../src/lib/types';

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
    date: '2026-12-10',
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
  const ultra = sub('claude', 'ultra');
  eq('Claude Ultra は (200 ドル＋税) × 166', chargeOf(cat, ultra), 36520);
  eq('Claude Ultra から Max へ下げる案は出さない（使える量がちがう）', review(cat, [ultra], P({}), TODAY).total, 0);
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

// --- ChatGPT は日本では円の値段（公式・2026-12-24）---
{
  eq('ChatGPT Go', chargeOf(cat, sub('chatgpt', 'go')), 1400);
  eq('ChatGPT Plus', chargeOf(cat, sub('chatgpt', 'plus')), 3000);
  eq('ChatGPT Pro（前からの登録は Pro 100）', chargeOf(cat, sub('chatgpt', 'pro')), 16800);
  eq('ChatGPT Pro 500', chargeOf(cat, sub('chatgpt', 'pro-500')), 84000);
  eq('ChatGPT は年払いが無いので見直しは出ない', review(cat, [sub('chatgpt', 'plus')], P({}), TODAY).total, 0);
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

// --- 引き落とし日（次の引き落とし日 date でくり返す）---
{
  const m31 = sub('netflix', 'standard', { date: '2027-01-31' });
  eq('31日払いは 2 月なら 28 日', dayIn(m31, 2027, 1), 28);
  eq('31日払いは うるう年 2 月なら 29 日', dayIn(m31, 2028, 1), 29);
  eq('31日払いは 2 月のあとの 3 月は 31 日に戻る', dayIn(m31, 2027, 2), 31);
  const y = sub('amazon-prime', 'individual', { cycle: 'year', date: '2027-04-15' });
  eq('年払いは決まった月だけ', [dayIn(y, 2027, 3), dayIn(y, 2027, 4)], [15, null]);
  eq('次の引き落とし（年払い）', nextCharge(y, new Date(2026, 11, 22))!.toDateString(), new Date(2027, 3, 15).toDateString());
  const today = sub('spotify', 'individual', { date: '2026-12-22' });
  eq('今日が引き落とし日なら今日', nextCharge(today, new Date(2026, 11, 22, 18))!.toDateString(), new Date(2026, 11, 22).toDateString());
  eq('過ぎていたら来月', nextCharge(today, new Date(2026, 11, 23))!.toDateString(), new Date(2027, 0, 22).toDateString());
  const map = chargesIn(cat, [m31, today, y], 2027, 3);
  eq('4 月の引き落とし日', [...map.keys()].sort((a, b) => a - b), [15, 22, 30]);
  eq('4 月の合計', monthTotal(cat, [m31, today, y], 2027, 3), 1790 + 1080 + 5900);
  eq('近い順', upcoming(cat, [m31, today, y], new Date(2026, 11, 23), 2).map((c) => c.sub.id), [m31.id, today.id]);
}

// --- 確認例：年払い ¥12,000 が来月に落ちる ---
{
  const yr = sub('custom', '', { customName: '年払いの何か', customAmount: 12000, cycle: 'year', date: '2027-01-15' });
  const now = new Date(2026, 11, 23);
  eq('年払い：今月は 0', monthTotal(cat, [yr], 2026, 11), 0);
  eq('年払い：来月は全額 12,000', monthTotal(cat, [yr], 2027, 0), 12000);
  eq('年払い：今後 12 か月は 12,000（1 回）', next12Total(cat, [yr], now), 12000);
  const mo = sub('spotify', 'individual', { date: '2026-12-05' });
  eq('月払い：今後 12 か月は 12 回', next12Total(cat, [mo], now), 1080 * 12);
  eq('年払い：7 日前と 3 日前に通知（次の更新ぶん）', planReminders(cat, [yr], now, 20).slice(0, 2).map((r) => r.at.toDateString()), [new Date(2027, 0, 8).toDateString(), new Date(2027, 0, 12).toDateString()]);
}

// --- 無料体験 ---
{
  const tr = sub('u-next', 'monthly', { via: 'app', trial: true, date: '2027-01-05' });
  const now = new Date(2026, 11, 23);
  eq('体験中', inTrial(tr, now), true);
  eq('体験の終わった日からは体験中でない', inTrial(tr, new Date(2027, 0, 5)), false);
  eq('体験中の今月は引き落としなし', monthTotal(cat, [tr], 2026, 11), 0);
  eq('体験の終わる日にカレンダーに入る', [...chargesIn(cat, [tr], 2027, 0).keys()], [5]);
  eq('体験のあとは毎月', dayIn(tr, 2027, 1), 5);
  eq('体験の前の月には入らない（くり返しを前にのばさない）', dayIn(tr, 2026, 11), null);
  eq('次の引き落としは体験の終わる日', nextCharge(tr, now)!.toDateString(), new Date(2027, 0, 5).toDateString());
  const rs = planReminders(cat, [tr], now, 20);
  eq('体験の終わる 7 日前と 3 日前に通知', rs.filter((r) => r.title.includes('無料体験')).map((r) => r.at.toDateString()), [new Date(2026, 11, 29).toDateString(), new Date(2027, 0, 2).toDateString()]);
  eq('体験のあとの毎月は前日に通知', rs.some((r) => r.title.startsWith('明日') && r.at.toDateString() === new Date(2027, 1, 4).toDateString()), true);
  eq('今後 12 か月は体験のあと 12 回のうち窓に入る分', next12Total(cat, [tr], now), 2400 * 12);
}

// --- 日付未設定 ---
{
  const nd = sub('chatgpt', 'plus', { date: undefined });
  const dated = sub('spotify', 'individual', { date: '2026-12-10' });
  const now = new Date(2026, 11, 23);
  eq('日付未設定は hasDate でない', hasDate(nd), false);
  eq('日付未設定の件数', undatedCount([nd, dated]), 1);
  eq('日付未設定は月の合計に入らない', monthTotal(cat, [nd, dated], 2026, 11), 1080);
  eq('日付未設定はカレンダーに入らない', [...chargesIn(cat, [nd], 2026, 11).keys()], []);
  eq('日付未設定は通知しない', planReminders(cat, [nd], now, 20).length, 0);
  eq('日付未設定は次の引き落としが無い', nextCharge(nd, now), null);
  eq('日付未設定でも毎月払いの 12 か月の額は入れる', next12Total(cat, [nd], now), 3000 * 12);
  const ndTrial = sub('u-next', 'monthly', { date: undefined, trial: true });
  eq('終わる日が分からない無料体験は 12 か月に入れない', next12Total(cat, [ndTrial], now), 0);
}

// --- 通知：同じ日の月払いは 1 つにまとめる・過ぎた時刻は入れない ---
{
  const a = sub('spotify', 'individual', { date: '2026-12-25' });
  const b = sub('netflix', 'standard', { date: '2026-12-25' });
  const rs = planReminders(cat, [a, b], new Date(2026, 11, 23, 12), 20);
  eq('同じ日の 2 件は 1 つの通知', rs.filter((r) => r.at.toDateString() === new Date(2026, 11, 24).toDateString()).length, 1);
  eq('まとめた通知の額', rs[0].title, '明日 ¥2,870 の引き落とし');
  const late = planReminders(cat, [a], new Date(2026, 11, 24, 21), 20);
  eq('前日の 20 時を過ぎたら、その回は入れない', late[0].at.toDateString(), new Date(2027, 0, 24).toDateString());
}

// --- 古いデータ（引き落とし日 1〜31）を新しい形に ---
{
  const now = new Date(2026, 11, 23);
  const old = { id: 'o1', serviceId: 'spotify', planId: 'individual', via: 'web', cycle: 'month', billingDay: 10, knownAmount: 1080, createdAt: '2026-11-01T00:00:00Z' } as Sub;
  const m = migrateSub(old, now);
  eq('古い月払い 10 日 → 次の 10 日', m.date, '2027-01-10');
  eq('古い形の項目は消える', 'billingDay' in m, false);
  eq('変換しても毎月 10 日', dayIn(m, 2027, 2), 10);
  const old31 = { ...old, id: 'o2', billingDay: 31 } as Sub;
  const m31 = migrateSub(old31, now);
  eq('古い 31 日払い：12/31 がまだ来ていない', m31.date, '2026-12-31');
  eq('古い 31 日払い：2 月は月末', dayIn(m31, 2027, 1), 28);
  const oldY = { ...old, id: 'o3', cycle: 'year', billingDay: 15, billingMonth: 4 } as Sub;
  eq('古い年払い 4 月 15 日 → 次の 4 月 15 日', migrateSub(oldY, now).date, '2027-04-15');
  const oldToday = { ...old, id: 'o4', billingDay: 23 } as Sub;
  eq('古い 23 日払い：今日がその日なら今日', migrateSub(oldToday, now).date, '2026-12-23');
  eq('新しい形はそのまま', migrateSub(m, now), m);
  // 変換の前とあとで、12 月〜翌年 11 月の引き落としが同じか
  const legacyDay = (y: number, m0: number) => Math.min(10, new Date(y, m0 + 1, 0).getDate());
  let same = true;
  for (let i = 0; i < 12; i++) {
    const yy = 2026 + Math.floor((11 + i) / 12);
    const mm = (11 + i) % 12;
    if (dayIn(m, yy, mm) !== legacyDay(yy, mm)) same = false;
  }
  eq('変換の前とあとで 1 年分の引き落とし日が同じ', same, true);
}

// --- 古いバックアップ（version 1）と新しいバックアップ（version 2）---
{
  const now = new Date(2026, 11, 23);
  const v1 = JSON.stringify({
    app: 'ukasu',
    version: 1,
    exportedAt: '2026-12-20T00:00:00Z',
    subs: [
      { id: 'b1', serviceId: 'spotify', planId: 'individual', via: 'web', cycle: 'month', billingDay: 3, knownAmount: 1080, createdAt: '2026-12-01T00:00:00Z' },
      { id: 'b2', serviceId: 'amazon-prime', planId: 'individual', via: 'web', cycle: 'year', billingDay: 18, billingMonth: 6, knownAmount: 5900, createdAt: '2026-12-01T00:00:00Z' },
      { id: 'b3', serviceId: 'custom', planId: '', via: 'web', cycle: 'month', billingDay: 31, customName: 'ジム', customAmount: 7700, knownAmount: 7700, createdAt: '2026-12-01T00:00:00Z' },
      { id: 'bad', serviceId: 'x', planId: 'y', via: 'web', cycle: 'month', billingDay: 40, knownAmount: 1, createdAt: '' },
    ],
    profile: { answered: true, student: 'univ', family: false, prime: true },
  });
  const r1 = parseBackup(v1);
  eq('古いバックアップ：形の正しい 3 件だけ読む', r1.subs.length, 3);
  const before = r1.subs.reduce((n, x) => n + annualOf(cat, x), 0);
  const migrated = r1.subs.map((x) => migrateSub(x, now));
  eq('古いバックアップ：変換したあと全部に日付がある', migrated.every(hasDate), true);
  eq('古いバックアップ：変換の前とあとで年額の合計が同じ', migrated.reduce((n, x) => n + annualOf(cat, x), 0), before);
  eq('古いバックアップ：年額の合計', before, 1080 * 12 + 5900 + 7700 * 12);
  eq('古いバックアップ：年払いは 6 月', dayIn(migrated[1], 2027, 5), 18);
  eq('古いバックアップ：答えも読む', r1.profile.prime, true);
  eq('古いバックアップには見直しの答えが無い', r1.decisions, undefined);

  const v2 = JSON.stringify({
    app: 'ukasu',
    version: 2,
    exportedAt: '2026-12-23T00:00:00Z',
    subs: [...migrated, { id: 'nd', serviceId: 'chatgpt', planId: 'plus', via: 'web', cycle: 'month', knownAmount: 3652, createdAt: '2026-12-23T00:00:00Z' }],
    profile: r1.profile,
    decisions: { 'b1:switch': { status: 'dismissed', subId: 'b1', title: 'x', yearly: 1, at: '2026-12-23T00:00:00Z' } },
    musicKeeper: 'b1',
  });
  const r2 = parseBackup(v2);
  eq('新しいバックアップ：日付未設定もふくめて 4 件', r2.subs.length, 4);
  eq('新しいバックアップ：見直しの答え', Object.keys(r2.decisions ?? {}), ['b1:switch']);
  eq('新しいバックアップ：残す音楽', r2.musicKeeper, 'b1');
  let threw = false;
  try {
    parseBackup('{"app":"other","subs":[]}');
  } catch {
    threw = true;
  }
  eq('ほかのアプリのファイルは読まない', threw, true);
}

// --- 実施した・見送る ---
{
  const yt = sub('youtube', 'individual', { via: 'app' });
  const sp = sub('spotify', 'individual');
  const prof = P({ student: 'univ_young' });
  const base = review(cat, [yt, sp], prof, TODAY);
  eq('はじめの合計（Spotify をやめる＋YouTube 学割）', base.total, 12960 + 6000);
  const at = '2026-12-23T00:00:00Z';
  const doneSp: Record<string, Decision> = { [`${sp.id}:overlap`]: { status: 'done', subId: sp.id, title: 'Spotifyをやめる', yearly: 12960, at } };
  const r = review(cat, [yt, sp], prof, TODAY, { decisions: doneSp });
  eq('実施したサブスクは合計から外す', r.total, 6000);
  eq('浮かせた額の累計', r.doneTotal, 12960);
  eq('実施済みの一覧', r.done.map((d) => d.id), [`${sp.id}:overlap`]);
  eq('実施したサブスクのほかの案も出さない', r.others.some((o) => o.subId === sp.id), false);
  const ytStudent = base.best.find((b) => b.subId === yt.id)!;
  eq('YouTube の学割の id は「対象＋種類＋変える先」', ytStudent.id, `${yt.id}:same:student:month:any`);
  const dis: Record<string, Decision> = { [ytStudent.id]: { status: 'dismissed', subId: yt.id, title: 'YouTubeを学生プランに', yearly: 6000, at } };
  const r2 = review(cat, [yt, sp], prof, TODAY, { decisions: dis });
  eq('見送った案は外す', r2.best.some((b) => b.id === ytStudent.id), false);
  eq('見送った案の一覧', r2.dismissed.map((d) => d.id), [ytStudent.id]);
  eq('見送ったぶん合計がへる', r2.total, 12960);
}

// --- 音楽：どれを残すか ---
{
  const yt = sub('youtube', 'individual');
  const sp = sub('spotify', 'individual');
  const am = sub('apple-music', 'individual');
  const r = review(cat, [yt, sp, am], P({}), TODAY);
  eq('おすすめは YouTube Premium を残す', r.musicChoice?.keeper, yt.id);
  eq('残すものを選べる候補', r.musicChoice?.candidates, [yt.id, sp.id, am.id]);
  eq('YouTube を残すと Spotify と Apple Music をやめる', r.best.filter((b) => b.kinds[0] === 'overlap').map((b) => b.subId).sort(), [am.id, sp.id].sort());
  const r2 = review(cat, [yt, sp, am], P({}), TODAY, { musicKeeper: sp.id });
  eq('Spotify を残すと選んだ', r2.musicChoice?.keeper, sp.id);
  eq('Spotify を残すと Apple Music だけやめる（YouTube は動画もあるので残す）', r2.best.filter((b) => b.kinds[0] === 'overlap').map((b) => b.subId), [am.id]);
  eq('Spotify を残すと Spotify のかぶりは出ない', r2.best.concat(r2.others).some((b) => b.subId === sp.id && b.kinds[0] === 'overlap'), false);
  const r3 = review(cat, [yt, sp, am], P({}), TODAY, { musicKeeper: 'もう無い id' });
  eq('残すサブスクを消していたら、おすすめに戻る', r3.musicChoice?.keeper, yt.id);
  eq('音楽が 1 つなら選ばせない', review(cat, [sp], P({}), TODAY).musicChoice, null);
}

// --- 確認日・最安プランの表示 ---
{
  eq('確認日の表示（サービスで日がちがうので幅で）', catalogCheckedLabel(cat), '12月21日〜24日');
  eq('Spotify の入口', cheapestOf(findService(cat, 'spotify')!, cat.usdJpy), { amount: 580, label: '学生', perMonthOfYear: false });
  eq('Netflix の入口', cheapestOf(findService(cat, 'netflix')!, cat.usdJpy).label, '広告つき');
  eq('U-NEXT の入口は短い名前', cheapestOf(findService(cat, 'u-next')!, cat.usdJpy).label, '月額');
}

// --- 無料で見られる案は 1 件きり ---
{
  const yt = sub('youtube', 'individual', { via: 'app' });
  const sp = sub('spotify', 'individual');
  const am = sub('apple-music', 'individual');
  const prof = P({ student: 'univ_young' });
  const at = '2026-12-23T00:00:00Z';
  const r0 = review(cat, [yt, sp, am], prof, TODAY);
  const slot = nextFreeSlot(r0, null)!;
  eq('無料枠はいま一番大きい案', slot, r0.best[0].id);
  const v0 = visibleSavings(r0, false, slot);
  eq('無料は 1 件だけ見える', v0.open.map((x) => x.id), [slot]);
  eq('のこりはロック', v0.locked.length, r0.best.length - 1);

  // 見送る → 次の案は開かない
  const dis: Record<string, Decision> = { [slot]: { status: 'dismissed', subId: r0.best[0].subId, title: r0.best[0].title, yearly: r0.best[0].yearly, at } };
  const r1 = review(cat, [yt, sp, am], prof, TODAY, { decisions: dis });
  const v1 = visibleSavings(r1, false, slot);
  eq('見送ったあと、無料で見える案は 0 件', v1.open.length, 0);
  eq('見送ったあと、無料枠は使い切り', v1.usedUp, true);
  eq('見送ったあと、ロックの件数', v1.locked.length, r1.best.length);
  eq('見送ったあとも無料枠の id は変わらない', nextFreeSlot(r1, slot), slot);

  // 実施した → 次の案は開かない
  const done: Record<string, Decision> = { [slot]: { status: 'done', subId: r0.best[0].subId, title: r0.best[0].title, yearly: r0.best[0].yearly, at } };
  const r2 = review(cat, [yt, sp, am], prof, TODAY, { decisions: done });
  eq('実施したあと、無料で見える案は 0 件', visibleSavings(r2, false, slot).open.length, 0);

  // 無料枠の案の登録を消す → 代わりは開かない
  const freeSub = r0.best[0].subId;
  const r3 = review(cat, [yt, sp, am].filter((x) => x.id !== freeSub), prof, TODAY);
  eq('無料枠の案が消えても、代わりは開かない', visibleSavings(r3, false, slot).open.length, 0);

  // 新しい登録で案が増えても、無料枠は増えない
  const nf = sub('netflix', 'standard');
  const prime = sub('amazon-prime', 'individual');
  const r4 = review(cat, [yt, sp, am, nf, prime], prof, TODAY);
  eq('案が増えても無料で見えるのは同じ 1 件', visibleSavings(r4, false, slot).open.map((x) => x.id), [slot]);

  // 「あなたについて」を変えて再計算しても、別の案にすり替わらない
  const r5 = review(cat, [yt, sp, am], P({ student: 'none' }), TODAY);
  const v5 = visibleSavings(r5, false, slot);
  eq('条件を変えたら、無料枠の案が無くなれば 0 件（別の案は開かない）', v5.open.every((x) => x.id === slot), true);

  // 案が 1 件も無いうちは、無料枠を使わない
  const lone = sub('netflix', 'standard');
  const rEmpty = review(cat, [lone], P({}), TODAY);
  eq('案が無いうちは無料枠を決めない', nextFreeSlot(rEmpty, null), null);
  const rLater = review(cat, [lone, sub('amazon-prime', 'individual')], P({}), TODAY);
  const later = nextFreeSlot(rLater, null);
  eq('あとから案が出たら、その 1 件が無料枠', visibleSavings(rLater, false, later).open.map((x) => x.id), [later]);

  // プレミアムなら全部。切れたら無料枠の 1 件以外はロックに戻る
  eq('プレミアムは全部見える', visibleSavings(r0, true, slot).open.length, r0.best.length);
  eq('プレミアムが切れたら無料枠の 1 件だけ', visibleSavings(r0, false, slot).open.map((x) => x.id), [slot]);
}

// --- 年払い：料金表に年払いの値段が無いプランは、入れてもらった年額で ---
{
  const spYear = sub('spotify', 'individual', { cycle: 'year', date: '2027-01-15', actualAmount: 12000 });
  const now = new Date(2026, 11, 23);
  eq('年額 12,000（料金表に年払いが無いプラン）', chargeOf(cat, spYear), 12000);
  eq('今月 0', monthTotal(cat, [spYear], 2026, 11), 0);
  eq('来月 12,000', monthTotal(cat, [spYear], 2027, 0), 12000);
  eq('今後 12 か月 12,000', next12Total(cat, [spYear], now), 12000);
  eq('カレンダーは 1 月 15 日だけ', [[...chargesIn(cat, [spYear], 2027, 0).keys()], [...chargesIn(cat, [spYear], 2027, 1).keys()]], [[15], []]);
  eq('年払いの通知は 7 日前と 3 日前', planReminders(cat, [spYear], now, 20).slice(0, 2).map((r) => r.at.toDateString()), [new Date(2027, 0, 8).toDateString(), new Date(2027, 0, 12).toDateString()]);
  eq('年払いの通知の文に見直しの中身は入らない', planReminders(cat, [spYear], now, 20).every((r) => !/浮く|学割|かぶり|乗り換え/.test(r.title + r.body)), true);
  eq('年額なら月払いより安くないので、見直しは出ない', review(cat, [spYear], P({}), TODAY).best.some((b) => b.subId === spYear.id && b.kinds.includes('annual')), false);
}

// --- バックアップに無料枠をふくめる ---
{
  const v2 = JSON.stringify({ app: 'ukasu', version: 2, exportedAt: '2026-12-23T00:00:00Z', subs: [], profile: {}, decisions: {}, musicKeeper: null, freeSlot: 's1:overlap' });
  eq('バックアップから無料枠を読む', parseBackup(v2).freeSlot, 's1:overlap');
  const old = JSON.stringify({ app: 'ukasu', version: 1, exportedAt: '', subs: [], profile: {} });
  eq('古いバックアップには無料枠が無い（いまの端末の枠のまま）', parseBackup(old).freeSlot, undefined);
}

console.log(`\n${pass} ok / ${fail} ng`);
if (fail) process.exit(1);
