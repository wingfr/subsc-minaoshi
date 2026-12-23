// 登録したサブスク・質問への答え・料金表を持つ。保存はスマホの中（AsyncStorage）だけ。ログインもサーバーもない。
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import bundled from '../../assets/prices.json';
import { migrateSub } from './billing';
import { PRICES_TTL_MS, PRICES_URL } from './config';
import { ymdOf } from './format';
import { chargeOf } from './pricing';
import { nextFreeSlot, review, visibleSavings, type Visible } from './savings';
import { usePremium } from './premium';
import { DEFAULT_PROFILE, type Catalog, type Decision, type Profile, type Review, type Sub } from './types';

const K = {
  subs: 'subs:v1',
  profile: 'profile:v1',
  catalog: 'catalog:v1',
  settings: 'settings:v1',
  /** 見直しの案への答え（実施した・見送る） */
  decisions: 'decisions:v1',
  /** 音楽で残すサブスクの id */
  musicKeeper: 'music-keeper:v1',
  /** 無料で見せた見直し案の id（一度決まったら変わらない） */
  freeSlot: 'free-slot:v1',
};

export type Settings = {
  /** 引き落としの前日に知らせる */
  notify: boolean;
  /** 知らせる時刻（前日の何時） */
  notifyHour: number;
  /** 最後にバックアップを書き出した日時（ISO） */
  lastBackupAt?: string;
  /** バックアップのお知らせを閉じたとき、次に出してよい日時（ISO） */
  backupNudgeUntil?: string;
};
const DEFAULT_SETTINGS: Settings = { notify: false, notifyHour: 20 };

/** 料金表の形かどうか（壊れた JSON や別のページを読んでも、同梱の料金表で動き続ける） */
export function isCatalog(x: unknown): x is Catalog {
  const c = x as Catalog;
  return (
    !!c &&
    typeof c.version === 'number' &&
    typeof c.usdJpy === 'number' &&
    Array.isArray(c.services) &&
    Array.isArray(c.promos) &&
    c.services.every((s) => typeof s.id === 'string' && Array.isArray(s.plans) && s.plans.every((p) => Array.isArray(p.prices)))
  );
}

/** 値段が変わったサブスク（登録したときの値段と、いまの料金表の値段がちがう） */
export type PriceChange = { sub: Sub; from: number; to: number };

type Ctx = {
  loaded: boolean;
  subs: Sub[];
  profile: Profile;
  catalog: Catalog;
  settings: Settings;
  review: Review;
  priceChanges: PriceChange[];
  addSub: (s: Sub) => void;
  updateSub: (s: Sub) => void;
  removeSub: (id: string) => void;
  /** 消したものを元に戻す（取り消しのトースト用） */
  restoreSub: (s: Sub, index: number) => void;
  setProfile: (p: Profile) => void;
  setSettings: (s: Settings) => void;
  /** 値上げのお知らせを見た：登録したときの値段をいまの値段にそろえる */
  ackPriceChanges: () => void;
  refreshCatalog: (force?: boolean) => Promise<void>;
  /** 見直しの案への答え */
  decisions: Record<string, Decision>;
  /** 案を「実施した」「見送る」にする。null で取り消し（もとに戻す） */
  decide: (savingId: string, d: Decision | null) => void;
  /** 音楽で残すサブスク（選んでいなければ null＝おすすめ。無料のときは使わない） */
  musicKeeper: string | null;
  /** 中身を見せてよい案・ロックしている案（無料は 1 件きり） */
  visible: Visible;
  /** 無料で見せた見直し案の id（まだなら null） */
  freeSlot: string | null;
  setMusicKeeper: (subId: string | null) => void;
  /** バックアップから全部入れかえる */
  replaceAll: (subs: Sub[], profile: Profile, extra?: { decisions?: Record<string, Decision>; musicKeeper?: string | null; freeSlot?: string | null }) => void;
  /** 開発用：全部消す */
  resetAll: () => Promise<void>;
};

const StoreCtx = createContext<Ctx | null>(null);

