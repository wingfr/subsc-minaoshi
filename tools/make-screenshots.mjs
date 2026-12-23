// App Store に出す画像を作る（6.9 インチ：1320×2868）。
//   npm run screenshots（＝ node tools/make-screenshots.mjs store/screenshots/raw store/screenshots/out）
// 画面の画像は 01.(png|jpg|webp)〜04 の名前で置く（並び順＝ストアの並び順）。
// 画面のいちばん上（時計・通話・電池）は、きれいな表示（9:41・電波・Wi-Fi・電池満タン）に描き直す。
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';

const [, , inDir, outDir] = process.argv;
GlobalFonts.registerFromPath('C:/Windows/Fonts/BIZ-UDGothicB.ttc', 'BIZB');
GlobalFonts.registerFromPath('C:/Windows/Fonts/BIZ-UDGothicR.ttc', 'BIZR');

const W = 1320;
const H = 2868;

const PAGES = [
  { title: ['選ぶだけで、', '年いくら浮くかが分かる'], sub: '学割・払い方・かぶり・年払いを自動でチェック' },
  { title: ['毎月の引き落としと', '内訳が、ひと目で'], sub: '今月・来月・今後12か月の実際の額' },
  { title: ['どの日に、いくら？', 'カレンダーで分かる'], sub: '引き落としの前にお知らせ' },
  { title: ['一覧から', 'タップで選ぶだけ'], sub: 'メールや明細は読みません。データはスマホの中だけ' },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 画面の画像の上の帯（時計・通話・電池）を、きれいな表示に描き直す */
function cleanStatusBar(img) {
  const c = createCanvas(img.width, img.height);
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0);
  const s = img.width / 393; // iPhone の論理幅を 393 とした倍率
  const band = Math.round(img.height * 0.066);
  // 帯の色：左はしの帯のまんなかの色（ふつうの画面は明るい緑がかった白、シートの画面は灰色）
  const px = g.getImageData(Math.round(4 * s), Math.round(band * 0.5), 1, 1).data;
  g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
  g.fillRect(0, 0, img.width, band);

  const ink = '#000';
  const cy = band * 0.55;
  // 時計
  g.fillStyle = ink;
  g.font = `${Math.round(17 * s)}px BIZB`;
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  g.fillText('9:41', 70 * s, cy);
  // 電波（4 本）
  let x = img.width - 108 * s;
  for (let i = 0; i < 4; i++) {
    const h = (4 + i * 2.6) * s;
    roundRect(g, x + i * 5 * s, cy + 5.5 * s - h, 3.2 * s, h, 1 * s);
    g.fill();
  }
  // Wi-Fi（扇形 3 つ）
  const wx = img.width - 72 * s;
  const wy = cy + 5.5 * s;
  g.strokeStyle = ink;
  g.lineCap = 'round';
  for (const [r, lw] of [
    [3.2, 3.2],
    [7, 2.3],
    [10.8, 2.3],
  ]) {
    g.lineWidth = lw * s;
    g.beginPath();
    g.arc(wx, wy, r * s, Math.PI * 1.25, Math.PI * 1.75);
    g.stroke();
  }
  // 電池（満タン）
  const bx = img.width - 52 * s;
  const by = cy - 6.2 * s;
  g.lineWidth = 1.2 * s;
  g.globalAlpha = 0.4;
  roundRect(g, bx, by, 25 * s, 12.4 * s, 3.6 * s);
  g.stroke();
  g.fillRect(bx + 26.2 * s, by + 4 * s, 1.6 * s, 4.4 * s);
  g.globalAlpha = 1;
  roundRect(g, bx + 2 * s, by + 2 * s, 21 * s, 8.4 * s, 2.2 * s);
  g.fill();
  return c;
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const files = fs
    .readdirSync(inDir)
    .filter((f) => /^0[1-9]\.(png|jpe?g|webp)$/i.test(f))
    .sort();
  for (const [i, f] of files.entries()) {
    const page = PAGES[i];
    if (!page) break;
    const shot = cleanStatusBar(await loadImage(path.join(inDir, f)));
    const c = createCanvas(W, H);
    const g = c.getContext('2d');

    // 背景：アプリと同じ緑のグラデーション
    const bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0E8F6C');
    bg.addColorStop(1, '#16B487');
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,0.07)';
    g.beginPath();
    g.arc(W - 120, 260, 420, 0, Math.PI * 2);
    g.fill();

    // 見出し
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.font = '104px BIZB';
    page.title.forEach((t, k) => g.fillText(t, W / 2, 300 + k * 140));
    g.font = '50px BIZR';
    g.globalAlpha = 0.92;
    g.fillText(page.sub, W / 2, 300 + page.title.length * 140 + 30);
    g.globalAlpha = 1;

    // 画面：角を丸めて、縁と影をつける
    const pw = 1010;
    const ph = Math.round((shot.height / shot.width) * pw);
    const px = (W - pw) / 2;
    const py = 760;
    const r = 110;
    g.save();
    g.shadowColor = 'rgba(0,0,0,0.28)';
    g.shadowBlur = 80;
    g.shadowOffsetY = 30;
    g.fillStyle = '#111';
    roundRect(g, px - 22, py - 22, pw + 44, ph + 44, r + 22);
    g.fill();
    g.restore();
    g.save();
    roundRect(g, px, py, pw, ph, r);
    g.clip();
    g.imageSmoothingQuality = 'high';
    g.drawImage(shot, px, py, pw, ph);
    g.restore();

    // 6.9 インチ（1320×2868）と 6.3 インチ（1206×2622）。縦横の比はほぼ同じなので、同じ絵を縮める
    for (const [dir, w, h] of [['6.9', W, H], ['6.3', 1206, 2622]]) {
      fs.mkdirSync(path.join(outDir, dir), { recursive: true });
      const o = createCanvas(w, h);
      const og = o.getContext('2d');
      og.imageSmoothingQuality = 'high';
      og.drawImage(c, 0, 0, w, h);
      const out = path.join(outDir, dir, `ukasu-${String(i + 1).padStart(2, '0')}.png`);
      fs.writeFileSync(out, o.toBuffer('image/png'));
      console.log(out, `${w}x${h}`);
    }
  }
}
main();
