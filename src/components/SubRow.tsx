import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { hasDate, inTrial, parseYmd } from '@/lib/billing';
import { yen } from '@/lib/format';
import { categoryOf, chargeOf, colorOf, labelOf, nameOf, planNameOf } from '@/lib/pricing';
import { C } from '@/lib/theme';
import type { Catalog, Sub } from '@/lib/types';
import { Pressy } from './Pressy';
import { ServiceIcon } from './ui';

/**
 * 登録したサブスクの 1 行。押すとくわしい画面へ。
 * saving：このサブスクの見直し案。open なら金額を出し、そうでなければ（鍵のかかった案）「見直し案あり」だけ
 */
export function SubRow({ cat, sub, right, saving }: { cat: Catalog; sub: Sub; right?: string; saving?: { yearly: number; open: boolean } }) {
  const name = nameOf(cat, sub);
  const trial = inTrial(sub, new Date());
  const p = parseYmd(sub.date);
  const undated = !hasDate(sub);
  return (
    <Pressy style={styles.row} onPress={() => router.push({ pathname: '/sub/[id]', params: { id: sub.id } })} accessibilityLabel={`${labelOf(cat, sub)} ${yen(chargeOf(cat, sub))}${undated ? '、日付未設定' : ''}${trial ? '、無料体験中' : ''}`}>
      <ServiceIcon name={name} color={colorOf(cat, sub)} category={categoryOf(cat, sub)} size={42} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
          {sub.memo ? <Text style={styles.memo}>  {sub.memo}</Text> : null}
        </Text>
        <Text style={styles.plan} numberOfLines={2}>
          {planNameOf(cat, sub)}
          {right ? `・${right}` : ''}
        </Text>
        {undated || trial ? (
          <View style={styles.badges}>
            {trial ? <Text style={[styles.badge, styles.badgeTrial]}>無料体験中{p ? ` 〜${p.m0 + 1}/${p.d}` : ''}</Text> : null}
            {undated ? <Text style={[styles.badge, styles.badgeUndated]}>日付未設定</Text> : null}
          </View>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={styles.amount}>
          {yen(chargeOf(cat, sub))}
          <Text style={styles.per}>/{sub.cycle === 'month' ? '月' : '年'}</Text>
        </Text>
        {saving ? (
          saving.open ? (
            <Text style={styles.saving}>年{yen(saving.yearly)}浮く</Text>
          ) : (
            <Text style={styles.hasSaving}>見直し案あり</Text>
          )
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={16} color={C.faint} />
    </Pressy>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  name: { fontSize: 15, fontWeight: '800', color: C.ink },
  plan: { fontSize: 12, color: C.sub },
  memo: { fontSize: 12, fontWeight: '700', color: C.green },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 2 },
  badge: { fontSize: 10, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  badgeTrial: { color: '#6A4BC4', backgroundColor: '#EFE9FD' },
  badgeUndated: { color: C.goldDeep, backgroundColor: C.goldSoft },
  amount: { fontSize: 15, fontWeight: '800', color: C.ink },
  per: { fontSize: 11, fontWeight: '600', color: C.sub },
  saving: { fontSize: 11, fontWeight: '800', color: C.greenDeep },
  hasSaving: { fontSize: 10, fontWeight: '800', color: C.greenDeep, backgroundColor: C.greenPale, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
});
