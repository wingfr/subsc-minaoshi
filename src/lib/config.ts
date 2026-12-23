// アプリの設定値。キーや URL は .env（EAS のビルドでは EAS の環境変数）から読む。

/** アプリの名前（読みは うかす）。画面に出る名前はここから読む */
export const APP_NAME = 'UKaSU';

/** App Store のアプリ ID（App Store Connect の「App 情報」の Apple ID） */
export const APP_STORE_ID = '6851133820';
/** App Store の「レビューを書く」画面。審査を通って公開されるまでは「このアプリは見つかりません」になる */
export const WRITE_REVIEW_URL = `https://apps.apple.com/app/id${APP_STORE_ID}?action=write-review`;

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

