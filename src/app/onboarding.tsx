// はじめての画面：何ができるか → 3 つの質問 → 前日の通知
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeInRight,
  FadeOutLeft,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { haptic, Pressy } from '@/components/Pressy';
import { QUESTIONS, QuestionOptions } from '@/components/Questions';
import { ServiceIcon } from '@/components/ui';
import { APP_NAME } from '@/lib/config';
import { askPermission } from '@/lib/notify';
import { useStore } from '@/lib/store';
import { C, R, T, font, shadow } from '@/lib/theme';
import { DEFAULT_PROFILE, type Profile } from '@/lib/types';

const STEPS = 1 + QUESTIONS.length + 1;

/** はじめの絵：サブスクのカードが並び、浮く額が数え上がる。カードはゆっくり上下する（小さく・1 つだけ） */
function Hero() {
  const f = useSharedValue(0);
  useEffect(() => {
    f.value = withDelay(1200, withRepeat(withSequence(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 2200, easing: Easing.inOut(Easing.sin) })), -1));
    return () => cancelAnimation(f);
  }, [f]);
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: -4 * f.value }] }));
  const rows = [
    { name: 'Spotify', color: '#1DB954', price: '¥1,080', tag: '学割' },
    { name: 'YouTube', color: '#FF0033', price: '¥1,280', tag: 'かぶり' },
    { name: 'Prime', color: '#1A98FF', price: '¥600', tag: '年払い' },
  ];
  return (
    <View style={styles.hero}>
      <Animated.View style={[styles.heroCard, float]}>
        {rows.map((r, i) => (
          <Animated.View key={r.name} entering={FadeInRight.delay(200 + i * 120).duration(T.in)} style={styles.heroRow}>
            <ServiceIcon name={r.name} color={r.color} size={32} />
            <Text style={styles.heroName}>{r.name}</Text>
            <View style={styles.heroTag}>
              <Text style={styles.heroTagText}>{r.tag}</Text>
            </View>
            <Text style={styles.heroPrice}>{r.price}</Text>
          </Animated.View>
        ))}
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(650).duration(T.in)} style={styles.heroSave}>
        <Text style={styles.heroSaveLabel}>年に浮く額（例）</Text>
        <CountUp value={21460} duration={1200} style={styles.heroSaveNum} prefix="+" />
      </Animated.View>
    </View>
  );
}

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { setProfile, settings, setSettings } = useStore();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Profile>({ ...DEFAULT_PROFILE });
  // 選んでから次へ進むまでのあいだに、もう一度押されても 2 つ進まないように
  const advancing = useRef(false);
  useEffect(() => {
    advancing.current = false;
  }, [step]);

  const prog = useSharedValue(0);
  useEffect(() => {
    prog.value = withTiming(step / (STEPS - 1), { duration: 260, easing: Easing.out(Easing.cubic) });
  }, [step, prog]);
  const progStyle = useAnimatedStyle(() => ({ width: `${prog.value * 100}%` }));

  const finish = (notify: boolean) => {
    haptic('success');
    setProfile({ ...draft, answered: true });
    // 通知の許可が取れたら、アプリの「引き落としの前日」もオンにする（許可だけでは、お知らせは予約されない）
    if (notify) {
      askPermission()
        .then((ok) => {
          if (ok) setSettings({ ...settings, notify: true });
        })
        .catch(() => {});
    }
  };

  const qi = step - 1;
  const isQuestion = qi >= 0 && qi < QUESTIONS.length;

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      {step > 0 ? (
        <Animated.View entering={FadeIn.duration(200)} style={styles.topRow}>
          <Pressy style={styles.back} onPress={() => setStep((s) => Math.max(0, s - 1))} accessibilityLabel="戻る">
            <Ionicons name="chevron-back" size={22} color={C.ink} />
          </Pressy>
          <View style={styles.progTrack}>
            <Animated.View style={[styles.progFill, progStyle]} />
          </View>
          <Text style={styles.stepText}>
            {step}/{STEPS - 1}
          </Text>
        </Animated.View>
      ) : null}

      <Animated.View key={step} entering={FadeInRight.duration(T.slide)} exiting={FadeOutLeft.duration(160)} style={{ flex: 1 }}>
        {step === 0 ? (
          <View style={styles.page}>
            <Hero />
            <Animated.Text entering={FadeInDown.delay(900).duration(T.in)} style={styles.appName}>
              {APP_NAME}
            </Animated.Text>
            <Animated.View entering={FadeInDown.delay(980).duration(T.in)}>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                サブスクを選ぶだけで
              </Text>
              <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>
                年いくら<Text style={{ color: C.green }}>浮く</Text>かが分かる
              </Text>
            </Animated.View>
            <View style={{ gap: 14, marginTop: 24 }}>
              {[
                { icon: 'hand-left' as const, title: 'タップで選ぶだけ', sub: 'メールやカードの明細は読みません' },
                { icon: 'calendar' as const, title: '引き落とし日がひと目で', sub: 'いつ・いくらかをカレンダーで' },
                { icon: 'lock-closed' as const, title: 'データはスマホの中だけ', sub: '登録内容は外に送りません・ログイン不要' },
              ].map((f, i) => (
                <Animated.View key={f.title} entering={FadeInDown.delay(1080 + i * 70).duration(T.in)} style={styles.feature}>
                  <View style={styles.featureIcon}>
                    <Ionicons name={f.icon} size={18} color={C.greenDeep} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.featureTitle} numberOfLines={1}>
                      {f.title}
                    </Text>
                    <Text style={styles.featureSub} numberOfLines={1}>
                      {f.sub}
                    </Text>
                  </View>
                </Animated.View>
              ))}
            </View>
          </View>
        ) : isQuestion ? (
          <View style={styles.page}>
            <Text style={styles.qTitle}>{QUESTIONS[qi].q}</Text>
            <Text style={styles.qHint}>{QUESTIONS[qi].hint}</Text>
            <View style={{ marginTop: 22 }}>
              <QuestionOptions
                qi={qi}
                profile={draft}
                onPick={(p) => {
                  setDraft(p);
                  // 選んだら少し待って次へ（選んだのが目で分かるように）
                  if (advancing.current) return;
                  advancing.current = true;
                  setTimeout(() => setStep((s) => s + 1), 260);
                }}
              />
            </View>
          </View>
        ) : (
          <View style={[styles.page, { alignItems: 'center', justifyContent: 'center' }]}>
            <Animated.View entering={FadeInDown.delay(60).duration(T.in)} style={styles.bell}>
              <Ionicons name="notifications" size={44} color={C.green} />
            </Animated.View>
            <Text style={[styles.qTitle, { textAlign: 'center' }]}>引き落としの前日に{'\n'}お知らせしますか？</Text>
            <Text style={[styles.qHint, { textAlign: 'center' }]}>「明日 ¥1,080 の引き落とし」のように、前の日の夜に届きます。あとから設定で変えられます。</Text>
          </View>
        )}
      </Animated.View>

      <View style={{ gap: 8 }}>
        {step === 0 ? (
          <Animated.View entering={FadeInDown.delay(1300).duration(T.in)}>
            <Button title="はじめる" size="lg" hapticKind="medium" onPress={() => setStep(1)} />
          </Animated.View>
        ) : isQuestion ? (
          <Button
            title="あとで答える"
            variant="ghost"
            onPress={() => {
              // 答えないまま進んだ質問は「いいえ」のまま
              setStep(STEPS - 1);
            }}
          />
        ) : (
          <>
            <Button title="お知らせを受け取る" size="lg" icon="notifications" onPress={() => finish(true)} />
            <Button title="今はしない" variant="ghost" onPress={() => finish(false)} />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 22 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  back: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  progTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.bgDeep, overflow: 'hidden' },
  progFill: { height: 6, borderRadius: 3, backgroundColor: C.green },
  stepText: { width: 34, textAlign: 'right', fontSize: 12, fontWeight: '700', color: C.sub },
  page: { flex: 1, paddingTop: 12 },
  hero: { alignItems: 'center', marginTop: 12, marginBottom: 10 },
  heroCard: { width: '100%', backgroundColor: C.card, borderRadius: R.xl, padding: 16, gap: 12, ...shadow },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroName: { flex: 1, fontSize: 15, fontWeight: '800', color: C.ink },
  heroTag: { backgroundColor: C.greenPale, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  heroTagText: { fontSize: 11, fontWeight: '800', color: C.greenDeep },
  heroPrice: { width: 64, textAlign: 'right', fontSize: 14, fontWeight: '800', color: C.sub },
  heroSave: { marginTop: -14, backgroundColor: C.green, paddingHorizontal: 22, paddingVertical: 10, borderRadius: 999, alignItems: 'center', ...shadow, shadowOpacity: 0.25 },
  heroSaveLabel: { fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.85)' },
  heroSaveNum: { fontSize: 26, fontWeight: '900', color: '#fff' },
  appName: { marginTop: 26, marginBottom: 6, fontSize: 14, fontWeight: '900', color: C.green, letterSpacing: 2 },
  title: { ...font.h1, fontSize: 27, color: C.ink, lineHeight: 38 },
  feature: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.greenPale, alignItems: 'center', justifyContent: 'center' },
  featureTitle: { fontSize: 15, color: C.ink, fontWeight: '800' },
  featureSub: { fontSize: 13, color: C.sub, fontWeight: '500', marginTop: 1 },
  qTitle: { ...font.h1, color: C.ink, lineHeight: 36 },
  qHint: { ...font.body, color: C.sub, marginTop: 8, lineHeight: 22 },
  bell: { width: 96, height: 96, borderRadius: 48, backgroundColor: C.greenPale, alignItems: 'center', justifyContent: 'center', marginBottom: 22 },
});
