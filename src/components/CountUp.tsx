import React, { useEffect, useRef, useState } from 'react';
import { Text, type StyleProp, type TextStyle } from 'react-native';
import { yen } from '@/lib/format';

/** 金額がくるくる変わって止まる表示。最初は from（ふつうは 0）から数え上げる */
export function CountUp({
  value,
  style,
  duration = 900,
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
  const cur = useRef(from);

  useEffect(() => {
    const start = cur.current;
    if (start === value) return;
    const t0 = Date.now();
    let raf = 0;
    const tick = () => {
      const p = Math.min(1, (Date.now() - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      const n = Math.round(start + (value - start) * e);
      cur.current = n;
      setShown(n);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return (
    <Text style={style} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
      {prefix}
      {format(shown)}
    </Text>
  );
}
