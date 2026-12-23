import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { BlurView } from 'expo-blur';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, shadow } from '@/lib/theme';
import { Pressy } from './Pressy';

type IconName = keyof typeof Ionicons.glyphMap;
const TAB_ICONS: Record<string, [IconName, IconName]> = {
  index: ['wallet', 'wallet-outline'],
  calendar: ['calendar', 'calendar-outline'],
  review: ['trending-down', 'trending-down-outline'],
  settings: ['settings', 'settings-outline'],
};

function TabItem({ focused, label, icon, dot, onPress }: { focused: boolean; label: string; icon: [IconName, IconName]; dot: boolean; onPress: () => void }) {
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = withTiming(focused ? -1.5 : 0, { duration: 160 });
  }, [focused, y]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Pressy onPress={onPress} style={styles.item} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label}>
      <Animated.View style={a}>
        <Ionicons name={focused ? icon[0] : icon[1]} size={23} color={focused ? C.greenDeep : C.faint} />
        {dot ? <Animated.View entering={ZoomIn.duration(200)} style={styles.dot} /> : null}
      </Animated.View>
      <Text style={[styles.label, focused && { color: C.greenDeep }]}>{label}</Text>
    </Pressy>
  );
}

/** 浮かんだタブバー（すりガラス）。選んだタブの下に丸いつまみが滑ってくる */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const [w, setW] = useState(0);
  const n = state.routes.length;
  const itemW = w / n;
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(state.index * itemW, { duration: 220, easing: Easing.out(Easing.cubic) });
  }, [state.index, itemW, x]);
  const pill = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]} pointerEvents="box-none">
      <View style={styles.shadowBox}>
        <View style={styles.bar} onLayout={(e) => setW(e.nativeEvent.layout.width - 12)}>
          {Platform.OS === 'ios' ? <BlurView intensity={40} tint="light" style={StyleSheet.absoluteFill} /> : null}
          <View style={[StyleSheet.absoluteFill, styles.veil]} />
          {w > 0 ? (
            <Animated.View style={[styles.pill, { width: itemW }, pill]}>
              <View style={styles.pillInner} />
            </Animated.View>
          ) : null}
          {state.routes.map((route, i) => {
            const { options } = descriptors[route.key];
            const label = (options.title ?? route.name) as string;
            return (
              <TabItem
                key={route.key}
                focused={state.index === i}
                label={label}
                icon={TAB_ICONS[route.name] ?? ['ellipse', 'ellipse-outline']}
                dot={!!options.tabBarBadge}
                onPress={() => {
                  const ev = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (state.index !== i && !ev.defaultPrevented) navigation.navigate(route.name, route.params);
                }}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  shadowBox: { borderRadius: 30, ...shadow, shadowOpacity: 0.16 },
  bar: { flexDirection: 'row', borderRadius: 30, padding: 6, overflow: 'hidden' },
  veil: { backgroundColor: Platform.OS === 'ios' ? 'rgba(255,255,255,0.72)' : C.card },
  pill: { position: 'absolute', top: 6, bottom: 6, left: 6, padding: 2 },
  pillInner: { flex: 1, borderRadius: 24, backgroundColor: C.greenPale },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 8, gap: 2 },
  label: { fontSize: 11, fontWeight: '700', color: C.faint },
  dot: { position: 'absolute', top: -2, right: -4, width: 9, height: 9, borderRadius: 5, backgroundColor: C.gold, borderWidth: 1.5, borderColor: '#fff' },
});
