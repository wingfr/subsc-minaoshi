// バックアップの形と読み方（スマホの機能を使わない。tools/sim-savings.ts でも確かめる）
import { DEFAULT_PROFILE, type Decision, type Profile, type Sub } from './types';

export type BackupV2 = {
  app: 'ukasu';
  version: 2;
  exportedAt: string;
  subs: Sub[];
  profile: Profile;
  decisions: Record<string, Decision>;
  musicKeeper: string | null;
  /** 無料で見せた見直し案の id（読みこみで無料枠を戻さないため） */
  freeSlot?: string | null;
};

export type BackupData = { subs: Sub[]; profile: Profile; decisions?: Record<string, Decision>; musicKeeper?: string | null; freeSlot?: string | null };

const isYmd = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

/** 登録 1 件として読めるか（新しい形・古い形のどちらでもよい） */
export function validSub(x: unknown): x is Sub {
  const s = x as Sub;
  if (!s || typeof s.id !== 'string' || typeof s.serviceId !== 'string' || typeof s.planId !== 'string') return false;
  if (!(s.via === 'app' || s.via === 'web' || s.via === 'carrier')) return false;
  if (!(s.cycle === 'month' || s.cycle === 'year')) return false;
  const oldForm = Number.isInteger(s.billingDay) && s.billingDay! >= 1 && s.billingDay! <= 31;
  const newForm = s.date === undefined || isYmd(s.date);
  return oldForm || (s.billingDay === undefined && newForm);
}

/** バックアップの中身を読む（ファイルを選ぶ処理とは分けて、確かめられるようにする） */
export function parseBackup(text: string): BackupData {
  let data: { app?: string; version?: number; subs?: unknown[]; profile?: Partial<Profile>; decisions?: Record<string, Decision>; musicKeeper?: string | null; freeSlot?: string | null };
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('バックアップのファイルではないようです');
  }
  if (data?.app !== 'ukasu' || !Array.isArray(data.subs)) throw new Error('このアプリのバックアップではないようです');
  const subs = data.subs.filter(validSub);
  const out: BackupData = { subs, profile: { ...DEFAULT_PROFILE, ...(data.profile ?? {}) } };
  if (data.version === 2) {
    out.decisions = data.decisions && typeof data.decisions === 'object' ? data.decisions : {};
    out.musicKeeper = typeof data.musicKeeper === 'string' ? data.musicKeeper : null;
    out.freeSlot = typeof data.freeSlot === 'string' ? data.freeSlot : null;
  }
  return out;
}