export function useStore() {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('StoreProvider の外です');
  return c;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [loaded, setLoaded] = useState(false);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [profile, setProfileState] = useState<Profile>(DEFAULT_PROFILE);
  const [catalog, setCatalog] = useState<Catalog>(bundled as Catalog);
  const [settings, setSettingsState] = useState<Settings>(DEFAULT_SETTINGS);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [musicKeeper, setMusicKeeperState] = useState<string | null>(null);
  const [freeSlot, setFreeSlot] = useState<string | null>(null);
  const premium = usePremium();
  const fetching = useRef(false);

  useEffect(() => {
    (async () => {
      try {
        const kv = Object.fromEntries(await AsyncStorage.multiGet(Object.values(K)));
        if (kv[K.subs]) {
          // 古い形（引き落とし日 1〜31）は、ここで新しい形（次の引き落とし日）に変えて保存し直す
          const raw: Sub[] = JSON.parse(kv[K.subs]!);
          const now = new Date();
          const migrated = raw.map((x) => migrateSub(x, now));
          setSubs(migrated);
          if (JSON.stringify(migrated) !== JSON.stringify(raw)) AsyncStorage.setItem(K.subs, JSON.stringify(migrated)).catch(() => {});
        }
        if (kv[K.decisions]) setDecisions(JSON.parse(kv[K.decisions]!));
        if (kv[K.musicKeeper]) setMusicKeeperState(JSON.parse(kv[K.musicKeeper]!));
        if (kv[K.freeSlot]) setFreeSlot(JSON.parse(kv[K.freeSlot]!));
        if (kv[K.profile]) setProfileState({ ...DEFAULT_PROFILE, ...JSON.parse(kv[K.profile]!) });
        if (kv[K.settings]) setSettingsState({ ...DEFAULT_SETTINGS, ...JSON.parse(kv[K.settings]!) });
        if (kv[K.catalog]) {
          const cached = JSON.parse(kv[K.catalog]!);
          // 同梱より新しい料金表だけを使う（アプリを更新したら同梱の方が新しいことがある）
          if (isCatalog(cached.data) && cached.data.updatedAt >= (bundled as Catalog).updatedAt) setCatalog(cached.data);
        }
      } catch {
        // 読めなければ最初から
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  const save = useCallback((key: string, v: unknown) => {
    AsyncStorage.setItem(key, JSON.stringify(v)).catch(() => {});
  }, []);

  const commitSubs = useCallback(
    (fn: (prev: Sub[]) => Sub[]) => {
      setSubs((prev) => {
        const next = fn(prev);
        save(K.subs, next);
        return next;
      });
    },
    [save],
  );

  const refreshCatalog = useCallback(
    async (force = false) => {
      if (!PRICES_URL || fetching.current) return;
      fetching.current = true;
      try {
        const raw = await AsyncStorage.getItem(K.catalog);
        const fetchedAt = raw ? (JSON.parse(raw).fetchedAt as number) : 0;
        if (!force && Date.now() - fetchedAt < PRICES_TTL_MS) return;
        const res = await fetch(`${PRICES_URL}?t=${Math.floor(Date.now() / 3600000)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!isCatalog(data)) return;
        await AsyncStorage.setItem(K.catalog, JSON.stringify({ fetchedAt: Date.now(), data }));
        if (data.updatedAt >= (bundled as Catalog).updatedAt) setCatalog(data);
      } catch {
        // つながらなければ前の料金表のまま
      } finally {
        fetching.current = false;
      }
    },
    [],
  );

  // 起動したときと、アプリに戻ってきたときに（1 日 1 回ほど）料金表を取り直す
  useEffect(() => {
    if (!loaded) return;
    refreshCatalog();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refreshCatalog();
    });
    return () => sub.remove();
  }, [loaded, refreshCatalog]);

  const today = ymdOf(new Date());
  const rv = useMemo(
    // 「残す音楽」の選択はプレミアムの機能。無料のときはおすすめのまま計算する（選びかえて別の案をのぞけないように）
    () => review(catalog, subs, profile, today, { decisions, musicKeeper: premium.isPremium ? musicKeeper ?? undefined : undefined }),
    [catalog, subs, profile, today, decisions, musicKeeper, premium.isPremium],
  );
  const visible = useMemo(() => visibleSavings(rv, premium.isPremium, freeSlot), [rv, premium.isPremium, freeSlot]);

  // 無料で案を見せたら、その案の id を無料枠として覚える（案が 1 件も無いうちは使わない）。
  // 課金の状態が分かるまでは決めない（プレミアムの人の枠を、たまたま先に使わないように）
  useEffect(() => {
    if (!loaded || !premium.ready || premium.isPremium || freeSlot) return;
    const next = nextFreeSlot(rv, null);
    if (!next) return;
    setFreeSlot(next);
    AsyncStorage.setItem(K.freeSlot, JSON.stringify(next)).catch(() => {});
  }, [loaded, premium.ready, premium.isPremium, freeSlot, rv]);
  const priceChanges = useMemo(
    () =>
      subs
        .filter((s) => s.serviceId !== 'custom' && !s.actualAmount)
        .map((s) => ({ sub: s, from: s.knownAmount, to: chargeOf(catalog, s) }))
        .filter((c) => c.from > 0 && c.from !== c.to),
    [subs, catalog],
  );

  const value: Ctx = {
    loaded,
    subs,
    profile,
    catalog,
    settings,
    review: rv,
    priceChanges,
    addSub: (s) => commitSubs((prev) => [...prev, s]),
    updateSub: (s) => commitSubs((prev) => prev.map((x) => (x.id === s.id ? s : x))),
    removeSub: (id) => commitSubs((prev) => prev.filter((x) => x.id !== id)),
    restoreSub: (s, index) =>
      commitSubs((prev) => (prev.some((x) => x.id === s.id) ? prev : [...prev.slice(0, index), s, ...prev.slice(index)])),
    setProfile: (p) => {
      setProfileState(p);
      save(K.profile, p);
    },
    setSettings: (s) => {
      setSettingsState(s);
      save(K.settings, s);
    },
    ackPriceChanges: () => commitSubs((prev) => prev.map((s) => (s.serviceId === 'custom' ? s : { ...s, knownAmount: chargeOf(catalog, s) }))),
    refreshCatalog,
    decisions,
    decide: (savingId, d) => {
      setDecisions((prev) => {
        const next = { ...prev };
        if (d) next[savingId] = d;
        else delete next[savingId];
        save(K.decisions, next);
        return next;
      });
    },
    musicKeeper,
    visible,
    freeSlot,
    setMusicKeeper: (subId) => {
      setMusicKeeperState(subId);
      save(K.musicKeeper, subId);
    },
    replaceAll: (nextSubs, nextProfile, extra) => {
      const now = new Date();
      commitSubs(() => nextSubs.map((x) => migrateSub(x, now)));
      setProfileState(nextProfile);
      save(K.profile, nextProfile);
      if (extra?.decisions) {
        setDecisions(extra.decisions);
        save(K.decisions, extra.decisions);
      }
      if (extra && 'musicKeeper' in extra) {
        setMusicKeeperState(extra.musicKeeper ?? null);
        save(K.musicKeeper, extra.musicKeeper ?? null);
      }
      // 無料枠は、読みこみで戻さない：いまの端末で使っていればそのまま。使っていなければ、バックアップの枠を引きつぐ
      if (!freeSlot && extra?.freeSlot) {
        setFreeSlot(extra.freeSlot);
        save(K.freeSlot, extra.freeSlot);
      }
    },
    resetAll: async () => {
      // 開発用の「全部消す」。無料枠（K.freeSlot）も消す（開発中に何度も試すため。本番には出ない）
      await AsyncStorage.multiRemove([K.subs, K.profile, K.settings, K.decisions, K.musicKeeper, K.freeSlot]).catch(() => {});
      setFreeSlot(null);
      setSubs([]);
      setDecisions({});
      setMusicKeeperState(null);
      setProfileState(DEFAULT_PROFILE);
      setSettingsState(DEFAULT_SETTINGS);
    },
  };

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const STORAGE_KEYS = K;
