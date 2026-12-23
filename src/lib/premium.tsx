// プレミアムの判定と購入を、ここ 1 か所にまとめる。各画面は usePremium() だけを見る。
// ログインが無いので、RevenueCat は匿名 ID のまま使う（機種変更のときは「購入を復元」で戻る）。
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { ENTITLEMENT_ID, REVENUECAT_IOS_KEY } from './config';

export type PaywallReason = 'review' | 'alerts' | 'widget' | 'settings';

export type Plans = {
  annual: PurchasesPackage | null;
  monthly: PurchasesPackage | null;
  annualTrialDays: number;
  /** 開発用：お試しオファーの読めた中身と、受けられるかの答え */
  trialDebug?: string;
};

function trialDaysOf(pkg: PurchasesPackage | null): number {
  const intro = pkg?.product.introPrice;
  if (!intro || intro.price > 0) return 0;
  const n = intro.periodNumberOfUnits * (intro.cycles || 1);
  return intro.periodUnit === 'DAY' ? n : intro.periodUnit === 'WEEK' ? n * 7 : intro.periodUnit === 'MONTH' ? n * 30 : intro.periodUnit === 'YEAR' ? n * 365 : 0;
}

type Ctx = {
  ready: boolean;
  isPremium: boolean;
  expiresAt: string | null;
  storeAvailable: boolean;
  loadPlans: () => Promise<Plans>;
  purchase: (pkg: PurchasesPackage) => Promise<'done' | 'cancelled'>;
  restore: () => Promise<boolean>;
  /** プレミアムなら true。無料なら課金画面を開いて false */
  requirePremium: (reason: PaywallReason) => boolean;
  openPaywall: (reason: PaywallReason) => void;
  /** 開発用：プレミアムのふり（__DEV__ のときだけ効く） */
  devPremium: boolean;
  setDevPremium: (on: boolean) => void;
};

const PremiumCtx = createContext<Ctx | null>(null);

export function usePremium() {
  const c = useContext(PremiumCtx);
  if (!c) throw new Error('PremiumProvider の外です');
  return c;
}

const storeAvailable = Platform.OS === 'ios' && REVENUECAT_IOS_KEY.startsWith('appl_');
let configured = false;
function ensureConfigured() {
  if (!storeAvailable || configured) return;
  // 開発中は、くわしいログを開発サーバーの画面に出す。ただし console.error に流すと、画面に赤いトーストが出る
  // （購入をキャンセルしただけで「[RevenueCat] Purchase was cancelled」が出ていた）ので、すべて console.log に流す。
  // 本番ビルドでは RevenueCat のふだんの設定のまま（画面には何も出ない）
  if (__DEV__) {
    Purchases.setLogLevel(LOG_LEVEL.DEBUG);
    Purchases.setLogHandler((level, message) => console.log(`[RevenueCat ${level}] ${message}`));
  }
  Purchases.configure({ apiKey: REVENUECAT_IOS_KEY });
  configured = true;
}

