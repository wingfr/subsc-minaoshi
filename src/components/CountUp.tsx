import React, { useEffect, useRef, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { yen } from '@/lib/format';

/**
 * 金額の表示。はじめて出るときだけ 0 から数え上げる（短く）。
 * そのあと値が変わったとき（登録した・タブを切りかえた・月を切りかえた）は、すぐに新しい数字にする。
 * 数え上げの途中で古い数字と新しい数字が入れかわって読めない瞬間を作らないため。動きはカードの側で付ける
 */
export function CountUp({
  value,
  style,
  duration = 600,
  from = 0,
  prefix = '',
  format = yen,
}: {
  value: number;
  style?: StyleProp<TextStyle>;
  duration?: number;
  from?: number;
  prefix?: string;
  format?: (n: number) => string;
}) {
  const [shown, setShown] = useState(from);
  const first = useRef(true);

  useEffect(() => {
    if (!first.current) {
      setShown(value);
      return;
    }
    first.current = false;
    if (from === value) return;
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      setShown(Math.round(from + (value - from) * e));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      setShown(value);
    };
    // 値が変わったら上の「すぐに切りかえる」で受ける
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Text style={style} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} accessibilityLabel={`${prefix}${format(value)}`}>
      {prefix}
      {format(shown)}
    </Text>
  );
}
