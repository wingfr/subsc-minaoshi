import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C } from '@/lib/theme';
import { Pressy, type HapticKind } from './Pressy';

type Variant = 'primary' | 'gold' | 'secondary' | 'ghost' | 'soft';

type Props = {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
  hapticKind?: HapticKind;
};

export function Button({ title, onPress, variant = 'primary', icon, loading, disabled, style, size = 'md', hapticKind = 'light' }: Props) {
  const h = size === 'lg' ? 58 : 48;
  const filled = variant === 'primary' || variant === 'gold';
  const fg = filled ? '#fff' : variant === 'secondary' ? C.greenDeep : variant === 'soft' ? C.ink : C.sub;
  const inner = (
    <View style={[styles.inner, { height: h }]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'lg' ? 21 : 18} color={fg} /> : null}
          <Text style={[styles.text, { color: fg, fontSize: size === 'lg' ? 17 : 15 }]}>{title}</Text>
        </>
      )}
    </View>
  );
  return (
    <Pressy
      onPress={loading ? undefined : onPress}
      disabled={disabled}
      hapticKind={hapticKind}
      style={[styles.base, { borderRadius: h / 2 }, variant === 'secondary' && styles.secondary, variant === 'soft' && styles.soft, style]}
    >
      {filled ? (
        <LinearGradient
          colors={variant === 'primary' ? [C.greenLight, C.green, C.greenDeep] : ['#F5C04A', C.gold, C.goldDeep]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: h / 2 }}
        >
          {inner}
        </LinearGradient>
      ) : (
        inner
      )}
    </Pressy>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  inner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22 },
  text: { fontWeight: '800' },
  secondary: { backgroundColor: C.greenPale, borderWidth: 1.5, borderColor: C.greenSoft },
  soft: { backgroundColor: C.bgDeep },
});
