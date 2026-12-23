// カレンダー：どの日にどのサブスクがいくら引き落とされるか。左右にスワイプで月を切りかえる
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { Easing, FadeIn, FadeInDown, FadeInLeft, FadeInRight, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CountUp } from '@/components/CountUp';
import { haptic, Pressy } from '@/components/Pressy';
import { SubRow } from '@/components/SubRow';
import { Card, Empty, ServiceIcon } from '@/components/ui';
import { chargesIn, daysInMonth, undatedCount } from '@/lib/billing';
import { WEEK, yen } from '@/lib/format';
import { categoryOf, colorOf, labelOf, nameOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { C, T, TAB_SPACE, font, shadow } from '@/lib/theme';

const GAP = 4;

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
  const { subs, catalog } = useStore();
  const today = new Date();
  const [ym, setYm] = useState({ y: today.getFullYear(), m0: today.getMonth() });
  const [dir, setDir] = useState<1 | -1>(1);
  const [sel, setSel] = useState<number>(today.getDate());
  const [gridW, setGridW] = useState(0);

  const isThisMonth = ym.y === today.getFullYear() && ym.m0 === today.getMonth();
  const charges = useMemo(() => chargesIn(catalog, subs, ym.y, ym.m0), [catalog, subs, ym]);
  const total = [...charges.values()].flat().reduce((n, c) => n + c.amount, 0);
  // その月の引き落とし一覧（日付順）
  const monthList = [...charges.entries()].sort((a, b) => a[0] - b[0]).flatMap(([day, list]) => list.map((c) => ({ ...c, day })));
  const undated = undatedCount(subs);
  const dim = daysInMonth(ym.y, ym.m0);
  const first = new Date(ym.y, ym.m0, 1).getDay();
  const cells: (number | null)[] = [...Array(first).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  while (cells.length % 7) cells.push(null);
  const cellW = gridW > 0 ? (gridW - GAP * 6) / 7 : 0;
  const cellH = 62;

  const move = (d: 1 | -1) => {
    haptic('select');
    setDir(d);
    setYm(({ y, m0 }) => {
      const n = m0 + d;
      return { y: y + Math.floor(n / 12), m0: ((n % 12) + 12) % 12 };
    });
  };

  // 月が変わったら、今月なら今日、ほかの月なら一番はじめの引き落とし日を選ぶ
  useEffect(() => {
    if (isThisMonth) setSel(today.getDate());
    else setSel([...charges.keys()].sort((a, b) => a - b)[0] ?? 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ym]);

  // 選んだ日の丸が、その日まで滑っていく
  const idx = cells.indexOf(sel);
  const sx = useSharedValue(0);
  const sy = useSharedValue(0);
  const shown = useSharedValue(0);
  useEffect(() => {
    if (idx < 0 || !cellW) return;
    const x = (idx % 7) * (cellW + GAP);
    const y = Math.floor(idx / 7) * (cellH + GAP);
    if (shown.value === 0) {
      sx.value = x;
      sy.value = y;
      shown.value = withTiming(1, { duration: 160 });
    } else {
      sx.value = withTiming(x, { duration: 200, easing: Easing.out(Easing.cubic) });
      sy.value = withTiming(y, { duration: 200, easing: Easing.out(Easing.cubic) });
    }
  }, [idx, cellW, sx, sy, shown]);
  const selStyle = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: sx.value }, { translateY: sy.value }] }));

  const swipe = Gesture.Pan()
    .activeOffsetX([-24, 24])
    .failOffsetY([-14, 14])
    .onEnd((e) => {
      if (e.translationX < -50) runOnJS(move)(1);
      else if (e.translationX > 50) runOnJS(move)(-1);
    });

  const selCharges = charges.get(sel) ?? [];
  const selTotal = selCharges.reduce((n, c) => n + c.amount, 0);
  const selDate = new Date(ym.y, ym.m0, sel);

  return (
    <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + TAB_SPACE }]} showsVerticalScrollIndicator={false}>
      <View style={styles.head}>
        <Pressy style={styles.arrow} onPress={() => move(-1)} accessibilityLabel="前の月">
          <Ionicons name="chevron-back" size={22} color={C.ink} />
        </Pressy>
        <Pressy
          style={{ alignItems: 'center', flex: 1 }}
          hapticKind="light"
          onPress={() => {
            if (isThisMonth) return;
            setDir(ym.y * 12 + ym.m0 > today.getFullYear() * 12 + today.getMonth() ? -1 : 1);
            setYm({ y: today.getFullYear(), m0: today.getMonth() });
          }}
          accessibilityLabel="今月にもどる"
        >
          <Animated.Text key={`${ym.y}-${ym.m0}`} entering={FadeIn.duration(180)} style={styles.title}>
            {ym.y !== today.getFullYear() ? `${ym.y}年 ` : ''}
            {ym.m0 + 1}月
          </Animated.Text>
          <CountUp value={total} style={styles.total} duration={500} prefix="合計 " />
        </Pressy>
        <Pressy style={styles.arrow} onPress={() => move(1)} accessibilityLabel="次の月">
          <Ionicons name="chevron-forward" size={22} color={C.ink} />
        </Pressy>
      </View>

      <Card style={{ padding: 12 }}>
        <View style={styles.weekRow}>
          {WEEK.map((w, i) => (
            <Text key={w} style={[styles.week, i === 0 && { color: '#D4567A' }, i === 6 && { color: '#3C7BD9' }]}>
              {w}
            </Text>
          ))}
        </View>
        <GestureDetector gesture={swipe}>
          <View onLayout={(e) => setGridW(e.nativeEvent.layout.width)}>
            {cellW > 0 ? (
              <Animated.View key={`${ym.y}-${ym.m0}`} entering={(dir === 1 ? FadeInRight : FadeInLeft).duration(T.slide)} style={styles.grid}>
                <Animated.View pointerEvents="none" style={[styles.selBox, { width: cellW, height: cellH }, selStyle]} />
                {cells.map((d, i) => {
                  if (d == null) return <View key={`e${i}`} style={{ width: cellW, height: cellH }} />;
                  const list = charges.get(d) ?? [];
                  const isToday = isThisMonth && d === today.getDate();
                  const sum = list.reduce((n, c) => n + c.amount, 0);
                  return (
                    <Pressy
                      key={d}
                      style={[styles.cell, { width: cellW, height: cellH }]}
                      scaleTo={0.9}
                      onPress={() => setSel(d)}
                      accessibilityLabel={`${ym.m0 + 1}月${d}日${list.length ? ` ${yen(sum)}` : ''}`}
                    >
                      <View style={[styles.dayBadge, isToday && styles.today]}>
                        <Text style={[styles.day, isToday && { color: '#fff' }, d === sel && !isToday && { color: C.greenDeep }]}>{d}</Text>
                      </View>
                      {list.length ? (
                        <>
                          <View style={styles.icons}>
                            {list.slice(0, 2).map((c, k) => (
                              <View key={c.sub.id} style={{ marginLeft: k ? -5 : 0 }}>
                                <ServiceIcon name={nameOf(catalog, c.sub)} color={colorOf(catalog, c.sub)} category={categoryOf(catalog, c.sub)} size={15} />
                              </View>
                            ))}
                            {list.length > 2 ? <Text style={styles.plus}>+{list.length - 2}</Text> : null}
                          </View>
                          <Text style={styles.cellAmt} numberOfLines={1} adjustsFontSizeToFit>
                            {sum >= 10000 ? `${(sum / 10000).toFixed(1)}万` : sum.toLocaleString('ja-JP')}
                          </Text>
                        </>
                      ) : null}
                    </Pressy>
                  );
                })}
              </Animated.View>
            ) : (
              <View style={{ height: cellH * 5 }} />
            )}
          </View>
        </GestureDetector>
      </Card>

      {/* 選んだ日の明細 */}
      <Animated.View key={`d${ym.y}-${ym.m0}-${sel}`} entering={FadeInDown.duration(T.in)}>
        <View style={styles.dayHead}>
          <Text style={styles.dayTitle}>
            {ym.m0 + 1}月{sel}日（{WEEK[selDate.getDay()]}）
          </Text>
          {selTotal ? (
            <Text style={styles.dayTotal}>
              <Text style={styles.dayTotalLabel}>合計 </Text>
              {yen(selTotal)}
            </Text>
          ) : null}
        </View>
        <Card padded={false}>
          {selCharges.length ? (
            selCharges.map((c, i) => (
              <View key={c.sub.id}>
                {i > 0 ? <View style={styles.sep} /> : null}
                <SubRow cat={catalog} sub={c.sub} />
              </View>
            ))
          ) : subs.length ? (
            <Text style={styles.none}>この日の引き落としはありません</Text>
          ) : (
            <Empty icon="calendar" title="まだ何も登録していません" text="サブスクを登録すると、引き落とし日がここに出ます">
              <Pressy style={styles.addLink} hapticKind="light" onPress={() => router.push('/add')}>
                <Text style={styles.addLinkText}>サブスクを選ぶ</Text>
              </Pressy>
            </Empty>
          )}
        </Card>
      </Animated.View>

      {/* その月の引き落とし一覧 */}
      {subs.length ? (
        <Animated.View key={`m${ym.y}-${ym.m0}`} entering={FadeInDown.delay(60).duration(T.in)}>
          <View style={styles.dayHead}>
            <Text style={styles.dayTitle}>{ym.m0 + 1}月の引き落とし</Text>
            <Text style={styles.dayTotal}>
              <Text style={styles.dayTotalLabel}>合計 </Text>
              {yen(total)}
            </Text>
          </View>
          <Card padded={false}>
            {monthList.length ? (
              monthList.map((c, i) => {
                const d = new Date(ym.y, ym.m0, c.day);
                return (
                  <Pressy
                    key={`${c.sub.id}-${c.day}`}
                    hapticKind="select"
                    onPress={() => setSel(c.day)}
                    accessibilityLabel={`${ym.m0 + 1}月${c.day}日 ${labelOf(catalog, c.sub)} ${yen(c.amount)}`}
                  >
                    {i > 0 ? <View style={styles.sep2} /> : null}
                    <View style={styles.listRow}>
                      <Text style={[styles.listDay, c.day === sel && { color: C.greenDeep }]}>
                        {c.day}日<Text style={styles.listWeek}>（{WEEK[d.getDay()]}）</Text>
                      </Text>
                      <ServiceIcon name={nameOf(catalog, c.sub)} color={colorOf(catalog, c.sub)} category={categoryOf(catalog, c.sub)} size={24} />
                      <Text style={styles.listName} numberOfLines={1}>
                        {labelOf(catalog, c.sub)}
                        {c.sub.trial ? <Text style={styles.listTag}>  体験終了</Text> : null}
                      </Text>
                      <Text style={styles.listAmount}>{yen(c.amount)}</Text>
                    </View>
                  </Pressy>
                );
              })
            ) : (
              <Text style={styles.none}>この月の引き落としはありません</Text>
            )}
          </Card>
          {undated ? <Text style={styles.undatedNote}>日付未設定の{undated}件は、カレンダーと合計に入っていません</Text> : null}
        </Animated.View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 16 },
  sep2: { height: 1, backgroundColor: C.line, marginLeft: 14 },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 14 },
  listDay: { width: 64, fontSize: 13, fontWeight: '800', color: C.ink },
  listWeek: { fontSize: 11, fontWeight: '600', color: C.sub },
  listName: { flex: 1, fontSize: 14, fontWeight: '700', color: C.ink },
  listTag: { fontSize: 11, fontWeight: '800', color: '#6A4BC4' },
  listAmount: { fontSize: 14, fontWeight: '800', color: C.ink },
  undatedNote: { fontSize: 12, color: C.sub, marginTop: 8, paddingHorizontal: 4 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', ...shadow, shadowOpacity: 0.06 },
  title: { ...font.h2, color: C.ink },
  total: { fontSize: 14, fontWeight: '800', color: C.green, marginTop: 2 },
  weekRow: { flexDirection: 'row', marginBottom: 6 },
  week: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '800', color: C.sub },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  selBox: { position: 'absolute', left: 0, top: 0, borderRadius: 14, backgroundColor: C.greenPale, borderWidth: 1.5, borderColor: C.greenSoft },
  cell: { alignItems: 'center', paddingTop: 4, gap: 2 },
  dayBadge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  today: { backgroundColor: C.green },
  day: { fontSize: 13, fontWeight: '700', color: C.ink },
  icons: { flexDirection: 'row', alignItems: 'center' },
  plus: { fontSize: 9, fontWeight: '800', color: C.sub, marginLeft: 2 },
  cellAmt: { fontSize: 9, fontWeight: '800', color: C.sub, maxWidth: '96%' },
  dayHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 20, marginBottom: 10, paddingHorizontal: 4 },
  dayTitle: { ...font.h3, color: C.ink },
  dayTotal: { fontSize: 16, fontWeight: '900', color: C.ink },
  dayTotalLabel: { fontSize: 12, fontWeight: '700', color: C.sub },
  none: { padding: 20, textAlign: 'center', color: C.sub, fontSize: 13 },
  sep: { height: 1, backgroundColor: C.line, marginLeft: 68 },
  addLink: { marginTop: 8, backgroundColor: C.greenPale, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  addLinkText: { fontSize: 14, fontWeight: '800', color: C.greenDeep },
});
