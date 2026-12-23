// ホーム：今月の合計・浮く額・次の引き落とし・内訳・登録中の一覧
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { Donut } from '@/components/Donut';
import { Pressy } from '@/components/Pressy';
import { SubRow } from '@/components/SubRow';
import { Bar, Card, Empty, SectionTitle, ServiceIcon } from '@/components/ui';
import { daysUntil, inTrial, monthTotal, next12Total, undatedCount, upcoming } from '@/lib/billing';
import { whenText, yen } from '@/lib/format';
import { CATEGORY_LABEL, CATEGORY_ORDER, VIA_LABEL, annualOf, categoryOf, colorOf, labelOf, nameOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { useTabAnim } from '@/lib/tabAnim';
import { FREE_VISIBLE_SAVINGS } from '@/lib/config';
import { usePremium } from '@/lib/premium';
import { C, CAT_COLOR, R, T, TAB_SPACE, font, shadow } from '@/lib/theme';
import type { Via } from '@/lib/types';

export default function Home() {
  const insets = useSafeAreaInsets();
  const { subs, catalog, review, priceChanges, ackPriceChanges } = useStore();
  const { isPremium } = usePremium();
  const tab = useTabAnim();
  const now = new Date();
  const y = now.getFullYear();
  const m0 = now.getMonth();

  // 今月・来月：その月に実際に引き落とされる額（年払いは落ちる月に全額）。年：今後 12 か月の実際の額
  const thisMonth = monthTotal(catalog, subs, y, m0);
  const nextMonth = monthTotal(catalog, subs, m0 === 11 ? y + 1 : y, (m0 + 1) % 12);
  const next12 = next12Total(catalog, subs, now);
  const undated = undatedCount(subs);

  // 内訳は「月換算」（年払いは 12 で割る）。無料体験中のものは、まだ払っていないので入れない
  const paying = subs.filter((s) => !inTrial(s, now));
  const trialCount = subs.length - paying.length;
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of paying) m.set(categoryOf(catalog, s), (m.get(categoryOf(catalog, s)) ?? 0) + annualOf(catalog, s) / 12);
    return CATEGORY_ORDER.filter((c) => m.has(c)).map((c) => ({ key: c, value: Math.round(m.get(c)!), color: CAT_COLOR[c] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs, catalog]);
  const byVia = useMemo(() => {
    const m = new Map<Via, number>();
    for (const s of paying) m.set(s.via, (m.get(s.via) ?? 0) + annualOf(catalog, s) / 12);
    return (['app', 'web', 'carrier'] as Via[]).filter((v) => m.has(v)).map((v) => ({ key: v, value: Math.round(m.get(v)!) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subs, catalog]);
  const donutLabel = `カテゴリ別の月換算：${byCat.map((c) => `${CATEGORY_LABEL[c.key as keyof typeof CATEGORY_LABEL]} ${yen(c.value)}`).join('、')}`;
  const maxCat = Math.max(1, ...byCat.map((c) => c.value));
  const maxVia = Math.max(1, ...byVia.map((c) => c.value));

  const next = upcoming(catalog, subs, now, 3);
  // 見直し案：無料で見られる 1 件とプレミアムは金額、それ以外は「見直し案あり」だけ
  const savingBySub = new Map(review.best.map((s, i) => [s.subId, { yearly: s.yearly, open: isPremium || i < FREE_VISIBLE_SAVINGS }]));
  const sorted = [...subs].sort((a, b) => annualOf(catalog, b) - annualOf(catalog, a));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_SPACE }]} showsVerticalScrollIndicator={false}>
        <View style={styles.topRow}>
          <View>
            <Text style={styles.month}>{m0 + 1}月</Text>
            <Text style={styles.hello}>サブスクのまとめ</Text>
          </View>
          <Pressy style={styles.addBtn} hapticKind="light" onPress={() => router.push('/add')} accessibilityLabel="サブスクを追加">
            <Ionicons name="add" size={26} color="#fff" />
          </Pressy>
        </View>

        {subs.length === 0 ? (
          <Card delay={60} style={{ marginTop: 16 }}>
            <Empty icon="albums" title="まずは使っているサブスクを登録" text="一覧からタップで選ぶだけ。音楽・動画・AI などの値段は入っています。登録した内容はこのスマホの中だけに保存され、外には送りません。">
              <Button title="サブスクを選ぶ" icon="add-circle" onPress={() => router.push('/add')} style={{ marginTop: 12, alignSelf: 'stretch' }} />
            </Empty>
          </Card>
        ) : (
          <>
            {/* 今月の合計 */}
            <Animated.View entering={FadeInDown.duration(T.in)} style={styles.heroShadow}>
              <LinearGradient colors={[C.heroA, C.heroB]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heroLabel}>今月の引き落とし</Text>
                  <CountUp value={thisMonth} style={styles.heroNum} />
                  <View style={styles.heroSubRow}>
                    <Text style={styles.heroSub}>来月 {yen(nextMonth)}</Text>
                    <View style={styles.heroDot} />
                    <Text style={styles.heroSub}>今後12か月 {yen(next12)}</Text>
                  </View>
                  {undated ? <Text style={styles.heroNote}>日付未設定{undated}件を除く</Text> : null}
                </View>
                <Donut data={byCat} size={104} stroke={12} track="rgba(255,255,255,0.22)" label={donutLabel}>
                  <Text style={styles.donutNum}>{subs.length}</Text>
                  <Text style={styles.donutLabel}>件</Text>
                </Donut>
              </LinearGradient>
            </Animated.View>

            {/* 値上げのお知らせ */}
            {priceChanges.length ? (
              <Animated.View entering={FadeInDown.delay(60).duration(T.in)} exiting={FadeOut.duration(200)} layout={tab.layout(LinearTransition.duration(220))} style={styles.priceBox}>
                <View style={styles.priceHead}>
                  <Ionicons name="pricetag" size={16} color={C.goldDeep} />
                  <Text style={styles.priceTitle}>料金表の値段が変わりました</Text>
                </View>
                {priceChanges.map((c) => (
                  <Text key={c.sub.id} style={styles.priceRow}>
                    {labelOf(catalog, c.sub)}　{yen(c.from)} → <Text style={{ fontWeight: '900' }}>{yen(c.to)}</Text>
                  </Text>
                ))}
                <Pressy style={styles.priceOk} hapticKind="light" onPress={ackPriceChanges}>
                  <Text style={styles.priceOkText}>確認した</Text>
                </Pressy>
              </Animated.View>
            ) : null}

            {/* 浮く額 */}
            <Animated.View entering={FadeInDown.delay(90).duration(T.in)} layout={tab.layout(LinearTransition.duration(220))}>
              <Pressy style={styles.save} hapticKind="light" onPress={() => router.navigate('/review')}>
                <View style={styles.saveIcon}>
                  <Ionicons name="trending-down" size={22} color="#fff" />
                </View>
                {review.total > 0 ? (
                  <View style={{ flex: 1 }}>
                    <Text style={styles.saveLabel}>見直すと</Text>
                    <Text style={styles.saveText}>
                      年に最大 <CountUp value={review.total} style={styles.saveNum} /> 浮きます
                    </Text>
                  </View>
                ) : (
                  <View style={{ flex: 1 }}>
                    <Text style={styles.saveLabel}>見直し</Text>
                    <Text style={styles.saveText}>今のところ、浮かせられる点は見つかりません</Text>
                  </View>
                )}
                <Ionicons name="chevron-forward" size={18} color={C.greenDeep} />
              </Pressy>
            </Animated.View>

            {/* 次の引き落とし */}
            <SectionTitle delay={120} right={<Pressy hapticKind="light" onPress={() => router.navigate('/calendar')}><Text style={styles.more}>カレンダー</Text></Pressy>}>
              次の引き落とし
            </SectionTitle>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {next.map((c, i) => {
                const d = daysUntil(now, c.day);
                const date = new Date(c.day);
                const name = nameOf(catalog, c.sub);
                return (
                  <Animated.View key={c.sub.id} entering={FadeInDown.delay(140 + i * T.stagger).duration(T.in)} style={{ flex: 1 }}>
                    <Pressy style={styles.nextCard} onPress={() => router.push({ pathname: '/sub/[id]', params: { id: c.sub.id } })}>
                      <View style={styles.nextTop}>
                        <ServiceIcon name={name} color={colorOf(catalog, c.sub)} category={categoryOf(catalog, c.sub)} size={30} />
                        <Text style={[styles.when, d <= 1 && { color: C.goldDeep, backgroundColor: C.goldSoft }]}>{whenText(d)}</Text>
                      </View>
                      <Text style={styles.nextName} numberOfLines={1}>
                        {name}
                      </Text>
                      {c.sub.memo ? (
                        <Text style={styles.nextMemo} numberOfLines={1}>
                          {c.sub.memo}
                        </Text>
                      ) : null}
                      <Text style={styles.nextAmount}>{yen(c.amount)}</Text>
                      <Text style={styles.nextDate}>
                        {date.getMonth() + 1}/{date.getDate()}
                      </Text>
                    </Pressy>
                  </Animated.View>
                );
              })}
            </View>

            {/* 内訳 */}
            <SectionTitle delay={180}>内訳（月換算）</SectionTitle>
            <Card delay={200}>
              {byCat.map((c, i) => (
                <View key={c.key} style={styles.catRow} accessible accessibilityLabel={`${CATEGORY_LABEL[c.key as keyof typeof CATEGORY_LABEL]}、月換算 ${yen(c.value)}`}>
                  <View style={[styles.catDot, { backgroundColor: c.color }]} />
                  <Text style={styles.catName}>{CATEGORY_LABEL[c.key as keyof typeof CATEGORY_LABEL]}</Text>
                  <Bar ratio={c.value / maxCat} color={c.color} delay={260 + i * 60} />
                  <Text style={styles.catNum}>{yen(c.value)}</Text>
                </View>
              ))}
              <View style={styles.divider} />
              <Text style={styles.subHead}>払い方</Text>
              {byVia.map((v, i) => (
                <View key={v.key} style={styles.catRow} accessible accessibilityLabel={`${VIA_LABEL[v.key]}、月換算 ${yen(v.value)}`}>
                  <Text style={[styles.catName, { width: 86 }]}>{VIA_LABEL[v.key]}</Text>
                  <Bar ratio={v.value / maxVia} color={C.greenLight} delay={420 + i * 60} height={6} />
                  <Text style={styles.catNum}>{yen(v.value)}</Text>
                </View>
              ))}
              {trialCount ? <Text style={styles.subNote}>無料体験中の{trialCount}件は入っていません</Text> : null}
            </Card>

            {/* 一覧 */}
            <SectionTitle delay={220} right={<Text style={styles.count}>{subs.length}件</Text>}>
              登録中のサブスク
            </SectionTitle>
            <Card padded={false} delay={240}>
              {sorted.map((s, i) => (
                <Animated.View key={s.id} entering={FadeInDown.delay(260 + Math.min(i, 8) * T.stagger).duration(T.in)} exiting={tab.exiting(FadeOut.duration(180))} layout={tab.layout(LinearTransition.duration(220))}>
                  {i > 0 ? <View style={styles.sep} /> : null}
                  <SubRow cat={catalog} sub={s} saving={savingBySub.get(s.id)} />
                </Animated.View>
              ))}
            </Card>
            <Button title="サブスクを追加" icon="add" variant="secondary" onPress={() => router.push('/add')} style={{ marginTop: 14 }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  month: { fontSize: 13, fontWeight: '800', color: C.green },
  hello: { ...font.h1, color: C.ink },
  addBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center', ...shadow, shadowOpacity: 0.25 },
  heroShadow: { borderRadius: R.xl, ...shadow, shadowOpacity: 0.22 },
  hero: { borderRadius: R.xl, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroLabel: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  heroNum: { ...font.hero, color: '#fff', marginTop: 2 },
  heroSubRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  heroSub: { fontSize: 12, fontWeight: '700', color: 'rgba(255,255,255,0.92)' },
  heroNote: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.92)', marginTop: 4 },
  heroDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.6)' },
  donutNum: { fontSize: 22, fontWeight: '900', color: '#fff' },
  donutLabel: { fontSize: 10, fontWeight: '700', color: 'rgba(255,255,255,0.8)', marginTop: -2 },
  priceBox: { marginTop: 14, backgroundColor: C.goldSoft, borderRadius: R.md, padding: 14, gap: 6 },
  priceHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  priceTitle: { fontSize: 14, fontWeight: '800', color: C.goldDeep },
  priceRow: { fontSize: 13, color: C.ink },
  priceOk: { alignSelf: 'flex-end', backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  priceOkText: { fontSize: 13, fontWeight: '800', color: C.goldDeep },
  save: { marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.greenPale, borderRadius: R.md, padding: 14, borderWidth: 1.5, borderColor: C.greenSoft },
  saveIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  saveLabel: { fontSize: 11, fontWeight: '700', color: C.greenDeep },
  saveText: { fontSize: 14, fontWeight: '700', color: C.ink },
  saveNum: { fontSize: 18, fontWeight: '900', color: C.greenDeep },
  more: { fontSize: 13, fontWeight: '800', color: C.green },
  nextCard: { backgroundColor: C.card, borderRadius: R.md, padding: 12, gap: 3, ...shadow },
  nextTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  when: { fontSize: 10, fontWeight: '800', color: C.greenDeep, backgroundColor: C.greenPale, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 999, overflow: 'hidden' },
  nextName: { fontSize: 13, fontWeight: '800', color: C.ink },
  nextMemo: { fontSize: 11, fontWeight: '700', color: C.green, marginTop: -2 },
  nextAmount: { fontSize: 15, fontWeight: '900', color: C.ink },
  nextDate: { fontSize: 11, color: C.sub, fontWeight: '600' },
  catRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  catDot: { width: 10, height: 10, borderRadius: 5 },
  catName: { width: 92, fontSize: 13, fontWeight: '700', color: C.ink },
  catNum: { width: 70, textAlign: 'right', fontSize: 13, fontWeight: '800', color: C.ink },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 10 },
  subNote: { fontSize: 12, color: C.sub, marginTop: 8 },
  subHead: { fontSize: 12, fontWeight: '800', color: C.sub, marginBottom: 4 },
  count: { fontSize: 13, fontWeight: '700', color: C.sub },
  sep: { height: 1, backgroundColor: C.line, marginLeft: 68 },
});
