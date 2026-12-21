import * as WebBrowser from 'expo-web-browser';
import { Alert, Linking } from 'react-native';
import { REPORT_EMAIL, REPORT_FORM_URL } from './config';

/** 「値段が違う」報告。Google フォームかメールを開くだけ（サーバーは使わない） */
export function openReport(subject: string) {
  if (REPORT_FORM_URL) WebBrowser.openBrowserAsync(REPORT_FORM_URL);
  else if (REPORT_EMAIL) Linking.openURL(`mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}`);
  else Alert.alert('報告の窓口がまだありません', '開発中は .env の EXPO_PUBLIC_REPORT_FORM_URL か EXPO_PUBLIC_REPORT_EMAIL を入れてください。');
}
