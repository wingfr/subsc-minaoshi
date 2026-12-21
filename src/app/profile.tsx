// 「あなたについて」：割引の対象かを決める 3 つの答えを変える。変えるとすぐ見直しに反映される
import React from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CountUp } from '@/components/CountUp';
import { QUESTIONS, QuestionOptions } from '@/components/Questions';
import { Header } from '@/components/ui';
import { useStore } from '@/lib/store';
import { C, R, T, font } from '@/lib/theme';

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, setProfile, review, subs } = useStore();
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
      <Header title="あなたについて" close />
      <Animated.View entering={FadeInDown.duration(T.in)} style={styles.live}>
        <Text style={styles.liveLabel}>{subs.length ? 'この答えで、年に最大' : '答えは見直しの計算に使います'}</Text>
        {subs.length ? <CountUp value={review.total} from={review.total} duration={400} style={styles.liveNum} /> : null}
      </Animated.View>
      {QUESTIONS.map((q, i) => (
        <Animated.View key={q.key} entering={FadeInDown.delay(60 + i * 60).duration(T.in)} style={styles.block}>
          <Text style={styles.q}>{q.q}</Text>
          <Text style={styles.hint}>{q.hint}</Text>
          <QuestionOptions qi={i} profile={profile} onPick={(p) => setProfile({ ...p, answered: true })} />
        </Animated.View>
      ))}
      <Text style={styles.note}>答えはこのスマホの中だけに保存します。</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  live: { marginHorizontal: 18, marginTop: 4, backgroundColor: C.greenPale, borderRadius: R.md, padding: 14, alignItems: 'center' },
  liveLabel: { fontSize: 12, fontWeight: '700', color: C.greenDeep },
  liveNum: { fontSize: 28, fontWeight: '900', color: C.greenDeep },
  block: { paddingHorizontal: 18, marginTop: 24 },
  q: { ...font.h2, color: C.ink },
  hint: { fontSize: 13, color: C.sub, marginTop: 4, marginBottom: 12 },
  note: { fontSize: 12, color: C.sub, textAlign: 'center', marginTop: 24 },
});
