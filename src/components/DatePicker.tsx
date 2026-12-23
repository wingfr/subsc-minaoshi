// 日付を 1 つ選ぶ小さなカレンダー（次の引き落とし日・無料体験の終了日）。
// 何も選んでいないときは何も光らせない（今日を勝手に選ばない）。
import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { daysInMonth, parseYmd } from '@/lib/billing';
import { WEEK, ymdOf } from '@/lib/format';
import { C, R } from '@/lib/theme';
import { haptic, Pressy } from './Pressy';

export function DatePicker({ value, onChange, minDate }: { value: string | null; onChange: (ymd: string) => void; minDate?: Date }) {
  const today = new Date();
  const picked = parseYmd(value ?? undefined);
  const [ym, setYm] = useState(() => (picked ? { y: picked.y, m0: picked.m0 } : { y: today.getFullYear(), m0: today.getMonth() }));
  const dim = daysInMonth(ym.y, ym.m0);
  const first = new Date(ym.y, ym.m0, 1).getDay();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const min = minDate ? new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate()) : null;

  const move = (d: number) => {
    haptic('select');
    setYm(({ y, m0 }) => {
      const n = m0 + d;
      return { y: y + Math.floor(n / 12), m0: ((n % 12) + 12) % 12 };
    });
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Pressy style={styles.arrow} onPress={() => move(-1)} accessibilityLabel="前の月">
          <Ionicons name="chevron-back" size={18} color={C.ink} />
        </Pressy>
        <Text style={styles.title}>
          {ym.y}年{ym.m0 + 1}月
        </Text>
        <Pressy style={styles.arrow} onPress={() => move(1)} accessibilityLabel="次の月">
          <Ionicons name="chevron-forward" size={18} color={C.ink} />
        </Pressy>
      </View>
      <View style={styles.row}>
        {WEEK.map((w, i) => (
          <Text key={w} style={[styles.week, i === 0 && { color: '#C2456B' }, i === 6 && { color: '#2F6CC4' }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (d == null) return <View key={`e${i}`} style={styles.cell} />;
          const date = new Date(ym.y, ym.m0, d);
          const on = !!picked && picked.y === ym.y && picked.m0 === ym.m0 && picked.d === d;
          const isToday = date.toDateString() === today.toDateString();
          const disabled = !!min && date < min;
          return (
            <Pressy
              key={d}
              style={styles.cell}
              scaleTo={0.88}
              disabled={disabled}
              onPress={() => onChange(ymdOf(date))}
              accessibilityLabel={`${ym.m0 + 1}月${d}日${on ? '（選択中）' : ''}`}
            >
              <View style={[styles.day, on && styles.dayOn, !on && isToday && styles.today]}>
                <Text style={[styles.dayText, on && { color: '#fff' }]}>{d}</Text>
              </View>
            </Pressy>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: C.card, borderRadius: R.md, padding: 10, borderWidth: 1, borderColor: C.line },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  arrow: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bgDeep },
  title: { fontSize: 15, fontWeight: '800', color: C.ink },
  row: { flexDirection: 'row' },
  week: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '800', color: C.sub, paddingVertical: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayOn: { backgroundColor: C.green },
  today: { borderWidth: 1.5, borderColor: C.greenSoft },
  dayText: { fontSize: 14, fontWeight: '700', color: C.ink },
});