/** 購入の画面で「キャンセル」を押した */
export function isCancelled(e: unknown) {
  const x = e as { userCancelled?: boolean; code?: string };
  return !!x?.userCancelled || x?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

/** 購入・復元の失敗を、SDK の英語の文ではなく日本語で */
export function purchaseErrorText(e: unknown): string {
  const code = (e as { code?: string })?.code;
  if (code === PURCHASES_ERROR_CODE.NETWORK_ERROR || code === PURCHASES_ERROR_CODE.OFFLINE_CONNECTION_ERROR) return 'インターネットにつながっていないようです。通信の状態を確かめて、もう一度お試しください。';
  if (code === PURCHASES_ERROR_CODE.PURCHASE_NOT_ALLOWED_ERROR) return 'この端末では購入が許可されていません。「スクリーンタイム」などの設定を確かめてください。';
  if (code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return 'お支払いの承認を待っています。承認されると、プレミアムが使えるようになります。';
  if (code === PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) return 'すでに購入済みです。「購入を復元」をお試しください。';
  return 'うまくいきませんでした。時間をおいて、もう一度お試しください。';
}

const DEV_KEY = 'dev-premium';
/** 裏の処理（値上げの通知）が、課金の状態を読めるように残しておく */
export const PREMIUM_CACHE_KEY = 'premium-cache';

type Ent = { active: boolean; expiresAt: string | null };
const entOf = (info: CustomerInfo): Ent => {
  const e = info.entitlements.active[ENTITLEMENT_ID];
  return e ? { active: true, expiresAt: e.expirationDate ?? null } : { active: false, expiresAt: null };
};

export function PremiumProvider({ children }: { children: React.ReactNode }) {
  const [ent, setEnt] = useState<Ent | null>(null);
  const [checked, setChecked] = useState(!storeAvailable);
  const [devPremium, setDevPremiumState] = useState(false);

  useEffect(() => {
    if (__DEV__) AsyncStorage.getItem(DEV_KEY).then((v) => setDevPremiumState(v === '1')).catch(() => {});
  }, []);

  useEffect(() => {
    if (!storeAvailable) return;
    ensureConfigured();
    Purchases.getCustomerInfo()
      .then((info) => setEnt(entOf(info)))
      .catch(() => {})
      .finally(() => setChecked(true));
    const listener = (info: CustomerInfo) => setEnt(entOf(info));
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, []);

  const isPremium = (__DEV__ && devPremium) || !!ent?.active;

  useEffect(() => {
    if (checked) AsyncStorage.setItem(PREMIUM_CACHE_KEY, isPremium ? '1' : '0').catch(() => {});
  }, [checked, isPremium]);

  const loadPlans = useCallback(async (): Promise<Plans> => {
    if (!storeAvailable) return { annual: null, monthly: null, annualTrialDays: 0 };
    ensureConfigured();
    const o = await Purchases.getOfferings();
    const annual = o.current?.annual ?? null;
    const monthly = o.current?.monthly ?? null;
    let annualTrialDays = trialDaysOf(annual);
    const intro = annual?.product.introPrice;
    let trialDebug = `お試し：${intro ? `${intro.priceString}・${intro.periodNumberOfUnits} ${intro.periodUnit}×${intro.cycles}` : 'App Store から読めていない'}`;
    if (annual && annualTrialDays > 0) {
      try {
        const el = await Purchases.checkTrialOrIntroductoryPriceEligibility([annual.product.identifier]);
        const st = el[annual.product.identifier]?.status;
        // 0 = わからない、1 = 受けられない、2 = 受けられる、3 = お試しが無い
        trialDebug += ` ／ 受けられるか：${st === 2 ? '受けられる(2)' : st === 1 ? '受けられない(1)・もう使った' : st === 3 ? 'お試しが無い(3)' : `わからない(${st})`}`;
        // 受けられない人に「無料」と見せない
        if (st !== 2) annualTrialDays = 0;
      } catch (e) {
        trialDebug += ` ／ 受けられるかを確かめられない：${(e as Error)?.message}`;
        annualTrialDays = 0;
      }
    }
    return { annual, monthly, annualTrialDays, trialDebug };
  }, []);

  const purchase = useCallback(async (pkg: PurchasesPackage) => {
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      setEnt(entOf(customerInfo));
      return 'done' as const;
    } catch (e) {
      // キャンセルは何も出さない（エラーにしない）
      if (isCancelled(e)) return 'cancelled' as const;
      throw e;
    }
  }, []);

  const restore = useCallback(async () => {
    if (!storeAvailable) return false;
    const info = await Purchases.restorePurchases();
    const e = entOf(info);
    setEnt(e);
    return e.active;
  }, []);

  const openPaywall = useCallback((reason: PaywallReason) => {
    router.push({ pathname: '/paywall', params: { reason } });
  }, []);

  const value: Ctx = {
    ready: checked,
    isPremium,
    expiresAt: __DEV__ && devPremium ? null : ent?.expiresAt ?? null,
    storeAvailable,
    loadPlans,
    purchase,
    restore,
    requirePremium: (reason) => {
      if (isPremium) return true;
      openPaywall(reason);
      return false;
    },
    openPaywall,
    devPremium,
    setDevPremium: (on) => {
      setDevPremiumState(on);
      AsyncStorage.setItem(DEV_KEY, on ? '1' : '0').catch(() => {});
    },
  };

  return <PremiumCtx.Provider value={value}>{children}</PremiumCtx.Provider>;
}
