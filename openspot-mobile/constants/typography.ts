import { Platform, TextStyle } from 'react-native';

/**
 * Onyx Chapters · 字体阶梯
 * 一套 grotesk 全 Heavy：名字与数字 700–800，最轻 500 只给元信息。
 * 中文落 PingFang SC（Semibold 对应 700/800）。
 */
const fontFamily = Platform.select({
  ios: undefined,
  android: undefined,
  default: undefined,
});

export const typography = {
  fontFamily,
  hero: {
    fontSize: 64,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: -1.5,
    lineHeight: 64,
  },
  h1: {
    fontSize: 32,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: -0.7,
    lineHeight: 37,
  },
  h2: {
    fontSize: 26,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: -0.4,
    lineHeight: 31,
  },
  h3: {
    fontSize: 17,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: -0.1,
    lineHeight: 22,
  },
  h4: {
    fontSize: 16.5,
    fontWeight: '700' as TextStyle['fontWeight'],
    letterSpacing: -0.1,
    lineHeight: 21,
  },
  body: {
    fontSize: 15,
    fontWeight: '500' as TextStyle['fontWeight'],
    letterSpacing: 0,
    lineHeight: 20,
  },
  bodyBold: {
    fontSize: 15.5,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: 0,
    lineHeight: 20,
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as TextStyle['fontWeight'],
    letterSpacing: 0,
    lineHeight: 16,
  },
  meta: {
    fontSize: 13,
    fontWeight: '500' as TextStyle['fontWeight'],
    letterSpacing: 0,
    lineHeight: 18,
  },
  trail: {
    fontSize: 13,
    fontWeight: '600' as TextStyle['fontWeight'],
    letterSpacing: 0,
  },
  caps: {
    fontSize: 10.5,
    fontWeight: '700' as TextStyle['fontWeight'],
    letterSpacing: 0.7,
    textTransform: 'uppercase' as TextStyle['textTransform'],
  },
  pill: {
    fontSize: 15.5,
    fontWeight: '800' as TextStyle['fontWeight'],
    letterSpacing: 0,
  },
};
