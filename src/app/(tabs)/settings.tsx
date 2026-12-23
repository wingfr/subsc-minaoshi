import Ionicons from '@expo/vector-icons/Ionicons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFx } from '@/components/Fx';
import { haptic, Pressy } from '@/components/Pressy';
import { Card, Chip, SectionTitle, Toggle } from '@/components/ui';
import { exportBackup, pickBackup } from '@/lib/backup';
import { APP_NAME, DISCLAIMER, PRICES_URL, PRIVACY_URL, TERMS_URL, WRITE_REVIEW_URL } from '@/lib/config';
import { openFeedback, openReport } from '@/lib/report';
import { mdOf, newId, ymdOf } from '@/lib/format';
import { REMINDER_RULE_TEXT, askPermission } from '@/lib/notify';
import { usePremium } from '@/lib/premium';
import { catalogCheckedLabel, chargeOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { C, R, T, TAB_SPACE, font } from '@/lib/theme';
import type { Sub } from '@/lib/types';

type IconName = keyof typeof Ionicons.glyphMap;

function Row({ icon, label, value, onPress, right, color = C.green }: { icon: IconName; label: string; value?: string; onPress?: () => void; right?: React.ReactNode; color?: string }) {
  const inner = (
    <View style={styles.row}>
      <View style={[styles.rowIcon, { backgroundColor: color + '1A' }]}>
        <Ionicons name={icon} size={18} color={color} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={16} color={C.faint} /> : null)}
    </View>
  );
  return onPress ? (
    <Pressy onPress={onPress} hapticKind="light">
      {inner}
    </Pressy>
  ) : (
    inner
  );
}

