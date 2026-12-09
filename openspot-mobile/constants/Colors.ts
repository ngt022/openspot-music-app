/**
 * Onyx Chapters · 主题出口
 * 旧代码里的 `Colors.dark.text / background / tint` 全部映射到 Onyx 的四阶明度阶梯，
 * 这样所有还没重写的组件也立刻落到黑底白字上。
 */
import { onyxFor, type OnyxPalette } from '@/theme/onyx';

const dark = onyxFor('dark');
const light = onyxFor('light');

const shape = (p: OnyxPalette) => ({
  text: p.ink,
  text2: p.ink2,
  text3: p.ink3,
  background: p.page,
  sheet: p.sheet,
  key: p.key,
  lift: p.lift,
  tint: p.accent,
  onTint: p.onAccent,
  icon: p.ink,
  tabIconDefault: p.ink3,
  tabIconSelected: p.ink,
  border: p.hairline,
  danger: p.ink,
  success: p.ink,
});

export const Colors = {
  dark: shape(dark),
  light: shape(light),
};
