// 見直し結果：「年に最大◯円浮きます」を一番上に、その下に理由ごとのカード。
// 無料は合計と 1 件目だけ。2 件目からは、種類と件数だけをまとめて見せる（プレミアム）。
// 案ごとに「実施した」「見送る」。音楽がかぶっているときは、どれを残すかを選べる
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { useFx } from '@/components/Fx';
import { Pressy } from '@/components/Pressy';
import { SavingCard } from '@/components/SavingCard';
import { Card, Empty, SectionTitle, ServiceIcon } from '@/components/ui';
import { DISCLAIMER } from '@/lib/config';
import { yen } from '@/lib/format';
import { usePremium } from '@/lib/premium';
import { annualOf, catalogCheckedLabel, chargeOf, colorOf, labelOf, nameOf } from '@/lib/pricing';
import { lockedKinds } from '@/lib/savings';
import { LockedSkeleton } from '@/components/LockedSkeleton';
import { useStore } from '@/lib/store';
import { C, R, T, TAB_SPACE, font, shadow } from '@/lib/theme';
import type { Saving } from '@/lib/types';

const ACircle = Animated.createAnimatedComponent(Circle);

/** 年の支出のうち、どれだけ浮かせられるかの輪 */
function Ring({ ratio, size = 92 }: { ratio: number; size?: number }) {
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(200, withTiming(Math.min(1, ratio), { duration: 900, easing: Easing.out(Easing.cubic) }));
  }, [ratio, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - p.value) }));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.25)" strokeWidth={stroke} fill="none" />
        <ACircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#fff"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={[circ, circ]}
          animatedProps={props}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Text style={styles.ringNum}>{Math.round(ratio * 100)}%</Text>
      <Text style={styles.ringLabel}>年の支出</Text>
    </View>
  );
}


