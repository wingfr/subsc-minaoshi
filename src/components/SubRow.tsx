import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { yen } from '@/lib/format';
import { categoryOf, chargeOf, colorOf, labelOf, nameOf, planNameOf } from '@/lib/pricing';
import { C } from '@/lib/theme';
import type { Catalog, Sub } from '@/lib/types';
import { Pressy } from './Pressy';
import { ServiceIcon } from './ui';

/** 登録したサブスクの 1 行。押すとくわしい画面へ */
export function SubRow({ cat, sub, right, saving }: { cat: Catalog; sub: Sub; right?: string; saving?: number }) {
  const name = nameOf(cat, sub);
  return (
    <Pressy style={styles.row} onPress={() => router.push({ pathname: '/sub/[id]', params: { id: sub.id } })} accessibilityLabel={`${labelOf(cat, sub)} ${yen(chargeOf(cat, sub))}`}>
      <ServiceIcon name={name} color={colorOf(cat, sub)} category={categoryOf(cat, sub)} size={42} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
          {sub.memo ? <Text style={styles.memo}>  {sub.memo}</Text> : null}
        </Text>
        <Text style={styles.plan} numberOfLines={1}>
          {planNameOf(cat, sub)}
          {right ? `・${right}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 2 }}>
        <Text style={styles.amount}>
          {yen(chargeOf(cat, sub))}
          <Text style={styles.per}>/{sub.cycle === 'month' ? '月' : '年'}</Text>
        </Text>
        {saving ? <Text style={styles.saving}>年{yen(saving)}浮く</Text> : null}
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
  amount: { fontSize: 15, fontWeight: '800', color: C.ink },
  per: { fontSize: 11, fontWeight: '600', color: C.sub },
  saving: { fontSize: 11, fontWeight: '800', color: C.green },
});
