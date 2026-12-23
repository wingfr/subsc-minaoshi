// プラン・払い方・引き落とし日を選んで登録する。edit をわたすと編集
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, interpolateColor, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { CountUp } from '@/components/CountUp';
import { useFx } from '@/components/Fx';
import { haptic, Pressy } from '@/components/Pressy';
import { DatePicker } from '@/components/DatePicker';
import { Chip, Header, Label, Pill, Segmented, ServiceIcon } from '@/components/ui';
import { inTrial, parseYmd } from '@/lib/billing';
import { newId, yen } from '@/lib/format';
import { CATEGORY_LABEL, CATEGORY_ORDER, VIA_LABEL, chargeOf, cyclesOf, entryFor, findService, isUsd, perYear, serviceCheckedLabel, viaMatters, yenOf } from '@/lib/pricing';
import { useStore } from '@/lib/store';
import { C, R, T, font, shadow } from '@/lib/theme';
import type { Category, Cycle, Plan, Sub, Via } from '@/lib/types';

type Mode = Cycle | 'trial';

const REQ_LABEL = { univ: '学生', univ_young: '18〜24歳の学生', prime: 'プライム会員' } as const;

function PlanCard({ plan, on, onPress, usdJpy, index }: { plan: Plan; on: boolean; onPress: () => void; usdJpy: number; index: number }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.value = withTiming(on ? 1 : 0, { duration: 180 });
  }, [on, p]);
  const a = useAnimatedStyle(() => ({
    borderColor: interpolateColor(p.value, [0, 1], [C.line, C.green]),
    backgroundColor: interpolateColor(p.value, [0, 1], [C.card, C.greenPale]),
  }));
  const month = plan.prices.find((e) => e.cycle === 'month') ?? plan.prices[0];
  return (
    <Animated.View entering={FadeInDown.delay(60 + index * T.stagger).duration(T.in)}>
      <Pressy onPress={onPress} hapticKind="select" accessibilityRole="radio" accessibilityState={{ selected: on }}>
        <Animated.View style={[styles.plan, a]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.planName}>{plan.name}</Text>
            {plan.requires ? <Pill text={`${REQ_LABEL[plan.requires]}向け`} color={C.greenDeep} /> : null}
            {month.currency === 'USD' ? (
              <Text style={styles.planYen}>
                ${Math.round(month.amount * 1.1 * 100) / 100}（${month.amount}＋税）
              </Text>
            ) : null}
          </View>
          <Text style={styles.planPrice}>
            {month.currency === 'USD' ? `約${yen(yenOf(month, usdJpy))}` : yen(month.amount)}
            <Text style={styles.planPer}>/{month.cycle === 'month' ? '月' : '年'}</Text>
          </Text>
          <View style={[styles.radio, on && styles.radioOn]}>{on ? <Animated.View entering={ZoomIn.duration(160)} style={styles.radioDot} /> : null}</View>
        </Animated.View>
      </Pressy>
    </Animated.View>
  );
}

