/**
 * Onyx Chapters — design tokens (single source of truth)
 * 规范：DESIGN.md（拉取自 https://stringers.io/styles/cards/onyx-chapters.md）
 *
 * 四阶明度阶梯替代阴影与描边：page → sheet → key → lift，强调色是白色。
 * 色相只出现在海报（Poster）与每屏唯一一张 hue card 上。
 */
import { useColorScheme } from '@/hooks/useColorScheme';

export type OnyxScheme = 'dark' | 'light';

export interface OnyxPalette {
  scheme: OnyxScheme;
  /** 唯一背景 */
  page: string;
  /** 抬起的面：当前行 / now bar / stat tile / 滑块胶囊 / 抽屉 / tab 胶囊 */
  sheet: string;
  /** 控件底：圆盘、46 方形键、静止柱 */
  key: string;
  /** 未到达的轨道 / 选中的 tab / 抓手 */
  lift: string;
  /** 强调色（白即强调） */
  accent: string;
  /** 强调色上的内容 */
  onAccent: string;
  ink: string;
  ink2: string;
  ink3: string;
  /** 白 8% 的那唯一一条描边（tab 胶囊） */
  hairline: string;
  scrimBadge: string;
  scrimControl: string;
  fade: string;
  transparent: string;
}

const DARK: OnyxPalette = {
  scheme: 'dark',
  page: '#000000',
  sheet: '#17171A',
  key: '#2E2E31',
  lift: '#3D3C41',
  accent: '#FFFFFF',
  onAccent: '#000000',
  ink: '#FFFFFF',
  ink2: '#B8B7BC',
  ink3: '#77767B',
  hairline: 'rgba(255,255,255,0.08)',
  scrimBadge: 'rgba(0,0,0,0.72)',
  scrimControl: 'rgba(0,0,0,0.30)',
  fade: '#000000',
  transparent: 'transparent',
};

const LIGHT: OnyxPalette = {
  scheme: 'light',
  page: '#F2F2F4',
  sheet: '#FFFFFF',
  key: '#E6E6EA',
  lift: '#D6D6DC',
  accent: '#111113',
  onAccent: '#FFFFFF',
  ink: '#111113',
  ink2: '#5E5D63',
  ink3: '#9A999F',
  hairline: 'rgba(0,0,0,0.08)',
  scrimBadge: 'rgba(0,0,0,0.72)',
  scrimControl: 'rgba(0,0,0,0.26)',
  fade: '#F2F2F4',
  transparent: 'transparent',
};

/** 间距：2pt 基准，常用 4/6/8/10/12/14/16/20/24 */
export const space = {
  base: 2,
  xxs: 4,
  xs: 6,
  s: 8,
  m: 10,
  /** 抬起的面左右内缩 */
  inset: 12,
  /** 列表内缩 */
  listInset: 12,
  l: 14,
  xl: 16,
  /** 裸文字 / 图表的左边距 */
  margin: 20,
  xxl: 24,
  huge: 32,
} as const;

/** 圆角阶梯（连续圆角） */
export const radius = {
  badge: 5,
  thumb: 10,
  key: 13,
  row: 19,
  tile: 22,
  stage: 24,
  card: 30,
  full: 9999,
} as const;

/** 字号阶梯 */
export const type = {
  hero: 64,
  itemTitle: 36,
  pageTitle: 32,
  tile: 30,
  stage: 26,
  part: 19,
  section: 17,
  row: 16.5,
  rowTight: 16,
  compact: 15,
  button: 15.5,
  sub: 13,
  trail: 13,
  meta: 12,
  chart: 11.5,
  caps: 10.5,
} as const;

/** 字重：Heavy 是默认声部 */
export const weight = {
  heavy: '800' as const,
  bold: '700' as const,
  medium: '600' as const,
  regular: '500' as const,
};

export const font = {
  /** 一套 grotesk；中文落 PingFang SC */
  family: undefined as string | undefined,
};

/** 数字一律等宽，避免跳动 */
export const tabular = { fontVariant: ['tabular-nums'] as const };

/** 内容色：只给海报与 hue card */
export interface Hue {
  key: string;
  /** 海报斜向两段底色 */
  g1: string;
  g2: string;
  /** 母题的对比墨色 */
  ink: string;
  /** 安静形状（第三色） */
  quiet: string;
  /** hue card 三段跌落 */
  ramp: [string, string, string];
}

/** 十六进制颜色 → 最近的 Onyx 母题色相（用于把外部主色收进规范调色板） */
export function hexToHue(hex?: string | null): Hue {
  if (!hex) return hues[0];
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return hues[0];
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  let best = hues[0];
  let bestDist = Number.MAX_VALUE;
  for (const h of hues) {
    const hr = parseInt(h.g1.slice(1, 3), 16);
    const hg = parseInt(h.g1.slice(3, 5), 16);
    const hb = parseInt(h.g1.slice(5, 7), 16);
    const d = (r - hr) ** 2 + (g - hg) ** 2 + (b - hb) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = h;
    }
  }
  return best;
}

export const hues: Hue[] = [
  { key: 'vermilion', g1: '#E8452C', g2: '#B8220F', ink: '#FFE9D6', quiet: '#7C150A', ramp: ['#E23A22', '#A8200F', '#3E1512'] },
  { key: 'navy', g1: '#243272', g2: '#121A44', ink: '#F7B23B', quiet: '#3B4C96', ramp: ['#2F3F8E', '#1B2458', '#12152E'] },
  { key: 'teal', g1: '#2F7479', g2: '#194449', ink: '#D7F2E8', quiet: '#7FC4BE', ramp: ['#2F7479', '#1D4C51', '#0E2225'] },
  { key: 'sun', g1: '#F6CF55', g2: '#EBA736', ink: '#1D2440', quiet: '#C98B22', ramp: ['#F0C248', '#B27B26', '#3A2A0F'] },
  { key: 'violet', g1: '#7C5CF2', g2: '#4428A8', ink: '#F3EDFF', quiet: '#5B3FD0', ramp: ['#7C5CF2', '#4A2CB0', '#1E1440'] },
  { key: 'bone', g1: '#EFE8DC', g2: '#D8CDBB', ink: '#23201C', quiet: '#D8452F', ramp: ['#DCD2C2', '#8E8272', '#2A2620'] },
  { key: 'pink', g1: '#F497AE', g2: '#E2648A', ink: '#4A1230', quiet: '#F7B9C8', ramp: ['#E8809F', '#A63A61', '#3B1024'] },
];

/** 字符串 → 稳定哈希：同一个条目永远同一张海报 */
export function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function hueFor(seed: string | number | undefined | null): Hue {
  const key = seed === undefined || seed === null ? 'onyx' : String(seed);
  return hues[hashSeed(key) % hues.length];
}

export function onyxFor(scheme: OnyxScheme): OnyxPalette {
  return scheme === 'light' ? LIGHT : DARK;
}

export function useOnyx(): OnyxPalette {
  const scheme = useColorScheme();
  return onyxFor(scheme === 'light' ? 'light' : 'dark');
}

/** 供不依赖 hooks 的地方（主题常量、启动屏）取深色档 */
export const onyxDark = DARK;
export const onyxLight = LIGHT;

/** 进度条缺刻：4pt 高，4pt 缝，圆端 */
export const rail = { height: 4, gap: 4, miniHeight: 3, miniGap: 3 } as const;