/** 見直しの条件（学生か・家族・プライム）をチップで。チップごとに折り返すので、言葉の途中で割れない */
function ProfileChips() {
  const { profile } = useStore();
  const items = [
    profile.student === 'none' ? '学生ではない' : profile.student === 'univ_young' ? '学生（18〜24歳）' : '学生（25歳以上）',
    profile.family ? '家族と住んでいる' : 'ひとり暮らしなど',
    profile.prime ? 'プライム会員' : 'プライム会員ではない',
  ];
  return (
    <Pressy style={styles.profile} hapticKind="light" onPress={() => router.push('/profile')} accessibilityLabel={`見直しの条件：${items.join('、')}。変える`}>
      <View style={styles.profileChips}>
        {items.map((t) => (
          <View key={t} style={styles.profileChip}>
            <Text style={styles.profileChipText}>{t}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.profileEdit}>変える</Text>
    </Pressy>
  );
}

/** 音楽が聞けるサブスクが 2 つ以上あるとき、どれを残すかを選ぶ */
function MusicKeeper() {
  const { review, subs, catalog, setMusicKeeper } = useStore();
  const { isPremium, openPaywall } = usePremium();
  const choice = review.musicChoice;
  if (!choice) return null;
  return (
    <Card delay={90} style={{ marginTop: 12 }}>
      <Text style={styles.keepTitle}>音楽が聞けるサブスクが{choice.candidates.length}つあります</Text>
      <Text style={styles.keepSub}>
        {isPremium ? 'どれを1つ残しますか？ 選んだもの以外をやめる前提で、浮く額を計算します。' : 'おすすめを残す前提で計算しています。残すものを選ぶのはプレミアムの機能です。'}
      </Text>
      <View style={{ marginTop: 8 }} accessibilityRole="radiogroup">
        {choice.candidates.map((id) => {
          const sub = subs.find((x) => x.id === id);
          if (!sub) return null;
          const on = choice.keeper === id;
          return (
            <Pressy
              key={id}
              style={styles.keepRow}
              hapticKind="select"
              onPress={() => (isPremium ? setMusicKeeper(id) : openPaywall('review'))}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${labelOf(catalog, sub)}を残す`}
            >
              <ServiceIcon name={nameOf(catalog, sub)} color={colorOf(catalog, sub)} size={28} />
              <Text style={styles.keepName} numberOfLines={1}>
                {labelOf(catalog, sub)}
              </Text>
              <Text style={styles.keepPrice}>
                {yen(chargeOf(catalog, sub))}/{sub.cycle === 'month' ? '月' : '年'}
              </Text>
              <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
            </Pressy>
          );
        })}
      </View>
    </Card>
  );
}

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { subs, catalog, review, decide, removeSub, visible: vis } = useStore();
  const { isPremium, openPaywall } = usePremium();
  const fx = useFx();
  const [showDismissed, setShowDismissed] = useState(false);
  const yearly = subs.reduce((n, s) => n + annualOf(catalog, s), 0);
  const subOf = (id: string) => subs.find((s) => s.id === id);
  const visible = vis.open;
  const locked = vis.locked;
  // 鍵のかかった案は、種類と件数だけまとめて見せる（中身は出さない）
  const kinds = lockedKinds(locked);

  const open = (subId: string) => router.push({ pathname: '/sub/[id]', params: { id: subId } });

  const done = (s: Saving) => {
    const sub = subOf(s.subId);
    decide(s.id, { status: 'done', subId: s.subId, title: s.title, yearly: s.yearly, at: new Date().toISOString() });
    fx.toast(`年${yen(s.yearly)}浮かせました`, { icon: 'checkmark-circle', action: { label: '元に戻す', onPress: () => decide(s.id, null) } });
    // やめる案なら、登録も消すか聞く（消すと、お知らせの予約からも外れる）
    if (sub && s.kinds.includes('overlap')) {
      setTimeout(() => {
        Alert.alert(`${labelOf(catalog, sub)}の登録も消しますか？`, 'やめたサブスクを消すと、カレンダー・合計・お知らせからも外れます。', [
          { text: '残す', style: 'cancel' },
          { text: '消す', style: 'destructive', onPress: () => removeSub(sub.id) },
        ]);
      }, 400);
    } else if (sub) {
      setTimeout(() => {
        Alert.alert('登録の内容も変えますか？', 'プランや払い方を変えたなら、登録も合わせておくと、合計とお知らせが正しくなります。', [
          { text: 'あとで', style: 'cancel' },
          { text: '変更する', onPress: () => router.push({ pathname: '/add/form', params: { edit: sub.id } }) },
        ]);
      }, 400);
    }
  };
  const dismiss = (s: Saving) => {
    decide(s.id, { status: 'dismissed', subId: s.subId, title: s.title, yearly: s.yearly, at: new Date().toISOString() });
    fx.toast('この案を見送りました', { icon: 'eye-off', action: { label: '元に戻す', onPress: () => decide(s.id, null) } });
  };

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_SPACE }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>見直し</Text>

      {subs.length === 0 ? (
        <Card delay={60} style={{ marginTop: 14 }}>
          <Empty icon="search" title="サブスクを登録すると、浮く額が出ます" text="学割・払い方・かぶり・年払い・他社への乗り換えを、料金表から計算します。登録した内容はこのスマホの中だけに保存され、外には送りません。">
            <Button title="サブスクを選ぶ" icon="add-circle" onPress={() => router.push('/add')} style={{ marginTop: 12, alignSelf: 'stretch' }} />
          </Empty>
        </Card>
      ) : (
        <>
          <Animated.View entering={FadeInDown.duration(T.in)} style={styles.heroShadow}>
            <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>見直すと、年に最大</Text>
                <CountUp value={review.total} style={styles.heroNum} />
                <Text style={styles.heroSub}>浮きます{review.best.length ? `（${review.best.length}件の案）` : ''}</Text>
              </View>
              <Ring ratio={yearly ? review.total / yearly : 0} />
            </LinearGradient>
          </Animated.View>

          <View style={styles.heroBelow}>
            {review.doneTotal > 0 ? (
              <View style={styles.doneChip}>
                <Ionicons name="trophy" size={14} color={C.goldDeep} />
                <Text style={styles.doneChipText}>これまでに年{yen(review.doneTotal)}浮かせた</Text>
              </View>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            {review.total > 0 ? (
              <Pressy style={styles.shareBtn} hapticKind="light" onPress={() => router.push('/share')} accessibilityLabel="結果をシェア">
                <Ionicons name="share-outline" size={15} color={C.greenDeep} />
                <Text style={styles.shareText}>結果をシェア</Text>
              </Pressy>
            ) : null}
          </View>

          <Animated.View entering={FadeInDown.delay(60).duration(T.in)}>
            <ProfileChips />
          </Animated.View>

          <MusicKeeper />

          {review.best.length === 0 && visible.length === 0 ? (
            <Card delay={100} style={{ marginTop: 14 }}>
              <Empty icon="checkmark-done-circle" title="今のところ、浮かせられる点は見つかりません" text="値上げや期間限定の特典が出たら、ここに出ます。料金表は1日1回ほど新しくなります。" />
            </Card>
          ) : (
            <>
              <SectionTitle delay={100}>浮かせられるところ</SectionTitle>
              {visible.map((s, i) => {
                const sub = subOf(s.subId);
                if (!sub) return null;
                return (
                  <SavingCard
                    key={s.id}
                    s={s}
                    index={i}
                    name={nameOf(catalog, sub)}
                    memo={sub.memo}
                    color={colorOf(catalog, sub)}
                    onPress={() => open(sub.id)}
                    onDone={() => done(s)}
                    onDismiss={() => dismiss(s)}
                  />
                );
              })}

              {locked.length > 0 ? (
                <Animated.View entering={FadeInDown.delay(200).duration(T.in)} style={styles.unlock}>
                  <View style={styles.unlockHead}>
                    <Ionicons name="lock-closed" size={16} color={C.goldDeep} />
                    <Text style={styles.unlockTitle}>
                      {visible.length === 0 ? '無料で見られる案はここまでです。' : ''}あと{locked.length}件はプレミアムで見られます
                    </Text>
                  </View>
                  <View style={styles.kindChips}>
                    {kinds.map(([k, n]) => (
                      <View key={k} style={styles.kindChip}>
                        <Text style={styles.kindChipText}>
                          {k} {n}件
                        </Text>
                      </View>
                    ))}
                  </View>
                  <Text style={styles.unlockText}>プレミアムにすると、すべての案と、値上げ・期間限定の特典のお知らせが届きます。</Text>
                  <Button title="すべて見る" variant="gold" icon="lock-open" hapticKind="medium" onPress={() => openPaywall('review')} style={{ marginTop: 12 }} />
                </Animated.View>
              ) : null}
              {/* ぼかしたダミーのカードは 1 枚だけ（実際の案は描かない） */}
              {locked.length > 0 ? <LockedSkeleton onPress={() => openPaywall('review')} /> : null}

              {isPremium && review.others.length ? (
                <>
                  <SectionTitle delay={160}>ほかの案</SectionTitle>
                  <Text style={styles.note}>上の案と同じサブスクへの、別のやり方です（合計には入っていません）</Text>
                  {review.others.map((s, i) => {
                    const sub = subOf(s.subId);
                    if (!sub) return null;
                    return <SavingCard key={s.id} s={s} index={i + visible.length} name={nameOf(catalog, sub)} memo={sub.memo} color={colorOf(catalog, sub)} compact onPress={() => open(sub.id)} />;
                  })}
                </>
              ) : null}
            </>
          )}

          {isPremium && review.family.length ? (
            <>
              <SectionTitle delay={180}>家族といっしょなら</SectionTitle>
              {review.family.map((f, i) => (
                <Card key={f.id} delay={200 + i * T.stagger} style={{ marginBottom: 10 }}>
                  <View style={styles.famHead}>
                    <Ionicons name="people" size={18} color={C.green} />
                    <Text style={styles.famTitle}>{f.title}</Text>
                  </View>
                  <Text style={styles.famNum}>年{yen(f.yearly)}浮く（目安）</Text>
                  <Text style={styles.note}>{f.detail}</Text>
                </Card>
              ))}
            </>
          ) : null}

          {review.done.length ? (
            <>
              <SectionTitle>実施済み</SectionTitle>
              <Card padded={false}>
                {review.done.map((d, i) => (
                  <View key={d.id}>
                    {i > 0 ? <View style={styles.sep} /> : null}
                    <View style={styles.listRow}>
                      <Ionicons name="checkmark-circle" size={18} color={C.green} />
                      <Text style={styles.listTitle} numberOfLines={2}>
                        {d.title}
                      </Text>
                      <Text style={styles.listNum}>年{yen(d.yearly)}</Text>
                      <Pressy hapticKind="light" onPress={() => decide(d.id, null)} accessibilityLabel={`${d.title}を実施済みから戻す`}>
                        <Text style={styles.listUndo}>戻す</Text>
                      </Pressy>
                    </View>
                  </View>
                ))}
              </Card>
            </>
          ) : null}

          {review.dismissed.length ? (
            <View style={{ marginTop: 18 }}>
              <Pressy style={styles.dismissLink} hapticKind="light" onPress={() => setShowDismissed((v) => !v)}>
                <Text style={styles.dismissLinkText}>
                  {showDismissed ? '見送った案を閉じる' : `見送った案を見る（${review.dismissed.length}件）`}
                </Text>
                <Ionicons name={showDismissed ? 'chevron-up' : 'chevron-down'} size={14} color={C.sub} />
              </Pressy>
              {showDismissed ? (
                <Animated.View entering={FadeInDown.duration(T.in)}>
                  <Card padded={false} style={{ marginTop: 8 }}>
                    {review.dismissed.map((d, i) => (
                      <View key={d.id}>
                        {i > 0 ? <View style={styles.sep} /> : null}
                        <View style={styles.listRow}>
                          <Ionicons name="eye-off" size={16} color={C.faint} />
                          <Text style={styles.listTitle} numberOfLines={2}>
                            {d.title}
                          </Text>
                          <Pressy hapticKind="light" onPress={() => decide(d.id, null)} accessibilityLabel={`${d.title}を一覧に戻す`}>
                            <Text style={styles.listUndo}>戻す</Text>
                          </Pressy>
                        </View>
                      </View>
                    ))}
                  </Card>
                </Animated.View>
              ) : null}
            </View>
          ) : null}

          <Text style={[styles.note, { marginTop: 20, textAlign: 'center' }]}>
            金額は料金表（{catalogCheckedLabel(catalog)}確認）をもとにした目安です。{'\n'}ドルの料金は消費税10%を足し、1ドル={catalog.usdJpy}円 で計算しています。{'\n'}乗り換えや変更は、各サービスの公式ページで行ってください。
          </Text>
          <Text style={[styles.note, { textAlign: 'center' }]}>{DISCLAIMER}</Text>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  h1: { ...font.h1, color: C.ink, marginBottom: 14 },
  heroShadow: { borderRadius: R.xl, ...shadow, shadowOpacity: 0.22 },
  hero: { borderRadius: R.xl, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroLabel: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.92)' },
  heroNum: { ...font.hero, color: '#fff' },
  heroSub: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.92)' },
  ringNum: { fontSize: 18, fontWeight: '900', color: '#fff' },
  ringLabel: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
  heroBelow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  doneChip: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.goldSoft, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  doneChipText: { fontSize: 12, fontWeight: '800', color: C.goldDeep, flexShrink: 1 },
  shareBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: C.greenPale, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  shareText: { fontSize: 12, fontWeight: '800', color: C.greenDeep },
  profile: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: R.md, paddingVertical: 10, paddingHorizontal: 12, borderWidth: 1, borderColor: C.line },
  profileChips: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  profileChip: { backgroundColor: C.bgDeep, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  profileChipText: { fontSize: 12, fontWeight: '700', color: C.ink },
  profileEdit: { fontSize: 13, fontWeight: '800', color: C.green },
  keepTitle: { ...font.h3, color: C.ink },
  keepSub: { fontSize: 12, color: C.sub, marginTop: 4, lineHeight: 18 },
  keepRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  keepName: { flex: 1, fontSize: 14, fontWeight: '800', color: C.ink },
  keepPrice: { fontSize: 13, fontWeight: '700', color: C.sub },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.green },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.green },
  unlock: { backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 18, marginTop: 4 },
  unlockHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  unlockTitle: { ...font.h3, color: C.ink, flex: 1 },
  kindChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  kindChip: { backgroundColor: '#fff', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  kindChipText: { fontSize: 12, fontWeight: '800', color: C.goldDeep },
  unlockText: { fontSize: 13, color: C.sub, marginTop: 10, lineHeight: 20 },
  note: { fontSize: 12, color: C.sub, lineHeight: 19, marginBottom: 10, paddingHorizontal: 4 },
  famHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  famTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: C.ink },
  famNum: { fontSize: 15, fontWeight: '900', color: C.greenDeep, marginTop: 6, marginBottom: 4 },
  sep: { height: 1, backgroundColor: C.line, marginLeft: 40 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  listTitle: { flex: 1, fontSize: 13, fontWeight: '700', color: C.ink },
  listNum: { fontSize: 13, fontWeight: '900', color: C.greenDeep },
  listUndo: { fontSize: 13, fontWeight: '800', color: C.green, paddingHorizontal: 4 },
  dismissLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8 },
  dismissLinkText: { fontSize: 13, fontWeight: '800', color: C.sub },
});