export default function FormScreen() {
  const insets = useSafeAreaInsets();
  const { service: serviceId = 'custom', edit } = useLocalSearchParams<{ service?: string; edit?: string }>();
  const { catalog, subs, addSub, updateSub, profile } = useStore();
  const fx = useFx();
  const editing = edit ? subs.find((s) => s.id === edit) : undefined;
  const sid = editing?.serviceId ?? serviceId;
  const service = sid === 'custom' ? undefined : findService(catalog, sid);
  const isCustom = !service;

  // はじめに選んでおくプラン：学生なら学生プラン、ちがえば個人
  const defaultPlan = useMemo(() => {
    if (!service) return '';
    const ok = service.plans.filter((p) => p.tier !== 'lite');
    const student = profile.student !== 'none' ? ok.find((p) => p.requires === 'univ') : undefined;
    return (student ?? ok.find((p) => !p.requires) ?? service.plans[0]).id;
  }, [service, profile.student]);

  const [planId, setPlanId] = useState(editing?.planId ?? defaultPlan);
  // 周期：毎月・毎年・無料体験中。無料体験中のときの cycle は「体験が終わったあと」の周期
  // 無料体験がもう終わっていたら、元の周期（毎月・毎年）で開く
  const [mode, setMode] = useState<Mode>(editing?.trial && inTrial(editing, new Date()) ? 'trial' : editing?.cycle ?? 'month');
  const [cycle, setCycle] = useState<Cycle>(editing?.cycle ?? 'month');
  const [via, setVia] = useState<Via>(editing?.via ?? 'app');
  // 日付は選ぶまで空（今日を勝手に入れない）。「わからない」を選んだら日付未設定で登録する
  const [date, setDate] = useState<string | null>(editing?.date ?? null);
  const [unknown, setUnknown] = useState(editing ? !editing.date : false);
  const [name, setName] = useState(editing?.customName ?? '');
  const [amount, setAmount] = useState(editing?.customAmount ? String(editing.customAmount) : '');
  const [category, setCategory] = useState<Category>(editing?.customCategory ?? 'other');
  const [memo, setMemo] = useState(editing?.memo ?? '');
  const plan = service?.plans.find((p) => p.id === planId);
  // 料金表に年払いの値段があるプランか（無ければ、毎年を選んだとき年額を入れてもらう）
  const planHasYear = plan ? cyclesOf(plan).includes('year') : false;
  const editingYearAmount = !!editing && editing.cycle === 'year' && !!editing.actualAmount && !(service?.plans.find((x) => x.id === editing.planId) && cyclesOf(service.plans.find((x) => x.id === editing.planId)!).includes('year'));
  const [actual, setActual] = useState(editing?.actualAmount && !editingYearAmount ? String(editing.actualAmount) : '');
  const [actualOpen, setActualOpen] = useState(!!editing?.actualAmount && !editingYearAmount);
  const [yearAmount, setYearAmount] = useState(editingYearAmount ? String(editing!.actualAmount) : '');
  const needYearAmount = !isCustom && cycle === 'year' && !planHasYear;
  const pickMode = (m: Mode) => {
    setMode(m);
    if (m !== 'trial') setCycle(m);
  };

  const draft: Sub = {
    id: editing?.id ?? newId(),
    serviceId: isCustom ? 'custom' : service!.id,
    planId: isCustom ? '' : planId,
    via,
    cycle,
    date: unknown ? undefined : date ?? undefined,
    trial: mode === 'trial' ? true : undefined,
    customName: isCustom ? name.trim() : undefined,
    customAmount: isCustom ? Number(amount.replace(/[^\d]/g, '')) || 0 : undefined,
    customCategory: isCustom ? category : undefined,
    memo: memo.trim() || undefined,
    // 年払いの値段が料金表に無いプランを毎年で払うときは、入れてもらった年額を使う
    actualAmount: needYearAmount ? Number(yearAmount) || undefined : !isCustom && Number(actual) > 0 ? Number(actual) : undefined,
    knownAmount: 0,
    createdAt: editing?.createdAt ?? new Date().toISOString(),
  };
  const charge = chargeOf(catalog, draft);
  const note = plan ? entryFor(plan, via, cycle)?.note : undefined;
  const dateChosen = unknown || !!date;
  const canSave = (isCustom ? draft.customName!.length > 0 && charge > 0 : !!plan && (!needYearAmount || Number(yearAmount) > 0)) && dateChosen;
  const p = parseYmd(draft.date);
  const when = !p
    ? '日付未設定'
    : mode === 'trial'
      ? `無料体験 〜${p.m0 + 1}/${p.d}・その後`
      : cycle === 'month'
        ? `毎月${p.d}日`
        : `毎年${p.m0 + 1}月${p.d}日`;
  const dateLabel = mode === 'trial' ? '無料体験が終わる日（この日から払う）' : mode === 'year' ? '次の更新日（引き落とし日）' : '次の引き落とし日';

  const save = () => {
    if (!canSave) return;
    const s = { ...draft, knownAmount: charge };
    if (editing) {
      updateSub(s);
      fx.toast('変更しました');
      router.back();
    } else {
      addSub(s);
      fx.done('登録しました', `${isCustom ? s.customName : service!.short}・${s.trial ? '無料体験中' : `${yen(charge)}/${cycle === 'month' ? '月' : '年'}`}`);
      router.dismissAll();
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* 新しく登録するときは「サブスクを選ぶ」のシートの中で開く。変更のときは、くわしい画面からふつうに開く */}
      <Header title={editing ? '変更' : '登録'} sheet={!editing} />
      <ScrollView contentContainerStyle={[styles.wrap, { paddingBottom: 30 }]} keyboardShouldPersistTaps="handled">
        <Animated.View entering={FadeIn.duration(T.in)} style={styles.head}>
          {service ? (
            <ServiceIcon name={service.short} color={service.color} size={56} />
          ) : (
            <ServiceIcon name={name || '?'} category={category} size={56} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{service?.name ?? '自分で入力'}</Text>
            {service ? (
              <Text style={styles.checked}>
                料金表 {serviceCheckedLabel(service)}{service.source === 'news' ? '（ニュースの数字）' : ''}
              </Text>
            ) : null}
          </View>
        </Animated.View>

        {isCustom ? (
          <>
            <Label>名前</Label>
            <TextInput value={name} onChangeText={setName} placeholder="例：ジム、新聞、クラウド" placeholderTextColor={C.faint} style={styles.input} maxLength={30} />
            <Label style={{ marginTop: 18 }}>{cycle === 'year' ? '年額（円）' : '月額（円）'}</Label>
            <TextInput
              value={amount}
              onChangeText={(t) => setAmount(t.replace(/[^\d]/g, '').slice(0, 7))}
              placeholder="例：980"
              placeholderTextColor={C.faint}
              keyboardType="number-pad"
              style={styles.input}
            />
            <Label style={{ marginTop: 18 }}>カテゴリ</Label>
            <View style={styles.wrapRow}>
              {CATEGORY_ORDER.map((c) => (
                <Chip key={c} label={CATEGORY_LABEL[c]} on={category === c} onPress={() => setCategory(c)} />
              ))}
            </View>
          </>
        ) : (
          <>
            <Label>プラン</Label>
            <View style={{ gap: 8 }}>
              {service!.plans.map((p, i) => (
                <PlanCard key={p.id} plan={p} index={i} on={p.id === planId} usdJpy={catalog.usdJpy} onPress={() => setPlanId(p.id)} />
              ))}
            </View>
            {isUsd(plan) ? (
              <Text style={styles.hint}>ドルの料金は、消費税10%を足して 1ドル={catalog.usdJpy}円 の目安で計算します。カードの明細と違うときは、下の「実際の引き落とし額」に入れてください。</Text>
            ) : null}
          </>
        )}

        <Label style={{ marginTop: 22 }}>払う周期</Label>
        <Segmented
          options={[
            { key: 'month' as Mode, label: '毎月' },
            { key: 'year' as Mode, label: '毎年' },
            { key: 'trial' as Mode, label: '無料体験中' },
          ]}
          value={mode}
          onChange={pickMode}
        />
        {mode === 'trial' ? (
          <Animated.View entering={FadeInDown.duration(T.in)}>
            <Label style={{ marginTop: 16 }}>体験が終わったあとの払い方</Label>
            <Segmented
              options={(['month', 'year'] as Cycle[]).map((c) => ({ key: c, label: c === 'month' ? '毎月' : '毎年' }))}
              value={cycle}
              onChange={setCycle}
            />
          </Animated.View>
        ) : null}
        {needYearAmount ? (
          <Animated.View entering={FadeInDown.duration(T.in)}>
            <Label style={{ marginTop: 16 }}>年額（円）</Label>
            <TextInput
              value={yearAmount}
              onChangeText={(t) => setYearAmount(t.replace(/[^\d]/g, '').slice(0, 7))}
              placeholder="例：12000"
              placeholderTextColor={C.faint}
              keyboardType="number-pad"
              style={styles.input}
              accessibilityLabel="年額（円）"
            />
            <Text style={styles.hint}>料金表にはこのプランの年払いの値段がありません。契約している1年分の金額を入れてください。</Text>
          </Animated.View>
        ) : null}
        {mode === 'trial' ? (
          <Text style={styles.hint}>
            体験が終わると {yen(charge)}/{cycle === 'month' ? '月' : '年'} の支払いが始まります（プランと払い方は上で選んだもの）。終わる7日前と3日前にお知らせします。
          </Text>
        ) : null}

        <Label style={{ marginTop: 22 }}>払い方</Label>
        <Segmented options={(['app', 'web', 'carrier'] as Via[]).map((v) => ({ key: v, label: VIA_LABEL[v] }))} value={via} onChange={setVia} />
        {plan && viaMatters(plan) ? <Text style={styles.hint}>このサービスは、払い方で値段が変わります{note ? `（${note}）` : ''}。</Text> : null}

        <Label style={{ marginTop: 22 }}>メモ（なくてもよい）</Label>
        <TextInput
          value={memo}
          onChangeText={setMemo}
          placeholder={service?.id === 'twitch' ? '例：チャンネル名' : '例：家族の分、仕事用'}
          placeholderTextColor={C.faint}
          style={styles.input}
          maxLength={20}
        />

        <Label style={{ marginTop: 22 }}>{dateLabel}</Label>
        <View style={styles.wrapRow}>
          <Chip
            label="わからない（あとで設定）"
            icon="help-circle"
            on={unknown}
            onPress={() => {
              haptic('select');
              setUnknown((u) => !u);
            }}
          />
        </View>
        {!unknown ? (
          <Animated.View entering={FadeInDown.duration(T.in)} style={{ marginTop: 10 }}>
            <DatePicker
              value={date}
              minDate={mode === 'trial' ? new Date() : undefined}
              onChange={(d) => {
                haptic('select');
                setDate(d);
              }}
            />
            {!date ? <Text style={styles.hint}>日付を選ぶか、「わからない」を押してください。</Text> : null}
            {p && p.d >= 29 && mode !== 'trial' ? <Text style={styles.hint}>その日がない月は、月末に引き落とされるとして数えます。</Text> : null}
          </Animated.View>
        ) : (
          <Text style={styles.hint}>日付未設定で登録します。カレンダー・お知らせ・月の合計には入りません。あとから「変更」で設定できます。</Text>
        )}

        {!isCustom && !needYearAmount ? (
          actualOpen ? (
            <Animated.View entering={FadeInDown.duration(T.in)}>
              <Label style={{ marginTop: 22 }}>実際の引き落とし額（円・{cycle === 'month' ? '1か月' : '1年'}分）</Label>
              <TextInput
                value={actual}
                onChangeText={(t) => setActual(t.replace(/[^\d]/g, '').slice(0, 7))}
                placeholder={`料金表では ${(plan ? chargeOf(catalog, { ...draft, actualAmount: undefined }) : 0).toLocaleString('ja-JP')}`}
                placeholderTextColor={C.faint}
                keyboardType="number-pad"
                style={styles.input}
              />
              <Text style={styles.hint}>カードの明細の金額を入れると、合計・カレンダー・見直しにこの額を使います。空にすると料金表の値段に戻ります。</Text>
            </Animated.View>
          ) : (
            <Pressy style={styles.actualLink} hapticKind="light" onPress={() => setActualOpen(true)}>
              <Text style={styles.actualLinkText}>明細の金額と違うときは、実際の額を入れる</Text>
            </Pressy>
          )
        ) : null}
      </ScrollView>

      <View style={[styles.bottom, { paddingBottom: insets.bottom + 12 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.sumLabel}>{when}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <CountUp value={charge} from={charge} duration={300} style={styles.sum} />
            <Text style={styles.sumPer}>/{cycle === 'month' ? '月' : '年'}</Text>
          </View>
          <Text style={styles.sumYear}>
            {mode === 'trial' ? '体験のあと・' : ''}
            {cycle === 'month' ? `年 ${yen(charge * perYear(cycle))}（12か月分）` : `年 ${yen(charge)}`}
          </Text>
        </View>
        <Button title={editing ? '変更する' : '登録する'} icon="checkmark" onPress={save} disabled={!canSave} hapticKind="medium" style={{ minWidth: 150 }} />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 22, marginTop: 4 },
  title: { ...font.h2, color: C.ink },
  checked: { fontSize: 12, color: C.sub, marginTop: 3 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: R.md, borderWidth: 2 },
  planName: { fontSize: 15, fontWeight: '800', color: C.ink },
  planPrice: { fontSize: 16, fontWeight: '900', color: C.ink },
  planPer: { fontSize: 11, fontWeight: '600', color: C.sub },
  planYen: { fontSize: 12, fontWeight: '700', color: C.sub },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.green },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.green },
  hint: { fontSize: 12, color: C.sub, marginTop: 8, lineHeight: 18, paddingHorizontal: 4 },
  input: { backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: 14, height: 50, fontSize: 16, color: C.ink, borderWidth: 1, borderColor: C.line },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actualLink: { alignSelf: 'flex-start', marginTop: 18, paddingVertical: 8, paddingHorizontal: 4 },
  actualLinkText: { fontSize: 13, fontWeight: '800', color: C.green, textDecorationLine: 'underline' },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingTop: 12, backgroundColor: C.card, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, ...shadow, shadowOffset: { width: 0, height: -4 } },
  sumLabel: { fontSize: 11, fontWeight: '700', color: C.sub },
  sum: { fontSize: 24, fontWeight: '900', color: C.ink },
  sumPer: { fontSize: 12, fontWeight: '700', color: C.sub, marginLeft: 2 },
  sumYear: { fontSize: 11, fontWeight: '700', color: C.green },
});
