import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { C } from '@/lib/theme';

const ACircle = Animated.createAnimatedComponent(Circle);

type Seg = { key: string; value: number; color: string };

function Arc({ seg, start, total, r, stroke, p, size }: { seg: Seg; start: number; total: number; r: number; stroke: number; p: SharedValue<number>; size: number }) {
  const circ = 2 * Math.PI * r;
  const gap = total > seg.value ? 2.5 : 0; // 区切りのすき間
  const props = useAnimatedProps(() => {
    // 時計回りに描いていく：いまの位置までの長さだけ見せる
    const drawn = Math.max(0, Math.min(seg.value, p.value * total - start));
    const len = Math.max(0, (drawn / total) * circ - gap);
    return { strokeDasharray: [len, circ] };
  });
  return (
    <ACircle
      cx={size / 2}
      cy={size / 2}
      r={r}
      stroke={seg.color}
      strokeWidth={stroke}
      strokeLinecap="round"
      fill="none"
      animatedProps={props}
      rotation={-90 + (start / total) * 360}
      origin={`${size / 2}, ${size / 2}`}
    />
  );
}

/** 円グラフ（ドーナツ）。時計回りにスッと描かれる */
export function Donut({ data, size = 150, stroke = 16, children }: { data: Seg[]; size?: number; stroke?: number; children?: React.ReactNode }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const r = (size - stroke) / 2;
  const p = useSharedValue(0);
  const sig = data.map((d) => `${d.key}:${d.value}`).join('|');
  useEffect(() => {
    p.value = 0;
    p.value = withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) });
  }, [sig, p]);
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.bgDeep} strokeWidth={stroke} fill="none" />
        {total > 0
          ? data.map((seg) => {
              const start = acc;
              acc += seg.value;
              return <Arc key={seg.key} seg={seg} start={start} total={total} r={r} stroke={stroke} p={p} size={size} />;
            })
          : null}
      </Svg>
      {children}
    </View>
  );
}
