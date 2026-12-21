// 機種変更に備えた書き出し・読み込み。データはスマホの中だけなので、ファイルにして自分で持っておく。
// 書き出したファイルは共有シートから「ファイル」アプリ（iCloud Drive）や AirDrop に保存できる。
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ymdOf } from './format';
import { DEFAULT_PROFILE, type Profile, type Sub } from './types';

type Backup = { app: 'ukasu'; version: 1; exportedAt: string; subs: Sub[]; profile: Profile };

export async function exportBackup(subs: Sub[], profile: Profile) {
  const body: Backup = { app: 'ukasu', version: 1, exportedAt: new Date().toISOString(), subs, profile };
  const file = new File(Paths.cache, `ukasu-backup-${ymdOf(new Date())}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(body, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'バックアップを保存', UTI: 'public.json' });
}

function validSub(x: unknown): x is Sub {
  const s = x as Sub;
  return (
    !!s &&
    typeof s.id === 'string' &&
    typeof s.serviceId === 'string' &&
    typeof s.planId === 'string' &&
    (s.via === 'app' || s.via === 'web' || s.via === 'carrier') &&
    (s.cycle === 'month' || s.cycle === 'year') &&
    Number.isInteger(s.billingDay) &&
    s.billingDay >= 1 &&
    s.billingDay <= 31
  );
}

/** ファイルを選んで読む。選ばなかったら null。形がちがえば Error */
export async function pickBackup(): Promise<{ subs: Sub[]; profile: Profile } | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  const text = await new File(res.assets[0].uri).text();
  let data: Backup;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('バックアップのファイルではないようです');
  }
  if (data?.app !== 'ukasu' || !Array.isArray(data.subs)) throw new Error('このアプリのバックアップではないようです');
  const subs = data.subs.filter(validSub);
  return { subs, profile: { ...DEFAULT_PROFILE, ...(data.profile ?? {}) } };
}
