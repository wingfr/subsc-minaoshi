// アイコンとスプラッシュの絵を作る（ライブラリを使わず PNG を書く）。node tools/make-icon.mjs
// 緑の地に、白い丸と「下がる矢印」（＝支出が下がる・お金が浮く）。他社のロゴは使わない。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const out = path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, '$1')), '../assets/images');

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, px, alpha) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc((w * ch + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * ch + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const p = px(x, y);
      const o = y * (w * ch + 1) + 1 + x * ch;
      raw[o] = p[0];
      raw[o + 1] = p[1];
      raw[o + 2] = p[2];
      if (alpha) raw[o + 3] = p[3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2; // 6 = RGBA、2 = RGB（アイコンは透明なし）
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const A = [14, 143, 108];
const B = [22, 180, 135];
const WHITE = [255, 255, 255];
const GREEN = [19, 160, 122];

/** 矢印の形（0..1 の座標）。右下へ下がっていく折れ線＋矢じり */
function distToSeg(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
const LINE = [
  [0.3, 0.36],
  [0.46, 0.52],
  [0.55, 0.43],
  [0.68, 0.58],
];
function inArrow(u, v) {
  for (let i = 0; i < LINE.length - 1; i++) if (distToSeg(u, v, ...LINE[i], ...LINE[i + 1]) < 0.034) return true;
  // 矢じり（三角形）
  const tri = [
    [0.75, 0.66],
    [0.6, 0.64],
    [0.73, 0.5],
  ];
  const s = (p1, p2, p3) => (p1[0] - p3[0]) * (p2[1] - p3[1]) - (p2[0] - p3[0]) * (p1[1] - p3[1]);
  const p = [u, v];
  const d1 = s(p, tri[0], tri[1]);
  const d2 = s(p, tri[1], tri[2]);
  const d3 = s(p, tri[2], tri[0]);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/** なめらかに見えるよう 4×4 で数えて平均する */
function sample(size, fn) {
  return (x, y) => {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < 4; sy++)
      for (let sx = 0; sx < 4; sx++) {
        const c = fn((x + (sx + 0.5) / 4) / size, (y + (sy + 0.5) / 4) / size);
        acc = acc.map((v, i) => v + (c[i] ?? 255));
      }
    return acc.map((v) => Math.round(v / 16));
  };
}

function iconPixel(u, v, transparentBg) {
  const bg = transparentBg ? [0, 0, 0, 0] : [...mix(A, B, (u + v) / 2), 255];
  const r = Math.hypot(u - 0.5, v - 0.5);
  if (r < 0.3) return inArrow((u - 0.5) * 1.18 + 0.52, (v - 0.5) * 1.18 + 0.5) ? [...GREEN, 255] : [...WHITE, 255];
  return bg;
}

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'icon.png'), png(1024, 1024, sample(1024, (u, v) => iconPixel(u, v, false)), false));
fs.writeFileSync(
  path.join(out, 'splash.png'),
  png(
    512,
    512,
    sample(512, (u, v) => {
      // スプラッシュは緑の丸に白い矢印
      const r = Math.hypot(u - 0.5, v - 0.5);
      if (r < 0.42) return inArrow((u - 0.5) * 1.18 + 0.52, (v - 0.5) * 1.18 + 0.5) ? [255, 255, 255, 255] : [...mix(A, B, (u + v) / 2), 255];
      return [0, 0, 0, 0];
    }),
    true,
  ),
);
console.log('assets/images/icon.png, splash.png を作りました');
