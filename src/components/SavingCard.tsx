import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { mdOf, yen } from '@/lib/format';
import { KIND_LABEL } from '@/lib/savings';
import { C, R, T, shadow } from '@/lib/theme';
import type { Saving, SavingKind } from '@/lib/types';
import { Pressy } from './Pressy';
import { Pill, ServiceIcon } from './ui';

export const KIND_COLOR: Record<SavingKind, [string, string]> = {
  student: ['#2F7FE0', '#E3EEFC'],
  via: ['#0A7F60', '#E2F5EE'],
  annual: ['#7A5BD6', '#EEE8FB'],
  overlap: ['#D4567A', '#FCE6EC'],
  switch: ['#C07A10', '#FFF1D6'],
  promo: ['#D9480F', '#FFE8DC'],
};

/** 今の年額と、変えたあとの年額を 2 本の棒で。あとの棒が縮んでいく */
function BeforeAfter({ before, after, delay }: { before: number; after: number; delay: number }) {
  const p = useSharedValue(1);
  useEffect(() => {
    p.value = withDelay(delay + 250, withTiming(before > 0 ? after / before : 0, { duration: 700, easing: Easing.out(Easing.cubic) }));
  }, [before, after, delay, p]);
  const a = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={styles.ba}>
      <View style={styles.baRow}>
        <Text style={styles.baLabel}>今</Text>
        <View style={styles.baTrack}>
          <View style={[styles.baFill, { width: '100%', backgroundColor: C.faint }]} />
        </View>
        <Text style={styles.baNum}>{yen(before)}</Text>
      </View>
      <View style={styles.baRow}>
        <Text style={[styles.baLabel, { color: C.green }]}>後</Text>
        <View style={styles.baTrack}>
          <Animated.View style={[styles.baFill, { backgroundColor: C.green }, a]} />
        </View>
        <Text style={[styles.baNum, { color: C.greenDeep }]}>{yen(after)}</Text>
      </View>
    </View>
  );
}

export function SavingCard({
  s,
  name,
  color,
  index,
  locked,
  onUnlock,
  compact,
  memo,
  onPress,
  onDone,
  onDismiss,
}: {
  s: Saving;
  name: string;
  memo?: string;
  /** カードを押したとき（鍵のかかったカードでは使わない） */
  onPress?: () => void;
  /** 「実施した」「見送る」（渡したときだけボタンを出す） */
  onDone?: () => void;
  onDismiss?: () => void;
  color?: string;
  index: number;
  locked?: boolean;
  onUnlock?: () => void;
  compact?: boolean;
}) {
  const delay = Math.min(index, 8) * T.stagger + 80;
  const body = (
    <View style={styles.inner}>
      <View style={styles.top}>
        <ServiceIcon name={name} color={color} size={34} />
        <View style={styles.pills}>
          {s.kinds.map((k) => (
            <Pill key={k} text={KIND_LABEL[k]} color={KIND_COLOR[k][0]} bg={KIND_COLOR[k][1]} />
          ))}
          {s.until ? <Pill text={`${mdOf(s.until)}まで`} color={KIND_COLOR.promo[0]} bg={KIND_COLOR.promo[1]} /> : null}
        </View>
        <Text style={styles.amount} accessibilityLabel={locked ? '金額はプレミアムで' : `年${yen(s.yearly)}浮く`}>
          {locked ? '年¥—' : `年${yen(s.yearly)}`}
          <Text style={styles.amountSuffix}>浮く</Text>
        </Text>
        {onPress && !locked ? <Ionicons name="chevron-forward" size={16} color={C.faint} /> : null}
      </View>
      <View>
        <Text style={styles.title}>{locked ? 'プレミアムで見られます' : s.title}</Text>
        {memo && !locked ? <Text style={styles.memo}>{memo}</Text> : null}
      </View>
      {!compact ? (
        <>
          <Text style={styles.detail}>{locked ? 'どのサービスを、どう変えると浮くかが分かります。登録の内容から計算しています。' : s.detail}</Text>
          {!locked ? <BeforeAfter before={s.before} after={s.after} delay={delay} /> : null}
          {!locked && (s.url || onDone || onDismiss) ? (
            <View style={styles.actions}>
              {s.url ? (
                <Pressy style={styles.link} hapticKind="light" onPress={() => WebBrowser.openBrowserAsync(s.url!)} accessibilityLabel="公式ページで確かめる">
                  <Text style={styles.linkText}>公式ページ</Text>
                  <Ionicons name="open-outline" size={14} color={C.greenDeep} />
                </Pressy>
              ) : null}
              <View style={{ flex: 1 }} />
              {onDismiss ? (
                <Pressy style={styles.ghostBtn} hapticKind="light" onPress={onDismiss}>
                  <Text style={styles.ghostText}>見送る</Text>
                </Pressy>
              ) : null}
              {onDone ? (
                <Pressy style={styles.doneBtn} hapticKind="success" onPress={onDone}>
                  <Ionicons name="checkmark" size={14} color="#fff" />
                  <Text style={styles.doneText}>実施した</Text>
                </Pressy>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );

  return (
    <Animated.View entering={FadeInDown.delay(delay).duration(T.in)} style={styles.card}>
      {onPress && !locked ? (
        <Pressy onPress={onPress} hapticKind="light" accessibilityRole="button" accessibilityLabel={`${name}のくわしい画面を開く`}>
          {body}
        </Pressy>
      ) : (
        body
      )}
      {locked ? (
        <Pressy style={StyleSheet.absoluteFill} hapticKind="medium" onPress={onUnlock} accessibilityLabel="プレミアムで見る">
          {Platform.OS === 'ios' ? <BlurView intensity={18} tint="light" style={StyleSheet.absoluteFill} /> : null}
          <View style={[StyleSheet.absoluteFill, styles.veil]}>
            <View style={styles.lock}>
              <Ionicons name="lock-closed" size={15} color="#fff" />
              <Text style={styles.lockText}>プレミアムで見る</Text>
            </View>
          </View>
        </Pressy>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, marginBottom: 12, overflow: 'hidden', ...shadow },
  inner: { padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pills: { flex: 1, flexDirection: 'row', gap: 5, flexWrap: 'wrap' },
  title: { fontSize: 16, fontWeight: '800', color: C.ink, lineHeight: 23 },
  memo: { fontSize: 12, fontWeight: '700', color: C.green },
  amount: { fontSize: 17, fontWeight: '900', color: C.greenDeep },
  amountSuffix: { fontSize: 11, fontWeight: '800', color: C.greenDeep },
  detail: { fontSize: 13, color: C.sub, lineHeight: 20 },
  ba: { gap: 6 },
  baRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  baLabel: { width: 16, fontSize: 11, fontWeight: '800', color: C.faint },
  baTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.bgDeep, overflow: 'hidden' },
  baFill: { height: 8, borderRadius: 4 },
  baNum: { width: 76, textAlign: 'right', fontSize: 12, fontWeight: '800', color: C.sub },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.greenPale },
  linkText: { fontSize: 13, fontWeight: '800', color: C.greenDeep },
  ghostBtn: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.bgDeep },
  ghostText: { fontSize: 13, fontWeight: '800', color: C.sub },
  doneBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: C.green },
  doneText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  veil: { backgroundColor: 'rgba(255,255,255,0.55)', alignItems: 'center', justifyContent: 'center' },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.ink, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999 },
  lockText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
