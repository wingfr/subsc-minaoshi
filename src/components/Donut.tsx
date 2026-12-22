import React, { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { C } from '@/lib/theme';

const ACircle = Animated.createAnimatedComponent(Circle);

type Seg = { key: string; value: number; color: string };

/**
 * 1 色ぶんの弧。p（0→1）が自分の番まで来たら、自分の始まりの位置から右回りに伸びる。
 * 線の長さは strokeDashoffset だけで変える（strokeDasharray は [円周, 円周] で固定）。
 * 自分の番が来るまでは opacity 0 にして、端の丸（長さ 0 でも点が出る）も見せない。
 */
function Arc({ seg, start, total, r, stroke, p, size }: { seg: Seg; start: number; total: number; r: number; stroke: number; p: SharedValue<number>; size: number }) {
  const circ = 2 * Math.PI * r;
  // 色と色のあいだのすき間（端が丸いぶん、線の太さくらい空ける）。1 色だけなら空けない
  const gap = total > seg.value ? Math.min(stroke, (seg.value / total) * circ * 0.5) : 0;
  const full = Math.max(0, (seg.value / total) * circ - gap);
  const props = useAnimatedProps(() => {
    const drawn = Math.max(0, Math.min(seg.value, p.value * total - start));
    const len = (drawn / seg.value) * full;
    return { strokeDashoffset: circ - len, opacity: len > 0.5 ? 1 : 0 };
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
      strokeDasharray={[circ, circ]}
      // 最初の 1 枚目から隠しておく（アニメの値が届く前に、全部の色が描かれないように）
      strokeDashoffset={circ}
      opacity={0}
      animatedProps={props}
      // 端の丸の半分だけ先から始めると、すき間が左右で同じになる
      rotation={-90 + (start / total) * 360 + (gap / 2 / circ) * 360}
      origin={`${size / 2}, ${size / 2}`}
    />
  );
}

/** 円グラフ（ドーナツ）。12 時の位置から右回りに、1 色ずつ順番に伸びていく */
export function Donut({ data, size = 150, stroke = 16, track = C.bgDeep, children }: { data: Seg[]; size?: number; stroke?: number; track?: string; children?: React.ReactNode }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  const r = (size - stroke) / 2;
  const p = useSharedValue(0);
  const sig = data.map((d) => `${d.key}:${d.value}`).join('|');
  useEffect(() => {
    p.value = 0;
    p.value = withTiming(1, { duration: 900, easing: Easing.inOut(Easing.cubic) });
  }, [sig, p]);
  let acc = 0;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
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
