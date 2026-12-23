// 割引の対象かを決める質問（はじめての画面と、設定の「あなたについて」で使う）
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { C, R, T } from '@/lib/theme';
import type { Profile, StudentAnswer } from '@/lib/types';
import { Pressy } from './Pressy';

type Opt<V> = { value: V; label: string; sub?: string; icon: keyof typeof Ionicons.glyphMap };

export const STUDENT_OPTS: Opt<StudentAnswer>[] = [
  { value: 'univ_young', label: '大学生など（18〜24歳）', sub: '大学・短大・専門学校・大学院', icon: 'school' },
  { value: 'univ', label: '大学生など（25歳以上）', sub: '大学・短大・専門学校・大学院', icon: 'library' },
  { value: 'none', label: '学生ではない', icon: 'briefcase' },
];
export const YESNO: Opt<boolean>[] = [
  { value: true, label: 'はい', icon: 'checkmark-circle' },
  { value: false, label: 'いいえ', icon: 'close-circle' },
];

export const QUESTIONS = [
  { key: 'student' as const, q: '学生ですか？', hint: '学生プランや学割の対象かを見ます', opts: STUDENT_OPTS },
  { key: 'family' as const, q: '家族と住んでいますか？', hint: 'ファミリープランで安くなるかを見ます', opts: YESNO },
  { key: 'prime' as const, q: 'Amazonプライム会員ですか？', hint: '会員だけの値段があるサービスを見ます', opts: YESNO },
];

function Option<V>({ o, on, index, onPress }: { o: Opt<V>; on: boolean; index: number; onPress: () => void }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 180 });
  }, [on, p]);
  const a = useAnimatedStyle(() => ({
    borderColor: interpolateColor(p.value, [0, 1], [C.line, C.green]),
    backgroundColor: interpolateColor(p.value, [0, 1], [C.card, C.greenPale]),
  }));
  return (
    <Animated.View entering={FadeInDown.delay(80 + index * 50).duration(T.in)}>
      <Pressy onPress={onPress} hapticKind="select" accessibilityRole="radio" accessibilityState={{ selected: on }}>
        <Animated.View style={[styles.opt, a]}>
          <View style={[styles.optIcon, on && { backgroundColor: C.green }]}>
            <Ionicons name={o.icon} size={20} color={on ? '#fff' : C.sub} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.optLabel}>{o.label}</Text>
            {o.sub ? <Text style={styles.optSub}>{o.sub}</Text> : null}
          </View>
          {on ? (
            <Animated.View entering={ZoomIn.duration(180)}>
              <Ionicons name="checkmark-circle" size={24} color={C.green} />
            </Animated.View>
          ) : (
            <View style={styles.radio} />
          )}
        </Animated.View>
      </Pressy>
    </Animated.View>
  );
}

export function QuestionOptions({ qi, profile, onPick }: { qi: number; profile: Profile; onPick: (p: Profile) => void }) {
  const q = QUESTIONS[qi];
  return (
    <View style={{ gap: 10 }}>
      {(q.opts as Opt<unknown>[]).map((o, i) => (
        <Option key={String(o.value)} o={o} index={i} on={profile[q.key] === o.value} onPress={() => onPick({ ...profile, [q.key]: o.value } as Profile)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, borderWidth: 2 },
  optIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.bgDeep, alignItems: 'center', justifyContent: 'center' },
  optLabel: { fontSize: 15, fontWeight: '800', color: C.ink },
  optSub: { fontSize: 12, color: C.sub, marginTop: 2 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line },
});
