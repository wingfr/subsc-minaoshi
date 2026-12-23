// 登録したサブスクのくわしい画面：次の引き落とし・このサブスクの見直し・料金の出どころ・削除
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { useFx } from '@/components/Fx';
import { haptic, Pressy } from '@/components/Pressy';
import { SavingCard } from '@/components/SavingCard';
import { Card, Empty, Header, SectionTitle, ServiceIcon } from '@/components/ui';
import { daysUntil, inTrial, nextCharge, parseYmd } from '@/lib/billing';
import { FREE_VISIBLE_SAVINGS } from '@/lib/config';
import { WEEK, mdOf, whenText, yen } from '@/lib/format';
import { usePremium } from '@/lib/premium';
import { CATEGORY_LABEL, VIA_LABEL, annualOf, categoryOf, chargeOf, colorOf, findService, labelOf, nameOf, planNameOf } from '@/lib/pricing';
import { openReport } from '@/lib/report';
import { useStore } from '@/lib/store';
import { C, R, T, font, shadow } from '@/lib/theme';

function Info({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

export default function SubDetail() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { subs, catalog, review, removeSub, restoreSub } = useStore();
  const { isPremium, openPaywall } = usePremium();
  const fx = useFx();
  const sub = subs.find((s) => s.id === id);

  if (!sub) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <Header />
        <Empty icon="help-circle" title="このサブスクは見つかりません" text="消したか、バックアップから入れかえた可能性があります" />
      </View>
    );
  }

  const name = nameOf(catalog, sub);
  const label = labelOf(catalog, sub);
  const service = findService(catalog, sub.serviceId);
  const charge = chargeOf(catalog, sub);
  const now = new Date();
  const next = nextCharge(sub, now);
  const left = next ? daysUntil(now, next.getTime()) : null;
  const trialNow = inTrial(sub, now);
  const p = parseYmd(sub.date);
  const cycleText = !p ? '日付未設定' : sub.cycle === 'month' ? `毎月 ${p.d}日` : `毎年 ${p.m0 + 1}月${p.d}日`;
  // 無料で見られるのは、見直し全体で 1 件目の案だけ
  const freeIds = new Set(review.best.slice(0, FREE_VISIBLE_SAVINGS).map((s) => s.id));
  const mine = [...review.best, ...review.others].filter((s) => s.subId === sub.id);
  // 無料のときは、見られない案を 1 つずつ鍵つきで並べず、件数だけまとめる
  const mineOpen = isPremium ? mine : mine.filter((s) => freeIds.has(s.id));
  const mineLocked = mine.length - mineOpen.length;

  const remove = () => {
    haptic('warning');
    Alert.alert(`${label}を消しますか？`, 'カレンダーと合計からも消えます', [
      { text: 'やめる', style: 'cancel' },
      {
        text: '消す',
        style: 'destructive',
        onPress: () => {
          const index = subs.findIndex((s) => s.id === sub.id);
          removeSub(sub.id);
          router.back();
          fx.toast(`${label}を消しました`, { icon: 'trash', action: { label: '元に戻す', onPress: () => restoreSub(sub, index) } });
        },
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        title={label}
        right={
          <Pressy hapticKind="light" onPress={() => router.push({ pathname: '/add/form', params: { edit: sub.id } })} accessibilityLabel="変更">
            <Text style={styles.edit}>変更</Text>
          </Pressy>
        }
      />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: insets.bottom + 30 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.duration(T.in)} style={styles.top}>
          <ServiceIcon name={name} color={colorOf(catalog, sub)} category={categoryOf(catalog, sub)} size={64} />
          {sub.memo ? <Text style={styles.memo}>{sub.memo}</Text> : null}
          <Text style={styles.plan}>{planNameOf(catalog, sub)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <CountUp value={charge} style={styles.amount} duration={600} />
            <Text style={styles.per}>/{sub.cycle === 'month' ? '月' : '年'}</Text>
          </View>
          <Text style={styles.year}>
            {trialNow ? '体験のあと・' : ''}
            {sub.cycle === 'month' ? `年 ${yen(annualOf(catalog, sub))}（12か月分）` : `年 ${yen(annualOf(catalog, sub))}`}
          </Text>
        </Animated.View>

        <Card delay={60} style={styles.nextCard}>
          <View style={styles.nextIcon}>
            <Ionicons name="calendar" size={20} color={C.green} />
          </View>
          {next && left != null ? (
            <>
              <View style={{ flex: 1 }}>
                <Text style={styles.nextLabel}>{trialNow ? '無料体験が終わる日（この日から払う）' : '次の引き落とし'}</Text>
                <Text style={styles.nextDate}>
                  {next.getMonth() + 1}月{next.getDate()}日（{WEEK[next.getDay()]}）
                </Text>
              </View>
              <Text style={[styles.when, left <= (trialNow || sub.cycle === 'year' ? 7 : 1) && { backgroundColor: C.goldSoft, color: C.goldDeep }]}>{whenText(left)}</Text>
            </>
          ) : (
            <Pressy style={{ flex: 1 }} hapticKind="light" onPress={() => router.push({ pathname: '/add/form', params: { edit: sub.id } })}>
              <Text style={styles.nextLabel}>{trialNow ? '無料体験が終わる日' : '次の引き落とし'}</Text>
              <Text style={styles.nextDate}>日付未設定</Text>
              <Text style={styles.nextHint}>カレンダー・お知らせ・月の合計に入っていません。押して日付を設定</Text>
            </Pressy>
          )}
        </Card>

        <Card delay={100} style={{ marginTop: 12, paddingVertical: 6 }}>
          <Info label="払い方" value={VIA_LABEL[sub.via]} />
          {sub.actualAmount ? <Info label="金額" value="明細の額（自分で入力）" /> : null}
          {trialNow ? <Info label="無料体験" value={p ? `${p.m0 + 1}月${p.d}日まで` : '終わる日が未設定'} /> : null}
          <Info label={trialNow ? '体験のあと' : '周期'} value={cycleText} />
          <Info label="カテゴリ" value={CATEGORY_LABEL[categoryOf(catalog, sub)]} />
          <Info label="登録した日" value={mdOf(sub.createdAt.slice(0, 10))} />
        </Card>

        {sub.serviceId !== 'custom' ? (
          <>
            <SectionTitle delay={140}>このサブスクの見直し</SectionTitle>
            {mine.length ? (
              <>
                {mineOpen.map((s, i) => (
                  <SavingCard key={s.id} s={s} index={i} name={name} memo={sub.memo} color={colorOf(catalog, sub)} />
                ))}
                {mineLocked > 0 ? (
                  <Pressy style={styles.lockedRow} hapticKind="medium" onPress={() => openPaywall('review')}>
                    <Ionicons name="lock-closed" size={15} color={C.goldDeep} />
                    <Text style={styles.lockedText}>このサブスクの見直し案があと{mineLocked}件（プレミアム）</Text>
                    <Ionicons name="chevron-forward" size={15} color={C.goldDeep} />
                  </Pressy>
                ) : null}
              </>
            ) : (
              <Card delay={160}>
                <Text style={styles.none}>今の料金表では、これより安くする方法は見つかりません。</Text>
              </Card>
            )}

            <SectionTitle delay={180}>料金の出どころ</SectionTitle>
            <Card delay={200} style={{ gap: 10 }}>
              <Text style={styles.src}>
                {service ? `${mdOf(service.checkedAt)}に${service.source === 'official' ? '公式ページ' : 'ニュースや解説記事'}で確認した値段です。` : '料金表にないサービスです。登録したときの値段で計算しています。'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {service ? <Button title="公式ページ" icon="open-outline" variant="secondary" onPress={() => WebBrowser.openBrowserAsync(service.url)} style={{ flex: 1 }} /> : null}
                <Button title="値段が違う" icon="flag" variant="soft" onPress={() => openReport({ service: service?.name ?? name, plan: planNameOf(catalog, sub), price: `${yen(charge)}/${sub.cycle === 'month' ? '月' : '年'}（${VIA_LABEL[sub.via]}払い）` })} style={{ flex: 1 }} />
              </View>
            </Card>
          </>
        ) : null}

        <Pressy style={styles.delete} hapticKind="none" onPress={remove}>
          <Ionicons name="trash-outline" size={17} color={C.sub} />
          <Text style={styles.deleteText}>このサブスクを消す</Text>
        </Pressy>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  edit: { fontSize: 15, fontWeight: '800', color: C.green },
  top: { alignItems: 'center', gap: 4, marginTop: 4, marginBottom: 18 },
  plan: { fontSize: 13, color: C.sub, fontWeight: '700', marginTop: 8 },
  memo: { fontSize: 14, color: C.green, fontWeight: '800', marginTop: 8, marginBottom: -6 },
  amount: { ...font.hero, color: C.ink },
  per: { fontSize: 15, fontWeight: '700', color: C.sub, marginLeft: 2 },
  year: { fontSize: 13, fontWeight: '800', color: C.green },
  nextCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  nextIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.greenPale, alignItems: 'center', justifyContent: 'center' },
  nextLabel: { fontSize: 11, fontWeight: '700', color: C.sub },
  nextDate: { fontSize: 16, fontWeight: '800', color: C.ink },
  nextHint: { fontSize: 12, color: C.sub, marginTop: 2 },
  lockedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.goldSoft, borderRadius: R.md, padding: 14, marginBottom: 12 },
  lockedText: { flex: 1, fontSize: 13, fontWeight: '800', color: C.goldDeep },
  when: { fontSize: 12, fontWeight: '800', color: C.greenDeep, backgroundColor: C.greenPale, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, overflow: 'hidden' },
  info: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10 },
  infoLabel: { fontSize: 14, color: C.sub, fontWeight: '600' },
  infoValue: { fontSize: 14, color: C.ink, fontWeight: '800' },
  none: { fontSize: 13, color: C.sub, lineHeight: 20 },
  src: { fontSize: 13, color: C.sub, lineHeight: 20 },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 28, paddingVertical: 14, borderRadius: R.md, borderWidth: 1, borderColor: C.line, ...shadow, shadowOpacity: 0 },
  deleteText: { fontSize: 14, fontWeight: '700', color: C.sub },
});
