// 「値段が違う」の報告と「ご意見・ご要望」。Google フォームかメールを開くだけ（サーバーは使わない）。
//
// フォームの URL には、Google フォームの「事前入力した URL を取得」で作った URL を入れる。
// そのとき、答えの欄に {service} {plan} {price} {version} {os} と書いておくと、アプリがその場の値に置きかえて開く。
//   例：https://docs.google.com/forms/d/e/xxxx/viewform?usp=pp_url&entry.111={service}&entry.222={plan}&entry.333={price}
// 置きかえる値が無いときは空にする。フォームの URL が無ければメールを開く。
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking, Platform } from 'react-native';
import { FEEDBACK_FORM_URL, REPORT_EMAIL, REPORT_FORM_URL } from './config';

type Fill = { service?: string; plan?: string; price?: string };

function fillUrl(url: string, fill: Fill) {
  const values: Record<string, string> = {
    service: fill.service ?? '',
    plan: fill.plan ?? '',
    price: fill.price ?? '',
    version: Constants.expoConfig?.version ?? '',
    os: `${Platform.OS === 'ios' ? 'iOS' : Platform.OS} ${Platform.Version}`,
  };
  // Google フォームの事前入力の URL では { } が %7B %7D になるので、どちらの書き方でも置きかえる
  return url.replace(/(?:\{|%7B)(service|plan|price|version|os)(?:\}|%7D)/gi, (_m, k: string) => encodeURIComponent(values[k.toLowerCase()]));
}

function mail(subject: string, body: string) {
  if (REPORT_EMAIL) {
    Linking.openURL(`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    return true;
  }
  return false;
}

/** 「値段が違う」の報告。サービス名・プラン・アプリに出ている金額を最初から入れて開く */
export function openReport(fill: Fill = {}) {
  if (REPORT_FORM_URL) {
    WebBrowser.openBrowserAsync(fillUrl(REPORT_FORM_URL, fill));
    return;
  }
  const subject = fill.service ? `値段が違う：${fill.service}${fill.plan ? `（${fill.plan}）` : ''}` : '値段が違う';
  const body = [
    fill.service ? `サービス：${fill.service}` : '',
    fill.plan ? `プラン：${fill.plan}` : '',
    fill.price ? `アプリに出ている金額：${fill.price}` : '',
    '正しい金額：',
    '確かめたページ（あれば）：',
  ]
    .filter(Boolean)
    .join('\n');
  if (!mail(subject, body)) Alert.alert('報告の窓口がまだありません', '.env の EXPO_PUBLIC_REPORT_FORM_URL か EXPO_PUBLIC_REPORT_EMAIL を入れてください。');
}

/** ご意見・ご要望 */
export function openFeedback() {
  if (FEEDBACK_FORM_URL) {
    WebBrowser.openBrowserAsync(fillUrl(FEEDBACK_FORM_URL, {}));
    return;
  }
  const body = `\n\n---\nアプリ ${Constants.expoConfig?.version ?? ''}・${Platform.OS === 'ios' ? 'iOS' : Platform.OS} ${Platform.Version}`;
  if (!mail('UKaSU へのご意見・ご要望', body)) Alert.alert('窓口がまだありません', '.env の EXPO_PUBLIC_FEEDBACK_FORM_URL か EXPO_PUBLIC_REPORT_EMAIL を入れてください。');
}
