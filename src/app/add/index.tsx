// サブスクを選ぶ：検索とカテゴリで絞って、タップで次へ
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInUp, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pressy } from '@/components/Pressy';
import { Chip, Header, ServiceIcon } from '@/components/ui';
import { yen } from '@/lib/format';
import { CATEGORY_LABEL, CATEGORY_ORDER, perYear, yenOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { C, R, T, shadow } from '@/lib/theme';
import type { Category, Service } from '@/lib/types';

/** 月払いで一番安い値段（「月¥580〜」）。年払いを 12 で割った額は、明細の額と合わず分かりにくいので使わない。
 *  月払いが無いサービスだけ、年額を 12 で割る */
function fromPrice(s: Service, usdJpy: number) {
  const all = s.plans.flatMap((p) => p.prices);
  const monthly = all.filter((e) => e.cycle === 'month');
  const list = monthly.length ? monthly : all;
  return Math.round(Math.min(...list.map((e) => (yenOf(e, usdJpy) * perYear(e.cycle)) / 12)));
}

export default function AddScreen() {
  const insets = useSafeAreaInsets();
  const { catalog, subs } = useStore();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<Category | 'all'>('all');
  const have = new Set(subs.map((s) => s.serviceId));

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return catalog.services.filter((s) => (cat === 'all' || s.category === cat) && (!k || `${s.name} ${s.short}`.toLowerCase().includes(k)));
  }, [catalog, q, cat]);
  const cats = CATEGORY_ORDER.filter((c) => catalog.services.some((s) => s.category === c));

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="サブスクを選ぶ" close />
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={C.faint} />
        <TextInput value={q} onChangeText={setQ} placeholder="サービス名でさがす" placeholderTextColor={C.faint} style={styles.search} returnKeyType="search" clearButtonMode="while-editing" />
      </View>
      <View style={styles.chipBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <Chip label="すべて" on={cat === 'all'} onPress={() => setCat('all')} />
        {cats.map((c) => (
          <Chip key={c} label={CATEGORY_LABEL[c]} on={cat === c} onPress={() => setCat(c)} />
        ))}
        </ScrollView>
      </View>

      <ScrollView style={styles.list} contentContainerStyle={[styles.grid, { paddingBottom: insets.bottom + 30 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {list.map((s, i) => (
          <Animated.View
            key={s.id}
            entering={FadeInUp.delay(Math.min(i, 10) * 30).duration(T.in)}
            exiting={FadeOut.duration(120)}
            layout={LinearTransition.duration(200)}
            style={styles.cell}
          >
            <Pressy style={styles.tile} hapticKind="select" onPress={() => router.push({ pathname: '/add/form', params: { service: s.id } })} accessibilityLabel={s.name}>
              <ServiceIcon name={s.short} color={s.color} size={46} />
              <Text style={styles.name} numberOfLines={1}>
                {s.short}
              </Text>
              <Text style={styles.price}>月{yen(fromPrice(s, catalog.usdJpy))}〜</Text>
              {have.has(s.id) ? (
                <Animated.View entering={FadeIn} style={styles.have}>
                  <Ionicons name="checkmark" size={12} color="#fff" />
                </Animated.View>
              ) : null}
            </Pressy>
          </Animated.View>
        ))}
        <Animated.View layout={LinearTransition.duration(200)} style={styles.cell}>
          <Pressy style={[styles.tile, styles.custom]} hapticKind="select" onPress={() => router.push({ pathname: '/add/form', params: { service: 'custom' } })}>
            <View style={styles.customIcon}>
              <Ionicons name="create" size={22} color={C.green} />
            </View>
            <Text style={styles.name}>自分で入力</Text>
            <Text style={styles.price}>ジム・新聞なども</Text>
          </Pressy>
        </Animated.View>
        {list.length === 0 ? <Text style={styles.none}>「{q}」は料金表にありません。「自分で入力」で登録できます。</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 18, marginTop: 4, backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: 14, height: 46, borderWidth: 1, borderColor: C.line },
  search: { flex: 1, fontSize: 15, color: C.ink },
  chipBar: { height: 60, justifyContent: 'center', borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.bg, zIndex: 1 },
  chips: { gap: 8, paddingHorizontal: 18, alignItems: 'center' },
  list: { flex: 1, overflow: 'hidden' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, paddingTop: 10 },
  cell: { width: '33.333%', padding: 6 },
  tile: { backgroundColor: C.card, borderRadius: R.md, paddingVertical: 14, alignItems: 'center', gap: 6, ...shadow, shadowOpacity: 0.07 },
  name: { fontSize: 13, fontWeight: '800', color: C.ink, paddingHorizontal: 6 },
  price: { fontSize: 11, color: C.sub, fontWeight: '600' },
  have: { position: 'absolute', top: 8, right: 8, width: 18, height: 18, borderRadius: 9, backgroundColor: C.green, alignItems: 'center', justifyContent: 'center' },
  custom: { backgroundColor: C.greenPale, shadowOpacity: 0, borderWidth: 1.5, borderColor: C.greenSoft, borderStyle: 'dashed' },
  customIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  none: { width: '100%', textAlign: 'center', color: C.sub, fontSize: 13, padding: 20, lineHeight: 20 },
});
