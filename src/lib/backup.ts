// 機種変更に備えた書き出し・読み込み。データはスマホの中だけなので、ファイルにして自分で持っておく。
// 書き出したファイルは共有シートから「ファイル」アプリ（iCloud Drive）や AirDrop に保存できる。
//
// 形：version 1（2026-12-23 より前。引き落とし日は billingDay）／version 2（次の引き落とし日 date・見直しの答えつき）。
// どちらも読める。version 1 の登録は、読みこむときに store の replaceAll で新しい形に変える（migrateSub）。
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { ymdOf } from './format';
import { parseBackup, type BackupData, type BackupV2 } from './backupFormat';
import type { Decision, Profile, Sub } from './types';

export { parseBackup, validSub, type BackupData } from './backupFormat';

export async function exportBackup(data: { subs: Sub[]; profile: Profile; decisions: Record<string, Decision>; musicKeeper: string | null; freeSlot: string | null }) {
  const body: BackupV2 = { app: 'ukasu', version: 2, exportedAt: new Date().toISOString(), ...data };
  const file = new File(Paths.cache, `ukasu-backup-${ymdOf(new Date())}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(body, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'バックアップを保存', UTI: 'public.json' });
}

/** ファイルを選んで読む。選ばなかったら null。形がちがえば Error */
export async function pickBackup(): Promise<BackupData | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'public.json', '*/*'], copyToCacheDirectory: true });
  if (res.canceled || !res.assets?.[0]) return null;
  return parseBackup(await new File(res.assets[0].uri).text());
}
