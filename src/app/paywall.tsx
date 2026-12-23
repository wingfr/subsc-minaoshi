// 課金画面。何ができるかと値段を、買う前にはっきり見せる（App Store 3.1.2）
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { useFx } from '@/components/Fx';
import { Pressy } from '@/components/Pressy';
import { Header } from '@/components/ui';
import { PRIVACY_URL, TERMS_URL } from '@/lib/config';
import { yen } from '@/lib/format';
import { isCancelled, purchaseErrorText, usePremium, type PaywallReason, type Plans } from '@/lib/premium';
import { useStore } from '@/lib/store';
import { C, R, T, font, shadow } from '@/lib/theme';

const LEAD: Record<PaywallReason, string> = {
  review: 'すべての見直しの案を見る',
  alerts: '値上げと期間限定の特典を知らせる',
  widget: 'ホーム画面で次の引き落としを見る',
  settings: 'プレミアム',
};

const ROWS: { label: string; free: string | boolean; pro: string | boolean }[] = [
  { label: 'サブスクの登録', free: '上限なし', pro: '上限なし' },
  { label: 'カレンダー・毎月の合計', free: true, pro: true },
  { label: '引き落とし前日のお知らせ', free: true, pro: true },
  { label: '浮く額の合計', free: true, pro: true },
  { label: '見直しの内訳', free: '1件', pro: 'すべて' },
  { label: '値上げ・期間限定の特典のお知らせ', free: false, pro: true },
];

function Cell({ v, pro }: { v: string | boolean; pro?: boolean }) {
  if (v === true) return <Ionicons name="checkmark-circle" size={18} color={pro ? C.gold : C.green} />;
  if (v === false) return <Ionicons name="remove" size={18} color={C.faint} />;
  return <Text style={[styles.cellText, pro && { color: C.goldDeep }]}>{v}</Text>;
}

function PlanOption({ on, title, price, sub, badge, onPress }: { on: boolean; title: string; price: string; sub?: string; badge?: string; onPress: () => void }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 180 });
  }, [on, p]);
  const a = useAnimatedStyle(() => ({
    borderColor: interpolateColor(p.value, [0, 1], [C.line, C.gold]),
    backgroundColor: interpolateColor(p.value, [0, 1], [C.card, C.goldSoft]),
  }));
  return (
    <Pressy onPress={onPress} hapticKind="select" style={{ flex: 1 }} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <Animated.View style={[styles.opt, a]}>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        ) : null}
        <Text style={styles.optTitle}>{title}</Text>
        <Text style={styles.optPrice}>{price}</Text>
        {sub ? <Text style={styles.optSub}>{sub}</Text> : null}
      </Animated.View>
    </Pressy>
  );
}