const Sep = () => <View style={styles.sep} />;

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { subs, profile, settings, setSettings, catalog, refreshCatalog, replaceAll, resetAll, addSub, decisions, musicKeeper, freeSlot } = useStore();
  const { isPremium, openPaywall, devPremium, setDevPremium, expiresAt } = usePremium();
  const fx = useFx();
  const [busy, setBusy] = useState(false);

  const toggleNotify = async (on: boolean) => {
    if (on && !(await askPermission())) {
      Alert.alert('通知がオフになっています', '設定アプリで、このアプリの通知をオンにしてください。', [
        { text: 'あとで', style: 'cancel' },
        { text: '設定を開く', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    setSettings({ ...settings, notify: on });
    if (on) fx.toast('引き落としの前にお知らせします', { icon: 'notifications' });
  };

  // バックアップを書き出す（書き出した日を覚えて、30 日のお知らせに使う）
  const doExport = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await exportBackup({ subs, profile, decisions, musicKeeper, freeSlot });
      setSettings({ ...settings, lastBackupAt: new Date().toISOString(), backupNudgeUntil: undefined });
    } catch {
      Alert.alert('書き出せませんでした', 'もう一度お試しください。');
    } finally {
      setBusy(false);
    }
  };

  // 30 日以上書き出していない（一度も書き出していなければ、最初の登録から 30 日）。閉じたら 30 日出さない
  const DAY = 86400000;
  const firstAt = subs.reduce<number | null>((m, x) => {
    const t = Date.parse(x.createdAt);
    return Number.isFinite(t) && (m == null || t < m) ? t : m;
  }, null);
  const since = settings.lastBackupAt ? Date.parse(settings.lastBackupAt) : firstAt;
  const needBackup =
    subs.length > 0 && since != null && Date.now() - since > 30 * DAY && (!settings.backupNudgeUntil || Date.now() > Date.parse(settings.backupNudgeUntil));

  const doImport = async () => {
    try {
      const data = await pickBackup();
      if (!data) return;
      Alert.alert('バックアップを読み込みますか？', `${data.subs.length}件のサブスクに入れかわります。今の登録は消えます。`, [
        { text: 'やめる', style: 'cancel' },
        {
          text: '読み込む',
          style: 'destructive',
          onPress: () => {
            replaceAll(data.subs, { ...data.profile, answered: true }, { decisions: data.decisions, musicKeeper: data.musicKeeper, freeSlot: data.freeSlot });
            fx.done('読み込みました', `${data.subs.length}件`);
          },
        },
      ]);
    } catch (e) {
      haptic('error');
      Alert.alert('読み込めませんでした', (e as Error).message);
    }
  };

  const addSamples = () => {
    const t = new Date();
    const at = (addDays: number) => ymdOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() + addDays));
    const mk = (serviceId: string, planId: string, date: string | undefined, extra: Partial<Sub> = {}): Sub => {
      const s: Sub = { id: newId(), serviceId, planId, via: 'web', cycle: 'month', date, knownAmount: 0, createdAt: new Date().toISOString(), ...extra };
      return { ...s, knownAmount: chargeOf(catalog, s) };
    };
    [
      mk('spotify', 'individual', at(5)),
      mk('youtube', 'individual', at(12), { via: 'app' }),
      mk('netflix', 'standard', at(20)),
      mk('amazon-prime', 'individual', at(40), { cycle: 'year' }),
      mk('chatgpt', 'plus', undefined),
      mk('u-next', 'monthly', at(6), { trial: true, via: 'app' }),
    ].forEach(addSub);
    fx.toast('サンプルを入れました');
  };

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_SPACE }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.h1}>設定</Text>

      <Animated.View entering={FadeInDown.duration(T.in)}>
        <Pressy style={[styles.premium, isPremium && { backgroundColor: C.greenPale }]} hapticKind="medium" onPress={() => openPaywall('settings')}>
          <View style={[styles.premiumIcon, isPremium && { backgroundColor: C.green }]}>
            <Ionicons name={isPremium ? 'checkmark' : 'diamond'} size={20} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.premiumTitle}>{isPremium ? 'プレミアムを使っています' : 'プレミアム'}</Text>
            <Text style={styles.premiumText}>
              {isPremium ? (expiresAt ? `次の更新 ${mdOf(expiresAt.slice(0, 10))}` : 'すべての見直しの案が見られます') : 'すべての見直しの案・値上げのお知らせ'}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.sub} />
        </Pressy>
      </Animated.View>

      {needBackup ? (
        <Animated.View entering={FadeInDown.duration(T.in)} style={styles.nudge}>
          <Ionicons name="save-outline" size={18} color={C.goldDeep} />
          <View style={{ flex: 1 }}>
            <Text style={styles.nudgeTitle}>しばらくバックアップしていません</Text>
            <Text style={styles.nudgeText}>登録はこのスマホの中だけにあります。機種変更に備えて、書き出しておくと安心です。</Text>
            <View style={styles.nudgeBtns}>
              <Pressy style={styles.nudgeBtn} hapticKind="light" onPress={doExport}>
                <Text style={styles.nudgeBtnText}>書き出す</Text>
              </Pressy>
              <Pressy
                hapticKind="light"
                onPress={() => setSettings({ ...settings, backupNudgeUntil: new Date(Date.now() + 30 * 86400000).toISOString() })}
                accessibilityLabel="閉じる（30日間出さない）"
              >
                <Text style={styles.nudgeClose}>閉じる</Text>
              </Pressy>
            </View>
          </View>
        </Animated.View>
      ) : null}

      <SectionTitle delay={40}>お知らせ</SectionTitle>
      <Card padded={false} delay={60}>
        <Row icon="notifications" label="引き落としのお知らせ" right={<Toggle value={settings.notify} onChange={toggleNotify} />} />
        <Text style={styles.ruleText}>{REMINDER_RULE_TEXT}</Text>
        {settings.notify ? (
          <Animated.View entering={FadeInDown.duration(200)} style={styles.hours}>
            <Text style={styles.hoursLabel}>時刻</Text>
            {[8, 12, 20, 22].map((h) => (
              <Chip key={h} label={`${h}時`} on={settings.notifyHour === h} onPress={() => setSettings({ ...settings, notifyHour: h })} />
            ))}
          </Animated.View>
        ) : null}
        <Sep />
        <Row
          icon="pricetag"
          label="値上げ・期間限定の特典"
          value={isPremium ? 'オン' : 'プレミアム'}
          color={C.gold}
          onPress={isPremium ? undefined : () => openPaywall('alerts')}
        />
      </Card>

      <SectionTitle delay={80}>見直しの条件</SectionTitle>
      <Card padded={false} delay={100}>
        <Row icon="person" label="あなたについて" value={profile.student === 'none' ? '学生ではない' : '学生'} onPress={() => router.push('/profile')} />
      </Card>

      <SectionTitle delay={120}>データ</SectionTitle>
      <Card padded={false} delay={140}>
        <Row
          icon="share-outline"
          label="バックアップを書き出す"
          value={settings.lastBackupAt ? `前回 ${mdOf(settings.lastBackupAt.slice(0, 10))}` : undefined}
          onPress={doExport}
        />
        <Sep />
        <Row icon="download-outline" label="バックアップを読み込む" onPress={doImport} />
        <Text style={styles.foot}>登録した内容はこのスマホの中だけに保存され、外には送りません（購入の確認は Apple と RevenueCat、料金表の読み込みは GitHub とだけ通信します）。機種変更の前に書き出して、「ファイル」アプリなどに保存してください。</Text>
      </Card>

      <SectionTitle delay={160}>料金表</SectionTitle>
      <Card padded={false} delay={180}>
        <Row icon="document-text" label="確認日" value={catalogCheckedLabel(catalog)} />
        {PRICES_URL ? (
          <>
            <Sep />
            <Row
              icon="refresh"
              label="今すぐ新しくする"
              onPress={async () => {
                await refreshCatalog(true);
                fx.toast('料金表を確かめました');
              }}
            />
          </>
        ) : null}
        <Sep />
        <Row icon="flag" label="値段が違うときの報告" onPress={() => openReport()} />
      </Card>

      <SectionTitle delay={200}>このアプリについて</SectionTitle>
      <Card padded={false} delay={220}>
        <Row icon="chatbubbles" label="ご意見・ご要望" onPress={openFeedback} />
        <Sep />
        {/* 「評価してください」の小さな画面（requestReview）は、TestFlight では出ず、ボタンから呼ぶものでもない。
            ボタンでは App Store の「レビューを書く」画面を直接開く */}
        <Row icon="star" label="レビューを書く" onPress={() => Linking.openURL(WRITE_REVIEW_URL).catch(() => {})} />
        {TERMS_URL ? (
          <>
            <Sep />
            <Row icon="reader" label="利用規約" onPress={() => WebBrowser.openBrowserAsync(TERMS_URL)} />
          </>
        ) : null}
        {PRIVACY_URL ? (
          <>
            <Sep />
            <Row icon="shield-checkmark" label="プライバシーポリシー" onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL)} />
          </>
        ) : null}
        <Sep />
        <Row icon="information-circle" label="バージョン" value={Constants.expoConfig?.version ?? ''} />
        <Text style={styles.foot}>{DISCLAIMER}</Text>
      </Card>

      {__DEV__ ? (
        <>
          <SectionTitle>開発用</SectionTitle>
          <View style={styles.dev}>
            <Row icon="diamond" label="プレミアムのふり" color="#8F7FE0" right={<Toggle value={devPremium} onChange={setDevPremium} />} />
            <Sep />
            <Row icon="flask" label="サンプルを入れる" color="#8F7FE0" onPress={addSamples} />
            <Sep />
            <Row
              icon="trash"
              label="全部消して最初から"
              color="#8F7FE0"
              onPress={() =>
                Alert.alert('全部消しますか？', '登録・答え・設定が消えます', [
                  { text: 'やめる', style: 'cancel' },
                  { text: '消す', style: 'destructive', onPress: () => resetAll() },
                ])
              }
            />
          </View>
        </>
      ) : null}

      <Text style={styles.app}>{APP_NAME}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  h1: { ...font.h1, color: C.ink, marginBottom: 14 },
  premium: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 16 },
  premiumIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  premiumTitle: { ...font.h3, color: C.ink },
  premiumText: { fontSize: 12, color: C.sub, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 54 },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink },
  rowValue: { fontSize: 13, color: C.sub, fontWeight: '600' },
  sep: { height: 1, backgroundColor: C.line, marginLeft: 58 },
  hours: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingBottom: 12, flexWrap: 'wrap' },
  hoursLabel: { fontSize: 13, color: C.sub, fontWeight: '700', marginRight: 2 },
  foot: { fontSize: 12, color: C.sub, lineHeight: 18, paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 },
  ruleText: { fontSize: 12, color: C.sub, lineHeight: 18, paddingHorizontal: 14, paddingBottom: 10, marginTop: -4 },
  nudge: { flexDirection: 'row', gap: 10, backgroundColor: C.goldSoft, borderRadius: R.lg, padding: 14, marginTop: 12 },
  nudgeTitle: { fontSize: 14, fontWeight: '800', color: C.ink },
  nudgeText: { fontSize: 12, color: C.sub, marginTop: 2, lineHeight: 18 },
  nudgeBtns: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 8 },
  nudgeBtn: { backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  nudgeBtnText: { fontSize: 13, fontWeight: '800', color: C.goldDeep },
  nudgeClose: { fontSize: 13, fontWeight: '700', color: C.sub },
  dev: { borderRadius: R.lg, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#8F7FE0', backgroundColor: C.card },
  app: { textAlign: 'center', color: C.faint, fontWeight: '900', letterSpacing: 2, marginTop: 28 },
});
