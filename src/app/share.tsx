// 見直しの結果をシェアする画像。react-native-svg で絵を描いて PNG にし（toDataURL）、共有シートで渡す。
// 新しいライブラリは使わない（react-native-svg・expo-file-system・expo-sharing はもう入っている）。
// サービス名を入れるかは選べる。はじめは入れない（何を払っているかは人に見せたくないこともあるので）
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import React, { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { Button } from '@/components/Button';
import { Header, Toggle } from '@/components/ui';
import { APP_NAME } from '@/lib/config';
import { yen } from '@/lib/format';
import { useStore } from '@/lib/store';
import { C, R, T } from '@/lib/theme';

const W = 1080;
const H = 1350;

/** base64 の文字を、ファイルに書けるバイトの並びにする */
function base64ToBytes(b64: string): Uint8Array {
  const bin = globalThis.atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export default function ShareScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { review } = useStore();
  const [withNames, setWithNames] = useState(false);
  const [busy, setBusy] = useState(false);
  const svgRef = useRef<Svg>(null);
  const previewW = width - 36;
  const today = new Date();
  const dateText = `${today.getFullYear()}年${today.getMonth() + 1}月${today.getDate()}日`;

  // 上から 4 件。サービス名を入れないときは種類だけ
  const lines = review.best.slice(0, 4).map((s) => ({ title: withNames ? clip(s.title, 17) : kindText(s.kinds[0]), yearly: s.yearly }));

  const share = () => {
    if (!svgRef.current || busy) return;
    setBusy(true);
    svgRef.current.toDataURL(
      async (b64: string) => {
        try {
          const file = new File(Paths.cache, `ukasu-result-${Date.now()}.png`);
          file.create();
          file.write(base64ToBytes(b64));
          await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png', dialogTitle: '見直しの結果をシェア' });
        } catch {
          Alert.alert('画像を作れませんでした', 'もう一度お試しください。');
        } finally {
          setBusy(false);
        }
      },
      { width: W, height: H },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header title="結果をシェア" close />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 24 }}>
        <Animated.View entering={FadeInDown.duration(T.in)} style={[styles.preview, { width: previewW, height: (previewW * H) / W }]}>
          <Svg ref={svgRef} width={previewW} height={(previewW * H) / W} viewBox={`0 0 ${W} ${H}`}>
            <Defs>
              <LinearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={C.heroA} />
                <Stop offset="1" stopColor={C.heroB} />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={W} height={H} fill="url(#bg)" />
            <Circle cx={W - 120} cy={140} r={260} fill="#ffffff" opacity={0.07} />
            <Circle cx={90} cy={H - 120} r={200} fill="#ffffff" opacity={0.06} />

            <SvgText x={90} y={170} fill="#ffffff" fontSize={44} fontWeight="800" opacity={0.9}>
              サブスクを見直したら
            </SvgText>
            <SvgText x={90} y={260} fill="#ffffff" fontSize={56} fontWeight="900">
              年に最大
            </SvgText>
            <SvgText x={90} y={420} fill="#ffffff" fontSize={150} fontWeight="900">
              {yen(review.total)}
            </SvgText>
            <SvgText x={90} y={510} fill="#ffffff" fontSize={56} fontWeight="900">
              浮かせられる
            </SvgText>

            <Rect x={90} y={580} width={W - 180} height={2} fill="#ffffff" opacity={0.3} />
            <SvgText x={90} y={660} fill="#ffffff" fontSize={42} fontWeight="800">
              見直し案 {review.best.length}件
            </SvgText>
            {lines.map((l, i) => (
              <React.Fragment key={i}>
                <SvgText x={90} y={750 + i * 90} fill="#ffffff" fontSize={38} fontWeight="700" opacity={0.95}>
                  {l.title}
                </SvgText>
                <SvgText x={W - 90} y={750 + i * 90} fill="#ffffff" fontSize={38} fontWeight="900" textAnchor="end">
                  年{yen(l.yearly)}
                </SvgText>
              </React.Fragment>
            ))}

            <SvgText x={90} y={H - 110} fill="#ffffff" fontSize={52} fontWeight="900" letterSpacing={4}>
              {APP_NAME}
            </SvgText>
            <SvgText x={W - 90} y={H - 110} fill="#ffffff" fontSize={34} fontWeight="700" textAnchor="end" opacity={0.9}>
              {dateText}
            </SvgText>
          </Svg>
        </Animated.View>

        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>サービス名を入れる</Text>
            <Text style={styles.rowSub}>オフのときは「学割」「かぶり」など、種類だけを出します</Text>
          </View>
          <Toggle value={withNames} onChange={setWithNames} />
        </View>

        <Button title="画像をシェア・保存" icon="share-outline" size="lg" loading={busy} onPress={share} style={{ marginTop: 16 }} />
        <Text style={styles.note}>共有の画面の「画像を保存」で、写真に保存できます。</Text>
      </ScrollView>
    </View>
  );
}

const clip = (t: string, n: number) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

function kindText(k: string) {
  return k === 'student' ? '割引（学割など）' : k === 'via' ? '払い方を変える' : k === 'annual' ? '年払いにする' : k === 'overlap' ? 'かぶりをやめる' : k === 'switch' ? '乗り換える' : '期間限定の特典';
}

const styles = StyleSheet.create({
  preview: { alignSelf: 'center', borderRadius: R.lg, overflow: 'hidden', marginTop: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: R.md, padding: 14, marginTop: 16 },
  rowTitle: { fontSize: 15, fontWeight: '800', color: C.ink },
  rowSub: { fontSize: 12, color: C.sub, marginTop: 2 },
  note: { fontSize: 12, color: C.sub, textAlign: 'center', marginTop: 10 },
});