export default function Paywall() {
  const insets = useSafeAreaInsets();
  const { reason = 'settings' } = useLocalSearchParams<{ reason?: PaywallReason }>();
  const { isPremium, storeAvailable, loadPlans, purchase, restore } = usePremium();
  const { review } = useStore();
  const fx = useFx();
  const [plans, setPlans] = useState<Plans | null>(null);
  const [pick, setPick] = useState<'annual' | 'monthly'>('annual');
  const [busy, setBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    loadPlans()
      .then(setPlans)
      .catch((e) => {
        setLoadError((e as Error)?.message ?? String(e));
        setPlans({ annual: null, monthly: null, annualTrialDays: 0 });
      });
  }, [loadPlans]);

  const annual = plans?.annual;
  const monthly = plans?.monthly;
  const trial = plans?.annualTrialDays ?? 0;
  const pkg = pick === 'annual' ? annual : monthly;

  const buy = async () => {
    if (!pkg) {
      Alert.alert('今は購入できません', storeAvailable || !__DEV__ ? 'App Store につながりませんでした。時間をおいて、もう一度お試しください。' : '開発中のビルドでは購入できません。設定の「プレミアムのふり」で試せます。');
      return;
    }
    setBusy(true);
    try {
      const r = await purchase(pkg);
      if (r === 'done') {
        fx.done('プレミアムになりました', 'すべての見直しの案が見られます');
        router.back();
      }
    } catch (e) {
      // キャンセルは何も出さない。それ以外は日本語で
      if (!isCancelled(e)) Alert.alert('購入できませんでした', purchaseErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const doRestore = async () => {
    setBusy(true);
    try {
      const ok = await restore();
      if (ok) {
        fx.done('購入を復元しました');
        router.back();
      } else Alert.alert('復元できる購入がありません', 'この Apple ID で買ったプレミアムが見つかりませんでした。');
    } catch (e) {
      if (!isCancelled(e)) Alert.alert('復元できませんでした', purchaseErrorText(e));
    } finally {
      setBusy(false);
    }
  };

  const perMonth = annual ? Math.round(annual.product.price / 12) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header close />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
        <Animated.View entering={ZoomIn.duration(T.in)} style={styles.iconShadow}>
          <LinearGradient colors={['#F5C04A', C.gold, C.goldDeep]} style={styles.icon}>
            <Ionicons name={isPremium ? 'checkmark' : 'diamond'} size={34} color="#fff" />
          </LinearGradient>
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(80).duration(T.in)} style={styles.title}>
          {isPremium ? 'プレミアムを使っています' : LEAD[reason] ?? LEAD.settings}
        </Animated.Text>
        {review.total > 0 && !isPremium ? (
          <Animated.Text entering={FadeInDown.delay(140).duration(T.in)} style={styles.lead}>
            あなたの登録では、年に最大 <Text style={{ color: C.greenDeep, fontWeight: '900' }}>{yen(review.total)}</Text> 浮かせられます。{'\n'}どこをどう変えればよいか、すべて見られます。
          </Animated.Text>
        ) : null}

        <Animated.View entering={FadeInDown.delay(200).duration(T.in)} style={styles.table}>
          <View style={styles.tr}>
            <Text style={[styles.th, { flex: 1 }]} />
            <Text style={styles.th}>無料</Text>
            <Text style={[styles.th, { color: C.goldDeep }]}>プレミアム</Text>
          </View>
          {ROWS.map((r, i) => (
            <Animated.View key={r.label} entering={FadeInDown.delay(240 + i * 40).duration(T.in)} style={[styles.tr, i > 0 && styles.trLine]}>
              <Text style={styles.td}>{r.label}</Text>
              <View style={styles.col}>
                <Cell v={r.free} />
              </View>
              <View style={styles.col}>
                <Cell v={r.pro} pro />
              </View>
            </Animated.View>
          ))}
        </Animated.View>

        {!isPremium ? (
          <>
            <Animated.View entering={FadeInDown.delay(480).duration(T.in)} style={styles.opts}>
              {plans === null ? (
                <ActivityIndicator color={C.gold} style={{ flex: 1, height: 110 }} />
              ) : (
                <>
                  <PlanOption
                    on={pick === 'annual'}
                    title="年払い"
                    price={annual ? annual.product.priceString : '¥2,400'}
                    sub={`月あたり ${annual ? yen(perMonth) : '¥200'}`}
                    badge={trial ? `${trial}日間無料` : 'おトク'}
                    onPress={() => setPick('annual')}
                  />
                  <PlanOption on={pick === 'monthly'} title="月払い" price={monthly ? monthly.product.priceString : '¥300'} sub="いつでも解約できます" onPress={() => setPick('monthly')} />
                </>
              )}
            </Animated.View>
            {__DEV__ && plans?.trialDebug && annual ? (
              <View style={styles.diag}>
                <Text style={styles.diagTitle}>開発用：年額の無料体験</Text>
                <Text style={styles.diagText}>{plans.trialDebug}</Text>
              </View>
            ) : null}
            {__DEV__ && plans !== null && (!annual || !monthly) ? (
              <View style={styles.diag}>
                <Text style={styles.diagTitle}>開発用：値段が読めていません（いま出ている値段は仮の文字です）</Text>
                <Text style={styles.diagText}>
                  {!storeAvailable
                    ? 'RevenueCat のキーが読めていません。.env の EXPO_PUBLIC_REVENUECAT_IOS_KEY を確かめて、npx expo start --dev-client --clear で起動し直してください。'
                    : loadError
                      ? `RevenueCat からのエラー：${loadError}`
                      : `Offering は読めましたが、${!annual ? '年額（Annual）' : ''}${!annual && !monthly ? 'と' : ''}${!monthly ? '月額（Monthly）' : ''}のパッケージがありません。RevenueCat の Offering「default」が Current か、パッケージの種類が Monthly・Annual か確かめてください。`}
                </Text>
              </View>
            ) : null}
            <Button
              title={pick === 'annual' && trial ? `${trial}日間無料で試す` : 'プレミアムにする'}
              variant="gold"
              size="lg"
              loading={busy}
              hapticKind="medium"
              onPress={buy}
              style={{ marginTop: 16 }}
            />
            <Text style={styles.legal}>
              {pick === 'annual' && trial ? `無料期間が終わると、年額 ${annual?.product.priceString ?? ''} が請求されます。` : ''}
              お支払いは Apple ID に請求されます。期間が終わる24時間前までに解約しないと、自動で更新されます。解約は「設定」アプリ → Apple ID → サブスクリプションからできます。
            </Text>
            <Pressy hapticKind="light" onPress={doRestore} style={styles.restore}>
              <Text style={styles.restoreText}>購入を復元</Text>
            </Pressy>
          </>
        ) : null}

        <View style={styles.links}>
          {TERMS_URL ? (
            <Pressy hapticKind="none" onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)}>
              <Text style={styles.link}>利用規約</Text>
            </Pressy>
          ) : null}
          {PRIVACY_URL ? (
            <Pressy hapticKind="none" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)}>
              <Text style={styles.link}>プライバシーポリシー</Text>
            </Pressy>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20 },
  iconShadow: { alignSelf: 'center', borderRadius: 26, ...shadow, shadowColor: C.goldDeep, shadowOpacity: 0.3 },
  icon: { width: 76, height: 76, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  title: { ...font.h1, color: C.ink, textAlign: 'center', marginTop: 16 },
  lead: { fontSize: 14, color: C.sub, textAlign: 'center', marginTop: 10, lineHeight: 22 },
  table: { backgroundColor: C.card, borderRadius: R.lg, paddingHorizontal: 14, paddingVertical: 6, marginTop: 22, ...shadow },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  trLine: { borderTopWidth: 1, borderTopColor: C.line },
  th: { width: 74, textAlign: 'center', fontSize: 12, fontWeight: '800', color: C.sub },
  td: { flex: 1, fontSize: 13, fontWeight: '700', color: C.ink },
  col: { width: 74, alignItems: 'center' },
  cellText: { fontSize: 12, fontWeight: '800', color: C.sub },
  opts: { flexDirection: 'row', gap: 10, marginTop: 22, minHeight: 110 },
  opt: { borderWidth: 2, borderRadius: R.md, padding: 14, paddingTop: 18, alignItems: 'center', gap: 2 },
  badge: { position: 'absolute', top: -10, backgroundColor: C.gold, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  badgeText: { color: '#fff', fontSize: 11, fontWeight: '900' },
  optTitle: { fontSize: 13, fontWeight: '800', color: C.sub },
  optPrice: { fontSize: 22, fontWeight: '900', color: C.ink },
  optSub: { fontSize: 11, color: C.sub, fontWeight: '600' },
  legal: { fontSize: 11, color: C.sub, lineHeight: 17, marginTop: 14, textAlign: 'center' },
  diag: { marginTop: 14, padding: 12, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#8F7FE0', backgroundColor: '#F4F1FF' },
  diagTitle: { fontSize: 12, fontWeight: '800', color: '#5B4BB5' },
  diagText: { fontSize: 12, color: '#5B4BB5', marginTop: 4, lineHeight: 18 },
  restore: { alignSelf: 'center', paddingVertical: 10, paddingHorizontal: 16, marginTop: 6 },
  restoreText: { fontSize: 14, fontWeight: '800', color: C.sub, textDecorationLine: 'underline' },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginTop: 8 },
  link: { fontSize: 12, color: C.sub, textDecorationLine: 'underline' },
});
