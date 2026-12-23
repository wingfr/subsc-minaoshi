// アプリの設定値。キーや URL は .env（EAS のビルドでは EAS の環境変数）から読む。

/** アプリの名前（読みは うかす）。画面に出る名前はここから読む */
export const APP_NAME = 'UKaSU';
export const APP_TAGLINE = 'サブスクの見直しで、年いくら浮くか';

/** 料金表の JSON（GitHub Pages）。空なら同梱の assets/prices.json だけを使う */
export const PRICES_URL = process.env.EXPO_PUBLIC_PRICES_URL ?? '';
/** 料金表を取り直す間隔 */
export const PRICES_TTL_MS = 20 * 60 * 60 * 1000;

/** RevenueCat の iOS 用の公開 API キー（appl_ で始まる） */
export const REVENUECAT_IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';
export const ENTITLEMENT_ID = 'ukasu_premium';

/** 利用規約・プライバシーポリシー（課金画面と設定に必ず出す） */
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? '';
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? '';

/** 「値段が違う」報告。Google フォームの URL があればそれを、なければメールを開く（書き方は src/lib/report.ts） */
export const REPORT_FORM_URL = process.env.EXPO_PUBLIC_REPORT_FORM_URL ?? '';
/** ご意見・ご要望のフォーム。なければメールを開く */
export const FEEDBACK_FORM_URL = process.env.EXPO_PUBLIC_FEEDBACK_FORM_URL ?? '';
export const REPORT_EMAIL = process.env.EXPO_PUBLIC_REPORT_EMAIL ?? '';

/** ほかの会社のサービス名を出すときの断り書き（設定・見直し・ストアの説明文に出す） */
export const DISCLAIMER =
  '記載のサービス名は各社の商標です。このアプリは各社と提携・公認の関係にありません。料金は公式ページなどをもとにした目安です。';

/** 無料で中身まで見られる見直しの案の数 */
export const FREE_VISIBLE_SAVINGS = 1;
