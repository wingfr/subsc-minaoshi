// 画面の上に重ねる演出：トースト（取り消しボタンつきにもできる）と、登録できたときのチェックの演出。
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInUp, FadeOut, FadeOutUp, useAnimatedProps, useSharedValue, withDelay, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { C, R, shadow } from '@/lib/theme';
import { haptic } from './Pressy';

type Toast = { id: number; text: string; icon: keyof typeof Ionicons.glyphMap; action?: { label: string; onPress: () => void } };
type Done = { id: number; title: string; sub?: string };

type FxCtx = {
  toast: (text: string, opts?: { icon?: keyof typeof Ionicons.glyphMap; action?: Toast['action'] }) => void;
  done: (title: string, sub?: string) => void;
};

const Ctx = createContext<FxCtx>({ toast: () => {}, done: () => {} });
export const useFx = () => useContext(Ctx);

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

/** 円がぐるっと描かれて、チェックが引かれる */
function CheckDraw({ size = 84 }: { size?: number }) {
  const ring = useSharedValue(0);
  const tick = useSharedValue(0);
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  useEffect(() => {
    ring.value = withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) });
    tick.value = withDelay(320, withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }));
  }, [ring, tick]);
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: circ * (1 - ring.value) }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: 60 * (1 - tick.value) }));
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill={C.greenPale} />
      <ACircle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={C.green}
        strokeWidth={5}
        fill="none"
        strokeDasharray={[circ, circ]}
        animatedProps={ringProps}
        strokeLinecap="round"
        rotation={-90}
        origin={`${size / 2}, ${size / 2}`}
      />
      <APath
        d={`M ${size * 0.3} ${size * 0.52} L ${size * 0.45} ${size * 0.66} L ${size * 0.71} ${size * 0.38}`}
        stroke={C.green}
        strokeWidth={6}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={[60, 60]}
        animatedProps={tickProps}
      />
    </Svg>
  );
}

export function FxProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const idRef = useRef(1);
  const insets = useSafeAreaInsets();

  const showToast = useCallback<FxCtx['toast']>((text, opts) => {
    haptic('light');
    setToast({ id: idRef.current++, text, icon: opts?.icon ?? 'checkmark-circle', action: opts?.action });
  }, []);

  const showDone = useCallback((title: string, sub?: string) => {
    haptic('success');
    setDone({ id: idRef.current++, title, sub });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.action ? 4200 : 2400);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 1500);
    return () => clearTimeout(t);
  }, [done]);

  return (
    <Ctx.Provider value={{ toast: showToast, done: showDone }}>
      {children}
      {done ? (
        <Animated.View key={`d${done.id}`} entering={FadeIn.duration(160)} exiting={FadeOut.duration(220)} style={[StyleSheet.absoluteFill, styles.dim]}>
          <Pressable style={styles.center} onPress={() => setDone(null)}>
            <Animated.View entering={ZoomIn.duration(220)} style={styles.doneCard}>
              <CheckDraw />
              <Animated.Text entering={FadeInUp.delay(360).duration(220)} style={styles.doneTitle}>
                {done.title}
              </Animated.Text>
              {done.sub ? (
                <Animated.Text entering={FadeInUp.delay(440).duration(220)} style={styles.doneSub}>
                  {done.sub}
                </Animated.Text>
              ) : null}
            </Animated.View>
          </Pressable>
        </Animated.View>
      ) : null}
      {toast ? (
        <Animated.View
          key={`t${toast.id}`}
          entering={FadeInUp.duration(T_IN)}
          exiting={FadeOutUp.duration(200)}
          style={[styles.toast, { top: insets.top + 8 }]}
          pointerEvents="box-none"
        >
          <Ionicons name={toast.icon} size={20} color={C.green} />
          <Text style={styles.toastText}>{toast.text}</Text>
          {toast.action ? (
            <Pressable
              hitSlop={10}
              onPress={() => {
                haptic('medium');
                toast.action?.onPress();
                setToast(null);
              }}
            >
              <View style={styles.toastBtn}>
                <Text style={styles.toastBtnText}>{toast.action.label}</Text>
              </View>
            </Pressable>
          ) : null}
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

const T_IN = 240;

const styles = StyleSheet.create({
  dim: { backgroundColor: 'rgba(23,37,31,0.28)', zIndex: 100 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  doneCard: { backgroundColor: C.card, borderRadius: R.xl, paddingVertical: 28, paddingHorizontal: 34, alignItems: 'center', minWidth: 240, gap: 6, ...shadow },
  doneTitle: { fontSize: 18, fontWeight: '800', color: C.ink, marginTop: 8, textAlign: 'center' },
  doneSub: { fontSize: 13, color: C.sub, textAlign: 'center' },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    zIndex: 200,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.card,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    minHeight: 46,
    borderRadius: 999,
    ...shadow,
    shadowOpacity: 0.16,
  },
  toastText: { fontSize: 14, fontWeight: '700', color: C.ink, paddingRight: 8 },
  toastBtn: { backgroundColor: C.greenPale, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  toastBtnText: { fontSize: 13, fontWeight: '800', color: C.greenDeep },
});
