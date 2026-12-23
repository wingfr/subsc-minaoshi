// 見直し結果：「年に最大◯円浮きます」を一番上に、その下に理由ごとのカード。
// 無料は合計と 1 件目だけ。2 件目からは鍵（プレミアム）
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { Pressy } from '@/components/Pressy';
import { STUDENT_OPTS } from '@/components/Questions';
import { SavingCard } from '@/components/SavingCard';
import { Card, Empty, SectionTitle } from '@/components/ui';
import { DISCLAIMER, FREE_VISIBLE_SAVINGS } from '@/lib/config';
import { mdOf, yen } from '@/lib/format';
import { usePremium } from '@/lib/premium';
import { annualOf, colorOf, nameOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { C, R, T, font, shadow } from '@/lib/theme';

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

export default function ReviewScreen() {
  const insets = useSafeAreaInsets();
  const { subs, catalog, review, profile } = useStore();
  const { isPremium, openPaywall } = usePremium();
  const yearly = subs.reduce((n, s) => n + annualOf(catalog, s), 0);
  const subOf = (id: string) => subs.find((s) => s.id === id)!;
  const lockedCount = isPremium ? 0 : Math.max(0, review.best.length - FREE_VISIBLE_SAVINGS);

  const profileText = [
    STUDENT_OPTS.find((o) => o.value === profile.student)?.label.replace('（', ' (').replace('）', ')'),
    profile.family ? '家族と住んでいる' : 'ひとり暮らしなど',
    profile.prime ? 'プライム会員' : 'プライム会員ではない',
  ].join('・');

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 120 }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>見直し</Text>

      {subs.length === 0 ? (
        <Card delay={60} style={{ marginTop: 14 }}>
          <Empty icon="search" title="サブスクを登録すると、浮く額が出ます" text="学割・払い方・かぶり・年払い・他社への乗り換えを、料金表から計算します">
            <Button title="サブスクを選ぶ" icon="add-circle" onPress={() => router.push('/add')} style={{ marginTop: 12, alignSelf: 'stretch' }} />
          </Empty>
        </Card>
      ) : (
        <>
          <Animated.View entering={FadeInDown.duration(T.in)} style={styles.heroShadow}>
            <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
              <View style={{ flex: 1 }}>
                <Text style={styles.heroLabel}>見直すと、年に最大</Text>
                <CountUp value={review.total} style={styles.heroNum} duration={1100} />
                <Text style={styles.heroSub}>浮きます{review.best.length ? `（${review.best.length}件の案）` : ''}</Text>
              </View>
              <Ring ratio={yearly ? review.total / yearly : 0} />
            </LinearGradient>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(60).duration(T.in)}>
            <Pressy style={styles.profile} hapticKind="light" onPress={() => router.push('/profile')}>
              <Ionicons name="person-circle" size={20} color={C.green} />
              <Text style={styles.profileText} numberOfLines={2}>
                {profileText}
              </Text>
              <Text style={styles.profileEdit}>変える</Text>
            </Pressy>
          </Animated.View>

          {review.best.length === 0 ? (
            <Card delay={100} style={{ marginTop: 14 }}>
              <Empty icon="checkmark-done-circle" title="今のところ、浮かせられる点は見つかりません" text="値上げや期間限定の特典が出たら、ここに出ます。料金表は1日1回ほど新しくなります。" />
            </Card>
          ) : (
            <>
              <SectionTitle delay={100}>浮かせられるところ</SectionTitle>
              {review.best.map((s, i) => {
                const sub = subOf(s.subId);
                return (
                  <SavingCard
                    key={s.id}
                    s={s}
                    index={i}
                    name={nameOf(catalog, sub)}
                    memo={sub.memo}
                    color={colorOf(catalog, sub)}
                    locked={!isPremium && i >= FREE_VISIBLE_SAVINGS}
                    onUnlock={() => openPaywall('review')}
                    onPress={() => router.push({ pathname: '/sub/[id]', params: { id: sub.id } })}
                  />
                );
              })}

              {lockedCount > 0 ? (
                <Animated.View entering={FadeInDown.delay(200).duration(T.in)} style={styles.unlock}>
                  <Text style={styles.unlockTitle}>あと{lockedCount}件の案があります</Text>
                  <Text style={styles.unlockText}>プレミアムにすると、すべての案と、値上げ・期間限定の特典のお知らせが届きます。</Text>
                  <Button title="すべて見る" variant="gold" icon="lock-open" hapticKind="medium" onPress={() => openPaywall('review')} style={{ marginTop: 12 }} />
                </Animated.View>
              ) : null}

              {isPremium && review.others.length ? (
                <>
                  <SectionTitle delay={160}>ほかの案</SectionTitle>
                  <Text style={styles.note}>上の案と同じサブスクへの、別のやり方です（合計には入っていません）</Text>
                  {review.others.map((s, i) => {
                    const sub = subOf(s.subId);
                    return <SavingCard key={s.id} s={s} index={i + review.best.length} name={nameOf(catalog, sub)} memo={sub.memo} color={colorOf(catalog, sub)} compact onPress={() => router.push({ pathname: '/sub/[id]', params: { id: sub.id } })} />;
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
                    <Text style={styles.famNum}>年{yen(f.yearly)}</Text>
                  </View>
                  <Text style={styles.note}>{f.detail}</Text>
                </Card>
              ))}
            </>
          ) : null}

          <Text style={[styles.note, { marginTop: 20, textAlign: 'center' }]}>
            金額は料金表（{mdOf(catalog.updatedAt)}確認）をもとにした目安です。{'\n'}ドルの料金は消費税10%を足し、1ドル={catalog.usdJpy}円 で計算しています。{'\n'}乗り換えや変更は、各サービスの公式ページで行ってください。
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
  heroLabel: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.88)' },
  heroNum: { ...font.hero, color: '#fff' },
  heroSub: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.88)' },
  ringNum: { fontSize: 18, fontWeight: '900', color: '#fff' },
  ringLabel: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.8)' },
  profile: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: R.md, paddingVertical: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: C.line },
  profileText: { flex: 1, fontSize: 12, color: C.sub, fontWeight: '600' },
  profileEdit: { fontSize: 13, fontWeight: '800', color: C.green },
  unlock: { backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 18, marginTop: 4 },
  unlockTitle: { ...font.h3, color: C.ink },
  unlockText: { fontSize: 13, color: C.sub, marginTop: 6, lineHeight: 20 },
  note: { fontSize: 12, color: C.sub, lineHeight: 19, marginBottom: 10, paddingHorizontal: 4 },
  famHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  famTitle: { flex: 1, fontSize: 14, fontWeight: '800', color: C.ink },
  famNum: { fontSize: 15, fontWeight: '900', color: C.greenDeep },
});
