// ロック中の見直し案の「ぼかしカード」1 枚。
// 実際の案は描かない（タイトル・金額・アイコンの色・棒の長さが透けて推測されないように）。灰色の線と鍵だけのダミー。
// 下にいくほど背景に溶ける。押すと課金画面。読み上げでは「ロック中の見直し案」の 1 つとして読む（中身は読まない）
import Ionicons from '@expo/vector-icons/Ionicons';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { C, R, T } from '@/lib/theme';
import { Pressy } from './Pressy';

const Line = ({ w, h = 10 }: { w: number | `${number}%`; h?: number }) => <View style={[styles.line, { width: w, height: h }]} />;

export function LockedSkeleton({ onPress }: { onPress: () => void }) {
  return (
    <Animated.View entering={FadeIn.delay(160).duration(T.in)}>
      <Pressy
        onPress={onPress}
        hapticKind="medium"
        accessible
        accessibilityRole="button"
        accessibilityLabel="ロック中の見直し案"
        accessibilityHint="プレミアムの画面を開きます"
        style={styles.card}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.inner}>
          <View style={styles.row}>
            <View style={styles.icon} />
            <Line w={56} h={16} />
            <View style={{ flex: 1 }} />
            <Line w={88} h={16} />
          </View>
          <Line w="82%" h={14} />
          <Line w="64%" />
          <Line w="100%" h={8} />
          <Line w="70%" h={8} />
        </View>
        {Platform.OS === 'ios' ? <BlurView intensity={20} tint="light" style={StyleSheet.absoluteFill} /> : null}
        <View style={styles.lockWrap} pointerEvents="none">
          <View style={styles.lock}>
            <Ionicons name="lock-closed" size={18} color={C.sub} />
          </View>
        </View>
        {/* 下にいくほど背景に溶ける */}
        <LinearGradient colors={['rgba(246,250,248,0)', C.bg]} style={styles.fade} pointerEvents="none" />
      </Pressy>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, overflow: 'hidden', marginTop: 12, height: 150 },
  inner: { padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.bgDeep },
  line: { borderRadius: 6, backgroundColor: C.bgDeep },
  lockWrap: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  lock: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 },
});
