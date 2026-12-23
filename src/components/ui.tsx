import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, CAT_COLOR, CAT_ICON, R, T, font, shadow } from '@/lib/theme';
import type { Category } from '@/lib/types';
import { Pressy } from './Pressy';

/** 白いカード。delay をわたすと順番にスッと出てくる */
export function Card({ children, style, delay, padded = true }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; delay?: number; padded?: boolean }) {
  return (
    <Animated.View entering={delay !== undefined ? FadeInDown.delay(delay).duration(T.in) : undefined} style={[styles.card, padded && { padding: 18 }, style]}>
      {children}
    </Animated.View>
  );
}

export function SectionTitle({ children, right, delay }: { children: React.ReactNode; right?: React.ReactNode; delay?: number }) {
  return (
    <Animated.View entering={delay !== undefined ? FadeInDown.delay(delay).duration(T.in) : undefined} style={styles.sectionRow}>
      <Text style={styles.section}>{children}</Text>
      {right}
    </Animated.View>
  );
}

/** 上の見出し。戻るボタンつき（モーダルなら×） */
/** sheet：下からせり出すシートの中の画面か（ふつうは × の画面＝シート） */
export function Header({ title, close, right, sheet = !!close }: { title?: string; close?: boolean; right?: React.ReactNode; sheet?: boolean }) {
  const insets = useSafeAreaInsets();
  // ×で閉じる画面は下からせり出すシートで開く。シートは時計・電波の表示の下から始まるので、その分の余白は足さない
  return (
    <View style={[styles.header, { paddingTop: sheet ? 12 : insets.top + 6 }]}>
      <Pressy style={styles.headerBtn} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityLabel={close ? '閉じる' : '戻る'}>
        <Ionicons name={close ? 'close' : 'chevron-back'} size={24} color={C.ink} />
      </Pressy>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.headerRight}>{right}</View>
    </View>
  );
}

/** サービスのしるし。他社のロゴは使わず、色の四角に頭文字（App Store 4.1） */
export function ServiceIcon({ name, color, category, size = 44 }: { name: string; color?: string; category?: Category; size?: number }) {
  const bg = color ?? CAT_COLOR[category ?? 'other'];
  const ch = color ? [...name.replace(/^Apple |^Amazon|^YouTube /, '').trim()][0]?.toUpperCase() ?? '?' : null;
  return (
    <View style={[styles.icon, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: bg }]}>
      {ch ? (
        <Text style={[styles.iconText, { fontSize: size * 0.46 }]}>{ch}</Text>
      ) : (
        <Ionicons name={CAT_ICON[category ?? 'other']} size={size * 0.5} color="#fff" />
      )}
    </View>
  );
}

/** 選べる小さなつまみ。選ぶと色がスッと変わる */
export function Chip({ label, on, onPress, color = C.green, icon }: { label: string; on: boolean; onPress: () => void; color?: string; icon?: keyof typeof Ionicons.glyphMap }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 160 });
  }, [on, p]);
  const a = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(p.value, [0, 1], [C.card, color]),
    borderColor: interpolateColor(p.value, [0, 1], [C.line, color]),
  }));
  return (
    <Pressy onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Animated.View style={[styles.chip, a]}>
        {icon ? <Ionicons name={icon} size={14} color={on ? '#fff' : C.sub} /> : null}
        <Text style={[styles.chipText, { color: on ? '#fff' : C.sub }]}>{label}</Text>
      </Animated.View>
    </Pressy>
  );
}

/** つまみが滑る切りかえ */
export function Segmented<K extends string>({ options, value, onChange }: { options: { key: K; label: string }[]; value: K; onChange: (k: K) => void }) {
  const [w, setW] = useState(0);
  const idx = Math.max(0, options.findIndex((o) => o.key === value));
  const x = useSharedValue(0);
  const segW = w > 0 ? (w - 8) / options.length : 0;
  useEffect(() => {
    x.value = withTiming(idx * segW, { duration: 200, easing: Easing.out(Easing.cubic) });
  }, [idx, segW, x]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={styles.seg} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {segW > 0 ? <Animated.View style={[styles.segThumb, { width: segW }, thumb]} /> : null}
      {options.map((o) => (
        <Pressy key={o.key} style={styles.segOpt} onPress={() => onChange(o.key)} accessibilityRole="button" accessibilityState={{ selected: o.key === value }}>
          <Text style={[styles.segLabel, o.key === value && styles.segLabelOn]} numberOfLines={1}>
            {o.label}
          </Text>
        </Pressy>
      ))}
    </View>
  );
}

/** オン・オフの切りかえ（丸がスッと滑る） */
export function Toggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const p = useSharedValue(value ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(value ? 1 : 0, { duration: 180, easing: Easing.out(Easing.cubic) });
  }, [value, p]);
  const track = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(p.value, [0, 1], [C.line, C.green]) }));
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: p.value * 20 }] }));
  return (
    <Pressy onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <Animated.View style={[styles.toggle, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressy>
  );
}

/** 横の棒。0 から伸びる */
export function Bar({ ratio, color, delay = 0, height = 8 }: { ratio: number; color: string; delay?: number; height?: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(delay, withTiming(Math.max(0, Math.min(1, ratio)), { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [ratio, delay, p]);
  const a = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  return (
    <View style={[styles.barTrack, { height, borderRadius: height / 2 }]}>
      <Animated.View style={[{ height, borderRadius: height / 2, backgroundColor: color }, a]} />
    </View>
  );
}

export function Pill({ text, color = C.green, bg = C.greenPale, style }: { text: string; color?: string; bg?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }, style]}>
      <Text style={[styles.pillText, { color }]}>{text}</Text>
    </View>
  );
}

export function Empty({ icon, title, text, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(T.in)} style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={30} color={C.green} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      {text ? <Text style={styles.emptyText}>{text}</Text> : null}
      {children}
    </Animated.View>
  );
}

export function Label({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[styles.label, style]}>{children}</Text>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, ...shadow },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 10, paddingHorizontal: 4 },
  section: { ...font.h2, color: C.ink },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 6, gap: 4 },
  headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, ...font.h3, color: C.ink, textAlign: 'center' },
  headerRight: { width: 44, alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  iconText: { color: '#fff', fontWeight: '900' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1.5 },
  chipText: { fontSize: 13, fontWeight: '800' },
  seg: { flexDirection: 'row', backgroundColor: C.bgDeep, borderRadius: 16, padding: 4, height: 46 },
  segThumb: { position: 'absolute', top: 4, left: 4, bottom: 4, borderRadius: 12, backgroundColor: C.card, ...shadow, shadowOpacity: 0.08 },
  segOpt: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segLabel: { fontSize: 13, fontWeight: '700', color: C.sub },
  segLabelOn: { color: C.ink, fontWeight: '800' },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#fff', ...shadow, shadowOpacity: 0.15 },
  barTrack: { backgroundColor: C.bgDeep, overflow: 'hidden', flex: 1 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '800' },
  empty: { alignItems: 'center', paddingVertical: 34, paddingHorizontal: 24, gap: 8 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.greenPale, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  emptyTitle: { ...font.h3, color: C.ink, textAlign: 'center' },
  emptyText: { ...font.small, color: C.sub, textAlign: 'center', lineHeight: 20 },
  label: { ...font.tiny, color: C.sub, marginBottom: 8, marginLeft: 4, letterSpacing: 0.5 },
});
