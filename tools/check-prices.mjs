// 週 1 回の料金チェック（AI は使わない、普通のプログラム）。
// 各サービスの公式料金ページを取得し、「円」「¥」「$」の付いた数字だけを取り出して前回と比べる。
// 変わったページがあれば changes.md に書く（GitHub Actions がそれを Issue にする）。
//   node tools/check-prices.mjs          … 比べて、前回の控え（tools/price-snapshot.json）を新しくする
// 料金表（docs/prices.json）は書きかえない。人が公式ページで確かめてから直す。
import fs from 'node:fs';
import path from 'node:path';
import { robotsAllows } from './robots.mjs';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'docs/prices.json'), 'utf8'));
const snapPath = path.join(root, 'tools/price-snapshot.json');
const prev = fs.existsSync(snapPath) ? JSON.parse(fs.readFileSync(snapPath, 'utf8')) : {};

/** ページの中の値段らしい数字（重複なし・並べかえ） */
function pricesIn(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&yen;|&#165;|￥/g, '¥')
    .replace(/&nbsp;/g, ' ');
  const found = new Set();
  for (const m of text.matchAll(/¥\s?([\d,]{3,7})|([\d,]{3,7})\s?円|\$\s?(\d{1,4}(?:\.\d{2})?)/g)) {
    const v = (m[1] ?? m[2] ?? `$${m[3]}`).replace(/,/g, '');
    if (m[3]) {
      if (Number(m[3]) >= 5) found.add(v); // API の細かい料金（$0.25 など）は拾わない
    }
    else if (Number(v) >= 100 && Number(v) <= 100000) found.add(v);
  }
  return [...found].sort();
}

const next = {};
const changes = [];
const failed = [];
const manual = [];
const HEADERS = { 'User-Agent': 'price-check (weekly, personal app)', 'Accept-Language': 'ja-JP,ja' };
for (const s of catalog.services) {
  // 利用規約や robots.txt で禁止されているサイト・読めないサイトは、取りにいかずに「手で確かめる」へ
  if (s.check === 'manual') {
    if (prev[s.id]) next[s.id] = prev[s.id];
    manual.push(`- ${s.name}（${s.url}）: ${s.checkNote ?? '手で確かめる'}`);
    continue;
  }
  if (!(await robotsAllows(s.url, HEADERS))) {
    if (prev[s.id]) next[s.id] = prev[s.id];
    manual.push(`- ${s.name}（${s.url}）: robots.txt で禁止されている（料金表に check: "manual" を書いておく）`);
    continue;
  }
  try {
    const res = await fetch(s.url, { headers: HEADERS, redirect: 'follow' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const got = pricesIn(await res.text());
    if (got.length === 0) throw new Error('値段が見つからない（JavaScript で描くページかもしれない）');
    // GitHub Actions のサーバーはアメリカにあるので、国で値段を変えるページ（Netflix など）は海外の値段を見せてくる。
    // 円のサービスなのにドルしか取れなかったら、値段が変わったとは言わずに「手で確かめる」に回す
    const yenService = s.plans.every((p) => p.prices.every((e) => e.currency !== 'USD'));
    if (yenService && got.every((v) => v.startsWith('$'))) throw new Error('海外向けの値段が表示された（サーバーが日本の外にあるため）');
    next[s.id] = got;
    const before = prev[s.id];
    if (before && JSON.stringify(before) !== JSON.stringify(got)) {
      const added = got.filter((v) => !before.includes(v));
      const removed = before.filter((v) => !got.includes(v));
      changes.push(`- **${s.name}**（${s.url}）\n  - 増えた数字: ${added.join(', ') || 'なし'}\n  - 消えた数字: ${removed.join(', ') || 'なし'}`);
    }
  } catch (e) {
    if (prev[s.id]) next[s.id] = prev[s.id];
    failed.push(`- ${s.name}（${s.url}）: ${e.message}`);
  }
  await new Promise((r) => setTimeout(r, 1500)); // 相手のサーバーにやさしく
}

fs.writeFileSync(snapPath, JSON.stringify(next, null, 2) + '\n');

let md = '';
if (changes.length) md += `## 値段が変わったかもしれないページ\n\n公式ページで確かめて、docs/prices.json と assets/prices.json の金額と確認日（checkedAt）を直してください。\n\n${changes.join('\n')}\n`;
if (failed.length) md += `\n## 自動で取れなかったページ（月 1 回、手で確かめる）\n\n${failed.join('\n')}\n`;
if (manual.length) md += `\n## 自動では取りにいかないページ（月 1 回、手で確かめる）\n\n${manual.join('\n')}\n`;
fs.writeFileSync(path.join(root, 'changes.md'), md);
console.log(md || '変化なし');
// GitHub Actions に、Issue を作るかどうかを伝える
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changes.length ? 'true' : 'false'}\n`);
