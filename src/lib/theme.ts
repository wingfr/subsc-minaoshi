// 「浮くお金」の緑を基調にした明るいトーン。赤い警告色は使わない（値上げも金色で知らせる）。
// 金額など読む文字は ink。緑は見出し・ボタン・浮く額などの飾りに使う。
import type { Category } from './types';

export const C = {
  green: '#13A07A',
  greenDeep: '#0A7F60',
  greenLight: '#3BC79A',
  greenSoft: '#C7EFDF',
  greenPale: '#E9F8F1',

  bg: '#F6FAF8',
  bgDeep: '#EAF2EE',
  card: '#FFFFFF',
  line: '#E2ECE7',
  ink: '#17251F',
  // 小さな灰色の文字でも読めるよう、背景との差を 4.5 以上にする（#F6FAF8 の上で約 5.6）
  sub: '#56665F',
  faint: '#A9B8B1',

  // プレミアム・値上げのお知らせ
  gold: '#E3A21A',
  goldDeep: '#B97D06',
  goldSoft: '#FFF3D6',

  // 浮く額の大きな数字の背景
  heroA: '#0E8F6C',
  heroB: '#16B487',
};

export const CAT_COLOR: Record<Category, string> = {
  music: '#F2668B',
  video: '#6C7BF2',
  ai: '#A56CF0',
  shopping: '#F2A23C',
  game: '#E8574B',
  cloud: '#3C9BE0',
  books: '#C08A3E',
  other: '#8AA39A',
};

export const CAT_ICON: Record<Category, 'musical-notes' | 'play' | 'sparkles' | 'bag-handle' | 'game-controller' | 'cloud' | 'book' | 'apps'> = {
  music: 'musical-notes',
  video: 'play',
  ai: 'sparkles',
  shopping: 'bag-handle',
  game: 'game-controller',
  cloud: 'cloud',
  books: 'book',
  other: 'apps',
};

export const R = { sm: 12, md: 18, lg: 24, xl: 32 } as const;

export const shadow = {
  shadowColor: '#0F5C45',
  shadowOpacity: 0.1,
  shadowRadius: 16,
  shadowOffset: { width: 0, height: 6 },
  elevation: 3,
} as const;

export const font = {
  hero: { fontSize: 44, fontWeight: '900' as const, letterSpacing: -1 },
  h1: { fontSize: 26, fontWeight: '800' as const },
  h2: { fontSize: 19, fontWeight: '800' as const },
  h3: { fontSize: 16, fontWeight: '700' as const },
  body: { fontSize: 15, fontWeight: '500' as const },
  small: { fontSize: 13, fontWeight: '500' as const },
  tiny: { fontSize: 11, fontWeight: '700' as const },
};

/** 画面に出る動きの長さ。ばねで揺らさず、短くスッと */
export const T = { in: 240, press: 90, release: 140, slide: 220, stagger: 40 } as const;

/** タブの画面の下の余白（浮いたタブバーに、一覧の最後が隠れないように。下の安全な領域の上に足す） */
export const TAB_SPACE = 150;
